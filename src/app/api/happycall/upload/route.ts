import { NextRequest, NextResponse } from "next/server";
import { requireClinicAuth, supabaseAdmin as supabase } from "@/lib/serverSecurity";
import {
  mergePatientProfilesIntoStore,
  readClinicHappyCallStore,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";

async function fetchAll(table: string, email: string, selectFields: string) {
  let allData: any[] = [];
  let from = 0;
  const step = 1000;
  while (true) {
    const { data, error } = await supabase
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

export async function POST(req: NextRequest) {
  try {
    const auth = await requireClinicAuth({ allowStaff: true });
    if (!auth.ok) return auth.response;

    const userEmail = auth.clinicEmail;
    
    const body = await req.json();
    const { patientsData, profiles } = body;

    if (!patientsData || !Array.isArray(patientsData)) {
      return NextResponse.json({ error: "Invalid data format" }, { status: 400 });
    }

    // 1. Fetch ALL existing patients to map chart_no -> { id, phone } (Pagination needed for >1000 rows)
    const existingPatientsData = await fetchAll("patients", userEmail, "id, chart_no, phone");
      
    const patientMap = new Map<string, { id: string; phone: string }>();
    existingPatientsData?.forEach(p =>
      patientMap.set(String(p.chart_no), { id: p.id, phone: String(p.phone || "") })
    );

    // 2. Prepare deduplicated patients and visits lists (non-destructive phone merge)
    const uniquePatientsMap = new Map<string, any>();
    const allVisitsToProcess = [];

    for (const p of patientsData) {
      if (!p.chart_no || !p.name) continue;
      
      const chartNoStr = String(p.chart_no).trim();
      const prev = uniquePatientsMap.get(chartNoStr);
      const incomingPhone = String(p.phone || "").trim();
      uniquePatientsMap.set(chartNoStr, {
        user_email: userEmail,
        chart_no: chartNoStr,
        name: String(p.name).trim(),
        phone: incomingPhone || prev?.phone || ""
      });

      if (p.last_visit_date) {
        allVisitsToProcess.push({
          chart_no: chartNoStr,
          visit_date: p.last_visit_date
        });
      }
    }

    const patientsToInsert = [];
    const patientsToUpdate = [];

    for (const p of uniquePatientsMap.values()) {
      const existing = patientMap.get(p.chart_no);
      if (existing) {
        patientsToUpdate.push({
          id: existing.id,
          ...p,
          phone: p.phone || existing.phone || ""
        });
      } else {
        patientsToInsert.push(p);
      }
    }

    // 3. Bulk Insert & Update Patients
    if (patientsToInsert.length > 0) {
      for (let i = 0; i < patientsToInsert.length; i += 1000) {
        const chunk = patientsToInsert.slice(i, i + 1000);
        const { data: newPatients, error } = await supabase
          .from("patients")
          .insert(chunk)
          .select("id, chart_no, phone");
          
        if (error) throw error;
        newPatients?.forEach(p =>
          patientMap.set(String(p.chart_no), { id: p.id, phone: String(p.phone || "") })
        );
      }
    }

    if (patientsToUpdate.length > 0) {
      for (let i = 0; i < patientsToUpdate.length; i += 1000) {
        const chunk = patientsToUpdate.slice(i, i + 1000);
        const { error } = await supabase.from("patients").upsert(chunk);
        if (error) throw error;
      }
    }

    // 4. Process Visits (Bulk Insert)
    const existingVisitsData = await fetchAll("visit_history", userEmail, "patient_id, visit_date");
      
    const existingVisitSet = new Set(existingVisitsData?.map(v => `${v.patient_id}_${v.visit_date}`));
    const uniqueVisitsSet = new Set();
    const visitsToInsert = [];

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
          visit_date: v.visit_date
        });
      }
    }

    if (visitsToInsert.length > 0) {
      for (let i = 0; i < visitsToInsert.length; i += 1000) {
        const chunk = visitsToInsert.slice(i, i + 1000);
        const { error } = await supabase.from("visit_history").insert(chunk);
        if (error) throw error;
      }
    }

    // 5. Merge PIPA-safe enriched patient profiles (non-destructive by chart_no)
    let profilesMerged = 0;
    if (Array.isArray(profiles) && profiles.length > 0) {
      try {
        const clinicStore = await readClinicHappyCallStore(userEmail);
        profilesMerged = mergePatientProfilesIntoStore(clinicStore, profiles);
        if (profilesMerged > 0) {
          await writeClinicHappyCallStore(clinicStore);
        }
      } catch (profileErr) {
        console.error("Merge patient profiles warning:", profileErr);
      }
    }

    return NextResponse.json({
      success: true,
      count: uniquePatientsMap.size,
      profilesMerged,
    });
  } catch (error: any) {
    console.error("Upload Happycall Data error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    // Critical: block staff accounts from wiping the entire clinic patient database
    const auth = await requireClinicAuth({ allowStaff: false });
    if (!auth.ok) return auth.response;

    const userEmail = auth.clinicEmail;

    await supabase.from("visit_history").delete().eq("user_email", userEmail);
    await supabase.from("call_logs").delete().eq("user_email", userEmail);
    await supabase.from("patient_assignments").delete().eq("clinic_email", userEmail);
    const { error } = await supabase.from("patients").delete().eq("user_email", userEmail);

    if (error) throw error;

    // Clear stored enriched patient profiles while preserving SMS & Barun Desk configs
    try {
      const clinicStore = await readClinicHappyCallStore(userEmail);
      clinicStore.patientProfiles = {};
      await writeClinicHappyCallStore(clinicStore);
    } catch (profileClearErr) {
      console.error("Clear patient profiles warning:", profileClearErr);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
