import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getActiveReservationsCount,
  mergePatientProfilesIntoStore,
  readClinicHappyCallStore,
  StoredReservationEntry,
  verifyBarunDeskToken,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";
import {
  ingestHappyCallVisitsToSupabase,
  parseExcelBufferForHappycall,
  ParsedHappyCallPatient,
  parseFlexibleDateStr,
} from "@/lib/happycallServerParser";
import {
  processAzitAgentHeartbeat,
  resolveAwaitingSaveCommandsOnUpload,
} from "@/lib/azitAgentChannel";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/serverSecurity";
import { SyncLogEntry } from "@/types/happycall";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB cap
const MAX_JSON_BYTES = 5 * 1024 * 1024; // 5 MB cap

function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return (req.headers.get("x-azit-token") || req.headers.get("x-barun-token") || "").trim();
}

function getKstToday(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];
}

function mergeFutureReservations(
  existingEntries: StoredReservationEntry[],
  incomingEntries: StoredReservationEntry[]
): StoredReservationEntry[] {
  const kstToday = getKstToday();
  const mergedMap = new Map<string, StoredReservationEntry>();

  for (const existing of existingEntries || []) {
    if (existing.reserved_date && existing.reserved_date >= kstToday) {
      const key = `${existing.chart_no || ""}|${existing.name || ""}|${existing.reserved_date}`;
      mergedMap.set(key, existing);
    }
  }
  for (const incoming of incomingEntries || []) {
    if (incoming.reserved_date && incoming.reserved_date >= kstToday) {
      const key = `${incoming.chart_no || ""}|${incoming.name || ""}|${incoming.reserved_date}`;
      mergedMap.set(key, incoming);
    }
  }
  return Array.from(mergedMap.values());
}

export async function GET(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyBarunDeskToken(token);
    if (!verified.ok || !verified.clinicEmail) {
      return NextResponse.json(
        { ok: false, error: "유효하지 않거나 폐기된 아지트 PC 연동 토큰입니다." },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const store = await readClinicHappyCallStore(verified.clinicEmail);
    return NextResponse.json(
      {
        ok: true,
        clinicEmail: verified.clinicEmail,
        lastSyncAt: store.sync.lastSyncAt,
        lastFileName: store.sync.lastFileName,
        lastSource: store.sync.lastSource,
        lastRecordCount: store.sync.lastRecordCount || 0,
        activeReservationsCount: getActiveReservationsCount(store),
        recentSyncLogs: (store.sync.recentSyncLogs || []).slice(0, 10),
        serverTime: new Date().toISOString(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Ping error" },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyBarunDeskToken(token);
    if (!verified.ok || !verified.clinicEmail) {
      return NextResponse.json(
        { ok: false, error: "유효하지 않거나 폐기된 아지트 PC 연동 토큰입니다." },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const clinicEmail = verified.clinicEmail;
    const contentType = req.headers.get("content-type") || "";
    const contentLength = Number(req.headers.get("content-length") || 0);
    const nowIso = new Date().toISOString();

    // =========================================================================
    // PATH A: JSON (Heartbeat + Command Poll / Sigma Sync / Base64 Excel)
    // =========================================================================
    if (contentType.includes("application/json")) {
      if (contentLength > MAX_JSON_BYTES) {
        return NextResponse.json(
          { ok: false, error: "전송 용량 제한(5MB)을 초과했습니다." },
          { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const body = await req.json();

      // PATH A0: Lightweight 15s Presence Heartbeat & Remote Command Poll (<4KB encrypted channel)
      if (body?.mode === "heartbeat") {
        const hbRes = await processAzitAgentHeartbeat(clinicEmail, body);
        return NextResponse.json(hbRes, { headers: PRIVATE_NO_STORE_HEADERS });
      }

      if (
        body.mode === "sigma_sync" ||
        body.mode === "structured" ||
        Array.isArray(body.patients) ||
        Array.isArray(body.reservations)
      ) {
        const sourceLabel = String(body.source || "아지트 PC 자동연동").trim();
        const detectedEmr = String(body.detectedEmr || "시그마차트 (API)").trim();
        const batchLabel = String(body.fileName || `시그마_자동동기화_${getKstToday()}`).trim();

        const rawPatients = Array.isArray(body.patients) ? body.patients : [];
        const rawReservations = Array.isArray(body.reservations) ? body.reservations : [];

        const normalizedPatients: ParsedHappyCallPatient[] = [];
        for (const p of rawPatients) {
          const name = String(p?.name || p?.patient_name || "").trim();
          const chartNo = String(p?.chart_no || p?.chart_number || p?.patient_id || "").trim();
          const phone = String(p?.phone || p?.patient_phone || "").replace(/[^0-9-]/g, "").trim();
          const visitDate = parseFlexibleDateStr(p?.last_visit_date || p?.visit_date) || getKstToday();
          if (!name && !chartNo) continue;
          normalizedPatients.push({
            name: name || `환자(${chartNo})`,
            chart_no: chartNo || name,
            phone,
            last_visit_date: visitDate,
          });
        }

        const normalizedReservations: StoredReservationEntry[] = [];
        for (const r of rawReservations) {
          const reservedDate = parseFlexibleDateStr(r?.reserved_date || r?.reservation_dt || r?.date);
          if (!reservedDate) continue;
          const name = String(r?.name || r?.patient_name || "").trim();
          const chartNo = String(r?.chart_no || r?.chart_number || r?.patient_id || "").trim();
          const phone = String(r?.phone || r?.patient_phone || "").replace(/[^0-9-]/g, "").trim();
          if (!name && !chartNo) continue;
          normalizedReservations.push({
            chart_no: chartNo || undefined,
            name: name || undefined,
            phone: phone || undefined,
            reserved_date: reservedDate,
          });
        }

        const store = await readClinicHappyCallStore(clinicEmail);

        let patientsUpserted = 0;
        let visitsInserted = 0;
        if (normalizedPatients.length > 0) {
          const res = await ingestHappyCallVisitsToSupabase(
            clinicEmail,
            normalizedPatients,
            `${sourceLabel}:${detectedEmr}`
          );
          patientsUpserted = res.patientsUpserted;
          visitsInserted = res.visitsInserted;
        }

        if (normalizedReservations.length > 0) {
          const nextEntries = mergeFutureReservations(
            store.reservations?.entries || [],
            normalizedReservations
          );
          store.reservations = {
            updatedAt: nowIso,
            entries: nextEntries,
          };
        }

        const totalRows = normalizedPatients.length + normalizedReservations.length;
        const logEntry: SyncLogEntry = {
          id: crypto.randomUUID(),
          synced_at: nowIso,
          file_name: batchLabel,
          mode: normalizedPatients.length > 0 ? "visits" : "reservations",
          detected_emr: detectedEmr,
          total_rows: totalRows,
          patients_upserted: patientsUpserted,
          visits_inserted: visitsInserted,
          source: sourceLabel,
        };

        store.sync.lastSyncAt = nowIso;
        store.sync.lastFileName = batchLabel;
        store.sync.lastRecordCount = totalRows;
        store.sync.lastSource = `${sourceLabel} (${detectedEmr})`;
        store.sync.recentSyncLogs = [logEntry, ...(store.sync.recentSyncLogs || [])].slice(0, 40);

        await writeClinicHappyCallStore(store);
        await resolveAwaitingSaveCommandsOnUpload(
          clinicEmail,
          `${detectedEmr} · 환자 ${normalizedPatients.length}건 / 예약 ${normalizedReservations.length}건 자동 반영`
        );

        return NextResponse.json(
          {
            ok: true,
            mode: "sigma_sync",
            detectedEmr,
            fileName: batchLabel,
            totalRows,
            patientsReceived: normalizedPatients.length,
            reservationsReceived: normalizedReservations.length,
            patientsUpserted,
            visitsInserted,
            activeReservationsCount: getActiveReservationsCount(store),
            syncedAt: nowIso,
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      // Legacy JSON base64 Excel fallback
      if (!body.fileBase64) {
        return NextResponse.json(
          { ok: false, error: "fileBase64 또는 patients/reservations 데이터가 누락되었습니다." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const fileName = String(body.fileName || "azit-sync.xlsx");
      const sourceLabel = String(body.source || "아지트 PC");
      const fileBuffer = Buffer.from(body.fileBase64, "base64");
      if (fileBuffer.length > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { ok: false, error: "엑셀 파일 용량이 10MB 제한을 초과했습니다." },
          { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      return await handleExcelSync(clinicEmail, fileBuffer, fileName, sourceLabel, nowIso);
    }

    // =========================================================================
    // PATH B: Multipart Form-Data Excel/CSV Upload (OKChart / Hanisarang / etc.)
    // =========================================================================
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const src = formData.get("source");
      const sourceLabel = typeof src === "string" && src.trim() ? src.trim() : "아지트 PC";
      if (!file || typeof file === "string") {
        return NextResponse.json(
          { ok: false, error: "엑셀 파일이 누락되었습니다." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const fileName = file.name || "azit-sync.xlsx";
      const fileBuffer = Buffer.from(await file.arrayBuffer());
      if (fileBuffer.length > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { ok: false, error: "엑셀 파일 용량이 10MB 제한을 초과했습니다." },
          { status: 413, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      return await handleExcelSync(clinicEmail, fileBuffer, fileName, sourceLabel, nowIso);
    }

    return NextResponse.json(
      { ok: false, error: "지원하지 않는 Content-Type입니다." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error("POST /api/happycall/agent-sync error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "자동 동기화 처리 오류" },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

async function handleExcelSync(
  clinicEmail: string,
  fileBuffer: Buffer,
  fileName: string,
  sourceLabel: string,
  nowIso: string
) {
  const parsed = parseExcelBufferForHappycall(fileBuffer, fileName);
  const store = await readClinicHappyCallStore(clinicEmail);

  let patientsUpserted = 0;
  let visitsInserted = 0;
  let totalRows = 0;
  let profilesMerged = 0;

  if (parsed.mode === "reservations") {
    const nextEntries = mergeFutureReservations(
      store.reservations?.entries || [],
      parsed.reservations
    );
    store.reservations = {
      updatedAt: nowIso,
      entries: nextEntries,
    };
    totalRows = parsed.reservations.length;
    patientsUpserted = parsed.reservations.length;
  } else {
    const result = await ingestHappyCallVisitsToSupabase(
      clinicEmail,
      parsed.patients,
      `${sourceLabel}:${parsed.detectedEmr}`
    );
    patientsUpserted = result.patientsUpserted;
    visitsInserted = result.visitsInserted;
    totalRows = parsed.patients.length;
    if (parsed.profiles && parsed.profiles.length > 0) {
      profilesMerged = mergePatientProfilesIntoStore(store, parsed.profiles);
    }
  }

  const logEntry: SyncLogEntry = {
    id: crypto.randomUUID(),
    synced_at: nowIso,
    file_name: fileName,
    mode: parsed.mode,
    detected_emr: parsed.detectedEmr,
    total_rows: totalRows,
    patients_upserted: patientsUpserted,
    visits_inserted: visitsInserted,
    source: sourceLabel,
    profiles_merged: profilesMerged,
    dropped_pii_columns: parsed.droppedPiiColumns,
  };

  store.sync.lastSyncAt = nowIso;
  store.sync.lastFileName = fileName;
  store.sync.lastRecordCount = totalRows;
  store.sync.lastSource = `${sourceLabel} (${parsed.detectedEmr})`;
  store.sync.recentSyncLogs = [logEntry, ...(store.sync.recentSyncLogs || [])].slice(0, 40);

  await writeClinicHappyCallStore(store);

  const uploadSummary =
    parsed.mode === "reservations"
      ? `${parsed.detectedEmr} · 예약자 ${totalRows}명 자동 반영 완료`
      : `${parsed.detectedEmr} · 환자 ${patientsUpserted}명 / 신규 내원 ${visitsInserted}건 자동 반영 완료`;
  await resolveAwaitingSaveCommandsOnUpload(clinicEmail, uploadSummary);

  return NextResponse.json(
    {
      ok: true,
      mode: parsed.mode,
      detectedEmr: parsed.detectedEmr,
      fileName,
      totalRows,
      patientsUpserted,
      visitsInserted,
      profilesMerged,
      droppedPiiColumns: parsed.droppedPiiColumns,
      unknownColumns: parsed.unknownColumns,
      activeReservationsCount: getActiveReservationsCount(store),
      syncedAt: nowIso,
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}
