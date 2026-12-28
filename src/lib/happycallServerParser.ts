import * as XLSX from "xlsx";
import { supabaseAdmin, StoredReservationEntry } from "@/lib/happycallStore";
import {
  annotateFamilyHouseholds,
  detectOkchartPatientExport,
  extractOkchartProfileFromRow,
  mapOkchartHeaders,
  mergeStoredPatientProfile,
  normalizePhoneDisplay,
  parseFlexibleDateISO,
} from "@/lib/okchartSchema";
import type { StoredPatientProfile } from "@/types/happycall";

export interface ParsedHappyCallPatient {
  name: string;
  chart_no: string;
  phone: string;
  last_visit_date: string;
}

export interface ServerExcelParseResult {
  mode: "visits" | "reservations";
  detectedEmr: string;
  fallbackDate: string;
  patients: ParsedHappyCallPatient[];
  reservations: StoredReservationEntry[];
  profiles: StoredPatientProfile[];
  droppedPiiColumns: string[];
  unknownColumns: string[];
}

function normalizeHeader(h: any): string {
  return String(h || "").replace(/\s+/g, "").trim();
}

export function parseFlexibleDateStr(val: any): string | null {
  const iso = parseFlexibleDateISO(val);
  return iso || null;
}

function extractFallbackDateFromFileName(fileName: string): string {
  const kstToday = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T")[0];
  const fnMatch = fileName.match(/(202\d|203[0-5])[\.\-\_]?(\d{2})[\.\-\_]?(\d{2})/);
  if (fnMatch) return `${fnMatch[1]}-${fnMatch[2]}-${fnMatch[3]}`;

  const fnMatchShort = fileName.match(/(24|25|26|27|28|29|30)[\.\-\_]?(\d{2})[\.\-\_]?(\d{2})/);
  if (fnMatchShort) return `20${fnMatchShort[1]}-${fnMatchShort[2]}-${fnMatchShort[3]}`;

  const mdMatch = fileName.match(/(\d{1,2})월[\s]*(\d{1,2})일/);
  if (mdMatch) {
    const y = new Date().getFullYear();
    return `${y}-${mdMatch[1].padStart(2, "0")}-${mdMatch[2].padStart(2, "0")}`;
  }
  return kstToday;
}

function detectEmrFromHeadersAndName(fileName: string, rawHeaders: any[]): string {
  if (detectOkchartPatientExport(rawHeaders)) {
    return "오케이차트 (OKChart)";
  }
  const joined = `${fileName} ${rawHeaders.map(normalizeHeader).join(" ")}`.toLowerCase();
  if (joined.includes("okchart") || joined.includes("오케이") || joined.includes("ok차트")) {
    return "오케이차트 (OKChart)";
  }
  if (joined.includes("hanisarang") || joined.includes("한의사랑") || joined.includes("수진자")) {
    return "한의사랑";
  }
  if (joined.includes("동의보감") || joined.includes("dongui")) {
    return "동의보감";
  }
  if (joined.includes("한차트") || joined.includes("hanchart")) {
    return "한차트";
  }
  if (joined.includes("sigma") || joined.includes("시그마")) {
    return "시그마차트";
  }
  return "자동감지 EMR";
}

export function parseExcelBufferForHappycall(
  buffer: Buffer,
  fileName: string
): ServerExcelParseResult {
  const lower = fileName.toLowerCase();
  let wb: XLSX.WorkBook;

  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    let text = "";
    try {
      const utf8 = new TextDecoder("utf-8").decode(buffer);
      if (
        utf8.includes("차트") ||
        utf8.includes("챠트") ||
        utf8.includes("환자") ||
        utf8.includes("수진") ||
        utf8.includes("이름") ||
        utf8.includes("성명") ||
        utf8.includes("예약")
      ) {
        text = utf8;
      } else {
        text = new TextDecoder("euc-kr").decode(buffer);
      }
    } catch {
      text = new TextDecoder("euc-kr").decode(buffer);
    }
    wb = XLSX.read(text, { type: "string" });
  } else {
    // OKChart legacy exports sometimes save CP949/EUC-KR HTML tables with a .xls extension
    const headAscii = buffer.subarray(0, 512).toString("latin1").trimStart().toLowerCase();
    const isHtmlDisguisedXls =
      lower.endsWith(".xls") &&
      (headAscii.startsWith("<html") ||
        headAscii.startsWith("<!doctype") ||
        headAscii.startsWith("<table") ||
        headAscii.startsWith("<meta") ||
        headAscii.includes("<table"));
    if (isHtmlDisguisedXls) {
      let htmlText = "";
      try {
        const utf8 = new TextDecoder("utf-8").decode(buffer);
        const hasKoreanKeywords =
          utf8.includes("차트") ||
          utf8.includes("환자") ||
          utf8.includes("이름") ||
          utf8.includes("성명") ||
          utf8.includes("휴대폰") ||
          utf8.includes("예약");
        htmlText = hasKoreanKeywords ? utf8 : new TextDecoder("euc-kr").decode(buffer);
      } catch {
        htmlText = new TextDecoder("euc-kr").decode(buffer);
      }
      wb = XLSX.read(htmlText, { type: "string" });
    } else {
      wb = XLSX.read(buffer, { type: "buffer" });
    }
  }

  const sheet = wb.Sheets[wb.SheetNames[0]];
  const jsonData = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
  const fallbackDate = extractFallbackDateFromFileName(fileName);

  let headerRow = -1;
  // Pass 1: Strict multi-column header match (skips 1-cell title rows like "오케이차트 예약자 명단")
  for (let i = 0; i < Math.min(jsonData.length, 20); i++) {
    const cells = (jsonData[i] || []).map(normalizeHeader).filter(Boolean);
    if (cells.length < 2) continue;
    const rowStr = cells.join("");
    const hasNameCol =
      rowStr.includes("이름") ||
      rowStr.includes("환자명") ||
      rowStr.includes("수진자명") ||
      rowStr.includes("성명") ||
      rowStr.includes("고객명") ||
      rowStr.includes("예약자");
    const hasMetaCol =
      rowStr.includes("차트") ||
      rowStr.includes("챠트") ||
      rowStr.includes("연락처") ||
      rowStr.includes("휴대폰") ||
      rowStr.includes("전화") ||
      rowStr.includes("예약일") ||
      rowStr.includes("내원") ||
      rowStr.includes("진료일") ||
      rowStr.includes("수진일") ||
      rowStr.includes("방문일");
    if (hasNameCol && hasMetaCol) {
      headerRow = i;
      break;
    }
  }
  // Pass 2: Fallback if only name header exists with >=2 non-empty cells
  if (headerRow === -1) {
    for (let i = 0; i < Math.min(jsonData.length, 20); i++) {
      const cells = (jsonData[i] || []).map(normalizeHeader).filter(Boolean);
      if (cells.length < 2) continue;
      const rowStr = cells.join("");
      if (
        rowStr.includes("이름") ||
        rowStr.includes("환자명") ||
        rowStr.includes("수진자명") ||
        rowStr.includes("성명") ||
        rowStr.includes("고객명")
      ) {
        headerRow = i;
        break;
      }
    }
  }

  if (headerRow === -1) {
    throw new Error("엑셀에서 환자명/성명/예약자 헤더 행을 찾을 수 없습니다.");
  }

  const rawHeaders = jsonData[headerRow] || [];
  const headers = rawHeaders.map(normalizeHeader);
  const detectedEmr = detectEmrFromHeadersAndName(fileName, rawHeaders);
  const okHeaderMap = mapOkchartHeaders(rawHeaders);

  const idxName =
    okHeaderMap.colIndex.name !== undefined
      ? okHeaderMap.colIndex.name
      : headers.findIndex(
          (h) =>
            h.includes("이름") ||
            h.includes("환자명") ||
            h.includes("수진자명") ||
            h.includes("성명") ||
            h.includes("고객명") ||
            h.includes("예약자")
        );
  const idxChart =
    okHeaderMap.colIndex.chartNo !== undefined
      ? okHeaderMap.colIndex.chartNo
      : headers.findIndex(
          (h) =>
            h.includes("차트") ||
            h.includes("챠트") ||
            h.includes("등록번호") ||
            h.includes("고객번호") ||
            h.includes("환자번호")
        );
  const idxPhone =
    okHeaderMap.colIndex.phone !== undefined
      ? okHeaderMap.colIndex.phone
      : headers.findIndex(
          (h) =>
            h.includes("연락처") ||
            h.includes("휴대폰") ||
            h.includes("전화번호") ||
            h.includes("핸드폰") ||
            h.includes("전화")
        );
  const idxReserveDate = headers.findIndex(
    (h) => h.includes("예약일") || h.includes("예약날짜") || h.includes("예약일자")
  );
  const idxVisit =
    okHeaderMap.colIndex.lastVisit !== undefined
      ? okHeaderMap.colIndex.lastVisit
      : headers.findIndex(
          (h) =>
            !h.includes("등록") &&
            !h.includes("예약") &&
            !h.includes("생일") &&
            !h.includes("생년") &&
            (h.includes("최근내원") ||
              h.includes("최종내원") ||
              h.includes("최근방문") ||
              h.includes("내원일") ||
              h.includes("진료일") ||
              h.includes("수진일") ||
              h.includes("방문일") ||
              h.includes("일자"))
        );

  const isReservationFile =
    lower.includes("예약") ||
    lower.includes("reserve") ||
    (idxReserveDate !== -1 && idxVisit === -1);

  if (isReservationFile) {
    const reservations: StoredReservationEntry[] = [];
    for (let i = headerRow + 1; i < jsonData.length; i++) {
      const row = jsonData[i];
      if (!row) continue;
      const name = idxName !== -1 ? String(row[idxName] || "").trim() : "";
      const chartNo = idxChart !== -1 ? String(row[idxChart] || "").trim() : "";
      const phone = idxPhone !== -1 ? String(row[idxPhone] || "").trim() : "";
      if (!name && !chartNo && !phone) continue;

      const dateCol = idxReserveDate !== -1 ? idxReserveDate : idxVisit;
      const reservedDate =
        (dateCol !== -1 ? parseFlexibleDateStr(row[dateCol]) : null) || fallbackDate;

      reservations.push({
        chart_no: chartNo || undefined,
        name: name || undefined,
        phone: phone || undefined,
        reserved_date: reservedDate,
      });
    }

    return {
      mode: "reservations",
      detectedEmr,
      fallbackDate,
      patients: [],
      reservations,
      profiles: [],
      droppedPiiColumns: okHeaderMap.droppedPiiHeaders,
      unknownColumns: okHeaderMap.unknownHeaders,
    };
  }

  if (idxName === -1 || idxChart === -1) {
    throw new Error("내원자 엑셀에는 이름과 차트번호(또는 고객번호) 컬럼이 필수입니다.");
  }

  const patients: ParsedHappyCallPatient[] = [];
  const profileMap = new Map<string, StoredPatientProfile>();
  for (let i = headerRow + 1; i < jsonData.length; i++) {
    const row = jsonData[i];
    if (!row || !row[idxName] || !row[idxChart]) continue;

    const chartNo = String(row[idxChart]).trim();
    const visitDateRaw = idxVisit !== -1 ? row[idxVisit] : null;
    const visitDate =
      parseFlexibleDateISO(visitDateRaw) || parseFlexibleDateStr(visitDateRaw) || fallbackDate;

    patients.push({
      name: String(row[idxName]).trim(),
      chart_no: chartNo,
      phone: idxPhone !== -1 && row[idxPhone] ? normalizePhoneDisplay(row[idxPhone]) : "",
      last_visit_date: visitDate,
    });

    if (okHeaderMap.hasEnrichedColumns) {
      const profile = extractOkchartProfileFromRow(row, okHeaderMap, {
        chartNo,
        lastVisitISO: visitDate,
        detectedEmr,
      });
      if (profile) {
        profileMap.set(
          chartNo,
          mergeStoredPatientProfile(profileMap.get(chartNo), profile, {
            incomingLastVisitISO: visitDate,
          })
        );
      }
    }
  }

  const profilesList = Array.from(profileMap.values());
  annotateFamilyHouseholds(patients, profilesList);

  return {
    mode: "visits",
    detectedEmr,
    fallbackDate,
    patients,
    reservations: [],
    profiles: profilesList,
    droppedPiiColumns: okHeaderMap.droppedPiiHeaders,
    unknownColumns: okHeaderMap.unknownHeaders,
  };
}

async function fetchAllByEmail(table: string, email: string, selectFields: string) {
  let allData: any[] = [];
  let from = 0;
  const step = 1000;
  while (true) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select(selectFields)
      .eq("user_email", email)
      .range(from, from + step - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    allData = [...allData, ...data];
    if (data.length < step) break;
    from += step;
  }
  return allData;
}

export async function ingestHappyCallVisitsToSupabase(
  clinicEmail: string,
  patientsData: ParsedHappyCallPatient[],
  emrSource = "barun-desk"
): Promise<{
  patientsUpserted: number;
  visitsInserted: number;
}> {
  const userEmail = clinicEmail.toLowerCase().trim();
  const existingPatientsData = await fetchAllByEmail("patients", userEmail, "id, chart_no, phone");
  const patientMap = new Map<string, { id: string; phone: string }>();
  existingPatientsData?.forEach((p) =>
    patientMap.set(String(p.chart_no), { id: p.id, phone: String(p.phone || "") })
  );

  const uniquePatientsMap = new Map<string, any>();
  const allVisitsToProcess: Array<{ chart_no: string; visit_date: string }> = [];

  for (const p of patientsData) {
    if (!p.chart_no || !p.name) continue;
    const chartNoStr = String(p.chart_no).trim();
    const prev = uniquePatientsMap.get(chartNoStr);
    const incomingPhone = String(p.phone || "").trim();
    uniquePatientsMap.set(chartNoStr, {
      user_email: userEmail,
      chart_no: chartNoStr,
      name: String(p.name).trim(),
      phone: incomingPhone || prev?.phone || "",
    });

    if (p.last_visit_date) {
      allVisitsToProcess.push({
        chart_no: chartNoStr,
        visit_date: p.last_visit_date,
      });
    }
  }

  const patientsToInsert: any[] = [];
  const patientsToUpdate: any[] = [];

  for (const p of uniquePatientsMap.values()) {
    const existing = patientMap.get(p.chart_no);
    if (existing) {
      patientsToUpdate.push({
        id: existing.id,
        ...p,
        phone: p.phone || existing.phone || "",
      });
    } else {
      patientsToInsert.push(p);
    }
  }

  if (patientsToInsert.length > 0) {
    for (let i = 0; i < patientsToInsert.length; i += 1000) {
      const chunk = patientsToInsert.slice(i, i + 1000);
      const { data: newPatients, error } = await supabaseAdmin
        .from("patients")
        .insert(chunk)
        .select("id, chart_no, phone");
      if (error) throw error;
      newPatients?.forEach((p) =>
        patientMap.set(String(p.chart_no), { id: p.id, phone: String(p.phone || "") })
      );
    }
  }

  if (patientsToUpdate.length > 0) {
    for (let i = 0; i < patientsToUpdate.length; i += 1000) {
      const chunk = patientsToUpdate.slice(i, i + 1000);
      const { error } = await supabaseAdmin.from("patients").upsert(chunk);
      if (error) throw error;
    }
  }

  const existingVisitsData = await fetchAllByEmail(
    "visit_history",
    userEmail,
    "patient_id, visit_date"
  );
  const existingVisitSet = new Set(
    existingVisitsData?.map((v) => `${v.patient_id}_${v.visit_date}`)
  );
  const uniqueVisitsSet = new Set<string>();
  const visitsToInsert: any[] = [];

  for (const v of allVisitsToProcess) {
    const existing = patientMap.get(v.chart_no);
    if (!existing) continue;
    const pId = existing.id;
    const key = `${pId}_${v.visit_date}`;
    if (!existingVisitSet.has(key) && !uniqueVisitsSet.has(key)) {
      uniqueVisitsSet.add(key);
      visitsToInsert.push({
        patient_id: pId,
        user_email: userEmail,
        visit_date: v.visit_date,
        emr_source: emrSource,
      });
    }
  }

  if (visitsToInsert.length > 0) {
    for (let i = 0; i < visitsToInsert.length; i += 1000) {
      const chunk = visitsToInsert.slice(i, i + 1000);
      const { error } = await supabaseAdmin.from("visit_history").insert(chunk);
      if (error) throw error;
    }
  }

  return {
    patientsUpserted: uniquePatientsMap.size,
    visitsInserted: visitsToInsert.length,
  };
}
