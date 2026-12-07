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
}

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
}
