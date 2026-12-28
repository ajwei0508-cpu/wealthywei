export interface StoredPatientProfile {
  chart_no: string;
  gender?: '남' | '여' | '';
  age?: string;
  birthday_md?: string;          // MM-DD only (no birth year)
  registered_date?: string;      // YYYY-MM-DD
  district?: string;             // 시/구/동 only (no detailed address)
  vip?: string;
  doctor?: string;
  visit_route?: string;
  occupation?: string;
  active_treatment?: string;     // 진행치료
  planned_treatment?: string;    // 예정치료
  insurance_type?: string;       // Generalized from 보험기호
  is_first_visit_only?: boolean; // registered_date === last_visit_date
  tenure_years?: number;         // Years between registered_date and last_visit_date
  loyalty_tier?: '10년+찐단골' | '5년+단골' | '3년+단골' | '재진' | '신규초진';
  is_family_household?: boolean; // True when 2+ chart_no share the same phone number
  source_emr?: string;
  updated_at: string;
  extra?: Record<string, string>; // Future extensible OKChart columns
}

export interface Patient {
  id: string;
  user_email: string;
  chart_no: string;
  name: string;
  phone: string;
  created_at: string;
  last_visit_date?: string;
  days_passed?: number;
  calendar_days?: number;
  business_days?: number;
  target_stage?: '4일차' | '7일차' | '8일 이상' | '대기';
  is_carryover?: boolean;
  carryover_reason?: string;
  badge_label?: string;
  latest_call?: CallLog;
  history?: CallLog[];
  assigned_to?: string;
  is_mine?: boolean;
  is_unassigned?: boolean;
  is_reserved?: boolean;
  reserved_date?: string | null;
  profile?: StoredPatientProfile;
}

export interface CallLog {
  id: string;
  patient_id: string;
  user_email: string;
  call_date: string;
  call_type: string;
  status: string;
  memo: string;
  created_by: string;
}

export interface SmsConfigPublic {
  configured: boolean;
  source: 'clinic' | 'env-master' | 'none';
  provider: 'solapi' | 'popbill';
  apiKeyMasked: string;
  hasApiSecret: boolean;
  sender: string;
  pfId: string;
  dryRunDefault: boolean;
  avgVisitFee: number;
  nightGuardEnabled: boolean;
  reservationUrl: string;
  updatedAt: string | null;
}

export interface SolapiBalanceInfo {
  ok: boolean;
  balance: number;
  deposit: number;
  point: number;
  estimatedLmsCount: number;
  estimatedSmsCount: number;
  error?: string;
}

export interface SmsSendLog {
  id: string;
  patient_id?: string;
  chart_no?: string;
  patient_name: string;
  phone_masked: string;
  stage?: string;
  msg_type: 'SMS' | 'LMS';
  bytes: number;
  text_preview: string;
  provider: 'solapi' | 'popbill';
  mode: 'live' | 'dry-run';
  status: 'SENT' | 'DRY_RUN' | 'BLOCKED' | 'FAILED';
  error_msg?: string;
  cost_krw: number;
  group_id?: string;
  sent_at: string;
  sent_by: string;
}

export interface RevisitRecoveryReport {
  totalSentLive: number;
  totalSentDryRun: number;
  uniquePatientsSent: number;
  returnedPatientsCount: number;
  recoveryRatePercent: number;
  estimatedProtectedRevenue: number;
  avgVisitFee: number;
  totalSmsCostKrw: number;
  returnedPatients: Array<{
    patient_id: string;
    chart_no: string;
    patient_name: string;
    sent_at: string;
    returned_visit_date: string;
    days_to_return: number;
  }>;
}

export interface SyncLogEntry {
  id: string;
  synced_at: string;
  file_name: string;
  mode: 'visits' | 'reservations';
  detected_emr: string;
  total_rows: number;
  patients_upserted: number;
  visits_inserted: number;
  source: string;
  profiles_merged?: number;
  dropped_pii_columns?: string[];
}

import type { AzitAgentChannelPublic } from "@/lib/azitAgentProtocol";

export interface BarunDeskStatus {
  hasToken: boolean;
  tokenPrefix: string;
  tokenPlain?: string;
  createdAt: string | null;
  lastSyncAt: string | null;
  lastFileName: string | null;
  lastRecordCount: number;
  lastSource: string | null;
  activeReservationsCount: number;
  recentSyncLogs: SyncLogEntry[];
  agentChannel?: AzitAgentChannelPublic;
}
