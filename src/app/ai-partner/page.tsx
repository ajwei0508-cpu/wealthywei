'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Send,
  Sparkles,
  Stethoscope,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  AiPartnerStoreData,
  ClinicLiveSnapshot,
  ClinicMission,
  DirectorPersonalityAnswers,
  MissionTarget,
  TrackedIssue,
} from '@/types/aiPartner';

const DEFAULT_ANSWERS: DirectorPersonalityAnswers = {
  primaryGoal: 'retention',
  managementStyle: 'delegator',
  feedbackStyle: 'short_checklist',
  clinicStage: 'stable',
  painPoint: 'dropoff',
  teamSize: 'small',
};

const PERSONALITY_QUESTIONS: Array<{
  key: keyof DirectorPersonalityAnswers;
  title: string;
  options: Array<{ value: string; label: string; desc: string }>;
}> = [
  {
    key: 'primaryGoal',
    title: '1. 지금 원장님께 가장 먼저 필요한 목표는?',
    options: [
      { value: 'retention', label: '재내원·단골 지키기', desc: '한 번 온 환자의 이탈을 막고 치료 완주율 높이기' },
      { value: 'new_patients', label: '신환·초진 늘리기', desc: '지역 유입과 검색 노출, 초진 환자 수 확장' },
      { value: 'non_covered', label: '비급여 매출 안정화', desc: '한약·추나·약침의 자연스러운 안내와 객단가 개선' },
      { value: 'staff_automation', label: '직원 자동화·위임', desc: '원장님 손을 덜어 시스템으로 굴러가는 한의원' },
    ],
  },
  {
    key: 'managementStyle',
    title: '2. 평소 운영 스타일에 가장 가까운 것은?',
    options: [
      { value: 'hands_on', label: '직접 챙기는 현장형', desc: '진료부터 상담·마감까지 내가 직접 확인해야 안심됨' },
      { value: 'delegator', label: '핵심만 보고받는 위임형', desc: '나는 진료에 집중하고 반복 업무는 직원에게 맡김' },
      { value: 'system_builder', label: '기준표·루틴 구축형', desc: '누가 해도 똑같은 결과가 나오는 매뉴얼을 중시함' },
    ],
  },
  {
    key: 'feedbackStyle',
    title: '3. AI 파트너가 어떤 말투로 조언해 드리면 좋을까요?',
    options: [
      { value: 'short_checklist', label: '짧은 결론 + 할 일 목록', desc: '바쁜 진료 중 바로 볼 수 있게 핵심 3줄과 체크리스트' },
      { value: 'direct_numbers', label: '직설적 + 숫자 중심', desc: '돌려 말하지 않고 문제 수치를 분명히 짚어 주기' },
      { value: 'warm_coaching', label: '따뜻한 코칭·격려형', desc: '부담을 덜어 주며 차근차근 함께 풀어가는 말투' },
    ],
  },
  {
    key: 'clinicStage',
    title: '4. 현재 우리 한의원의 단계는?',
    options: [
      { value: 'early', label: '개원 초기', desc: '자리 잡는 중, 초진 경험과 리뷰 확보가 중요' },
      { value: 'growing', label: '성장 구간', desc: '환자가 늘며 동선·직원 역할 분담이 바빠지는 단계' },
      { value: 'stable', label: '안정 운영', desc: '꾸준히 오지만 이탈·누수를 줄이고 싶은 단계' },
      { value: 'plateau', label: '정체 돌파 필요', desc: '매출·신환이 비슷해 새로운 돌파구가 필요한 단계' },
    ],
  },
  {
    key: 'painPoint',
    title: '5. 지금 가장 신경 쓰이는 고민 1가지는?',
    options: [
      { value: 'dropoff', label: '재내원·예정치료 이탈', desc: '오다 안 오는 환자, 권유 후 멈춘 치료가 아까움' },
      { value: 'closing', label: '상담·비급여 설명 부담', desc: '환자에게 부담 없이 설명하는 흐름을 잡고 싶음' },
      { value: 'staff_execution', label: '직원 실행·루틴 편차', desc: '얘기할 때만 반짝하고 다시 흐지부지됨' },
      { value: 'marketing', label: '유입·마케팅 효율 불명확', desc: '어디서 환자가 오는지 감으로만 판단 중' },
      { value: 'director_fatigue', label: '원장님 체력·시간 부족', desc: '경영까지 챙기려니 늘 시간이 모자람' },
    ],
  },
  {
    key: 'teamSize',
    title: '6. 함께 일하는 직원 규모는?',
    options: [
      { value: 'solo', label: '1인 원장 / 최소 인력', desc: '원장님 혼자 5분 안에 끝낼 미션이 적합' },
      { value: 'small', label: '직원 1~2명', desc: '원장님 + 소수 데스크가 함께 나누는 미션' },
      { value: 'medium', label: '직원 3~5명', desc: '데스크·치료실 역할 분담이 가능한 규모' },
      { value: 'large', label: '직원 6명 이상', desc: '부서별 책임자와 체크리스트 운영 규모' },
    ],
  },
];

function renderSimpleMarkdown(text: string) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className="text-[13px] font-black text-amber-300 pt-1.5">
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} className="text-sm font-black text-amber-200 pt-1.5">
              {trimmed.slice(3)}
            </h3>
          );
        }

        const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('• ');
        const rawContent = isBullet ? trimmed.slice(2) : trimmed;
        const segments = rawContent.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);

        const rendered = segments.map((seg, idx) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return (
              <strong key={idx} className="font-bold text-white">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          if (seg.startsWith('*') && seg.endsWith('*')) {
            return (
              <em key={idx} className="italic text-emerald-200">
                {seg.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={idx}>{seg}</React.Fragment>;
        });

        if (isBullet) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-amber-400 mt-0.5 shrink-0">•</span>
              <p className="text-slate-200">{rendered}</p>
            </div>
          );
        }
        return (
          <p key={i} className="text-slate-200">
            {rendered}
          </p>
        );
      })}
    </div>
  );
}

export default function AiPartnerPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [store, setStore] = useState<AiPartnerStoreData | null>(null);
  const [snapshot, setSnapshot] = useState<ClinicLiveSnapshot | null>(null);
  const [directorName, setDirectorName] = useState('원장');

  // Personality Modal
  const [isPersonalityOpen, setIsPersonalityOpen] = useState(false);
  const [answers, setAnswers] = useState<DirectorPersonalityAnswers>(DEFAULT_ANSWERS);
  const [savingPersonality, setSavingPersonality] = useState(false);

  // Chat
  const [chatInput, setChatInput] = useState('');
  const [chatMode, setChatMode] = useState<'fast' | 'deep'>('fast');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Right boards
  const [issueFilter, setIssueFilter] = useState<'open' | 'resolved'>('open');
  const [missionFilter, setMissionFilter] = useState<'전체' | MissionTarget>('전체');
  const [showAddMission, setShowAddMission] = useState(false);
  const [newMissionTarget, setNewMissionTarget] = useState<MissionTarget>('직원');
  const [newMissionTitle, setNewMissionTitle] = useState('');
  const [newMissionDesc, setNewMissionDesc] = useState('');

  const fetchState = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/ai-partner', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || '데이터를 불러오지 못했습니다.');
      }
      setStore(data.store);
      setSnapshot(data.snapshot);
      if (data.directorName) setDirectorName(data.directorName);
      if (data.store?.personality?.answers) {
        setAnswers(data.store.personality.answers);
      }
    } catch (err: any) {
      toast.error(err?.message || '불러오기 오류');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [store?.messages?.length, sendingChat]);

  const handleSavePersonality = async () => {
    try {
      setSavingPersonality(true);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_personality', answers }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '저장 실패');
      setStore(data.store);
      setSnapshot(data.snapshot);
      setIsPersonalityOpen(false);
      toast.success(`원장님 성향 분석 완료: ${data.store.personality?.archetype}`);
    } catch (err: any) {
      toast.error(err?.message || '성향 저장 실패');
    } finally {
      setSavingPersonality(false);
    }
  };

  const handleRescan = async () => {
    try {
      setRescanning(true);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rescan' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '재점검 실패');
      setStore(data.store);
      setSnapshot(data.snapshot);
      toast.success(
        data.autoResolvedCount > 0
          ? `재점검 완료 · 해결 확인 ${data.autoResolvedCount}건 자동 정리됨`
          : `차트 재점검 완료 · 확인 필요 ${data.triggeredCount}건 반영`
      );
    } catch (err: any) {
      toast.error(err?.message || '재점검 오류');
    } finally {
      setRescanning(false);
    }
  };

  const handleSendChat = async (presetText?: string) => {
    const text = (presetText ?? chatInput).trim();
    if (!text || sendingChat) return;
    setChatInput('');
    setSendingChat(true);

    // Optimistic user message
    const tempId = `temp_${Date.now()}`;
    setStore((prev) =>
      prev
        ? {
            ...prev,
            messages: [
              ...prev.messages,
              { id: tempId, role: 'user', content: text, createdAt: new Date().toISOString() },
            ],
          }
        : prev
    );

    try {
      const res = await fetch('/api/ai-partner/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, mode: chatMode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '응답 실패');
      setStore(data.store);
      setSnapshot(data.snapshot);
      if (data.reply?.createdMissionIds?.length > 0) {
        toast.success(`새 미션 ${data.reply.createdMissionIds.length}건이 오른쪽 보드에 등록되었습니다.`);
      }
    } catch (err: any) {
      toast.error(err?.message || '대화 오류');
    } finally {
      setSendingChat(false);
    }
  };

  const handleResetChat = async () => {
    if (!confirm('대화 기록을 정리하고 오늘의 새 브리핑으로 다시 시작할까요?')) return;
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_chat' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '초기화 실패');
      setStore(data.store);
      toast.success('새 브리핑으로 대화를 시작합니다.');
    } catch (err: any) {
      toast.error(err?.message || '초기화 오류');
    }
  };

  const handleUpdateIssueStatus = async (issue: TrackedIssue, status: TrackedIssue['status']) => {
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_issue', issueId: issue.id, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '변경 실패');
      setStore(data.store);
      toast.success(status === 'resolved' ? '해결 완료로 표시했습니다.' : '상태를 변경했습니다.');
    } catch (err: any) {
      toast.error(err?.message || '변경 오류');
    }
  };

  const handleToggleMission = async (mission: ClinicMission) => {
    const nextStatus = mission.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_mission', missionId: mission.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '변경 실패');
      setStore(data.store);
      if (nextStatus === 'completed') {
        toast.success(`미션 완료! (${mission.target})`);
      }
    } catch (err: any) {
      toast.error(err?.message || '미션 변경 오류');
    }
  };

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMissionTitle.trim()) return;
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_mission',
          target: newMissionTarget,
          title: newMissionTitle.trim(),
          description: newMissionDesc.trim() || newMissionTitle.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '등록 실패');
      setStore(data.store);
      setNewMissionTitle('');
      setNewMissionDesc('');
      setShowAddMission(false);
      toast.success('새 미션을 등록했습니다.');
    } catch (err: any) {
      toast.error(err?.message || '미션 등록 오류');
    }
  };

  const openIssues = useMemo(
    () => (store?.issues || []).filter((i) => i.status === 'open' || i.status === 'in_progress'),
    [store?.issues]
  );
  const resolvedIssues = useMemo(
    () => (store?.issues || []).filter((i) => i.status === 'resolved' || i.status === 'snoozed'),
    [store?.issues]
  );
  const visibleIssues = issueFilter === 'open' ? openIssues : resolvedIssues;

  const visibleMissions = useMemo(() => {
    const list = store?.missions || [];
    if (missionFilter === '전체') return list;
    return list.filter((m) => m.target === missionFilter);
  }, [store?.missions, missionFilter]);

  const completedMissionCount = useMemo(
    () => (store?.missions || []).filter((m) => m.status === 'completed').length,
    [store?.missions]
  );
  const totalMissionCount = store?.missions?.length || 0;
  const missionPct =
    totalMissionCount > 0 ? Math.round((completedMissionCount / totalMissionCount) * 100) : 0;

  const quickPrompts = useMemo(() => {
    const prompts = ['지금 미해결 문제 중 뭐부터 해결하면 좋을까?'];
    if ((snapshot?.happycall.plannedTreatmentDropoffCount || 0) > 0) {
      prompts.push('예정치료 미진행 환자 데스크 안부 멘트 써줘');
    } else {
      prompts.push('이번 주 우리 한의원에 꼭 필요한 직원 미션 1개 등록해줘');
    }
    prompts.push('진료 마무리 때 재내원을 높이는 한 줄 멘트 추천해줘');
    prompts.push('우리 한의원 성향과 매출 흐름을 깊이 진단해줘');
    return prompts;
  }, [snapshot]);

  return (
    <DashboardLayout>
      <div className="min-h-screen p-5 lg:p-8 text-white space-y-6">
        {/* Top Header */}
        <header className="bg-gradient-to-br from-[#083021] via-[#06261A] to-[#041D14] border border-emerald-500/20 rounded-3xl p-6 shadow-2xl">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-300 text-[11px] font-black">
                  <Sparkles size={12} /> 한의원 전담 AI 파트너
                </span>
                {store?.personality ? (
                  <button
                    type="button"
                    onClick={() => setIsPersonalityOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold hover:bg-emerald-500/25 transition-colors"
                  >
                    <UserCheck size={12} /> {store.personality.archetype} · 성향 수정
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsPersonalityOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-[#031C13] text-[11px] font-black hover:bg-amber-300 transition-colors animate-pulse"
                  >
                    <Brain size={12} /> 1분 원장님 성향 진단 시작
                  </button>
                )}
              </div>
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-white">
                바른 AI 경영 파트너
              </h1>
              <p className="text-xs lg:text-sm text-emerald-100/70">
                {directorName} 원장님의 성향과 실제 차트를 함께 읽고, 먼저 문제를 짚어 해결될 때까지 반복해서 챙기는 협력 파트너입니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleRescan}
                disabled={rescanning || loading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/30 text-emerald-100 text-xs font-bold transition-all disabled:opacity-50"
              >
                <RefreshCw size={14} className={rescanning ? 'animate-spin' : ''} />
                차트 지금 재점검
              </button>
              <button
                type="button"
                onClick={() => setIsPersonalityOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-bold transition-all"
              >
                <UserCheck size={14} className="text-amber-300" />
                성향 분석 보기
              </button>
            </div>
          </div>

          {/* Live Chart Connection Strip */}
          {snapshot && (
            <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2.5 text-[11px]">
              <button
                type="button"
                onClick={() => router.push('/happycall')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors ${
                  snapshot.dataSources.okchartProfiles
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                }`}
              >
                <ClipboardCheck size={12} />
                오케이차트 프로필 {snapshot.happycall.totalProfiles.toLocaleString()}명
              </button>
              <button
                type="button"
                onClick={() => router.push('/happycall')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors ${
                  snapshot.dataSources.happycall
                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                    : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                }`}
              >
                <AlertTriangle size={12} />
                재내원 대상 {snapshot.happycall.goldenTimeTotal}명 (미확인 {snapshot.happycall.uncontactedCount}명)
              </button>
              <button
                type="button"
                onClick={() => router.push('/details')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors ${
                  snapshot.dataSources.clinicMetrics
                    ? 'bg-cyan-500/15 border-cyan-400/30 text-cyan-200'
                    : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                }`}
              >
                <TrendingUp size={12} />
                월별 매출 {snapshot.revenue.monthsCount}개월
                {snapshot.revenue.latestMonth ? ` (${snapshot.revenue.nonCoveredRatioPct}% 비급여)` : ''}
              </button>
              <button
                type="button"
                onClick={() => router.push('/first-visit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors ${
                  snapshot.dataSources.firstVisit
                    ? 'bg-teal-500/15 border-teal-400/30 text-teal-200'
                    : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                }`}
              >
                <Users size={12} />
                초진 분석 {snapshot.firstVisit.totalRows}건
                {snapshot.firstVisit.secondVisitRatePct !== null
                  ? ` (2회차 ${snapshot.firstVisit.secondVisitRatePct}%)`
                  : ''}
              </button>
            </div>
          )}
        </header>

        {loading ? (
          <div className="h-96 flex flex-col items-center justify-center gap-3 text-emerald-200/70">
            <Loader2 size={28} className="animate-spin text-amber-400" />
            <p className="text-sm font-semibold">차트 상태와 미해결 과제를 불러오는 중입니다...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* LEFT: Persistent Cooperative Chat */}
            <section className="xl:col-span-7 bg-[#083021]/90 border border-white/10 rounded-3xl shadow-2xl flex flex-col h-[calc(100vh-260px)] min-h-[560px] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#062419]/80">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300">
                    <MessageSquare size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-white">지속 협력 대화창</h2>
                    <p className="text-[11px] text-emerald-100/60">
                      어제 나눈 대화와 미해결 문제를 계속 기억하고 이어서 도와드립니다.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-xl bg-black/30 p-0.5 border border-white/10 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setChatMode('fast')}
                      className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-all ${
                        chatMode === 'fast'
                          ? 'bg-emerald-600 text-white'
                          : 'text-white/50 hover:text-white'
                      }`}
                    >
                      <Zap size={11} /> 빠른 대화
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatMode('deep')}
                      className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-all ${
                        chatMode === 'deep'
                          ? 'bg-amber-500 text-[#031C13]'
                          : 'text-white/50 hover:text-white'
                      }`}
                    >
                      <Brain size={11} /> 심층 자문
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetChat}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                    title="대화 새로고침"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
                {(store?.messages || []).map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3.5 shadow-lg ${
                        msg.role === 'user'
                          ? 'bg-amber-400/20 border border-amber-300/30 text-white'
                          : 'bg-[#041D14] border border-emerald-500/20 text-slate-100'
                      }`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="flex items-center gap-2 mb-1.5 text-[10px] font-black text-amber-300/90">
                          <Sparkles size={11} />
                          <span>바른 AI 파트너</span>
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-emerald-200/80 font-bold">
                            {msg.modelUsed === 'deep'
                              ? '심층 자문'
                              : msg.modelUsed === 'fast'
                              ? '빠른 분석'
                              : '자동 브리핑'}
                          </span>
                        </div>
                      )}
                      {renderSimpleMarkdown(msg.content)}
                      {msg.createdMissionIds && msg.createdMissionIds.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-white/10 text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                          <Target size={12} /> 새 미션 {msg.createdMissionIds.length}건이 오른쪽 보드에 자동 등록되었습니다.
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {sendingChat && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl px-4 py-3 bg-[#041D14] border border-emerald-500/20 flex items-center gap-2 text-xs text-emerald-200">
                      <Loader2 size={14} className="animate-spin text-amber-400" />
                      차트와 미해결 과제를 참고해 답변을 정리 중입니다...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Quick starters + Input */}
              <div className="p-4 border-t border-white/10 bg-[#062419]/80 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSendChat(q)}
                      disabled={sendingChat}
                      className="text-[11px] font-semibold px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/30 text-emerald-100/85 hover:text-white transition-all disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendChat();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="경영 질문, 직원 미션 등록 요청, 환자 응대 멘트 등을 편하게 말씀해 주세요..."
                    className="flex-1 bg-[#031C13] border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder-white/35 focus:outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#031C13] font-black text-xs inline-flex items-center gap-1.5 transition-all disabled:opacity-40"
                  >
                    <Send size={14} /> 전송
                  </button>
                </form>
              </div>
            </section>

            {/* RIGHT: Issues Tracker + Tailored Missions */}
            <div className="xl:col-span-5 space-y-6">
              {/* Board 1: Proactive Issues & Repeat-Nagging */}
              <section className="bg-[#083021]/90 border border-white/10 rounded-3xl p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-white flex items-center gap-2">
                      <AlertTriangle size={16} className="text-rose-400" />
                      선제 진단 · 미해결 반복 추적
                    </h2>
                    <p className="text-[11px] text-white/50 mt-0.5">
                      해결되지 않은 문제는 매일 횟수를 올려 다시 짚어 드립니다.
                    </p>
                  </div>
                  <div className="flex rounded-xl bg-black/30 p-0.5 border border-white/10 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setIssueFilter('open')}
                      className={`px-2.5 py-1 rounded-lg ${
                        issueFilter === 'open' ? 'bg-rose-500/30 text-rose-100' : 'text-white/50'
                      }`}
                    >
                      미해결 ({openIssues.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setIssueFilter('resolved')}
                      className={`px-2.5 py-1 rounded-lg ${
                        issueFilter === 'resolved'
                          ? 'bg-emerald-500/30 text-emerald-100'
                          : 'text-white/50'
                      }`}
                    >
                      해결됨 ({resolvedIssues.length})
                    </button>
                  </div>
                </div>

                {visibleIssues.length === 0 ? (
                  <div className="rounded-2xl bg-black/20 border border-white/5 p-5 text-center text-xs text-emerald-200/70">
                    {issueFilter === 'open'
                      ? '현재 급하게 해결해야 할 문제가 없습니다. 아주 좋은 흐름입니다!'
                      : '아직 해결 완료된 항목이 없습니다.'}
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
                    {visibleIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`rounded-2xl p-4 border space-y-2 ${
                          issue.status === 'resolved'
                            ? 'bg-black/20 border-emerald-500/20 opacity-80'
                            : issue.severity === '긴급'
                            ? 'bg-rose-950/35 border-rose-400/35'
                            : issue.severity === '주의'
                            ? 'bg-amber-950/25 border-amber-400/30'
                            : 'bg-[#041D14] border-white/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                  issue.severity === '긴급'
                                    ? 'bg-rose-500/25 text-rose-200'
                                    : issue.severity === '주의'
                                    ? 'bg-amber-500/25 text-amber-200'
                                    : 'bg-cyan-500/20 text-cyan-200'
                                }`}
                              >
                                {issue.severity}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-white/70">
                                {issue.category}
                              </span>
                              {issue.mentionCount >= 2 && issue.status !== 'resolved' && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-[#031C13]">
                                  <Repeat size={10} /> {issue.mentionCount}회째 지적 · 미해결
                                </span>
                              )}
                            </div>
                            <h3 className="text-xs font-black text-white leading-snug">
                              {issue.title}
                            </h3>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{issue.evidence}</p>
                        <p className="text-[11px] text-emerald-200/90 leading-relaxed">
                          → {issue.proposedSolution}
                        </p>
                        {issue.resolutionNote && (
                          <p className="text-[10px] text-emerald-300/80">
                            ✅ {issue.resolutionNote}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {issue.actionLink && (
                            <button
                              type="button"
                              onClick={() => router.push(issue.actionLink!)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                            >
                              {issue.actionLabel || '바로 이동'} <ArrowUpRight size={11} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              handleSendChat(`"${issue.title}" 문제를 해결할 구체적 실행 순서를 같이 잡아줘.`)
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-200"
                          >
                            <MessageSquare size={10} /> 대화로 해결
                          </button>
                          {issue.status !== 'resolved' ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateIssueStatus(issue, 'resolved')}
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 ml-auto"
                            >
                              <Check size={11} /> 해결 완료
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUpdateIssueStatus(issue, 'open')}
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-white/60 ml-auto"
                            >
                              다시 열기
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Board 2: Tailored Missions */}
              <section className="bg-[#083021]/90 border border-white/10 rounded-3xl p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-white flex items-center gap-2">
                      <Target size={16} className="text-amber-400" />
                      한의원 맞춤 미션 ({completedMissionCount}/{totalMissionCount})
                    </h2>
                    <p className="text-[11px] text-white/50 mt-0.5">
                      진료·직원·원장 역할별로 바로 실행할 과제를 관리합니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddMission((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 text-amber-200 text-[11px] font-bold"
                  >
                    <Plus size={12} /> 추가
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-black/30 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-500"
                      style={{ width: `${missionPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-white/50 font-semibold">
                    <span>실행 달성률</span>
                    <span>{missionPct}%</span>
                  </div>
                </div>

                {/* Target Filter */}
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  {(['전체', '진료', '직원', '원장경영'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMissionFilter(t)}
                      className={`px-2.5 py-1 rounded-xl border transition-colors ${
                        missionFilter === t
                          ? 'bg-emerald-600/40 border-emerald-400/40 text-white'
                          : 'bg-white/5 border-white/10 text-white/55 hover:text-white'
                      }`}
                    >
                      {t === '진료' ? '🩺 진료' : t === '직원' ? '👥 직원' : t === '원장경영' ? '👑 원장경영' : '전체'}
                    </button>
                  ))}
                </div>

                {/* Inline Add Mission Form */}
                {showAddMission && (
                  <form
                    onSubmit={handleCreateMission}
                    className="rounded-2xl bg-[#041D14] border border-amber-300/30 p-3.5 space-y-2.5"
                  >
                    <div className="flex gap-1.5">
                      {(['진료', '직원', '원장경영'] as MissionTarget[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setNewMissionTarget(t)}
                          className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border ${
                            newMissionTarget === t
                              ? 'bg-amber-400 text-[#031C13] border-amber-300'
                              : 'bg-white/5 text-white/60 border-white/10'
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
                      placeholder="미션 제목 (예: 데스크 오후 4시 VIP 안부 확인)"
                      className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/35 focus:outline-none focus:border-amber-400"
                    />
                    <textarea
                      rows={2}
                      value={newMissionDesc}
                      onChange={(e) => setNewMissionDesc(e.target.value)}
                      placeholder="구체적 실행 방법 (선택)"
                      className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-white/35 focus:outline-none focus:border-amber-400 resize-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddMission(false)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 text-white/60 text-xs font-bold"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-[#031C13] text-xs font-black"
                      >
                        등록하기
                      </button>
                    </div>
                  </form>
                )}

                {/* Mission List */}
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
                  {visibleMissions.length === 0 ? (
                    <div className="rounded-2xl bg-black/20 border border-white/5 p-4 text-center text-xs text-white/50">
                      해당 분류의 미션이 없습니다.
                    </div>
                  ) : (
                    visibleMissions.map((m) => {
                      const done = m.status === 'completed';
                      return (
                        <div
                          key={m.id}
                          className={`rounded-2xl p-3.5 border transition-all ${
                            done
                              ? 'bg-black/20 border-emerald-500/20 opacity-70'
                              : 'bg-[#041D14] border-white/10 hover:border-emerald-400/30'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => handleToggleMission(m)}
                              className="mt-0.5 text-amber-400 hover:scale-110 transition-transform shrink-0"
                            >
                              {done ? (
                                <CheckCircle2 size={18} className="text-emerald-400" />
                              ) : (
                                <Circle size={18} className="text-white/40 hover:text-amber-300" />
                              )}
                            </button>
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                                    m.target === '진료'
                                      ? 'bg-teal-500/20 text-teal-200'
                                      : m.target === '직원'
                                      ? 'bg-cyan-500/20 text-cyan-200'
                                      : 'bg-amber-400/20 text-amber-200'
                                  }`}
                                >
                                  {m.target === '진료' ? (
                                    <Stethoscope size={10} />
                                  ) : m.target === '직원' ? (
                                    <Users size={10} />
                                  ) : (
                                    <Sparkles size={10} />
                                  )}
                                  {m.target}
                                </span>
                                <span className="text-[10px] text-white/40 font-semibold">
                                  {m.dueLabel}
                                </span>
                              </div>
                              <p
                                className={`text-xs font-bold leading-snug ${
                                  done ? 'line-through text-white/50' : 'text-white'
                                }`}
                              >
                                {m.title}
                              </p>
                              <p className="text-[11px] text-slate-300/85 leading-relaxed">
                                {m.description}
                              </p>
                              {!done && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSendChat(
                                      `"${m.title}" 미션을 ${m.target} 입장에서 바로 실행할 수 있게 멘트와 체크리스트로 풀어줘.`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300/90 hover:text-amber-200 pt-0.5"
                                >
                                  <MessageSquare size={10} /> 실행 멘트·코칭 받기
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* 1-Minute Director Personality Modal */}
        {isPersonalityOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-2xl max-h-[90vh] bg-[#06261A] border border-emerald-500/30 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-white flex items-center gap-2">
                    <Brain size={18} className="text-amber-400" />
                    1분 원장님 성향 분석
                  </h3>
                  <p className="text-xs text-emerald-100/65 mt-0.5">
                    6가지만 고르시면 파트너의 말투, 문제 우선순위, 진료·직원 미션이 원장님께 맞춰 바뀝니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPersonalityOpen(false)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
                {store?.personality && (
                  <div className="rounded-2xl bg-[#041D14] border border-amber-300/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-amber-300">
                        현재 유형: {store.personality.archetype}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {store.personality.archetypeSummary}
                    </p>
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      {[
                        { label: '성장 추진력', val: store.personality.traits.growthDrive },
                        { label: '재진·내실 집중', val: store.personality.traits.retentionFocus },
                        { label: '시스템·위임도', val: store.personality.traits.delegationLevel },
                        { label: '진료 몰입도', val: store.personality.traits.clinicalFocus },
                      ].map((tr) => (
                        <div key={tr.label} className="space-y-1">
                          <div className="flex justify-between text-[10px] font-bold text-white/70">
                            <span>{tr.label}</span>
                            <span>{tr.val}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${tr.val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {PERSONALITY_QUESTIONS.map((q) => (
                  <div key={q.key} className="space-y-2">
                    <p className="text-xs font-black text-white">{q.title}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const active = answers[q.key] === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.key]: opt.value as any,
                              }))
                            }
                            className={`text-left p-3 rounded-2xl border transition-all ${
                              active
                                ? 'bg-amber-400/15 border-amber-300 text-white shadow-lg'
                                : 'bg-black/20 border-white/10 text-white/70 hover:bg-white/5'
                            }`}
                          >
                            <p className="text-xs font-bold">{opt.label}</p>
                            <p className="text-[10px] text-white/55 mt-0.5 leading-snug">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-6 py-4 border-t border-white/10 flex justify-end gap-2 bg-[#041D14]">
                <button
                  type="button"
                  onClick={() => setIsPersonalityOpen(false)}
                  className="px-4 py-2.5 rounded-2xl bg-white/5 text-white/70 text-xs font-bold"
                >
                  닫기
                </button>
                <button
                  type="button"
                  onClick={handleSavePersonality}
                  disabled={savingPersonality}
                  className="px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingPersonality ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  분석 저장하고 맞춤 브리핑 받기
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
