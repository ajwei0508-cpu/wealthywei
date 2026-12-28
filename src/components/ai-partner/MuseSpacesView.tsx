'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Lightbulb,
  Loader2,
  Lock,
  MailCheck,
  MessageSquare,
  Plus,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AiPartnerStoreData,
  ApplicantAnalysisItem,
  ClinicLiveSnapshot,
  ClinicMission,
  MissionTarget,
  SmsApprovalBatch,
  SmsDraftFilter,
  TrackedIssue,
} from '@/types/aiPartner';

export type MuseSpaceViewId =
  | 'feed'
  | 'ideas'
  | 'goals'
  | 'library'
  | 'teams'
  | 'browser'
  | 'sms'
  | 'applicants'
  | 'okchart';

interface MuseSpacesViewProps {
  activeView: MuseSpaceViewId;
  isDark: boolean;
  store: AiPartnerStoreData;
  snapshot: ClinicLiveSnapshot | null;
  smsConfigured: boolean;
  rescanning: boolean;
  refreshingInsight: boolean;
  draftingFilter: SmsDraftFilter | null;
  actingBatchId: string | null;
  expandedBatchId: string | null;
  setExpandedBatchId: (id: string | null) => void;
  getRecipientDraft: (
    batch: SmsApprovalBatch,
    patientId: string,
    fallbackText: string,
    fallbackIncluded: boolean
  ) => { text: string; included: boolean };
  setRecipientDraft: (
    batchId: string,
    patientId: string,
    patch: { text?: string; included?: boolean },
    base: { text: string; included: boolean }
  ) => void;
  clinicRegion: string;
  setClinicRegion: (v: string) => void;
  targetRole: string;
  setTargetRole: (v: string) => void;
  applicantText: string;
  setApplicantText: (v: string) => void;
  analyzingApplicants: boolean;
  applicantGradeFilter: 'ALL' | 'A' | 'B' | 'C';
  setApplicantGradeFilter: (v: 'ALL' | 'A' | 'B' | 'C') => void;
  onTriggerApplicantUpload: () => void;
  onAnalyzeApplicantText: () => void;
  onReanalyzeApplicants: () => void;
  onClearApplicants: () => void;
  onDeleteApplicant: (applicantId: string) => void;
  onRescan: () => void;
  onRefreshInsight: () => void;
  onOpenMorningModal: () => void;
  onDraftSms: (filter: SmsDraftFilter) => void;
  onApproveSms: (batch: SmsApprovalBatch, mode: 'live' | 'dry-run') => void;
  onRejectSms: (batchId: string) => void;
  onUpdateIssueStatus: (issue: TrackedIssue, status: TrackedIssue['status']) => void;
  onCopyOneLinerAndAddMission: (issue: TrackedIssue) => void;
  onToggleMission: (mission: ClinicMission) => void;
  onCreateMission: (target: MissionTarget, title: string, desc: string) => Promise<void>;
  onAskInChat: (prompt: string) => void;
  onNavigate: (path: string) => void;
}

export default function MuseSpacesView({
  activeView,
  isDark,
  store,
  snapshot,
  smsConfigured,
  rescanning,
  refreshingInsight,
  draftingFilter,
  actingBatchId,
  expandedBatchId,
  setExpandedBatchId,
  getRecipientDraft,
  setRecipientDraft,
  clinicRegion,
  setClinicRegion,
  targetRole,
  setTargetRole,
  applicantText,
  setApplicantText,
  analyzingApplicants,
  applicantGradeFilter,
  setApplicantGradeFilter,
  onTriggerApplicantUpload,
  onAnalyzeApplicantText,
  onReanalyzeApplicants,
  onClearApplicants,
  onDeleteApplicant,
  onRescan,
  onRefreshInsight,
  onOpenMorningModal,
  onDraftSms,
  onApproveSms,
  onRejectSms,
  onUpdateIssueStatus,
  onCopyOneLinerAndAddMission,
  onToggleMission,
  onCreateMission,
  onAskInChat,
  onNavigate,
}: MuseSpacesViewProps) {
  const [issueFilter, setIssueFilter] = useState<'open' | 'resolved'>('open');
  const [missionFilter, setMissionFilter] = useState<'전체' | MissionTarget>('전체');
  const [showAddMission, setShowAddMission] = useState(false);
  const [newMissionTarget, setNewMissionTarget] = useState<MissionTarget>('직원');
  const [newMissionTitle, setNewMissionTitle] = useState('');
  const [newMissionDesc, setNewMissionDesc] = useState('');
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
  const [resumeModalTab, setResumeModalTab] = useState<'file' | 'analysis'>('file');

  const card = isDark
    ? 'bg-[#17191E] border border-white/10 text-white'
    : 'bg-white border border-slate-200/90 text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]';
  const subCard = isDark
    ? 'bg-[#1F2229] border border-white/10 text-slate-100'
    : 'bg-[#F7F8FA] border border-slate-200/80 text-slate-800';
  const muted = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputCls = isDark
    ? 'bg-[#111317] border border-white/15 text-white placeholder-slate-500 focus:border-[#0064E0]'
    : 'bg-white border border-slate-200 text-slate-900 placeholder-slate-400 focus:border-[#0064E0]';

  const openIssues = (store.issues || []).filter(
    (i) => i.status === 'open' || i.status === 'in_progress'
  );
  const resolvedIssues = (store.issues || []).filter(
    (i) => i.status === 'resolved' || i.status === 'snoozed'
  );
  const pendingApprovals = (store.approvalQueue || []).filter((b) => b.status === 'pending');
  const completedApprovals = (store.approvalQueue || []).filter((b) => b.status !== 'pending');

  const completedMissions = (store.missions || []).filter((m) => m.status === 'completed').length;
  const totalMissions = (store.missions || []).length;
  const missionPct = totalMissions > 0 ? Math.round((completedMissions / totalMissions) * 100) : 0;

  // 1. FEED TAB
  if (activeView === 'feed') {
    return (
      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight">활동 피드</h2>
            <p className={`text-xs mt-0.5 ${muted}`}>
              에이전트가 자동으로 점검한 차트 상태, 자가 점검 결과, 아침 알림·결재 기록을 한눈에 봅니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenMorningModal}
              className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all ${subCard} hover:border-[#0064E0]`}
            >
              <Bell size={13} className="text-[#0064E0]" />
              아침 알림 {store.morningAlert?.enabled ? 'ON (08:30)' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={onRescan}
              disabled={rescanning}
              className="px-4 py-2 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw size={13} className={rescanning ? 'animate-spin' : ''} />
              차트 지금 재점검
            </button>
          </div>
        </div>

        {/* Daily Self-Check Card */}
        {store.lastSelfCheck && (
          <div className={`rounded-3xl p-5 space-y-3.5 ${card}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  size={18}
                  className={store.lastSelfCheck.allPassed ? 'text-emerald-500' : 'text-amber-500'}
                />
                <h3 className="text-sm font-black">
                  매일 자가 점검 · {store.lastSelfCheck.scorePct}% 정상
                </h3>
              </div>
              <span className={`text-[11px] font-semibold ${muted}`}>
                원장님 전용 암호화 보관 중
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {store.lastSelfCheck.checks.map((chk) => (
                <div key={chk.id} className={`rounded-2xl p-3 text-xs ${subCard}`}>
                  <p className="font-bold flex items-center gap-1.5">
                    <span>{chk.ok ? '✅' : '⚠️'}</span>
                    <span>{chk.label}</span>
                  </p>
                  <p className={`text-[11px] mt-1 leading-snug ${muted}`}>{chk.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Proactive Signals */}
        <div className={`rounded-3xl p-5 space-y-3 ${card}`}>
          <h3 className="text-sm font-black flex items-center gap-2">
            <AlertTriangle size={16} className="text-rose-500" />
            최근 포착된 확인 필요 신호 ({openIssues.length}건)
          </h3>
          {openIssues.length === 0 ? (
            <p className={`text-xs py-4 text-center ${muted}`}>
              현재 급한 경고가 없습니다. 아주 안정적인 운영 흐름입니다!
            </p>
          ) : (
            <div className="space-y-2.5">
              {openIssues.slice(0, 6).map((iss) => (
                <div
                  key={iss.id}
                  className={`rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${subCard}`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          iss.severity === '긴급'
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {iss.severity}
                      </span>
                      {iss.mentionCount >= 2 && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#0064E0]/15 text-[#0064E0]">
                          {iss.mentionCount}회째 미해결
                        </span>
                      )}
                      <span className="text-xs font-bold">{iss.title}</span>
                    </div>
                    <p className={`text-[11px] ${muted}`}>{iss.evidence}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAskInChat(`"${iss.title}" 문제를 오늘 바로 해결할 순서를 잡아줘.`)}
                    className="px-3 py-1.5 rounded-full bg-[#0064E0]/10 hover:bg-[#0064E0] text-[#0064E0] hover:text-white text-[11px] font-bold shrink-0 transition-colors"
                  >
                    대화로 해결
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Approval Activity */}
        {completedApprovals.length > 0 && (
          <div className={`rounded-3xl p-5 space-y-2.5 ${card}`}>
            <h3 className="text-sm font-black">최근 문자 결재 처리 내역</h3>
            {completedApprovals.slice(0, 5).map((b) => (
              <div
                key={b.id}
                className={`rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs ${subCard}`}
              >
                <span className="font-semibold truncate">{b.title}</span>
                <span
                  className={`font-bold text-[11px] shrink-0 ${
                    b.status === 'sent'
                      ? 'text-emerald-500'
                      : b.status === 'dry_run'
                      ? 'text-[#0064E0]'
                      : muted
                  }`}
                >
                  {b.status === 'sent' ? '발송 완료' : b.status === 'dry_run' ? '테스트 완료' : '보류'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2. IDEAS TAB
  if (activeView === 'ideas') {
    const hc = snapshot?.happycall;
    const ideaCards = [
      hc && hc.loyalRegularTotal > 0
        ? {
            tag: '단골 지키기',
            title: `3년 이상 장기 단골 ${hc.loyalRegularTotal}명 감사 안부 캠페인`,
            desc: '오래 믿고 찾아주신 단골 환자분께 예약 권유 없이 따뜻한 안부 한 통만 보내도 소개와 재내원이 자연스럽게 이어집니다.',
            prompt: '장기 단골 환자분들께 부담 없이 보낼 감사 안부 문자 초안을 올려줘.',
          }
        : null,
      hc && hc.upcomingBirthdayCount > 0
        ? {
            tag: '생일 감동',
            title: `2주 내 생일 도래 환자 ${hc.upcomingBirthdayCount}명 축하 인사`,
            desc: '생일 전후 짧은 축하 인사는 환자 만족도와 호감을 가장 적은 비용으로 높이는 방법입니다.',
            prompt: '2주 내 생일 환자분들 축하 문자 초안을 결재함에 올려줘.',
          }
        : null,
      hc && hc.distantPatientsCount > 0
        ? {
            tag: '입소문 확장',
            title: `멀리서 찾아오는 원거리 환자 ${hc.distantPatientsCount}명 강점 분석`,
            desc: '타 지역에서 일부러 찾아오는 이유를 진료실·데스크에서 한 번만 물어보면 우리 한의원만의 진짜 차별점이 보입니다.',
            prompt: '원거리에서 찾아오는 환자분들의 방문 이유를 자연스럽게 파악하는 데스크 질문 3가지를 만들어줘.',
          }
        : null,
      {
        tag: '직원 위임',
        title: '원장님 에너지 지키는 5분 마감 루틴 만들기',
        desc: '진료 마감 5분 전 데스크가 오케이차트 엑셀을 올리고 미확인 환자만 정리하면 원장님은 핵심 보고만 1분 보시면 됩니다.',
        prompt: '우리 한의원 직원 규모와 내 성향에 맞는 5분 마감 위임 체크리스트를 만들어줘.',
      },
    ].filter(Boolean) as Array<{ tag: string; title: string; desc: string; prompt: string }>;

    return (
      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight">아이디어 · 경영 인사이트</h2>
            <p className={`text-xs mt-0.5 ${muted}`}>
              세계적 경영 권위자 관점과 우리 한의원 차트를 결합해 바로 실행할 아이디어를 제안합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshInsight}
            disabled={refreshingInsight}
            className="px-4 py-2 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshingInsight ? 'animate-spin' : ''} />
            새 인사이트 받기
          </button>
        </div>

        {store.dailyInsight && (
          <div className={`rounded-3xl p-6 space-y-3 ${card}`}>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#0064E0]/15 text-[#0064E0] text-[11px] font-black inline-flex items-center gap-1">
                <Lightbulb size={12} /> 오늘의 권위자 인사이트
              </span>
              <span className={`text-xs font-semibold ${muted}`}>
                {store.dailyInsight.authority} · {store.dailyInsight.framework}
              </span>
            </div>
            <h3 className="text-lg font-black">{store.dailyInsight.title}</h3>
            <p className={`text-sm leading-relaxed ${muted}`}>{store.dailyInsight.summary}</p>
            <div className={`rounded-2xl p-4 space-y-1.5 ${subCard}`}>
              <p className="text-xs font-black text-[#0064E0]">우리 한의원 바로 적용</p>
              <p className="text-xs leading-relaxed">{store.dailyInsight.clinicApplication}</p>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-300 pt-1">
                → {store.dailyInsight.actionStep}
              </p>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={() =>
                  onAskInChat(
                    `"${store.dailyInsight?.title}" 인사이트를 우리 한의원 상황에 맞춰 구체적 실행 순서와 직원 멘트로 풀어줘.`
                  )
                }
                className="px-4 py-2 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageSquare size={13} /> 이 아이디어로 대화 시작하기
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ideaCards.map((idea) => (
            <div key={idea.title} className={`rounded-3xl p-5 flex flex-col justify-between gap-4 ${card}`}>
              <div className="space-y-2">
                <span className="inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  {idea.tag}
                </span>
                <h4 className="text-sm font-black">{idea.title}</h4>
                <p className={`text-xs leading-relaxed ${muted}`}>{idea.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => onAskInChat(idea.prompt)}
                className="self-start px-3.5 py-2 rounded-full bg-[#0064E0]/10 hover:bg-[#0064E0] text-[#0064E0] hover:text-white text-xs font-bold transition-colors"
              >
                대화창에서 바로 실행 →
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 3. GOALS TAB (Tracked Repeat Issues + Tailored Missions)
  if (activeView === 'goals') {
    const visibleIssues = issueFilter === 'open' ? openIssues : resolvedIssues;
    const visibleMissions =
      missionFilter === '전체'
        ? store.missions || []
        : (store.missions || []).filter((m) => m.target === missionFilter);

    return (
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
        <div>
          <h2 className="text-xl font-black tracking-tight">목표 · 미해결 과제 & 맞춤 미션</h2>
          <p className={`text-xs mt-0.5 ${muted}`}>
            해결될 때까지 반복해서 챙기는 경영 과제와 진료·직원·원장 실행 미션을 관리합니다.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Unresolved Repeat Issues */}
          <div className={`rounded-3xl p-5 space-y-4 ${card}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black flex items-center gap-2">
                <AlertTriangle size={16} className="text-rose-500" />
                미해결 반복 추적
              </h3>
              <div className={`flex rounded-full p-0.5 text-[11px] font-bold ${subCard}`}>
                <button
                  type="button"
                  onClick={() => setIssueFilter('open')}
                  className={`px-3 py-1 rounded-full ${
                    issueFilter === 'open' ? 'bg-[#0064E0] text-white' : muted
                  }`}
                >
                  미해결 ({openIssues.length})
                </button>
                <button
                  type="button"
                  onClick={() => setIssueFilter('resolved')}
                  className={`px-3 py-1 rounded-full ${
                    issueFilter === 'resolved' ? 'bg-emerald-600 text-white' : muted
                  }`}
                >
                  해결됨 ({resolvedIssues.length})
                </button>
              </div>
            </div>

            {visibleIssues.length === 0 ? (
              <p className={`text-xs py-8 text-center ${muted}`}>
                {issueFilter === 'open'
                  ? '현재 급하게 해결해야 할 문제가 없습니다!'
                  : '아직 해결 완료된 항목이 없습니다.'}
              </p>
            ) : (
              <div className="space-y-3">
                {visibleIssues.map((issue) => (
                  <div key={issue.id} className={`rounded-2xl p-4 space-y-2 ${subCard}`}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          issue.severity === '긴급'
                            ? 'bg-rose-500/15 text-rose-500'
                            : issue.severity === '주의'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                        }`}
                      >
                        {issue.severity}
                      </span>
                      <span className={`text-[10px] font-bold ${muted}`}>{issue.category}</span>
                      {issue.mentionCount >= 2 && issue.status !== 'resolved' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                          <Repeat size={10} /> {issue.mentionCount}회째 미해결
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-black leading-snug">{issue.title}</p>
                    <p className={`text-[11px] leading-relaxed ${muted}`}>{issue.evidence}</p>
                    <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-300 leading-relaxed">
                      → {issue.proposedSolution}
                    </p>
                    {issue.delegationOneLiner && issue.status !== 'resolved' && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 space-y-1.5">
                        <p className="text-[10px] font-black text-amber-600 dark:text-amber-300">
                          ⚡ 3회 이상 미해결 — 직원 전달 1줄 위임문
                        </p>
                        <p className="text-[11px] leading-snug">{issue.delegationOneLiner}</p>
                        <button
                          type="button"
                          onClick={() => onCopyOneLinerAndAddMission(issue)}
                          className="text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 hover:bg-amber-300"
                        >
                          지시문 복사 + 직원 미션 등록
                        </button>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {issue.actionLink && (
                        <button
                          type="button"
                          onClick={() => onNavigate(issue.actionLink!)}
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full ${card}`}
                        >
                          {issue.actionLabel || '이동'} <ArrowUpRight size={10} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onAskInChat(`"${issue.title}" 문제를 해결할 구체적 실행 순서를 잡아줘.`)
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#0064E0]/10 text-[#0064E0] hover:bg-[#0064E0] hover:text-white transition-colors"
                      >
                        <MessageSquare size={10} /> 대화로 해결
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateIssueStatus(
                            issue,
                            issue.status === 'resolved' ? 'open' : 'resolved'
                          )
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 ml-auto"
                      >
                        <Check size={10} /> {issue.status === 'resolved' ? '다시 열기' : '해결 완료'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tailored Missions */}
          <div className={`rounded-3xl p-5 space-y-4 ${card}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Target size={16} className="text-[#0064E0]" />
                한의원 맞춤 미션 ({completedMissions}/{totalMissions})
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMission((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0064E0] text-white text-[11px] font-bold"
              >
                <Plus size={12} /> 새 미션
              </button>
            </div>

            <div className="space-y-1">
              <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
                <div
                  className="h-full bg-[#0064E0] transition-all duration-500"
                  style={{ width: `${missionPct}%` }}
                />
              </div>
              <div className={`flex justify-between text-[10px] font-semibold ${muted}`}>
                <span>실행 달성률</span>
                <span>{missionPct}%</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              {(['전체', '진료', '직원', '원장경영'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMissionFilter(t)}
                  className={`px-3 py-1 rounded-full border transition-colors ${
                    missionFilter === t
                      ? 'bg-[#0064E0] border-[#0064E0] text-white'
                      : `${subCard} ${muted}`
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {showAddMission && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newMissionTitle.trim()) return;
                  await onCreateMission(
                    newMissionTarget,
                    newMissionTitle.trim(),
                    newMissionDesc.trim() || newMissionTitle.trim()
                  );
                  setNewMissionTitle('');
                  setNewMissionDesc('');
                  setShowAddMission(false);
                }}
                className={`rounded-2xl p-3.5 space-y-2.5 ${subCard}`}
              >
                <div className="flex gap-1.5">
                  {(['진료', '직원', '원장경영'] as MissionTarget[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewMissionTarget(t)}
                      className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold ${
                        newMissionTarget === t ? 'bg-[#0064E0] text-white' : card
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={newMissionTitle}
                  onChange={(e) => setNewMissionTitle(e.target.value)}
                  placeholder="미션 제목 (예: 오후 4시 VIP 안부 확인)"
                  className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none ${inputCls}`}
                />
                <textarea
                  rows={2}
                  value={newMissionDesc}
                  onChange={(e) => setNewMissionDesc(e.target.value)}
                  placeholder="구체적 실행 방법 (선택)"
                  className={`w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none ${inputCls}`}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddMission(false)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold ${muted}`}
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-full bg-[#0064E0] text-white text-xs font-bold"
                  >
                    등록
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {visibleMissions.length === 0 ? (
                <p className={`text-xs py-6 text-center ${muted}`}>해당 분류의 미션이 없습니다.</p>
              ) : (
                visibleMissions.map((m) => {
                  const done = m.status === 'completed';
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl p-3.5 flex items-start gap-3 ${subCard} ${
                        done ? 'opacity-65' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleMission(m)}
                        className="mt-0.5 shrink-0"
                      >
                        {done ? (
                          <CheckCircle2 size={18} className="text-emerald-500" />
                        ) : (
                          <Circle size={18} className={muted} />
                        )}
                      </button>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#0064E0]/12 text-[#0064E0] inline-flex items-center gap-1">
                            {m.target === '진료' ? (
                              <Stethoscope size={10} />
                            ) : m.target === '직원' ? (
                              <Users size={10} />
                            ) : (
                              <Sparkles size={10} />
                            )}
                            {m.target}
                          </span>
                          <span className={`text-[10px] font-semibold ${muted}`}>{m.dueLabel}</span>
                        </div>
                        <p className={`text-xs font-bold ${done ? 'line-through' : ''}`}>
                          {m.title}
                        </p>
                        <p className={`text-[11px] leading-relaxed ${muted}`}>{m.description}</p>
                        {!done && (
                          <button
                            type="button"
                            onClick={() =>
                              onAskInChat(
                                `"${m.title}" 미션을 ${m.target} 입장에서 바로 실행할 체크리스트와 멘트로 풀어줘.`
                              )
                            }
                            className="text-[10px] font-bold text-[#0064E0] hover:underline"
                          >
                            실행 멘트 받기 →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. SMS APPROVAL SPACE
  if (activeView === 'sms') {
    return (
      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight flex items-center gap-2">
              <MailCheck size={20} className="text-[#0064E0]" />
              문자 결재함 Space · 1초 승인 발송
            </h2>
            <p className={`text-xs mt-0.5 ${muted}`}>
              AI가 멋대로 보내지 않고, 원장님 승인 도장만 받아 안전하게 발송합니다. (야간·수신거부 자동 차단)
            </p>
          </div>
          {!smsConfigured && (
            <button
              type="button"
              onClick={() => onNavigate('/happycall')}
              className="px-3.5 py-2 rounded-full bg-rose-500/15 text-rose-500 text-xs font-bold"
            >
              솔라피 문자키 설정하기 →
            </button>
          )}
        </div>

        {/* Quick Draft Pills */}
        <div className={`rounded-3xl p-4 flex flex-wrap gap-2 ${card}`}>
          {(
            [
              { key: 'loyal_regular', label: '장기단골' },
              { key: 'upcoming_birthday', label: '생일임박' },
              { key: 'vip_or_planned', label: 'VIP·예정치료' },
              { key: 'first_visit', label: '초진 1회' },
              { key: 'stage4', label: '4일차' },
              { key: 'all_uncontacted', label: '전체 미확인' },
            ] as Array<{ key: SmsDraftFilter; label: string }>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onDraftSms(item.key)}
              disabled={draftingFilter !== null}
              className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all disabled:opacity-50 ${subCard} hover:bg-[#0064E0] hover:text-white`}
            >
              {draftingFilter === item.key ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Plus size={12} />
              )}
              {item.label} 초안 올리기
            </button>
          ))}
        </div>

        {pendingApprovals.length === 0 ? (
          <div className={`rounded-3xl p-8 text-center space-y-2 ${card}`}>
            <p className="text-sm font-bold">승인 대기 중인 문자 카드가 없습니다.</p>
            <p className={`text-xs ${muted}`}>
              위 버튼을 누르거나 메인 대화창에서 &ldquo;VIP 환자 안부 문자 초안 올려줘&rdquo; 라고 말씀해 보세요.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingApprovals.map((batch) => {
              const isExpanded = expandedBatchId === batch.id;
              const includedCount = batch.recipients.filter(
                (r) => getRecipientDraft(batch, r.patient_id, r.text, r.included).included
              ).length;
              const busy = actingBatchId === batch.id;
              return (
                <div key={batch.id} className={`rounded-3xl p-5 space-y-3.5 ${card}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-black">{batch.title}</p>
                      <p className={`text-xs mt-0.5 ${muted}`}>{batch.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedBatchId(isExpanded ? null : batch.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 ${subCard}`}
                    >
                      {isExpanded ? '접기' : `대상 ${batch.recipients.length}명 문구 보기`}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
                      {batch.recipients.map((r) => {
                        const draft = getRecipientDraft(batch, r.patient_id, r.text, r.included);
                        return (
                          <div key={r.patient_id} className={`rounded-2xl p-3 space-y-2 ${subCard}`}>
                            <div className="flex items-center gap-2 flex-wrap text-xs">
                              <input
                                type="checkbox"
                                checked={draft.included && r.has_valid_phone}
                                disabled={!r.has_valid_phone}
                                onChange={(e) =>
                                  setRecipientDraft(
                                    batch.id,
                                    r.patient_id,
                                    { included: e.target.checked },
                                    { text: r.text, included: r.included }
                                  )
                                }
                                className="accent-[#0064E0]"
                              />
                              <span className="font-bold">
                                {r.patient_name} <span className={muted}>#{r.chart_no}</span>
                              </span>
                              <span className={`text-[11px] ${muted}`}>{r.phone_masked}</span>
                              {r.badges.slice(0, 3).map((b) => (
                                <span
                                  key={b}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                >
                                  {b}
                                </span>
                              ))}
                            </div>
                            <textarea
                              rows={2}
                              value={draft.text}
                              onChange={(e) =>
                                setRecipientDraft(
                                  batch.id,
                                  r.patient_id,
                                  { text: e.target.value },
                                  { text: r.text, included: r.included }
                                )
                              }
                              className={`w-full rounded-xl px-3 py-2 text-xs leading-relaxed resize-none focus:outline-none ${inputCls}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onApproveSms(batch, 'live')}
                      className="px-5 py-2.5 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                      승인 발송 ({includedCount}명)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onApproveSms(batch, 'dry-run')}
                      className="px-4 py-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-300 text-xs font-bold disabled:opacity-50"
                    >
                      무과금 테스트
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRejectSms(batch.id)}
                      className={`px-4 py-2.5 rounded-full text-xs font-bold disabled:opacity-50 ${subCard}`}
                    >
                      보류
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 5. OKCHART INTELLIGENCE SPACE
  if (activeView === 'okchart') {
    const hc = snapshot?.happycall;
    return (
      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight">오케이차트 · 한의원 실시간 현황</h2>
            <p className={`text-xs mt-0.5 ${muted}`}>
              원장님 한의원 전용 암호화 차트·매출·카드·직원 데이터를 한곳에서 확인합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/happycall')}
            className="px-4 py-2 rounded-full bg-[#0064E0] text-white text-xs font-bold inline-flex items-center gap-1"
          >
            오케이차트 엑셀 올리기 <ArrowUpRight size={13} />
          </button>
        </div>

        {snapshot && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className={`rounded-3xl p-5 space-y-1.5 ${card}`}>
              <p className="text-xs font-black text-[#0064E0] flex items-center gap-1.5">
                <ClipboardCheck size={14} /> 오케이차트 프로필
              </p>
              <p className="text-2xl font-black">{hc?.totalProfiles.toLocaleString() || 0}명</p>
              <p className={`text-xs ${muted}`}>
                3년+ 단골 {hc?.loyalRegularTotal || 0}명 · 30일 신환 {hc?.newPatient30dCount || 0}명
              </p>
            </div>

            <div className={`rounded-3xl p-5 space-y-1.5 ${card}`}>
              <p className="text-xs font-black text-amber-500 flex items-center gap-1.5">
                <AlertTriangle size={14} /> 재내원 골든타임
              </p>
              <p className="text-2xl font-black">{hc?.goldenTimeTotal || 0}명</p>
              <p className={`text-xs ${muted}`}>
                미확인 {hc?.uncontactedCount || 0}명 · VIP 이탈위험 {hc?.vipDropoffCount || 0}명
              </p>
            </div>

            <div className={`rounded-3xl p-5 space-y-1.5 ${card}`}>
              <p className="text-xs font-black text-emerald-500 flex items-center gap-1.5">
                <TrendingUp size={14} /> 월별 매출 · 비급여
              </p>
              <p className="text-2xl font-black">
                {snapshot.revenue.totalRevenue > 0
                  ? `${Math.round(snapshot.revenue.totalRevenue / 10000).toLocaleString()}만원`
                  : '미등록'}
              </p>
              <p className={`text-xs ${muted}`}>
                {snapshot.revenue.latestMonth
                  ? `${snapshot.revenue.latestMonth} · 비급여 ${snapshot.revenue.nonCoveredRatioPct}%`
                  : '월별 매출 입력 시 자동 분석'}
              </p>
            </div>

            <div className={`rounded-3xl p-5 space-y-1.5 ${card}`}>
              <p className="text-xs font-black text-violet-500">📍 핵심 상권 · 원거리</p>
              <p className="text-sm font-black">
                {hc?.topDistricts.slice(0, 2).map((d) => `${d.label.split(' ').slice(-1)[0]} ${d.count}명`).join(' · ') || '집계중'}
              </p>
              <p className={`text-xs ${muted}`}>타 지역 원거리 내원 {hc?.distantPatientsCount || 0}명</p>
            </div>

            <div className={`rounded-3xl p-5 space-y-1.5 ${card}`}>
              <p className="text-xs font-black text-pink-500">🎂 연령 · 성별 · 생일</p>
              <p className="text-sm font-black">
                {hc?.ageGroups.slice(0, 2).map((a) => `${a.label} ${a.count}명`).join(' · ') || '집계중'}
              </p>
              <p className={`text-xs ${muted}`}>
                남 {hc?.genderSplit.male || 0} · 여 {hc?.genderSplit.female || 0} · 2주 내 생일 {hc?.upcomingBirthdayCount || 0}명
              </p>
            </div>

            <div className={`rounded-3xl p-5 space-y-1.5 ${card}`}>
              <p className="text-xs font-black text-cyan-500 flex items-center gap-1.5">
                <UserCheck size={14} /> 카드 지출 · 직원 교육
              </p>
              <p className="text-sm font-black">
                {snapshot.expenses.hasCardData
                  ? `${snapshot.expenses.latestMonthTotal.toLocaleString()}원`
                  : '카드 미연동'}
              </p>
              <p className={`text-xs ${muted}`}>
                직원 교육 {snapshot.staff.activeStaffCount > 0 ? `${snapshot.staff.trainedStaffCount}/${snapshot.staff.activeStaffCount}명 완료` : '직원 미등록'}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 6. APPLICANTS SPACE & LIBRARY TAB
  const allApps = store.applicants || [];
  const countA = allApps.filter((a) => a.grade === 'A').length;
  const countB = allApps.filter((a) => a.grade === 'B').length;
  const countC = allApps.filter((a) => a.grade === 'C').length;
  const filteredApps =
    applicantGradeFilter === 'ALL'
      ? allApps
      : allApps.filter((a) => a.grade === applicantGradeFilter);

  const selectedApplicantIndex = selectedApplicantId
    ? filteredApps.findIndex((a) => a.id === selectedApplicantId)
    : -1;
  const selectedApplicant: ApplicantAnalysisItem | null =
    selectedApplicantIndex >= 0
      ? filteredApps[selectedApplicantIndex]
      : selectedApplicantId
      ? allApps.find((a) => a.id === selectedApplicantId) || null
      : null;

  const openResumeModal = (app: ApplicantAnalysisItem) => {
    setSelectedApplicantId(app.id);
    setResumeModalTab(app.attachmentId ? 'file' : 'analysis');
  };

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black tracking-tight">
            {activeView === 'library'
              ? '라이브러리 · 이력서 & 연결 자료'
              : '채용 지원자 보드 Space (개수 제한 없음)'}
          </h2>
          <p className={`text-xs mt-0.5 ${muted}`}>
            등급별(A·B·C)로 골라 카드를 클릭하면 원장님 전용 암호화 이력서 원본과 AI 면접 분석이 바로 열립니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={analyzingApplicants}
            onClick={onTriggerApplicantUpload}
            className="px-4 py-2 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Upload size={13} />
            {analyzingApplicants ? '분석 중...' : '엑셀 · PDF · 이미지 올리기'}
          </button>
          {allApps.length > 0 && (
            <button
              type="button"
              disabled={analyzingApplicants}
              onClick={onReanalyzeApplicants}
              className="px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw size={12} className={analyzingApplicants ? 'animate-spin' : ''} />
              내 성향 기준으로 전체 재분석
            </button>
          )}
          {allApps.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedApplicantId(null);
                onClearApplicants();
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-bold ${subCard}`}
            >
              목록 비우기
            </button>
          )}
        </div>
      </div>

      {activeView === 'library' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: '재내원·차트', path: '/happycall' },
            { label: '월별 매출', path: '/details' },
            { label: '초진 분석', path: '/first-visit' },
            { label: '카드 지출', path: '/cards' },
            { label: '직업 찾기', path: '/career-finder' },
            { label: '직원 관리', path: '/settings/staff' },
          ].map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => onNavigate(link.path)}
              className={`rounded-2xl p-3 text-left text-xs font-bold flex items-center justify-between hover:border-[#0064E0] transition-colors ${card}`}
            >
              <span>{link.label}</span>
              <ArrowUpRight size={13} className="text-[#0064E0]" />
            </button>
          ))}
        </div>
      )}

      {/* Upload Controls */}
      <div className={`rounded-3xl p-5 space-y-3 ${card}`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={clinicRegion}
            onChange={(e) => setClinicRegion(e.target.value)}
            placeholder="우리 한의원 근무 지역 (예: 대전 대덕구)"
            className={`rounded-2xl px-3.5 py-2.5 text-xs focus:outline-none ${inputCls}`}
          />
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="채용 직무 (예: 치료실 간호조무사 / 데스크)"
            className={`rounded-2xl px-3.5 py-2.5 text-xs focus:outline-none ${inputCls}`}
          />
          <button
            type="button"
            disabled={analyzingApplicants || !applicantText.trim()}
            onClick={onAnalyzeApplicantText}
            className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40"
          >
            {analyzingApplicants ? '분석 중...' : '붙여넣은 메일/이력서 분석'}
          </button>
        </div>

        <textarea
          rows={2}
          value={applicantText}
          onChange={(e) => setApplicantText(e.target.value)}
          placeholder="사람인 알림 메일 본문이나 이력서 요약을 붙여 넣어 분석할 수도 있습니다. (원장님 전용 암호화 보관)"
          className={`w-full rounded-2xl px-4 py-2.5 text-xs resize-none focus:outline-none ${inputCls}`}
        />
      </div>

      {/* Grade Filters + Clickable Resume Cards */}
      {allApps.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {(
              [
                { id: 'ALL', label: `전체 (${allApps.length})` },
                { id: 'A', label: `A등급 (${countA})` },
                { id: 'B', label: `B등급 (${countB})` },
                { id: 'C', label: `C등급 (${countC})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setApplicantGradeFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full border transition-all ${
                  applicantGradeFilter === tab.id
                    ? tab.id === 'A'
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : tab.id === 'B'
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : tab.id === 'C'
                      ? 'bg-rose-600 border-rose-600 text-white'
                      : 'bg-[#0064E0] border-[#0064E0] text-white'
                    : `${card} ${muted}`
                }`}
              >
                {tab.label}
              </button>
            ))}
            <span className={`ml-auto text-[11px] ${muted}`}>
              카드를 클릭하면 이력서가 열립니다
            </span>
            {filteredApps.length > 0 && (
              <button
                type="button"
                onClick={() => openResumeModal(filteredApps[0])}
                className="px-3.5 py-1.5 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-black inline-flex items-center gap-1"
              >
                <FileText size={12} /> 이력서 연속 보기
              </button>
            )}
          </div>

          {filteredApps.length === 0 ? (
            <div className={`rounded-3xl p-8 text-center text-xs ${card} ${muted}`}>
              선택하신 {applicantGradeFilter}등급에 해당하는 지원자가 아직 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {filteredApps.map((a) => (
                <div
                  key={a.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openResumeModal(a)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openResumeModal(a);
                    }
                  }}
                  className={`rounded-3xl p-5 space-y-2.5 text-left cursor-pointer transition-all hover:border-[#0064E0] hover:shadow-md group ${card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                          a.grade === 'A'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : a.grade === 'B'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            : 'bg-rose-500/15 text-rose-500'
                        }`}
                      >
                        {a.grade}등급 · {a.fitScore}점
                      </span>
                      <span className="text-sm font-black">{a.maskedName}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          (a.distanceDelta || 0) > 0
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : (a.distanceDelta || 0) <= -14
                            ? 'bg-rose-500/15 text-rose-500'
                            : (a.distanceDelta || 0) < 0
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            : subCard
                        }`}
                      >
                        {a.distanceLabel || `지역 ${a.regionMatch}`}
                      </span>
                      {a.photoStatus === 'missing' && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500">
                          사진 없음 (-10점)
                        </span>
                      )}
                      {a.photoStatus === 'present' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300">
                          사진 있음
                        </span>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#0064E0]/10 group-hover:bg-[#0064E0] text-[#0064E0] group-hover:text-white text-[11px] font-black inline-flex items-center gap-1 shrink-0 transition-colors">
                      <FileText size={11} /> 이력서 열기
                    </span>
                  </div>

                  <p className={`text-xs ${muted}`}>
                    {a.jobTitle} · 경력 {a.careerSummary} · 지역 {a.applicantArea || a.desiredRegion} ({a.desiredSalary})
                  </p>

                  {a.directorFitComment && (
                    <div
                      className={`rounded-2xl p-3 text-xs leading-relaxed border ${
                        isDark
                          ? 'bg-[#0064E0]/12 border-[#0064E0]/35 text-slate-100'
                          : 'bg-[#F0F7FF] border-[#0064E0]/25 text-slate-800'
                      }`}
                    >
                      <p className="text-[10px] font-black text-[#0064E0] mb-1">
                        원장님 성향 맞춤 활용 코멘트
                      </p>
                      <p>{a.directorFitComment}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                    <div className={`rounded-2xl p-3 space-y-1 ${subCard}`}>
                      <p className="text-[11px] font-black text-emerald-600 dark:text-emerald-300">장점</p>
                      {a.strengths.length > 0 ? (
                        a.strengths.map((s, i) => (
                          <p key={i} className="text-[11px] leading-snug">
                            • {s}
                          </p>
                        ))
                      ) : (
                        <p className={`text-[11px] ${muted}`}>이력서 상세 확인 권장</p>
                      )}
                    </div>
                    <div className={`rounded-2xl p-3 space-y-1 ${subCard}`}>
                      <p className="text-[11px] font-black text-rose-500">단점</p>
                      {a.cautions.length > 0 ? (
                        a.cautions.map((c, i) => (
                          <p key={i} className="text-[11px] leading-snug">
                            • {c}
                          </p>
                        ))
                      ) : (
                        <p className={`text-[11px] ${muted}`}>눈에 띄는 감점 요인 없음</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Resume Viewer Modal (Encrypted PDF / Image / Structured Resume + AI Interview Guide) */}
      {selectedApplicant && (
        <div
          className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedApplicantId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-5xl h-[90vh] rounded-3xl overflow-hidden flex flex-col shadow-2xl border ${
              isDark
                ? 'bg-[#14171D] border-white/15 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Modal Header */}
            <div
              className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${
                isDark ? 'bg-[#101218] border-white/10' : 'bg-[#F7F8FA] border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                <span
                  className={`text-xs font-black px-2.5 py-1 rounded-full ${
                    selectedApplicant.grade === 'A'
                      ? 'bg-emerald-600 text-white'
                      : selectedApplicant.grade === 'B'
                      ? 'bg-amber-500 text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {selectedApplicant.grade}등급 · {selectedApplicant.fitScore}점
                </span>
                <h3 className="text-base font-black truncate">{selectedApplicant.maskedName}</h3>
                <span className={`text-xs truncate ${muted}`}>
                  {selectedApplicant.jobTitle} · 경력 {selectedApplicant.careerSummary}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Prev / Next within current grade */}
                {filteredApps.length > 1 && selectedApplicantIndex >= 0 && (
                  <div className="flex items-center gap-1 mr-1">
                    <button
                      type="button"
                      disabled={selectedApplicantIndex <= 0}
                      onClick={() => {
                        const prev = filteredApps[selectedApplicantIndex - 1];
                        if (prev) openResumeModal(prev);
                      }}
                      className={`p-1.5 rounded-full border disabled:opacity-30 ${card}`}
                      title="이전 지원자"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span className={`text-[11px] font-bold px-1 ${muted}`}>
                      {selectedApplicantIndex + 1}/{filteredApps.length}
                    </span>
                    <button
                      type="button"
                      disabled={selectedApplicantIndex >= filteredApps.length - 1}
                      onClick={() => {
                        const next = filteredApps[selectedApplicantIndex + 1];
                        if (next) openResumeModal(next);
                      }}
                      className={`p-1.5 rounded-full border disabled:opacity-30 ${card}`}
                      title="다음 지원자"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}

                {selectedApplicant.attachmentId && (
                  <a
                    href={`/api/ai-partner/applicants/file?id=${encodeURIComponent(
                      selectedApplicant.attachmentId
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${subCard} hover:border-[#0064E0]`}
                  >
                    새 창 <ExternalLink size={12} />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (!confirm('이 지원자와 암호화된 이력서 파일을 삭제할까요?')) return;
                    const idToDelete = selectedApplicant.id;
                    setSelectedApplicantId(null);
                    onDeleteApplicant(idToDelete);
                  }}
                  className="p-2 rounded-full bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white transition-colors"
                  title="이 지원자 삭제"
                >
                  <Trash2 size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedApplicantId(null)}
                  className={`p-2 rounded-full ${subCard}`}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Sub-bar: Tabs + Encryption Notice */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                isDark ? 'border-white/10' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {selectedApplicant.attachmentId && (
                  <button
                    type="button"
                    onClick={() => setResumeModalTab('file')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-black inline-flex items-center gap-1.5 ${
                      resumeModalTab === 'file' ? 'bg-[#0064E0] text-white' : `${subCard} ${muted}`
                    }`}
                  >
                    <FileText size={13} /> 이력서 원본 보기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setResumeModalTab('analysis')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-black inline-flex items-center gap-1.5 ${
                    resumeModalTab === 'analysis' || !selectedApplicant.attachmentId
                      ? 'bg-[#0064E0] text-white'
                      : `${subCard} ${muted}`
                  }`}
                >
                  <Sparkles size={13} /> 원장님 성향 분석 · 장점/단점
                </button>
              </div>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300 inline-flex items-center gap-1">
                <Lock size={11} /> 원장님 전용 암호화 보관 (타 계정·직원 열람 불가)
              </span>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {selectedApplicant.attachmentId && resumeModalTab === 'file' ? (
                <div className="w-full h-full min-h-[520px] flex items-center justify-center bg-slate-950/90 p-2 sm:p-4">
                  {selectedApplicant.attachmentMime?.startsWith('image/') ? (
                    <img
                      src={`/api/ai-partner/applicants/file?id=${encodeURIComponent(
                        selectedApplicant.attachmentId
                      )}`}
                      alt={`${selectedApplicant.maskedName} 이력서`}
                      className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
                    />
                  ) : (
                    <iframe
                      src={`/api/ai-partner/applicants/file?id=${encodeURIComponent(
                        selectedApplicant.attachmentId
                      )}`}
                      title={`${selectedApplicant.maskedName} 이력서 PDF`}
                      className="w-full h-full min-h-[600px] rounded-xl bg-white"
                    />
                  )}
                </div>
              ) : (
                <div className="p-5 sm:p-6 space-y-5 max-w-4xl mx-auto">
                  {/* Basic Resume Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className={`rounded-2xl p-3.5 ${subCard}`}>
                      <p className={`text-[10px] font-bold ${muted}`}>총 경력</p>
                      <p className="text-sm font-black mt-0.5">{selectedApplicant.careerSummary}</p>
                    </div>
                    <div className={`rounded-2xl p-3.5 ${subCard}`}>
                      <p className={`text-[10px] font-bold ${muted}`}>희망 근무지</p>
                      <p className="text-sm font-black mt-0.5">
                        {selectedApplicant.desiredRegion} ({selectedApplicant.regionMatch})
                      </p>
                    </div>
                    <div className={`rounded-2xl p-3.5 ${subCard}`}>
                      <p className={`text-[10px] font-bold ${muted}`}>희망 급여</p>
                      <p className="text-sm font-black mt-0.5">{selectedApplicant.desiredSalary}</p>
                    </div>
                    <div className={`rounded-2xl p-3.5 ${subCard}`}>
                      <p className={`text-[10px] font-bold ${muted}`}>학력 / 원본 형식</p>
                      <p className="text-xs font-black mt-0.5 truncate">
                        {selectedApplicant.resumeDetail?.education ||
                          (selectedApplicant.sourceFileType || 'text').toUpperCase()}
                      </p>
                    </div>
                  </div>

                  {/* Career History & Qualifications */}
                  {(selectedApplicant.resumeDetail?.careerHistory?.length ||
                    selectedApplicant.resumeDetail?.qualifications?.length ||
                    selectedApplicant.resumeDetail?.skills?.length ||
                    selectedApplicant.resumeDetail?.selfIntroSummary) && (
                    <div className={`rounded-3xl p-5 space-y-4 ${subCard}`}>
                      <h4 className="text-sm font-black flex items-center gap-1.5">
                        <FileText size={15} className="text-[#0064E0]" />
                        이력서 핵심 내용 (개인정보 자동 제외)
                      </h4>

                      {selectedApplicant.resumeDetail?.careerHistory &&
                        selectedApplicant.resumeDetail.careerHistory.length > 0 && (
                          <div className="space-y-1">
                            <p className={`text-[11px] font-black ${muted}`}>주요 경력 사항</p>
                            {selectedApplicant.resumeDetail.careerHistory.map((item, idx) => (
                              <p key={idx} className="text-xs leading-relaxed">
                                • {item}
                              </p>
                            ))}
                          </div>
                        )}

                      {((selectedApplicant.resumeDetail?.qualifications?.length || 0) > 0 ||
                        (selectedApplicant.resumeDetail?.skills?.length || 0) > 0) && (
                        <div className="flex flex-wrap gap-1.5">
                          {(selectedApplicant.resumeDetail?.qualifications || []).map((q, i) => (
                            <span
                              key={`q_${i}`}
                              className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[11px] font-bold"
                            >
                              자격: {q}
                            </span>
                          ))}
                          {(selectedApplicant.resumeDetail?.skills || []).map((sk, i) => (
                            <span
                              key={`s_${i}`}
                              className="px-2.5 py-1 rounded-full bg-[#0064E0]/12 text-[#0064E0] text-[11px] font-bold"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}

                      {selectedApplicant.resumeDetail?.selfIntroSummary && (
                        <div className="space-y-1">
                          <p className={`text-[11px] font-black ${muted}`}>자기소개 · 경력 요약</p>
                          <p className="text-xs leading-relaxed whitespace-pre-wrap">
                            {selectedApplicant.resumeDetail.selfIntroSummary}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Director Personality Fit Utilization Comment */}
                  {selectedApplicant.directorFitComment && (
                    <div
                      className={`rounded-3xl p-5 space-y-2 border ${
                        isDark
                          ? 'bg-[#0064E0]/12 border-[#0064E0]/35 text-slate-100'
                          : 'bg-[#F0F7FF] border-[#0064E0]/25 text-slate-800'
                      }`}
                    >
                      <p className="text-xs font-black text-[#0064E0]">
                        원장님 성향 맞춤 활용 코멘트
                      </p>
                      <p className="text-sm leading-relaxed">
                        {selectedApplicant.directorFitComment}
                      </p>
                    </div>
                  )}

                  {/* Pros & Cons Only */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className={`rounded-3xl p-4 space-y-1.5 ${subCard}`}>
                      <p className="text-xs font-black text-emerald-600 dark:text-emerald-300">
                        장점
                      </p>
                      {selectedApplicant.strengths.length > 0 ? (
                        selectedApplicant.strengths.map((s, i) => (
                          <p key={i} className="text-xs leading-relaxed">
                            • {s}
                          </p>
                        ))
                      ) : (
                        <p className={`text-xs ${muted}`}>추가 경력 면접 확인 권장</p>
                      )}
                    </div>

                    <div className={`rounded-3xl p-4 space-y-1.5 ${subCard}`}>
                      <p className="text-xs font-black text-rose-500">
                        단점
                      </p>
                      {selectedApplicant.cautions.length > 0 ? (
                        selectedApplicant.cautions.map((c, i) => (
                          <p key={i} className="text-xs leading-relaxed">
                            • {c}
                          </p>
                        ))
                      ) : (
                        <p className={`text-xs ${muted}`}>특이 감점 요인 없음</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const app = selectedApplicant;
                        setSelectedApplicantId(null);
                        onAskInChat(
                          `${app.maskedName} 지원자(${app.grade}등급 ${app.fitScore}점, 경력 ${app.careerSummary}, 지역 ${app.applicantArea || app.desiredRegion})를 내 성향에 맞춰 어떻게 활용하고 면접에서 무엇을 확인할지 더 자세히 정리해줘.`
                        );
                      }}
                      className="px-4 py-2 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageSquare size={13} /> 이 지원자 활용법 더 대화하기
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
