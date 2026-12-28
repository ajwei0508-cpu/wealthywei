
import { NextRequest, NextResponse } from "next/server";
import { evaluateHappyCallStage, getKstTodayDate } from "@/lib/holidayUtils";
import { readClinicHappyCallStore } from "@/lib/happycallStore";
import { normalizeKoreanPhone } from "@/lib/solapiClient";
import { getKstDateString, requireClinicAuth, supabaseAdmin as supabase } from "@/lib/serverSecurity";

// Helper for masking
function maskName(name: string) {
  if (!name) return "";
  if (name.length <= 1) return name;
  if (name.length === 2) return name.charAt(0) + "*";
  return name.charAt(0) + "*".repeat(name.length - 2) + name.slice(-1);
}

function maskPhone(phone: string) {
  if (!phone) return "";
  const clean = phone.replace(/[^0-9]/g, '');
  if (clean.length === 11) {
    return `${clean.slice(0, 3)}-****-${clean.slice(-4)}`;
  } else if (clean.length === 10) {
    return `${clean.slice(0, 3)}-***-${clean.slice(-4)}`;
  }
  return phone; // fallback
}

export async function GET(req: NextRequest) {

  try {
    const auth = await requireClinicAuth({ allowStaff: true });
    if (!auth.ok) return auth.response;

    const userEmail = auth.clinicEmail;
    const staffPhone = auth.isStaff ? auth.staffPhone : null;

    if (!userEmail) {
      return NextResponse.json({ error: "No associated clinic email found" }, { status: 400 });
    }

    // Fetch assignments safely
    let assignments: any[] = [];
    try {
      const { data } = await supabase.from("patient_assignments").select("*").eq("clinic_email", userEmail);
      if (data) assignments = data;
    } catch (e) {
      // Table might not exist yet
    }

    const assignmentMap: Record<string, string> = {};
    assignments.forEach((a: any) => {
      assignmentMap[a.patient_chart_no] = a.staff_phone;
    });

    async function fetchAll(table: string, email: string, orderBy?: {column: string, opts: any}) {
      let allData: any[] = [];
      let from = 0;
      const step = 1000;
      while (true) {
        let q = supabase.from(table).select("*").eq("user_email", email).range(from, from + step - 1);
        if (orderBy) q = q.order(orderBy.column, orderBy.opts);
        const { data, error } = await q;
        if (error) throw error;
        if (!data || data.length === 0) break;
        allData = [...allData, ...data];
        if (data.length < step) break;
        from += step;
      }
      return allData;
    }

    // 1. Fetch patients
    const patients = await fetchAll("patients", userEmail);

    // 2. Fetch visit history
    const visits = await fetchAll("visit_history", userEmail);

    // 3. Fetch call logs
    const callLogs = await fetchAll("call_logs", userEmail, { column: "call_date", opts: { ascending: false } });

    // 3.5 Fetch active clinic reservations & PIPA-safe enriched patient profiles
    const reservedByChart = new Map<string, string>();
    const reservedByNamePhone4 = new Map<string, string>();
    const reservedByPhone = new Map<string, string>();
    let patientProfilesMap: Record<string, any> = {};
    try {
      const clinicStore = await readClinicHappyCallStore(userEmail);
      patientProfilesMap = clinicStore.patientProfiles || {};
      const kstTodayStr = getKstDateString();
      for (const r of clinicStore.reservations?.entries || []) {
        if (!r.reserved_date || r.reserved_date < kstTodayStr) continue;
        if (r.chart_no) {
          const prev = reservedByChart.get(String(r.chart_no).trim());
          if (!prev || r.reserved_date < prev) reservedByChart.set(String(r.chart_no).trim(), r.reserved_date);
        }
        const cleanP = normalizeKoreanPhone(r.phone || "");
        if (cleanP.length >= 10) {
          const prev = reservedByPhone.get(cleanP);
          if (!prev || r.reserved_date < prev) reservedByPhone.set(cleanP, r.reserved_date);
        }
        if (r.name && cleanP.length >= 4) {
          const key = `${r.name.trim()}_${cleanP.slice(-4)}`;
          const prev = reservedByNamePhone4.get(key);
          if (!prev || r.reserved_date < prev) reservedByNamePhone4.set(key, r.reserved_date);
        }
      }
    } catch {
      // Non-fatal: continue without reservation exclusion
    }

    // 4. Calculate latest visit for each patient
    const latestVisits: Record<string, string> = {};
    visits?.forEach(v => {
      const pId = v.patient_id;
      if (!latestVisits[pId] || new Date(v.visit_date) > new Date(latestVisits[pId])) {
        latestVisits[pId] = v.visit_date;
      }
    });

    // 5. Calculate targets with Holiday & Business Days Engine
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") as "business" | "calendar") || "business";
    const closedDaysParam = searchParams.get("closed_days"); // e.g. "0" (Sunday) or "0,6"
    const closedDaysOfWeek = closedDaysParam 
      ? closedDaysParam.split(",").map(Number).filter(n => !isNaN(n))
      : [0]; // default: Sunday (일요일 휴진)

    const today = getKstTodayDate();

    const targets = [];
    const callLogsByPatient: Record<string, any[]> = {};
    callLogs?.forEach(log => {
      if (!callLogsByPatient[log.patient_id]) {
        callLogsByPatient[log.patient_id] = [];
      }
      callLogsByPatient[log.patient_id].push(log);
    });

    for (const p of (patients || [])) {
      const assignedTo = assignmentMap[p.chart_no];

      const lastVisit = latestVisits[p.id];
      if (!lastVisit) continue;

      // Smart Evaluation with Holiday / Long-weekend / Business Days lookback
      const evalResult = evaluateHappyCallStage(lastVisit, today, mode, closedDaysOfWeek);

      if (evalResult.targetStage === "대기") continue;

      const patientHistory = callLogsByPatient[p.id] || [];
      const latestCall = patientHistory[0] || null;

      const isUnassigned = !assignedTo;
      const cleanPatientPhone = normalizeKoreanPhone(p.phone || "");
      const matchedReservedDate =
        reservedByChart.get(String(p.chart_no).trim()) ||
        (cleanPatientPhone.length >= 10 ? reservedByPhone.get(cleanPatientPhone) : undefined) ||
        (p.name && cleanPatientPhone.length >= 4
          ? reservedByNamePhone4.get(`${String(p.name).trim()}_${cleanPatientPhone.slice(-4)}`)
          : undefined) ||
        null;

      const rawProfile = patientProfilesMap[String(p.chart_no).trim()];
      const resolvedProfile = rawProfile
        ? rawProfile.registered_date && lastVisit > rawProfile.registered_date
          ? { ...rawProfile, is_first_visit_only: false }
          : rawProfile
        : undefined;

      targets.push({
        ...p,
        name: p.name,
        phone: p.phone,
        original_name_masked: false,
        assigned_to: assignedTo,
        is_mine: assignedTo === staffPhone,
        is_unassigned: isUnassigned,
        is_reserved: Boolean(matchedReservedDate),
        reserved_date: matchedReservedDate,
        last_visit_date: lastVisit,
        days_passed: evalResult.daysPassed,
        calendar_days: evalResult.calendarDays,
        business_days: evalResult.businessDays,
        target_stage: evalResult.targetStage,
        is_carryover: evalResult.isCarryover,
        carryover_reason: evalResult.carryoverReason,
        badge_label: evalResult.badgeLabel,
        latest_call: latestCall,
        history: patientHistory,
        profile: resolvedProfile
      });
    }

    // Sort: Carryover patients first within their stage, then by days passed
    targets.sort((a, b) => {
      if (a.is_carryover && !b.is_carryover) return -1;
      if (!a.is_carryover && b.is_carryover) return 1;
      return b.days_passed - a.days_passed;
    });

    return NextResponse.json({ 
      targets,
      mode,
      closed_days: closedDaysOfWeek,
      total_count: targets.length,
      carryover_count: targets.filter(t => t.is_carryover).length,
      reserved_count: targets.filter(t => t.is_reserved).length
    });
  } catch (error: any) {
    console.error("GET happycall targets error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireClinicAuth({ allowStaff: true });
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const { patient_id, patient_ids, call_type, status, memo } = body;

    const userEmail = auth.clinicEmail;
    const createdBy = auth.realName || auth.session.user?.name || "담당 직원";

    // Handle batch insertion (only allow patients belonging to this clinic)
    if (patient_ids && Array.isArray(patient_ids) && patient_ids.length > 0) {
      const { data: ownedPatients } = await supabase
        .from("patients")
        .select("id")
        .eq("user_email", userEmail)
        .in("id", patient_ids);
      const ownedIds = (ownedPatients || []).map((p: any) => p.id);
      if (ownedIds.length === 0) {
        return NextResponse.json({ error: "유효한 대상 환자가 없습니다." }, { status: 404 });
      }

      const rows = ownedIds.map((pId: string) => ({
        patient_id: pId,
        user_email: userEmail,
        call_type: call_type || "해피콜",
        status: status || "성공",
        memo: memo || "당일 골든타임 일괄 확인 완료",
        created_by: createdBy,
        call_date: new Date().toISOString()
      }));

      const { data, error } = await supabase
        .from("call_logs")
        .insert(rows)
        .select();

      if (error) throw error;
      return NextResponse.json({ success: true, count: rows.length, callLogs: data });
    }

    // Single patient insertion (verify ownership)
    if (!patient_id || !call_type || !status) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const { data: ownedPatient } = await supabase
      .from("patients")
      .select("id")
      .eq("id", patient_id)
      .eq("user_email", userEmail)
      .single();
    if (!ownedPatient) {
      return NextResponse.json({ error: "해당 한의원의 환자가 아닙니다." }, { status: 404 });
    }

    // Insert call log
    const { data, error } = await supabase
      .from("call_logs")
      .insert([
        {
          patient_id,
          user_email: userEmail,
          call_type,
          status,
          memo: memo || "",
          created_by: createdBy,
          call_date: new Date().toISOString()
        }
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, callLog: data });
  } catch (error: any) {
    console.error("POST happycall log error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });

  }
}
