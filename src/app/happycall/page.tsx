
'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import { 
  Phone, 
  Clock, 
  Sparkles, 
  Copy, 
  Send, 
  History, 
  User, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Clipboard,
  MessageSquare,
  ChevronRight,
  ExternalLink,
  UserPlus,
  Upload,
  Trash2,
  Calendar,
  Settings,
  CheckSquare,
  Bell,
  Filter,
  Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Patient,
  CallLog,
  SmsConfigPublic,
  SolapiBalanceInfo,
  RevisitRecoveryReport,
  SmsSendLog,
  BarunDeskStatus,
  StoredPatientProfile,
} from '@/types/happycall';
import {
  annotateFamilyHouseholds,
  detectOkchartPatientExport,
  extractOkchartProfileFromRow,
  isBirthdayWithinDays,
  mapOkchartHeaders,
  mergeStoredPatientProfile,
  normalizePhoneDisplay,
  parseFlexibleDateISO,
} from '@/lib/okchartSchema';
import { DEFAULT_TEMPLATES, CARRYOVER_TEMPLATES, replaceTemplate } from '@/lib/happycallTemplates';
import { calcClientSmsBytes, buildChartMemoSnippet } from '@/lib/happycallSmsUtils';
import HappyCallProBar from '@/components/happycall/HappyCallProBar';
import SmsSettingsAndReportModal from '@/components/happycall/SmsSettingsAndReportModal';
import BatchSmsModal from '@/components/happycall/BatchSmsModal';
import BarunDeskModal from '@/components/happycall/BarunDeskModal';
import * as XLSX from 'xlsx';


export default function HappyCallDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();


  // State
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  
  // Calculation Mode & Holiday Settings State
  const [calculationMode, setCalculationMode] = useState<'business' | 'calendar'>('business');
  const [closedDays, setClosedDays] = useState<number[]>([0]); // 0: 일요일
  const [carryoverCount, setCarryoverCount] = useState(0);
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);

  // Modal & Log Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [callStatus, setCallStatus] = useState('성공');
  const [callMemo, setCallMemo] = useState('');
  const [isSavingLog, setIsSavingLog] = useState(false);

  // Script & Customization State
  const [selectedTreatment, setSelectedTreatment] = useState('부항');
  const [currentScript, setCurrentScript] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [aiCustomContext, setAiCustomContext] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Upload History Modal State
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [uploadHistory, setUploadHistory] = useState<{date: string, count: number}[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  // 놓침 방지 체크 및 필터 State (Top-level Hook declaration)
  const [stageFilters, setStageFilters] = useState<Record<string, 'all' | 'uncontacted' | 'contacted'>>({
    '4일차': 'all',
    '7일차': 'all',
    '8일 이상': 'all'
  });
  const [globalUncontactedOnly, setGlobalUncontactedOnly] = useState(false);

  // Batch Selection & Auto-Save State (실수 방지 및 일괄 완료용)
  const [selectedPatientIds, setSelectedPatientIds] = useState<string[]>([]);
  const [isBatchSubmitting, setIsBatchSubmitting] = useState(false);
  const hasRestoredChecksRef = React.useRef(false);

  // Pro Stage 1 State: Solapi SMS, Recovery Report, Barun Desk Folder Sync & Reservations
  const [smsConfig, setSmsConfig] = useState<SmsConfigPublic | null>(null);
  const [smsBalance, setSmsBalance] = useState<SolapiBalanceInfo | null>(null);
  const [smsReport, setSmsReport] = useState<RevisitRecoveryReport | null>(null);
  const [recentSmsLogs, setRecentSmsLogs] = useState<SmsSendLog[]>([]);
  const [canEditSmsConfig, setCanEditSmsConfig] = useState(false);
  const [deskStatus, setDeskStatus] = useState<BarunDeskStatus | null>(null);
  const [canManageDeskToken, setCanManageDeskToken] = useState(false);
  const [refreshingProData, setRefreshingProData] = useState(false);
  const [isSmsModalOpen, setIsSmsModalOpen] = useState(false);
  const [smsModalTab, setSmsModalTab] = useState<'settings' | 'report'>('settings');
  const [isBatchSmsModalOpen, setIsBatchSmsModalOpen] = useState(false);
  const [isDeskModalOpen, setIsDeskModalOpen] = useState(false);
  const [hideReserved, setHideReserved] = useState(true);
  const [singleSendMode, setSingleSendMode] = useState<'dry-run' | 'live'>('dry-run');
  const [isSendingSingleSms, setIsSendingSingleSms] = useState(false);

  const fetchProData = async () => {
    setRefreshingProData(true);
    try {
      const [smsRes, syncRes] = await Promise.all([
        fetch('/api/happycall/sms/config'),
        fetch('/api/happycall/sync'),
      ]);
      if (smsRes.ok) {
        const d = await smsRes.json();
        setSmsConfig(d.config || null);
        setSmsBalance(d.balance || null);
        setSmsReport(d.report || null);
        setRecentSmsLogs(d.recentLogs || []);
        setCanEditSmsConfig(Boolean(d.canEditConfig));
        if (d.config) {
          setSingleSendMode(d.config.dryRunDefault === false && d.config.configured ? 'live' : 'dry-run');
        }
      }
      if (syncRes.ok) {
        const s = await syncRes.json();
        setDeskStatus(s.status || null);
        setCanManageDeskToken(Boolean(s.canManageToken));
      }
    } catch {
      // Non-fatal
    } finally {
      setRefreshingProData(false);
    }
  };

  // 오늘 날짜 및 계정 기반 안전 저장소 키 (브라우저 종료시 복원용)
  const getTodayStorageKey = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const userKey = session?.user?.email ? session.user.email.replace(/[^a-zA-Z0-9]/g, '_') : 'default';
    return `happycall_checked_patients_${userKey}_${todayStr}`;
  };

  const fetchUploadHistory = async () => {
    setIsHistoryLoading(true);
    try {
      const res = await fetch('/api/happycall/history');
      if (!res.ok) throw new Error('업로드 내역을 불러오는데 실패했습니다.');
      const data = await res.json();
      setUploadHistory(data.history || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const handleDeleteHistory = async (date: string) => {
    if (!confirm(`${date} 내원 환자 데이터를 삭제하시겠습니까?`)) return;
    toast.loading("데이터 삭제 중...", { id: "delete-history" });
    try {
      const res = await fetch('/api/happycall/history', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date })
      });
      if (!res.ok) throw new Error("삭제 실패");
      toast.success(`${date} 데이터가 삭제되었습니다.`, { id: "delete-history" });
      fetchUploadHistory();
      fetchTargets();
    } catch (err: any) {
      toast.error(err.message, { id: "delete-history" });
    }
  };


  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;


    toast.loading("엑셀 데이터를 분석하여 업로드 중입니다...", { id: "upload" });
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

      let headerRow = -1;
      for (let i = 0; i < Math.min(jsonData.length, 10); i++) {
        const rowStr = (jsonData[i] || []).join('');
        if (rowStr.includes('이름') || rowStr.includes('환자명') || rowStr.includes('수진자명') || rowStr.includes('성명')) {
          headerRow = i;
          break;
        }
      }

      if (headerRow === -1) throw new Error("환자명/이름 컬럼을 찾을 수 없습니다.");

      const rawHeaderRow = jsonData[headerRow] || [];
      const headers = rawHeaderRow.map(h => String(h || '').replace(/\s+/g, ''));
      const okHeaderMap = mapOkchartHeaders(rawHeaderRow);
      const isOkchart = detectOkchartPatientExport(rawHeaderRow);

      const idxName =
        okHeaderMap.colIndex.name !== undefined
          ? okHeaderMap.colIndex.name
          : headers.findIndex(h => h.includes('이름') || h.includes('환자명') || h.includes('수진자명') || h.includes('성명') || h.includes('고객명'));
      const idxChart =
        okHeaderMap.colIndex.chartNo !== undefined
          ? okHeaderMap.colIndex.chartNo
          : headers.findIndex(h => h.includes('차트') || h.includes('챠트') || h.includes('등록번호') || h.includes('고객번호') || h.includes('환자번호'));
      const idxPhone =
        okHeaderMap.colIndex.phone !== undefined
          ? okHeaderMap.colIndex.phone
          : headers.findIndex(h => h.includes('연락처') || h.includes('휴대폰') || h.includes('전화번호') || h.includes('핸드폰'));
      const idxVisit =
        okHeaderMap.colIndex.lastVisit !== undefined
          ? okHeaderMap.colIndex.lastVisit
          : headers.findIndex(
              h =>
                !h.includes('등록') &&
                !h.includes('예약') &&
                !h.includes('생일') &&
                !h.includes('생년') &&
                (h.includes('최근내원') ||
                  h.includes('최종내원') ||
                  h.includes('최근방문') ||
                  h.includes('내원일') ||
                  h.includes('진료일') ||
                  h.includes('수진일') ||
                  h.includes('방문일') ||
                  h.includes('일자'))
            );

      if (idxName === -1 || idxChart === -1) throw new Error("이름과 차트번호(또는 고객번호) 컬럼은 필수입니다.");

      const parseDateStr = (val: any) => {
        if (!val) return null;
        if (typeof val === 'number') {
           const d = new Date((val - 25569) * 86400 * 1000);
           return d.toISOString().split('T')[0];
        }
        let s = String(val).trim();
        // 1. YYYY-MM-DD
        const m = s.match(/(202\d|203[0-5])[\.\-\/\s]+(\d{1,2})[\.\-\/\s]+(\d{1,2})/);
        if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
        
        // 2. YYYYMMDD
        if (/^(202\d|203[0-5])(\d{2})(\d{2})$/.test(s)) return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
        
        // 3. YYMMDD (e.g. 240512)
        const mShort = s.match(/^(24|25|26|27|28|29|30)(\d{2})(\d{2})$/);
        if (mShort) return `20${mShort[1]}-${mShort[2]}-${mShort[3]}`;

        // 4. MM-DD or MM월 DD일
        const mMD = s.match(/^(\d{1,2})월?[\.\-\/\s]*(\d{1,2})일?$/);
        if (mMD) {
          const y = new Date().getFullYear();
          return `${y}-${mMD[1].padStart(2, "0")}-${mMD[2].padStart(2, "0")}`;
        }

        // 5. Fallback Date parsing
        const d = new Date(s);
        if (!isNaN(d.getTime())) {
          if (d.getFullYear() < 2020) d.setFullYear(new Date().getFullYear());
          return d.toISOString().split('T')[0];
        }
        return null;
      };

      // Extract date from file name as fallback (e.g. "2024-05-12", "20240512", "240512", "7월 3일")
      let fallbackDateStr = new Date().toISOString().split('T')[0];
      const fnMatch = file.name.match(/(202\d|203[0-5])[\.\-\_]?(\d{2})[\.\-\_]?(\d{2})/);
      if (fnMatch) {
        fallbackDateStr = `${fnMatch[1]}-${fnMatch[2]}-${fnMatch[3]}`;
      } else {
        const fnMatchShort = file.name.match(/(24|25|26|27|28|29|30)[\.\-\_]?(\d{2})[\.\-\_]?(\d{2})/);
        if (fnMatchShort) {
          fallbackDateStr = `20${fnMatchShort[1]}-${fnMatchShort[2]}-${fnMatchShort[3]}`;
        } else {
          const monthDayMatch = file.name.match(/(\d{1,2})월[\s]*(\d{1,2})일/);
          if (monthDayMatch) {
            const y = new Date().getFullYear();
            const m = monthDayMatch[1].padStart(2, '0');
            const d = monthDayMatch[2].padStart(2, '0');
            fallbackDateStr = `${y}-${m}-${d}`;
          }
        }
      }

      const parsedPatients = [];
      const profileMap = new Map<string, StoredPatientProfile>();
      const detectedEmr = isOkchart ? '오케이차트 (OKChart)' : undefined;

      for (let i = headerRow + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || !row[idxName] || !row[idxChart]) continue;
        
        const chartNo = String(row[idxChart]).trim();
        const visitDateRaw = idxVisit !== -1 ? row[idxVisit] : null;
        let visitDate = parseFlexibleDateISO(visitDateRaw) || parseDateStr(visitDateRaw);
        if (!visitDate) visitDate = fallbackDateStr;

        parsedPatients.push({
          name: String(row[idxName]).trim(),
          chart_no: chartNo,
          phone: idxPhone !== -1 && row[idxPhone] ? normalizePhoneDisplay(row[idxPhone]) : "",
          last_visit_date: visitDate,
        });

        // 개인정보보호법(PIPA) 준수: 브라우저에서 민감정보(주민등록 앞자리·보험증번호·피보험자·이메일·상세주소)를
        // 아예 제외한 정제 프로필만 서버로 전송합니다.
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

      const parsedProfiles = Array.from(profileMap.values());
      annotateFamilyHouseholds(parsedPatients, parsedProfiles);

      const res = await fetch('/api/happycall/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientsData: parsedPatients, profiles: parsedProfiles })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "업로드 실패");
      }
      
      const resData = await res.json();
      const droppedCount = okHeaderMap.droppedPiiHeaders.length;
      if (isOkchart) {
        toast.success(
          `오케이차트 감지 · 환자 ${resData.count}명 / 프로필 ${resData.profilesMerged || parsedProfiles.length}건 병합 (민감정보 ${droppedCount}개 항목 자동 제외)`,
          { id: "upload", duration: 5000 }
        );
      } else if (resData.profilesMerged > 0) {
        toast.success(
          `${resData.count}명의 환자 데이터와 프로필 ${resData.profilesMerged}건이 반영되었습니다.`,
          { id: "upload", duration: 4000 }
        );
      } else {
        toast.success(`${resData.count}명의 환자 데이터가 업로드되었습니다.`, { id: "upload" });
      }
      fetchTargets();
      
    } catch (err: any) {
      toast.error(err.message, { id: "upload" });
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDeleteAll = async () => {
    if (!confirm("모든 해피콜 환자 데이터 및 상담 기록을 초기화하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) return;
    toast.loading("데이터 삭제 중...", { id: "delete" });
    try {
      const res = await fetch('/api/happycall/upload', { method: 'DELETE' });
      if (!res.ok) throw new Error("삭제 실패");
      toast.success("초기화 완료", { id: "delete" });
      fetchTargets();
    } catch (err: any) {
      toast.error(err.message, { id: "delete" });
    }
  };

  // Load Happy Call targets
  const fetchTargets = async (customMode = calculationMode, customClosed = closedDays, silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch(`/api/happycall/targets?mode=${customMode}&closed_days=${customClosed.join(',')}`);
      if (!res.ok) {
        throw new Error('데이터를 가져오는데 실패했습니다.');
      }
      const data = await res.json();
      setPatients(data.targets || []);
      setCarryoverCount(data.carryover_count || 0);
    } catch (err: any) {
      toast.error(err.message || '오류가 발생했습니다.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // 작업 중 브라우저가 예기치 않게 닫혔을 때 이전 체크박스 작업 내역 자동 복원
  useEffect(() => {
    if (!patients || patients.length === 0 || hasRestoredChecksRef.current) return;
    try {
      const storageKey = getTodayStorageKey();
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed: string[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // 아직 완료되지 않은 유효한 대상자만 필터링하여 복원
          const validIds = parsed.filter(id => {
            const p = patients.find(item => item.id === id);
            return p && !isContactedToday(p);
          });
          if (validIds.length > 0) {
            setSelectedPatientIds(validIds);
            toast.success(`💾 이전 작업 중 체크했던 ${validIds.length}명의 환자가 안전하게 자동 복구되었습니다!`, {
              id: 'autosave-restore',
              duration: 3500
            });
          }
        }
      }
    } catch (e) {}
    hasRestoredChecksRef.current = true;
  }, [patients]);

  const handleModeChange = (mode: 'business' | 'calendar') => {
    setCalculationMode(mode);
    try {
      localStorage.setItem('happycall_calc_mode', mode);
    } catch (e) {}
    fetchTargets(mode, closedDays);
  };

  const handleToggleClosedDay = (day: number) => {
    const updated = closedDays.includes(day)
      ? closedDays.filter(d => d !== day)
      : [...closedDays, day].sort((a, b) => a - b);
    setClosedDays(updated);
    try {
      localStorage.setItem('happycall_closed_days', JSON.stringify(updated));
    } catch (e) {}
    fetchTargets(calculationMode, updated);
  };

  useEffect(() => {
    if (status === 'authenticated') {
      let initialMode = calculationMode;
      let initialClosed = closedDays;
      try {
        const savedMode = localStorage.getItem('happycall_calc_mode') as 'business' | 'calendar' | null;
        if (savedMode && (savedMode === 'business' || savedMode === 'calendar')) {
          setCalculationMode(savedMode);
          initialMode = savedMode;
        }
        const savedClosed = localStorage.getItem('happycall_closed_days');
        if (savedClosed) {
          const parsed = JSON.parse(savedClosed);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setClosedDays(parsed);
            initialClosed = parsed;
          }
        }
      } catch (e) {}
      fetchTargets(initialMode, initialClosed);
      fetchUploadHistory();
      fetchProData();
    }
  }, [status]);

  // If session is loading
  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-[#031C13] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
      </main>
    );
  }

  // Redirect if unauthenticated
  if (status === 'unauthenticated') {
    router.replace('/');
    return null;
  }

  // Clinic & Staff details
  const clinicName = (session?.user as any)?.clinicName || '';
  const staffName = (session?.user as any)?.realName || session?.user?.name || '';
  const userRole = (session?.user as any)?.role || 'director';

  // Reserved patients count & Filter patients by search query + reservation exclusion
  const reservedExcludedCount = patients.filter(p => p.is_reserved).length;

  const filteredPatients = patients.filter(p => {
    if (hideReserved && p.is_reserved) return false;
    return (
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.chart_no.includes(searchQuery)
    );
  });

  const selectedPatientObjects = patients.filter(p => selectedPatientIds.includes(p.id));

  // Group patients into Kanban columns
  const columnData = {
    '4일차': filteredPatients.filter(p => p.target_stage === '4일차'),
    '7일차': filteredPatients.filter(p => p.target_stage === '7일차'),
    '8일 이상': filteredPatients.filter(p => p.target_stage === '8일 이상')
  };

  // 오늘 확인/통화 완료 여부 판별 (당일 골든타임 체크)
  const isContactedToday = (patient: Patient) => {
    if (!patient.latest_call?.call_date) return false;
    const callDate = new Date(patient.latest_call.call_date);
    const now = new Date();
    const isSameDay = (
      callDate.getFullYear() === now.getFullYear() &&
      callDate.getMonth() === now.getMonth() &&
      callDate.getDate() === now.getDate()
    );
    // 상태가 '성공' 또는 '확인완료' 또는 '통화예정' 등 유효 기록이면 완료로 간주
    return isSameDay && patient.latest_call.status !== '미확인';
  };

  // 1. 체크박스 개별 토글 (자동 저장 연동)
  const handleToggleSelectPatient = (e: React.MouseEvent, patientId: string) => {
    e.stopPropagation();
    setSelectedPatientIds(prev => {
      const next = prev.includes(patientId)
        ? prev.filter(id => id !== patientId)
        : [...prev, patientId];
      try {
        localStorage.setItem(getTodayStorageKey(), JSON.stringify(next));
      } catch (err) {}
      return next;
    });
  };

  // 2. 컬럼(단계)별 미확인 환자 전체 체크 토글
  const handleToggleSelectStage = (stage: '4일차' | '7일차' | '8일 이상') => {
    const stageUncontacted = columnData[stage].filter(p => !isContactedToday(p));
    const stageUncontactedIds = stageUncontacted.map(p => p.id);
    if (stageUncontactedIds.length === 0) {
      toast('해당 단계에 미확인 환자가 없습니다.', { icon: 'ℹ️' });
      return;
    }

    const allSelected = stageUncontactedIds.every(id => selectedPatientIds.includes(id));
    setSelectedPatientIds(prev => {
      let next: string[];
      if (allSelected) {
        next = prev.filter(id => !stageUncontactedIds.includes(id));
      } else {
        const set = new Set([...prev, ...stageUncontactedIds]);
        next = Array.from(set);
      }
      try {
        localStorage.setItem(getTodayStorageKey(), JSON.stringify(next));
      } catch (err) {}
      return next;
    });
  };

  // 3. 미확인 환자 전체 선택
  const handleSelectAllUncontacted = () => {
    const allUncontacted = filteredPatients.filter(p => !isContactedToday(p));
    const allIds = allUncontacted.map(p => p.id);
    if (allIds.length === 0) {
      toast('미확인 대상자가 없습니다.', { icon: 'ℹ️' });
      return;
    }
    setSelectedPatientIds(allIds);
    try {
      localStorage.setItem(getTodayStorageKey(), JSON.stringify(allIds));
    } catch (err) {}
    toast.success(`미확인 환자 ${allIds.length}명이 모두 선택되었습니다.`);
  };

  // 4. 선택 초기화
  const handleClearSelection = () => {
    setSelectedPatientIds([]);
    try {
      localStorage.removeItem(getTodayStorageKey());
    } catch (err) {}
    toast('선택이 모두 해제되었습니다.', { icon: '🧹' });
  };

  // 5. 단계 내 모든 미확인이 선택되었는지 여부
  const isStageAllSelected = (stage: '4일차' | '7일차' | '8일 이상') => {
    const stageUncontacted = columnData[stage].filter(p => !isContactedToday(p));
    if (stageUncontacted.length === 0) return false;
    return stageUncontacted.every(p => selectedPatientIds.includes(p.id));
  };

  // 6. 초고속(0초 Optimistic UI) 원클릭 빠른 확인 완료 / 취소 토글
  const handleQuickCheck = async (e: React.MouseEvent, patient: Patient) => {
    e.stopPropagation();
    const isDone = isContactedToday(patient);
    const newStatus = isDone ? '미확인' : '성공';
    const memoText = isDone ? '확인 취소 (재검토)' : `${patient.target_stage} 당일 골든타임 확인 완료`;

    // 0ms Optimistic UI 즉각 반응 (화면 딜레이 제거)
    const prevPatientCall = patient.latest_call;
    const nowIso = new Date().toISOString();
    const optimisticCall = isDone
      ? {
          id: `temp-${Date.now()}-${patient.id}`,
          patient_id: patient.id,
          user_email: '',
          call_type: '해피콜',
          status: '미확인',
          memo: memoText,
          created_by: staffName || '담당자',
          call_date: nowIso,
          created_at: nowIso
        }
      : {
          id: `temp-${Date.now()}-${patient.id}`,
          patient_id: patient.id,
          user_email: '',
          call_type: '해피콜',
          status: '성공',
          memo: memoText,
          created_by: staffName || '담당자',
          call_date: nowIso,
          created_at: nowIso
        };

    setPatients(prev => prev.map(p => {
      if (p.id === patient.id) {
        return {
          ...p,
          latest_call: optimisticCall,
          history: isDone ? p.history : [optimisticCall, ...(p.history || [])]
        };
      }
      return p;
    }));

    // 선택 목록에 있었다면 자동 제거 및 자동저장 갱신
    setSelectedPatientIds(prev => {
      const next = prev.filter(id => id !== patient.id);
      try {
        localStorage.setItem(getTodayStorageKey(), JSON.stringify(next));
      } catch (err) {}
      return next;
    });

    toast.success(
      isDone ? `${patient.name}님 확인 취소되었습니다.` : `⚡ ${patient.name}님 확인 완료!`, 
      { id: `quick-${patient.id}`, duration: 2000 }
    );

    // 백그라운드 서버 저장 (UI 깜빡임 없이 조용히 동기화)
    try {
      const res = await fetch('/api/happycall/targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patient.id,
          call_type: '해피콜',
          status: newStatus,
          memo: memoText
        })
      });

      if (!res.ok) throw new Error('서버 저장에 실패했습니다.');
      const data = await res.json();
      if (data.callLog) {
        setPatients(prev => prev.map(p => {
          if (p.id === patient.id) {
            return {
              ...p,
              latest_call: data.callLog
            };
          }
          return p;
        }));
      }
    } catch (err: any) {
      // 실패 시 원래 상태로 롤백
      setPatients(prev => prev.map(p => {
        if (p.id === patient.id) {
          return { ...p, latest_call: prevPatientCall };
        }
        return p;
      }));
      toast.error('저장에 실패하여 이전 상태로 되돌렸습니다.', { id: `quick-${patient.id}` });
    }
  };

  // 7. 선택 환자 일괄 완료 처리 (Optimistic + Batch DB Insert)
  const handleBatchComplete = async () => {
    if (selectedPatientIds.length === 0) return;
    const count = selectedPatientIds.length;
    const targetIds = [...selectedPatientIds];
    const targetIdsSet = new Set(targetIds);

    setIsBatchSubmitting(true);
    toast.loading(`${count}명의 환자를 일괄 완료 처리 중입니다...`, { id: 'batch-complete' });

    // 0ms Optimistic 즉시 상태 반영
    const nowIso = new Date().toISOString();
    const prevPatients = [...patients];

    setPatients(prev => prev.map(p => {
      if (targetIdsSet.has(p.id)) {
        const optimisticCall = {
          id: `temp-${Date.now()}-${p.id}`,
          patient_id: p.id,
          user_email: '',
          call_type: '해피콜',
          status: '성공',
          memo: `${p.target_stage} 당일 골든타임 일괄 확인 완료`,
          created_by: staffName || '담당자',
          call_date: nowIso,
          created_at: nowIso
        };
        return {
          ...p,
          latest_call: optimisticCall,
          history: [optimisticCall, ...(p.history || [])]
        };
      }
      return p;
    }));

    // 선택 상태 및 로컬 스토리지 즉시 클리어
    setSelectedPatientIds([]);
    try {
      localStorage.removeItem(getTodayStorageKey());
    } catch (err) {}

    // 서버 일괄 전송
    try {
      const res = await fetch('/api/happycall/targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_ids: targetIds,
          call_type: '해피콜',
          status: '성공',
          memo: '당일 골든타임 일괄 확인 완료'
        })
      });

      if (!res.ok) throw new Error('일괄 처리에 실패했습니다.');
      toast.success(`🎉 ${count}명의 환자가 성공적으로 일괄 완료되었습니다!`, { id: 'batch-complete' });
      // 백그라운드 데이터 조용히 동기화
      fetchTargets(calculationMode, closedDays, true);
    } catch (err: any) {
      // 오류 시 롤백
      setPatients(prevPatients);
      setSelectedPatientIds(targetIds);
      try {
        localStorage.setItem(getTodayStorageKey(), JSON.stringify(targetIds));
      } catch (e) {}
      toast.error(err.message || '일괄 처리 중 오류가 발생했습니다.', { id: 'batch-complete' });
    } finally {
      setIsBatchSubmitting(false);
    }
  };

  // 4일차/7일차별 확인 통계 및 놓침 방지 카운터
  const stageStats = {
    '4일차': {
      total: columnData['4일차'].length,
      contacted: columnData['4일차'].filter(isContactedToday).length,
      uncontacted: columnData['4일차'].filter(p => !isContactedToday(p)).length,
    },
    '7일차': {
      total: columnData['7일차'].length,
      contacted: columnData['7일차'].filter(isContactedToday).length,
      uncontacted: columnData['7일차'].filter(p => !isContactedToday(p)).length,
    },
    '8일 이상': {
      total: columnData['8일 이상'].length,
      contacted: columnData['8일 이상'].filter(isContactedToday).length,
      uncontacted: columnData['8일 이상'].filter(p => !isContactedToday(p)).length,
    }
  };

  const totalGoldenUncontacted = stageStats['4일차'].uncontacted + stageStats['7일차'].uncontacted;
  const totalGoldenPatients = stageStats['4일차'].total + stageStats['7일차'].total;
  const goldenProgressPercent = totalGoldenPatients > 0 
    ? Math.round(((totalGoldenPatients - totalGoldenUncontacted) / totalGoldenPatients) * 100) 
    : 100;

  // 필터가 적용된 컬럼 환자 목록 반환
  const getFilteredColumnPatients = (stage: '4일차' | '7일차' | '8일 이상') => {
    let list = columnData[stage];
    const filter = stageFilters[stage];

    if (globalUncontactedOnly || filter === 'uncontacted') {
      list = list.filter(p => !isContactedToday(p));
    } else if (filter === 'contacted') {
      list = list.filter(p => isContactedToday(p));
    }
    return list;
  };

  const handleAssignPatient = async (e: React.MouseEvent, patient: Patient) => {
    e.stopPropagation();
    try {
      const res = await fetch('/api/happycall/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_chart_no: patient.chart_no,
          patient_name: patient.name,
        })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || '담당 배정에 실패했습니다.');
      }

      toast.success('담당 환자로 성공적으로 배정되었습니다.');
      fetchTargets();
    } catch (err: any) {
      toast.error(err.message || '담당 배정 오류');
    }
  };

  // Open modal & initialize script
  const handleOpenModal = async (patient: Patient) => {
    // Audit Log & Fetch Real Details
    let realName = patient.name;
    let realPhone = patient.phone;

    try {
      const res = await fetch('/api/happycall/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: patient.id, chart_no: patient.chart_no, action: 'VIEW_DETAIL' })
      });
      if (!res.ok) throw new Error('조회 권한이 없거나 데이터가 없습니다.');
      const data = await res.json();
      realName = data.name;
      realPhone = data.phone;
    } catch (err: any) {
      toast.error(err.message || '환자 정보 조회 중 오류가 발생했습니다.');
      return; // Do not open if they can't access
    }

    const patientWithRealData = { ...patient, name: realName, phone: realPhone };
    setSelectedPatient(patientWithRealData);
    setSelectedTreatment('부항');
    setAiCustomContext('');
    
    const stage = (patient.target_stage && patient.target_stage !== '대기' ? patient.target_stage : '4일차') as '4일차' | '7일차' | '8일 이상';
    const templateSource = patient.is_carryover ? CARRYOVER_TEMPLATES : DEFAULT_TEMPLATES;
    const initialTemplate = templateSource[stage] || DEFAULT_TEMPLATES['4일차'];
    const scriptText = replaceTemplate(initialTemplate, {
      patientName: realName,
      clinicName: clinicName,
      staffName: staffName,
      treatmentItem: '부항',
      isCarryover: patient.is_carryover
    });
    
    setCurrentScript(scriptText);
    setCallStatus('성공');
    // 임시 저장된 상담 메모 자동 복원
    const savedDraft = typeof window !== 'undefined' ? localStorage.getItem(`happycall_draft_memo_${patient.id}`) : null;
    setCallMemo(savedDraft || '');
    setIsModalOpen(true);
  };

  // Update script when treatment button is clicked
  const handleTreatmentClick = (treatment: string) => {
    if (!selectedPatient) return;
    setSelectedTreatment(treatment);
    
    const stage = (selectedPatient.target_stage && selectedPatient.target_stage !== '대기' ? selectedPatient.target_stage : '4일차') as '4일차' | '7일차' | '8일 이상';
    const templateSource = selectedPatient.is_carryover ? CARRYOVER_TEMPLATES : DEFAULT_TEMPLATES;
    const initialTemplate = templateSource[stage] || DEFAULT_TEMPLATES['4일차'];
    const scriptText = replaceTemplate(initialTemplate, {
      patientName: selectedPatient.name, // Real name is already in selectedPatient
      clinicName: clinicName,
      staffName: staffName,
      treatmentItem: treatment,
      isCarryover: selectedPatient.is_carryover
    });
    
    setCurrentScript(scriptText);
  };

  // Call Gemini API to refine script
  const handleRefineScript = async () => {
    if (!currentScript) return;
    setIsRefining(true);
    try {
      const res = await fetch('/api/happycall/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: currentScript, context: aiCustomContext })
      });
      if (!res.ok) throw new Error('AI 다듬기에 실패했습니다.');
      const data = await res.json();
      setCurrentScript(data.refinedScript);
      setAiCustomContext(''); // Clear context after success
      toast.success('AI가 멘트를 다듬었습니다!');
    } catch (err: any) {
      toast.error(err.message || 'AI 멘트 다듬기 오류');
    } finally {
      setIsRefining(false);
    }
  };

  // Copy script to clipboard
  const handleCopyScript = () => {
    navigator.clipboard.writeText(currentScript);
    toast.success('대본이 클립보드에 복사되었습니다.');
  };

  // Send via Solapi API (Single Patient - Dry-run or Live)
  const handleSendSMS = async () => {
    if (!selectedPatient) return;
    const phone = selectedPatient.phone || '';
    if (!phone || phone.includes('*')) {
      toast.error('유효한 연락처가 없습니다.');
      return;
    }
    const resUrl = smsConfig?.reservationUrl ? `\n▶ 간편 예약: ${smsConfig.reservationUrl}` : '';
    const finalText = currentScript.includes('▶ 간편 예약:')
      ? currentScript.trim()
      : `${currentScript.trim()}${resUrl}`;
    const byteInfo = calcClientSmsBytes(finalText);

    if (singleSendMode === 'live') {
      if (
        !confirm(
          `[실제 솔라피 문자 발송]\n수신자: ${selectedPatient.name} (${phone})\n형식: ${byteInfo.msgType} (${byteInfo.bytes}B · 약 ${byteInfo.estimatedCostKrw}원)\n\n실제 환자 휴대폰으로 즉시 발송되며 해피콜 완료가 자동 기록됩니다. 진행하시겠습니까?`
        )
      ) {
        return;
      }
    }

    setIsSendingSingleSms(true);
    try {
      const res = await fetch('/api/happycall/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: singleSendMode,
          items: [
            {
              patient_id: selectedPatient.id,
              stage: selectedPatient.target_stage || '해피콜',
              text: finalText,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '문자 발송 실패');

      if (data.blockedCount > 0) {
        const reason = data.logs?.[0]?.error_msg || '안전장치에 의해 차단됨';
        toast.error(`발송 차단: ${reason}`);
      } else if (data.failedCount > 0) {
        const reason = data.logs?.[0]?.error_msg || '솔라피 발송 실패';
        toast.error(`발송 실패: ${reason}`);
      } else {
        // Auto-copy chart memo snippet for 1-second Ctrl+V into OKChart/Hanisarang
        const chartMemo = buildChartMemoSnippet({
          stage: selectedPatient.target_stage,
          actionLabel: singleSendMode === 'live' ? `문자발송(${byteInfo.msgType})` : '문자테스트',
          memo: callMemo || '안부 안내',
        });
        try {
          navigator.clipboard.writeText(chartMemo);
        } catch {}

        toast.success(
          singleSendMode === 'live'
            ? `✅ ${selectedPatient.name}님 문자 발송 완료! (차트 메모 자동 복사됨 Ctrl+V)`
            : `🧪 무과금 테스트 발송 완료! (과금 0원 · 차트 메모 복사됨)`
        );
        fetchProData();
        if (singleSendMode === 'live') {
          fetchTargets(calculationMode, closedDays, true);
        }
      }
    } catch (err: any) {
      toast.error(err.message || '문자 발송 오류');
    } finally {
      setIsSendingSingleSms(false);
    }
  };

  // Fallback: open device native sms app (for mobile users)
  const handleOpenDeviceSMS = () => {
    if (!selectedPatient) return;
    const phone = selectedPatient.phone || '';
    if (!phone || phone.includes('*')) {
      toast.error('유효한 연락처가 없습니다.');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const smsUrl = `sms:${cleanPhone}?body=${encodeURIComponent(currentScript)}`;
    window.open(smsUrl, '_blank');
  };

  // 1-Second Chart Memo Auto-Copy (for OKChart / Hanisarang Ctrl+V)
  const handleCopySingleChartMemo = () => {
    if (!selectedPatient) return;
    const snippet = buildChartMemoSnippet({
      stage: selectedPatient.target_stage,
      actionLabel: `${callStatus}`,
      memo: callMemo || '해피콜 안내',
    });
    navigator.clipboard.writeText(snippet);
    toast.success(`차트 메모 복사됨: ${snippet}`);
  };

  // Submit Call Log
  const handleSaveCallLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;

    setIsSavingLog(true);
    try {
      const res = await fetch('/api/happycall/targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },

        body: JSON.stringify({
          patient_id: selectedPatient.id,
          call_type: selectedPatient.target_stage,
          status: callStatus,

          memo: callMemo
        })
      });

      if (!res.ok) {
        throw new Error('통화 기록 저장에 실패했습니다.');
      }

      toast.success('통화 기록이 저장되었습니다.');
      try {
        localStorage.removeItem(`happycall_draft_memo_${selectedPatient.id}`);
      } catch (e) {}
      setIsModalOpen(false);
      fetchTargets(calculationMode, closedDays, true); // 깜빡임 없이 조용한 리스트 갱신
    } catch (err: any) {
      toast.error(err.message || '통화 기록 저장 중 오류');
    } finally {
      setIsSavingLog(false);
    }
  };

  // Helper styles for Kanban headers & badges
  const getStageHeaderStyles = (stage: string) => {
    switch (stage) {
      case '4일차': return 'from-emerald-600/20 to-emerald-500/5 border-emerald-500/20 text-emerald-400';
      case '7일차': return 'from-rose-600/20 to-rose-500/5 border-rose-500/20 text-rose-400';
      case '8일 이상': return 'from-purple-600/20 to-purple-500/5 border-purple-500/20 text-purple-400';
      default: return 'from-slate-600/20 to-slate-500/5 border-slate-500/20 text-slate-400';
    }
  };

  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case '성공': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case '부재중': return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case '통화예정': return 'bg-emerald-600/10 text-amber-400 border-emerald-600/20';
      case '거부': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#031C13] text-white p-6 md:p-8 pt-24 md:pt-28 selection:bg-emerald-600/30 overflow-y-auto">
        <div className="max-w-7xl mx-auto space-y-8 pb-10">
          
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-amber-400 text-xs font-black tracking-widest uppercase mb-1">
                <Clock size={14} className="animate-pulse" />
                Happy Call System (Security Audited)
              </div>
              <h1 className="text-3xl md:text-4xl font-black tracking-tight flex flex-col md:flex-row md:items-center gap-3">
                재내원 해피콜 관리
                {uploadHistory.length > 0 && (
                  <span className="text-sm font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full whitespace-nowrap self-start md:self-auto flex items-center gap-1.5">
                    <Sparkles size={14} /> 최신 데이터: {uploadHistory[0].date}
                  </span>
                )}
              </h1>
              <p className="text-slate-400 text-sm mt-2">
                {userRole === 'staff' 
                  ? `${clinicName} - ${staffName}님 담당 환자 리스트입니다. (민감정보 보호중)` 
                  : `마지막 방문 이후 경과일에 따라 분류된 스마트 미내원 환자 목록입니다. (${clinicName})`}
              </p>
            </div>

            {/* Action Row */}
            <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
              <div className="relative w-full md:w-64">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50" size={16} />
                <input
                  type="text"
                  placeholder="환자명 또는 차트번호 검색..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-[#083021] border border-white/10 rounded-2xl text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500 transition-all"
                />
              </div>
              
              <div className="flex items-center gap-2 w-full md:w-auto">
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx, .xls, .csv" className="hidden" />
                <button
                  onClick={() => {
                    setIsHistoryModalOpen(true);
                    fetchUploadHistory();
                  }}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-white/10 text-white px-4 py-3 rounded-2xl text-xs font-bold transition-all"
                >
                  <History size={14} /> 내역 관리
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-[#0B3A28] hover:bg-[#0F4C35] border border-white/10 text-white px-4 py-3 rounded-2xl text-xs font-bold transition-all"
                >
                  <Upload size={14} /> 엑셀 업로드
                </button>
                <button
                  onClick={handleDeleteAll}
                  className="p-3 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 rounded-2xl transition-all"
                  title="초기화"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Stage 1 Pro Status Bar: Solapi Balance, Barun Desk Auto-Sync, Recovery Revenue */}
          <HappyCallProBar
            smsConfig={smsConfig}
            balance={smsBalance}
            report={smsReport}
            deskStatus={deskStatus}
            reservedExcludedCount={reservedExcludedCount}
            hideReserved={hideReserved}
            onToggleHideReserved={() => setHideReserved(prev => !prev)}
            onRefreshProData={() => {
              fetchProData();
              fetchTargets(calculationMode, closedDays, true);
            }}
            refreshing={refreshingProData}
            onOpenSmsModal={(tab) => {
              setSmsModalTab(tab);
              setIsSmsModalOpen(true);
            }}
            onOpenDeskModal={() => setIsDeskModalOpen(true)}
          />

          {/* Smart Re-visit Calendar & Business-Day Controls */}
          <div className="bg-[#083021]/80 border border-white/10 rounded-3xl p-5 mb-8 backdrop-blur-md shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full md:w-auto">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                <Calendar size={16} className="text-emerald-400" />
                <span>누락 방지 기준:</span>
              </div>
              <div className="flex items-center bg-[#031C13] p-1 rounded-2xl border border-white/10">
                <button
                  type="button"
                  onClick={() => handleModeChange('business')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    calculationMode === 'business'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="공휴일/휴진일을 건너뛰고 실제 진료한 날수만 누적 계산합니다"
                >
                  <span>📅 실제 진료일 기준</span>
                  <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded-full font-black">추천</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('calendar')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    calculationMode === 'calendar'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="달력 날짜를 세되 주말/연휴 동안 골든타임이 지난 환자를 오늘로 자동 이월합니다"
                >
                  <span>🗓️ 달력 일수 + 연휴 자동이월</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 w-full md:w-auto">
              {carryoverCount > 0 && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-xl text-xs font-bold animate-pulse">
                  <span>⚡</span>
                  <span>연휴·주말 누락 방지 이월 <strong>{carryoverCount}명</strong></span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setIsHolidayModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0B3A28] hover:bg-[#0F4C35] border border-white/10 hover:border-emerald-500/40 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all"
              >
                <Settings size={14} className="text-emerald-400" />
                <span>휴진 요일 설정</span>
                <span className="text-[10px] bg-black/40 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                  {closedDays.map(d => ['일','월','화','수','목','금','토'][d]).join(',')}
                </span>
              </button>
            </div>
          </div>

          {/* Golden Time Never-Miss Alert Monitor */}
          <div className="bg-gradient-to-r from-[#0C3B29] via-[#083021] to-[#041D14] border border-amber-500/30 rounded-3xl p-5 mb-8 shadow-2xl relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="flex h-3 w-3 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                  </span>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    골든타임(4일차·7일차) 놓침 방지 체크 모니터
                    <span className="text-xs font-bold text-amber-300 bg-amber-500/20 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                      실시간 확인율 {goldenProgressPercent}%
                    </span>
                  </h3>
                </div>
                <p className="text-xs text-slate-300">
                  {totalGoldenUncontacted > 0 ? (
                    <span>
                      오늘 반드시 연락해야 할 골든타임 환자가 총 <strong className="text-amber-400 text-sm">{totalGoldenUncontacted}명</strong> 남아있습니다. 리스트별로 체크하여 1명도 놓치지 마세요!
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-bold">
                      🎉 오늘 4일차 및 7일차 골든타임 환자 확인이 100% 완료되었습니다!
                    </span>
                  )}
                </p>
              </div>

              {/* Stage Quick Counters & Global Filter Toggle */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-[#031C13]/80 border border-white/10 rounded-2xl px-4 py-2 flex items-center gap-3">
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 font-bold">4일차(주의)</div>
                    <div className="text-sm font-black text-white">
                      {stageStats['4일차'].contacted}/{stageStats['4일차'].total}
                      <span className="text-xs text-amber-400 ml-1">({stageStats['4일차'].uncontacted} 남음)</span>
                    </div>
                  </div>
                  <div className="w-[1px] h-7 bg-white/10"></div>
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 font-bold">7일차(집중)</div>
                    <div className="text-sm font-black text-white">
                      {stageStats['7일차'].contacted}/{stageStats['7일차'].total}
                      <span className="text-xs text-rose-400 ml-1">({stageStats['7일차'].uncontacted} 남음)</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setGlobalUncontactedOnly(!globalUncontactedOnly)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shadow-lg ${
                    globalUncontactedOnly
                      ? 'bg-amber-400 text-slate-950 shadow-amber-400/30 scale-105 ring-2 ring-amber-300'
                      : 'bg-emerald-600/30 hover:bg-emerald-600/50 text-white border border-emerald-500/40'
                  }`}
                >
                  <Bell size={14} className={globalUncontactedOnly ? 'animate-bounce' : ''} />
                  <span>{globalUncontactedOnly ? '전체 환자 보기로 전환' : `🚨 미확인 환자만 모아보기 (${totalGoldenUncontacted}명)`}</span>
                </button>

                <button
                  type="button"
                  onClick={selectedPatientIds.length > 0 ? handleClearSelection : handleSelectAllUncontacted}
                  disabled={totalGoldenUncontacted === 0 && selectedPatientIds.length === 0}
                  className="px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shadow-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 disabled:opacity-30 disabled:pointer-events-none active:scale-95"
                >
                  <CheckSquare size={14} />
                  <span>
                    {selectedPatientIds.length > 0
                      ? `선택 해제 (${selectedPatientIds.length}명)`
                      : `미확인 전체 체크 (${totalGoldenUncontacted}명)`}
                  </span>
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-black/40 h-2 rounded-full overflow-hidden mt-4 border border-white/5">
              <div 
                className="bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${goldenProgressPercent}%` }}
              ></div>
            </div>
          </div>

          {/* Kanban Board */}
          {loading ? (
            <div className="flex justify-center items-center py-20">
              <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              
              {/* Column Generation */}
              {(['4일차', '7일차', '8일 이상'] as const).map(stage => {
                const columnPatients = getFilteredColumnPatients(stage);
                const stats = stageStats[stage];
                return (
                  <div key={stage} className="bg-[#083021]/60 border border-white/5 rounded-3xl overflow-hidden flex flex-col min-h-[500px]">
                    
                    {/* Column Header */}
                    <div className={`p-5 border-b border-white/10 bg-gradient-to-br ${getStageHeaderStyles(stage)} flex flex-col gap-3`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-current"></span>
                          <h2 className="font-black tracking-tight">{stage === '4일차' ? '주의 (4일차)' : stage === '7일차' ? '집중 (7일차)' : '심각 (8일 이상)'}</h2>
                        </div>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/10">
                          완료 {stats.contacted} / 전체 {stats.total}명
                        </span>
                      </div>

                      {/* Column Filter Tabs */}
                      <div className="flex items-center gap-1.5 bg-black/30 p-1 rounded-xl border border-white/5">
                        <button
                          type="button"
                          onClick={() => setStageFilters(prev => ({ ...prev, [stage]: 'all' }))}
                          className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition-all ${
                            stageFilters[stage] === 'all' && !globalUncontactedOnly
                              ? 'bg-white/20 text-white shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          전체 ({stats.total})
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageFilters(prev => ({ ...prev, [stage]: 'uncontacted' }))}
                          className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${
                            stageFilters[stage] === 'uncontacted' || globalUncontactedOnly
                              ? 'bg-amber-500 text-slate-950 font-black shadow'
                              : 'text-amber-300/80 hover:text-amber-300'
                          }`}
                        >
                          <span>⚠️ 미확인</span>
                          <span className="text-[10px] bg-black/20 px-1 rounded-full font-mono">{stats.uncontacted}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageFilters(prev => ({ ...prev, [stage]: 'contacted' }))}
                          className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition-all ${
                            stageFilters[stage] === 'contacted' && !globalUncontactedOnly
                              ? 'bg-emerald-600 text-white shadow'
                              : 'text-emerald-400/80 hover:text-emerald-300'
                          }`}
                        >
                          ✓ 완료 ({stats.contacted})
                        </button>
                      </div>

                      {/* Column Level Batch Select Button */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleSelectStage(stage)}
                          disabled={stats.uncontacted === 0}
                          className="text-[11px] font-bold text-slate-300 hover:text-amber-300 disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1.5 transition-colors"
                        >
                          <CheckSquare size={13} className={isStageAllSelected(stage) ? 'text-amber-400' : 'text-slate-400'} />
                          <span>{isStageAllSelected(stage) ? `${stage} 전체 체크 해제` : `${stage} 미확인(${stats.uncontacted}) 전체 체크`}</span>
                        </button>
                        {columnPatients.filter((p: any) => selectedPatientIds.includes(p.id)).length > 0 && (
                          <span className="text-[10px] font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-2 py-0.5 rounded-full">
                            {columnPatients.filter((p: any) => selectedPatientIds.includes(p.id)).length}명 선택됨
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Patients Cards List */}
                    <div className="p-4 space-y-4 overflow-y-auto max-h-[650px] custom-scrollbar flex-1">
                      {columnPatients.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-white/70 text-center space-y-2">
                          <CheckCircle2 size={36} className="opacity-40" />
                          <p className="text-sm font-semibold">
                            {stageFilters[stage] === 'uncontacted' || globalUncontactedOnly
                              ? '미확인 대상자가 없습니다! (모두 완료됨)'
                              : '대상자가 없습니다'}
                          </p>
                        </div>
                      ) : (
                        columnPatients.map((patient: any) => {
                          const isDone = isContactedToday(patient);
                          const isSelected = selectedPatientIds.includes(patient.id);
                          return (
                            <div 
                              key={patient.id} 
                              className={`border rounded-2xl p-5 transition-all duration-200 group cursor-pointer ${
                                isSelected
                                  ? 'bg-[#12422E] border-amber-400 shadow-xl ring-2 ring-amber-400/50'
                                  : isDone 
                                    ? 'bg-[#0B3A28]/80 border-emerald-500/30 hover:border-emerald-500/60' 
                                    : 'bg-[#0E3826] border-amber-500/40 hover:border-amber-400 shadow-lg shadow-black/40'
                              }`}
                              onClick={() => {
                                handleOpenModal(patient);
                              }}
                            >
                              {/* Top Quick-Check / Selection Status Row */}
                              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/5">
                                {isDone ? (
                                  <div className="flex items-center justify-between w-full">
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full">
                                      <CheckCircle2 size={12} className="text-emerald-400" /> 오늘 확인 완료
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => handleQuickCheck(e, patient)}
                                      className="text-[11px] text-slate-400 hover:text-rose-300 underline"
                                      title="확인 취소"
                                    >
                                      취소
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between w-full gap-2">
                                    {/* 체크박스 선택 (일괄 완료용) */}
                                    <button
                                      type="button"
                                      onClick={(e) => handleToggleSelectPatient(e, patient.id)}
                                      className={`inline-flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl border transition-all active:scale-95 ${
                                        isSelected
                                          ? 'bg-amber-400/20 border-amber-400 text-amber-300 shadow-md ring-1 ring-amber-400/40'
                                          : 'bg-black/30 border-white/10 text-slate-300 hover:border-amber-400/60 hover:text-white hover:bg-white/5'
                                      }`}
                                      title={isSelected ? "일괄 완료 체크 해제" : "일괄 완료 대상으로 체크"}
                                    >
                                      <span className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-black transition-all ${
                                        isSelected
                                          ? 'bg-amber-400 text-slate-950 shadow'
                                          : 'border border-white/30 bg-black/40'
                                      }`}>
                                        {isSelected && '✓'}
                                      </span>
                                      <span>{isSelected ? '선택됨 (일괄 대기)' : '완료 체크'}</span>
                                    </button>

                                    {/* 1초 빠른 즉시 완료 버튼 */}
                                    <button
                                      type="button"
                                      onClick={(e) => handleQuickCheck(e, patient)}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-amber-300 px-2 py-1 rounded-lg hover:bg-white/5 transition-all"
                                      title="체크하지 않고 즉시 1초 바로 완료"
                                    >
                                      <span>즉시완료</span>
                                      <Check size={12} />
                                    </button>
                                  </div>
                                )}
                              </div>

                              <div className="flex justify-between items-start mb-3">
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="font-bold text-lg text-white group-hover:text-amber-400 transition-colors flex items-center gap-2">
                                      {patient.name}
                                      <span className="text-xs font-medium text-white/50">#{patient.chart_no}</span>
                                    </h3>
                                    {patient.is_carryover && (
                                      <span className="text-[10px] font-black px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full animate-pulse flex items-center gap-1">
                                        ⚡ {patient.badge_label || '연휴 이월'}
                                      </span>
                                    )}
                                    {patient.is_reserved && (
                                      <span className="text-[10px] font-black px-2 py-0.5 bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 rounded-full">
                                        📅 예약됨 ({patient.reserved_date})
                                      </span>
                                    )}
                                    {patient.profile?.vip && (
                                      <span className="text-[10px] font-black px-2 py-0.5 bg-amber-400/20 text-amber-200 border border-amber-300/40 rounded-full">
                                        👑 {patient.profile.vip}
                                      </span>
                                    )}
                                    {patient.profile?.is_first_visit_only && (
                                      <span className="text-[10px] font-black px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-full">
                                        🌱 초진
                                      </span>
                                    )}
                                    {patient.profile?.loyalty_tier &&
                                      patient.profile.loyalty_tier !== '신규초진' &&
                                      patient.profile.loyalty_tier !== '재진' && (
                                        <span className="text-[10px] font-black px-2 py-0.5 bg-violet-500/20 text-violet-200 border border-violet-400/35 rounded-full">
                                          💎 {patient.profile.loyalty_tier}
                                        </span>
                                      )}
                                    {patient.profile?.is_family_household && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 bg-sky-500/20 text-sky-200 border border-sky-400/30 rounded-full">
                                        👨‍👩‍👧 가족세대
                                      </span>
                                    )}
                                    {isBirthdayWithinDays(patient.profile?.birthday_md, 14) && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 bg-pink-500/20 text-pink-200 border border-pink-400/35 rounded-full">
                                        🎂 생일 {patient.profile?.birthday_md}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                                    <span>최근 방문: {patient.last_visit_date}</span>
                                    {patient.profile?.doctor && (
                                      <span className="text-slate-300/90">· 담당: {patient.profile.doctor}</span>
                                    )}
                                    {(patient as any).original_name_masked && (
                                      <span className="bg-emerald-900 text-[9px] px-1.5 py-0.5 rounded text-slate-400">보호됨</span>
                                    )}
                                  </p>
                                  {(patient.profile?.planned_treatment || patient.profile?.active_treatment) && (
                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                      {patient.profile?.planned_treatment && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-200 border border-rose-400/30">
                                          📌 예정: {patient.profile.planned_treatment}
                                        </span>
                                      )}
                                      {patient.profile?.active_treatment && (
                                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-200 border border-teal-400/25">
                                          🩺 진행: {patient.profile.active_treatment}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                                <div className="flex flex-col items-end">
                                  <span className="text-xs font-black px-3 py-1 bg-white/5 border border-white/10 rounded-full text-slate-300">
                                    {calculationMode === 'business'
                                      ? `진료 ${patient.business_days ?? patient.days_passed}일차`
                                      : `${patient.calendar_days ?? patient.days_passed}일째`}
                                  </span>
                                  {calculationMode === 'business' && patient.calendar_days && patient.calendar_days !== (patient.business_days ?? patient.days_passed) && (
                                    <span className="text-[10px] text-slate-400 mt-0.5">
                                      (달력 {patient.calendar_days}일 경과)
                                    </span>
                                  )}
                                  {patient.carryover_reason && (
                                    <span className="text-[10px] text-amber-400/90 mt-0.5 font-medium text-right max-w-[150px] leading-tight">
                                      {patient.carryover_reason}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Latest Call Log Preview */}
                              {patient.latest_call ? (
                                <div className="mt-4 pt-3 border-t border-white/5 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className={`text-[10px] font-bold px-2 py-0.5 border rounded-full ${getStatusBadgeStyle(patient.latest_call.status)}`}>
                                      {patient.latest_call.status}
                                    </span>
                                    <span className="text-[10px] text-white/50">
                                      {new Date(patient.latest_call.call_date).toLocaleDateString()}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-400 line-clamp-1 italic">
                                    "{patient.latest_call.memo || '메모 없음'}"
                                  </p>
                                </div>
                              ) : (
                                <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                                  <p className="text-xs text-white/70 italic">최근 통화 이력이 없습니다.</p>
                                  {!patient.is_unassigned && userRole !== 'staff' && (
                                    <span className="text-[10px] text-white/50 font-bold bg-white/5 px-2 py-0.5 rounded">
                                      담당: {patient.assigned_to || '지정 안됨'}
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="mt-4 flex justify-end">
                                <button 
                                  className="flex items-center gap-1 text-xs text-amber-400 font-bold group-hover:underline"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenModal(patient);
                                  }}
                                >
                                  통화 기록 & 상세 열람
                                  <ChevronRight size={14} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                  </div>
                );
              })}

            </div>
          )}

        </div>
      </div>

      {/* Floating Batch Action Bar (체크박스 선택 환자 일괄 완료 바) */}
      {selectedPatientIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[94%] max-w-4xl bg-[#031C13]/95 border-2 border-amber-400/60 rounded-3xl p-4 shadow-2xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-4 animate-in slide-in-from-bottom duration-300 ring-4 ring-black/50">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-400/20 shrink-0">
              <CheckSquare size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-black text-white">
                  총 <span className="text-amber-400 font-extrabold text-lg">{selectedPatientIds.length}명</span> 선택됨
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  자동 저장 보존 중
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                작업 중 창이 꺼지거나 새로고침되어도 체크 목록이 안전하게 유지됩니다.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClearSelection}
              className="px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 transition-all active:scale-95"
            >
              선택 취소
            </button>
            <button
              type="button"
              onClick={handleSelectAllUncontacted}
              className="px-4 py-2.5 text-xs font-bold text-amber-300 hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-2xl transition-all active:scale-95"
            >
              전체 미확인 선택
            </button>
            <button
              type="button"
              onClick={() => setIsBatchSmsModalOpen(true)}
              className="px-5 py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-emerald-500/30 active:scale-95 transition-all flex items-center gap-2"
            >
              <Send size={16} className="stroke-[2.5]" />
              <span>선택 {selectedPatientIds.length}명 일괄 문자</span>
            </button>
            <button
              type="button"
              onClick={handleBatchComplete}
              disabled={isBatchSubmitting}
              className="px-6 py-3 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-amber-500/30 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Check size={18} className="stroke-[3]" />
              <span>{isBatchSubmitting ? '일괄 완료 처리 중...' : `선택한 ${selectedPatientIds.length}명 일괄 완료하기`}</span>
            </button>
          </div>
        </div>
      )}

      {/* Detail & Action Modal */}
      {isModalOpen && selectedPatient && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-[#083021] border border-white/10 w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#0B3A28]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-600/10 border border-emerald-600/20 text-amber-400 rounded-2xl flex items-center justify-center shrink-0">
                  <User size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black flex items-center gap-2 text-white">
                    {selectedPatient.name} 환자 정보
                    <span className="text-xs text-white/50 font-medium">차트번호: {selectedPatient.chart_no}</span>
                    <span className="ml-2 text-[10px] bg-red-500/20 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full font-bold animate-pulse">조회 기록됨</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    연락처: {selectedPatient.phone || '등록 안 됨'} | 마지막 방문: {selectedPatient.last_visit_date} ({selectedPatient.days_passed}일 경과)
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 custom-scrollbar bg-[#031C13]/50">
              {/* Carryover Alert Banner */}
              {selectedPatient.is_carryover && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold text-sm shrink-0">⚡</span>
                    <div>
                      <h4 className="text-xs font-bold text-amber-300 flex items-center gap-2">
                        연휴·휴진일 자동 이월 환자
                        <span className="text-[10px] font-black px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded-md border border-amber-500/30">
                          {selectedPatient.badge_label || '연휴 이월'}
                        </span>
                      </h4>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        {selectedPatient.carryover_reason || '연휴/휴진 기간 동안 경과일이 지나 누락될 수 있던 환자를 출근 첫날 골든타임으로 자동 이월했습니다.'}
                        {' '}(연휴 안부 맞춤 멘트가 자동 적용되었습니다.)
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* OKChart Enriched Patient Profile Context Strip (PIPA-minimized) */}
              {selectedPatient.profile && (
                selectedPatient.profile.vip ||
                selectedPatient.profile.doctor ||
                selectedPatient.profile.planned_treatment ||
                selectedPatient.profile.active_treatment ||
                selectedPatient.profile.visit_route ||
                selectedPatient.profile.district ||
                selectedPatient.profile.gender ||
                selectedPatient.profile.age ||
                selectedPatient.profile.birthday_md ||
                selectedPatient.profile.registered_date
              ) && (
                <div className="bg-emerald-950/60 border border-emerald-500/20 rounded-2xl p-3.5 shrink-0 flex flex-wrap items-center gap-2 text-[11px]">
                  {selectedPatient.profile.vip && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40 font-bold">
                      👑 {selectedPatient.profile.vip}
                    </span>
                  )}
                  {selectedPatient.profile.is_first_visit_only && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold">
                      🌱 초진 환자
                    </span>
                  )}
                  {selectedPatient.profile.doctor && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-200">
                      담당: <strong className="text-white">{selectedPatient.profile.doctor}</strong>
                    </span>
                  )}
                  {(selectedPatient.profile.gender || selectedPatient.profile.age) && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-200">
                      {[selectedPatient.profile.gender, selectedPatient.profile.age ? `${selectedPatient.profile.age}세` : ''].filter(Boolean).join(' · ')}
                    </span>
                  )}
                  {selectedPatient.profile.insurance_type && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-200">
                      {selectedPatient.profile.insurance_type}
                    </span>
                  )}
                  {selectedPatient.profile.visit_route && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-200">
                      유입: <strong className="text-white">{selectedPatient.profile.visit_route}</strong>
                    </span>
                  )}
                  {selectedPatient.profile.district && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-300">
                      지역: {selectedPatient.profile.district}
                    </span>
                  )}
                  {selectedPatient.profile.birthday_md && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-300">
                      생일: {selectedPatient.profile.birthday_md}
                    </span>
                  )}
                  {selectedPatient.profile.registered_date && (
                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-slate-300">
                      등록일: {selectedPatient.profile.registered_date}
                    </span>
                  )}
                  {selectedPatient.profile.active_treatment && (
                    <span className="px-2 py-0.5 rounded-lg bg-teal-500/15 text-teal-200 border border-teal-400/25 font-semibold">
                      🩺 진행치료: {selectedPatient.profile.active_treatment}
                    </span>
                  )}
                  {selectedPatient.profile.planned_treatment && (
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-200 border border-rose-400/30 font-semibold">
                      📌 예정치료: {selectedPatient.profile.planned_treatment}
                    </span>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Column: Call Logging & History */}
              <div className="space-y-6">
                
                {/* 1. Log Call Form */}
                <div className="bg-[#083021] border border-white/5 rounded-3xl p-6 space-y-4 shadow-xl">
                  <h3 className="font-bold text-base flex items-center gap-2 border-b border-white/5 pb-2 text-amber-400">
                    <CheckCircle2 size={18} />
                    통화 결과 입력
                  </h3>

                  <form onSubmit={handleSaveCallLog} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-400">통화 결과 상태</label>
                      <div className="grid grid-cols-4 gap-2">
                        {['성공', '부재중', '통화예정', '거부'].map(statusOption => (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={() => setCallStatus(statusOption)}
                            className={`py-2 px-1 text-xs font-bold rounded-xl border transition-all ${
                              callStatus === statusOption 
                                ? 'bg-emerald-700 border-emerald-600 text-white shadow-lg shadow-emerald-500/20' 
                                : 'bg-[#0B3A28] border-white/5 text-slate-400 hover:bg-white/5'
                            }`}
                          >
                            {statusOption}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-400">통화 상담 메모</label>
                      <textarea
                        rows={3}
                        placeholder="통화 상세 내용이나 상담 결과 메모를 작성하세요... (자동 저장 지원)"
                        value={callMemo}
                        onChange={e => {
                          const val = e.target.value;
                          setCallMemo(val);
                          if (selectedPatient) {
                            try {
                              localStorage.setItem(`happycall_draft_memo_${selectedPatient.id}`, val);
                            } catch (err) {}
                          }
                        }}
                        className="w-full bg-[#0B3A28] border border-white/5 rounded-2xl p-4 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500 text-white placeholder-slate-600"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="submit"
                        disabled={isSavingLog}
                        className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-600/20 transition-all active:scale-[0.98]"
                      >
                        {isSavingLog ? '저장 중...' : '통화 기록 저장'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCopySingleChartMemo}
                        className="w-full py-3.5 bg-[#0B3A28] hover:bg-[#115038] border border-amber-400/30 text-amber-300 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
                        title="오케이차트·한의사랑 메모칸에 Ctrl+V로 1초 붙여넣기"
                      >
                        <Copy size={14} /> 1초 차트 메모 복사
                      </button>
                    </div>
                  </form>
                </div>

                {/* 2. Call History Logs */}
                <div className="bg-[#083021] border border-white/5 rounded-3xl p-6 space-y-4 shadow-xl">
                  <h3 className="font-bold text-base flex items-center gap-2 border-b border-white/5 pb-2 text-amber-400">
                    <History size={18} />
                    최근 상담 이력
                  </h3>

                  <div className="space-y-3 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                    {!selectedPatient.history || selectedPatient.history.length === 0 ? (
                      <p className="text-xs text-white/50 text-center py-6">과거 통화 이력이 존재하지 않습니다.</p>
                    ) : (
                      selectedPatient.history.map((log: CallLog) => (
                        <div key={log.id} className="bg-[#0B3A28] border border-white/5 p-4 rounded-2xl space-y-1.5">
                          <div className="flex justify-between items-center text-[10px]">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 border rounded-full font-bold ${getStatusBadgeStyle(log.status)}`}>
                                {log.status}
                              </span>
                              <span className="text-slate-400 font-bold">{log.created_by}</span>
                            </div>
                            <span className="text-white/50">
                              {new Date(log.call_date).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed mt-1">
                            {log.memo}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

              {/* Right Column: Template preview, customization, & share */}
              <div className="space-y-6 flex flex-col h-full justify-between">
                
                {/* Script Panel */}
                <div className="bg-[#083021] border border-white/5 rounded-3xl p-6 space-y-4 shadow-xl flex-1 flex flex-col">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <h3 className="font-bold text-base flex items-center gap-2 text-amber-400">
                      <Clipboard size={18} />
                      해피콜 추천 멘트 대본
                    </h3>
                    
                    <span className="text-[10px] bg-emerald-600/10 text-amber-400 border border-emerald-600/20 px-2 py-0.5 rounded-full font-bold">
                      {selectedPatient.target_stage} 템플릿
                    </span>
                  </div>

                  {/* Treatment customization options for 4일차 */}
                  {selectedPatient.target_stage === '4일차' && (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400">치료 항목 선택</label>
                      <div className="flex flex-wrap gap-2">
                        {['부항', '침치료', '추나', '한약'].map(treatment => (
                          <button
                            key={treatment}
                            type="button"
                            onClick={() => handleTreatmentClick(treatment)}
                            className={`py-1.5 px-3 rounded-full text-xs font-bold border transition-all ${
                              selectedTreatment === treatment
                                ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400'
                                : 'bg-[#0B3A28] border-white/5 text-slate-400 hover:bg-white/5'
                            }`}
                          >
                            {treatment}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Script Preview Textarea */}
                  <div className="relative flex-1 flex flex-col min-h-[200px] mt-2">
                    <textarea
                      value={currentScript}
                      onChange={e => setCurrentScript(e.target.value)}
                      className="w-full flex-1 bg-[#0B3A28] border border-white/5 rounded-2xl p-4 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500 text-white placeholder-slate-600 leading-relaxed resize-none custom-scrollbar"
                    />
                    
                    {isRefining && (
                      <div className="absolute inset-0 bg-[#0B3A28]/80 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center space-y-2">
                        <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-xs text-slate-400 font-bold">AI가 자연스럽게 멘트를 다듬고 있습니다...</span>
                      </div>
                    )}
                  </div>

                  {/* Custom contextual input for AI refinement */}
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-400 block">환자 상황에 맞춰 대본 수정하기 (AI 리라이팅)</label>
                      {(selectedPatient.profile?.active_treatment || selectedPatient.profile?.planned_treatment) && (
                        <button
                          type="button"
                          onClick={() => {
                            const parts: string[] = [];
                            if (selectedPatient.profile?.active_treatment) {
                              parts.push(`진행치료: ${selectedPatient.profile.active_treatment}`);
                            }
                            if (selectedPatient.profile?.planned_treatment) {
                              parts.push(`예정치료: ${selectedPatient.profile.planned_treatment}`);
                            }
                            setAiCustomContext(parts.join(', '));
                          }}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-teal-500/15 text-teal-200 border border-teal-400/30 hover:bg-teal-500/25 transition-colors whitespace-nowrap"
                          title="성함·연락처 등 개인정보는 제외하고 치료 내용만 멘트 요청에 반영합니다."
                        >
                          + 진행/예정치료 반영
                        </button>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={aiCustomContext}
                        onChange={(e) => setAiCustomContext(e.target.value)}
                        placeholder="예: 바빠서 토요일 진료만 원함, 침 맞고 멍이 들었다고 함..."
                        className="flex-1 bg-[#0B3A28] border border-white/5 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500 text-white placeholder-slate-600"
                      />
                      <button
                        type="button"
                        onClick={handleRefineScript}
                        disabled={isRefining || !aiCustomContext.trim()}
                        className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-3 py-2 rounded-xl text-xs transition-all disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98]"
                      >
                        {isRefining ? (
                          <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white/30 border-t-white"></div>
                        ) : (
                          <>
                            <Sparkles size={12} className="text-amber-300" />
                            AI 다듬기
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Action row for Script */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        // Trigger standard polish with empty context
                        setAiCustomContext('');
                        handleRefineScript();
                      }}
                      disabled={isRefining || !currentScript}
                      className="py-2.5 px-4 bg-gradient-to-br from-indigo-500/20 to-blue-500/10 hover:from-indigo-500/30 border border-indigo-500/20 hover:border-indigo-500/40 text-amber-300 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <Sparkles size={14} className="text-indigo-400" />
                      기본 AI 다듬기
                    </button>
                    
                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="py-2.5 px-4 bg-[#0B3A28] border border-white/5 hover:bg-white/5 text-slate-300 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <Copy size={14} />
                      대본 복사
                    </button>
                  </div>
                </div>

                {/* SMS Send Trigger (Solapi Live / Dry-Run + Byte Meter) */}
                {(() => {
                  const singleByteInfo = calcClientSmsBytes(currentScript);
                  return (
                    <div className="bg-[#0F4C35] border border-emerald-500/30 rounded-3xl p-5 shadow-xl space-y-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <div className="p-2.5 bg-emerald-500/15 text-amber-300 border border-emerald-400/30 rounded-2xl shrink-0">
                            <Send size={17} />
                          </div>
                          <div>
                            <h4 className="font-black text-sm text-white">솔라피 다이렉트 문자 발송</h4>
                            <p className="text-[11px] text-slate-300 mt-0.5">
                              PC에서 즉시 발송 · 발송 시 완료 자동 기록 &amp; 차트 메모 복사
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-black px-2 py-1 rounded-full border shrink-0 ${
                            singleByteInfo.msgType === 'SMS'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                              : 'bg-amber-400/20 text-amber-300 border-amber-400/30'
                          }`}
                        >
                          {singleByteInfo.msgType} {singleByteInfo.bytes}B (~{singleByteInfo.estimatedCostKrw}원)
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 bg-black/30 p-1 rounded-xl border border-white/10">
                        <button
                          type="button"
                          onClick={() => setSingleSendMode('dry-run')}
                          className={`py-1.5 rounded-lg text-[11px] font-black transition-all ${
                            singleSendMode === 'dry-run'
                              ? 'bg-amber-400 text-slate-950 shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          🧪 무과금 테스트 (0원)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSingleSendMode('live')}
                          disabled={!smsConfig?.configured}
                          className={`py-1.5 rounded-lg text-[11px] font-black transition-all disabled:opacity-40 ${
                            singleSendMode === 'live'
                              ? 'bg-emerald-400 text-slate-950 shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          ⚡ 실제 솔라피 발송
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSendSMS}
                          disabled={isSendingSingleSms}
                          className={`flex-1 py-3 rounded-2xl font-black text-xs shadow-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 ${
                            singleSendMode === 'live'
                              ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950'
                              : 'bg-gradient-to-r from-amber-400 to-amber-300 text-slate-950'
                          }`}
                        >
                          <MessageSquare size={15} />
                          {isSendingSingleSms
                            ? '발송 처리 중...'
                            : singleSendMode === 'live'
                            ? `실제 문자 발송 (~${singleByteInfo.estimatedCostKrw}원)`
                            : '무과금 테스트 발송 (0원)'}
                        </button>
                        <button
                          type="button"
                          onClick={handleOpenDeviceSMS}
                          className="px-3 py-3 rounded-2xl bg-black/30 hover:bg-black/50 border border-white/10 text-slate-300 text-[11px] font-bold shrink-0"
                          title="모바일 기기 기본 문자앱 열기"
                        >
                          폰앱
                        </button>
                      </div>
                    </div>
                  );
                })()}

              </div>
            </div>
            </div>

          </div>
        </div>
      )}

      {/* Upload History Modal */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-[#083021] border border-white/10 w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#0B3A28]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-slate-800 border border-slate-700 text-amber-400 rounded-xl flex items-center justify-center shrink-0">
                  <History size={18} />
                </div>
                <div>
                  <h3 className="font-black text-lg text-white">업로드 내역 관리</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">최신 등록 일자를 확인하고 삭제할 수 있습니다.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsHistoryModalOpen(false)}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              {isHistoryLoading ? (
                <div className="flex justify-center py-10">
                  <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : uploadHistory.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-sm">업로드된 내역이 없습니다.</div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-emerald-900/30 border border-emerald-500/20 p-4 rounded-2xl flex items-start gap-3">
                    <AlertCircle size={16} className="text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm text-emerald-100 font-bold">
                        가장 최근 등록된 내원일은 <span className="text-amber-400 text-base mx-1">{uploadHistory[0].date}</span>입니다.
                      </p>
                      <p className="text-xs text-emerald-400/80 mt-1">다음 업로드 시 해당 일자 이후의 데이터를 등록해 주세요.</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {uploadHistory.map((item, idx) => (
                      <div key={item.date} className="flex items-center justify-between bg-[#0B3A28] border border-white/5 p-4 rounded-2xl">
                        <div>
                          <div className="flex items-center gap-2">
                            {idx === 0 && <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-400 text-[10px] font-bold rounded">최신</span>}
                            <span className="font-bold text-white">{item.date}</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">등록 환자수: {item.count}명</p>
                        </div>
                        <button
                          onClick={() => handleDeleteHistory(item.date)}
                          className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-bold rounded-xl transition-all"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Holiday / Clinic Closed Days Settings Modal */}
      {isHolidayModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-[#083021] border border-white/10 w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#0B3A28]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-600/20 border border-emerald-600/30 text-amber-400 rounded-xl flex items-center justify-center shrink-0">
                  <Settings size={18} />
                </div>
                <div>
                  <h3 className="font-black text-lg text-white">정기 휴진 요일 및 공휴일 설정</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">한의원 정기 휴진 요일을 지정하면 재내원 일수에 완벽 반영됩니다.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsHolidayModalOpen(false)}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Day of Week Selection */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-2">한의원 정기 휴진 요일 선택 (중복 선택 가능)</label>
                <div className="grid grid-cols-7 gap-2">
                  {[
                    { day: 0, label: '일' },
                    { day: 1, label: '월' },
                    { day: 2, label: '화' },
                    { day: 3, label: '수' },
                    { day: 4, label: '목' },
                    { day: 5, label: '금' },
                    { day: 6, label: '토' },
                  ].map(({ day, label }) => {
                    const isClosed = closedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleClosedDay(day)}
                        className={`py-3 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 ${
                          isClosed
                            ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 shadow-lg shadow-rose-900/20'
                            : 'bg-[#0B3A28] border-white/5 text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <span className="text-sm">{label}</span>
                        <span className={`text-[9px] font-bold ${isClosed ? 'text-rose-400' : 'text-slate-500'}`}>
                          {isClosed ? '휴진' : '진료'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Automatic Statutory Holiday Recognition */}
              <div className="bg-emerald-950/40 border border-emerald-500/20 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                  <CheckCircle2 size={16} />
                  <span>대한민국 법정 공휴일 자동 탑재 (2024~2027)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  설날 연휴, 추석 연휴, 대체공휴일, 삼일절, 광복절 등 <strong>대한민국 모든 법정 공휴일</strong>이 시스템에 이미 내장되어 있어 별도 입력 없이 자동으로 휴진 처리 및 누락 방지 계산이 수행됩니다.
                </p>
              </div>

              <div className="bg-blue-950/30 border border-blue-500/20 rounded-2xl p-4 text-xs text-slate-300 space-y-1">
                <p className="font-bold text-blue-300">💡 계산 방식 안내</p>
                <p>• <strong>실제 진료일 기준</strong>: 쉬는 날은 카운트하지 않아 추석 연휴(5일)가 지나도 환자의 진료 골든타임(4일차/7일차)이 그대로 보존됩니다.</p>
                <p>• <strong>달력 일수 기준</strong>: 달력 일수를 세되, 주말이나 긴 연휴 직후 출근 날에 기간 중 7일차를 맞이한 환자를 첫 근무일로 자동 이월합니다.</p>
              </div>

              <button
                type="button"
                onClick={() => setIsHolidayModalOpen(false)}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-sm shadow-xl shadow-emerald-900/20 transition-all active:scale-[0.99]"
              >
                설정 완료
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Stage 1 Pro Modals: Solapi Settings/Report, Batch SMS, Barun Desk Sync */}
      <SmsSettingsAndReportModal
        isOpen={isSmsModalOpen}
        initialTab={smsModalTab}
        onClose={() => setIsSmsModalOpen(false)}
        config={smsConfig}
        balance={smsBalance}
        report={smsReport}
        recentLogs={recentSmsLogs}
        canEditConfig={canEditSmsConfig}
        onConfigUpdated={fetchProData}
      />

      <BatchSmsModal
        isOpen={isBatchSmsModalOpen}
        onClose={() => setIsBatchSmsModalOpen(false)}
        selectedPatients={selectedPatientObjects}
        clinicName={clinicName}
        staffName={staffName}
        smsConfig={smsConfig}
        balance={smsBalance}
        onCompleted={() => {
          fetchProData();
          fetchTargets(calculationMode, closedDays, true);
          handleClearSelection();
        }}
      />

      <BarunDeskModal
        isOpen={isDeskModalOpen}
        onClose={() => setIsDeskModalOpen(false)}
        status={deskStatus}
        canManageToken={canManageDeskToken}
        onUpdated={() => {
          fetchProData();
          fetchTargets(calculationMode, closedDays, true);
        }}
      />
    </DashboardLayout>
  );
}
