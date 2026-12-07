import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getActiveReservationsCount,
  readClinicHappyCallStore,
  verifyBarunDeskToken,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";
import {
  ingestHappyCallVisitsToSupabase,
  parseExcelBufferForHappycall,
} from "@/lib/happycallServerParser";
import { SyncLogEntry } from "@/types/happycall";

function extractBearerToken(req: NextRequest): string {
  const auth = req.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return (req.headers.get("x-barun-token") || "").trim();
}

export async function GET(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyBarunDeskToken(token);
    if (!verified.ok || !verified.clinicEmail) {
      return NextResponse.json(
        { ok: false, error: "유효하지 않거나 폐기된 Barun Desk 연동 토큰입니다." },
        { status: 401 }
      );
    }

    const store = await readClinicHappyCallStore(verified.clinicEmail);
    return NextResponse.json({
      ok: true,
      clinicEmail: verified.clinicEmail,
      lastSyncAt: store.sync.lastSyncAt,
      lastFileName: store.sync.lastFileName,
      activeReservationsCount: getActiveReservationsCount(store),
      serverTime: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Ping error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractBearerToken(req);
    const verified = await verifyBarunDeskToken(token);
    if (!verified.ok || !verified.clinicEmail) {
      return NextResponse.json(
        { ok: false, error: "유효하지 않거나 폐기된 Barun Desk 연동 토큰입니다." },
        { status: 401 }
      );
    }

    const clinicEmail = verified.clinicEmail;
    const contentType = req.headers.get("content-type") || "";
    let fileBuffer: Buffer;
    let fileName = "barun-sync.xlsx";
    let sourceLabel = "Barun Desk";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const src = formData.get("source");
      if (typeof src === "string" && src.trim()) sourceLabel = src.trim();
      if (!file || typeof file === "string") {
        return NextResponse.json({ ok: false, error: "엑셀 파일이 누락되었습니다." }, { status: 400 });
      }
      fileName = file.name || fileName;
      fileBuffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await req.json();
      if (!body.fileBase64) {
        return NextResponse.json({ ok: false, error: "fileBase64 데이터가 누락되었습니다." }, { status: 400 });
      }
      fileName = String(body.fileName || fileName);
      sourceLabel = String(body.source || sourceLabel);
      fileBuffer = Buffer.from(body.fileBase64, "base64");
    }

    const parsed = parseExcelBufferForHappycall(fileBuffer, fileName);
    const store = await readClinicHappyCallStore(clinicEmail);
    const nowIso = new Date().toISOString();

    let patientsUpserted = 0;
    let visitsInserted = 0;
    let totalRows = 0;

    if (parsed.mode === "reservations") {
      const kstToday = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];
      const mergedMap = new Map<string, any>();

      // Keep existing future reservations
      for (const existing of store.reservations?.entries || []) {
        if (existing.reserved_date && existing.reserved_date >= kstToday) {
          const key = `${existing.chart_no || ""}|${existing.name || ""}|${existing.reserved_date}`;
          mergedMap.set(key, existing);
        }
      }
      // Merge incoming future reservations
      for (const incoming of parsed.reservations) {
        if (incoming.reserved_date && incoming.reserved_date >= kstToday) {
          const key = `${incoming.chart_no || ""}|${incoming.name || ""}|${incoming.reserved_date}`;
          mergedMap.set(key, incoming);
        }
      }

      const nextEntries = Array.from(mergedMap.values());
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
    };

    store.sync.lastSyncAt = nowIso;
    store.sync.lastFileName = fileName;
    store.sync.lastRecordCount = totalRows;
    store.sync.lastSource = `${sourceLabel} (${parsed.detectedEmr})`;
    store.sync.recentSyncLogs = [logEntry, ...(store.sync.recentSyncLogs || [])];

    await writeClinicHappyCallStore(store);

    return NextResponse.json({
      ok: true,
      mode: parsed.mode,
      detectedEmr: parsed.detectedEmr,
      fileName,
      totalRows,
      patientsUpserted,
      visitsInserted,
      activeReservationsCount: getActiveReservationsCount(store),
      syncedAt: nowIso,
    });
  } catch (err: any) {
    console.error("POST /api/happycall/agent-sync error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "자동 동기화 처리 오류" },
      { status: 500 }
    );
  }
}
