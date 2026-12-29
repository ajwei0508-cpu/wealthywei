'use client';

import React, { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ExternalLink,
  Globe,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquare,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { resolveClinicMenuPermissions } from '@/lib/menuPermissions';
import {
  AGENT_TEAM_CATALOG,
  canDirectorHireTeam,
  ensureAgentTeamsState,
  type AgentTeamDefinition,
} from '@/lib/agentTeamCatalog';
import type {
  AgentEvolutionCategory,
  AgentTeamCategoryGroup,
  AgentTeamId,
  AiPartnerStoreData,
} from '@/types/aiPartner';

interface AgentTeamsViewProps {
  isDark: boolean;
  store: AiPartnerStoreData | null;
  partnerName: string;
  onStoreUpdated: (nextStore: AiPartnerStoreData) => void;
  onDirectCallTeam: (teamId: AgentTeamId) => void;
  onJumpToMainChat: () => void;
  onNavigate: (path: string) => void;
}

const GROUP_SECTIONS: Array<{
  id: AgentTeamCategoryGroup;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'base',
    title: '기본 운영 · 전략 4팀',
    subtitle: '상표·특허 전담 변리사 팀과 재무·성향·채용 핵심 운영 팀입니다.',
  },
  {
    id: 'consulting',
    title: '바른컨설팅 핵심 5팀',
    subtitle: '바른컨설팅 승인 원장님 전용으로 활성화되며, 미승인 시 자동 잠금됩니다.',
  },
  {
    id: 'course',
    title: '전문 과정 4팀',
    subtitle: '개원법 · 진료법 · 처방법 · 리프팅 중 승인받은 과정의 팀만 채용할 수 있습니다.',
  },
];

const PROPOSAL_META: Record<
  AgentEvolutionCategory,
  { label: string; clsDark: string; clsLight: string }
> = {
  system_issue: {
    label: '시스템·운영 문제점',
    clsDark: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    clsLight: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  user_pain: {
    label: '환자·사용자 불편 해결',
    clsDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    clsLight: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  management_idea: {
    label: '경영·수익 개선 설계',
    clsDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    clsLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export default function AgentTeamsView({
  isDark,
  store,
  partnerName,
  onStoreUpdated,
  onDirectCallTeam,
  onJumpToMainChat,
  onNavigate,
}: AgentTeamsViewProps) {
  const { data: session } = useSession();

  const perms = useMemo(
    () =>
      resolveClinicMenuPermissions({
        email: session?.user?.email,
        role: (session?.user as any)?.role,
        approvalStatus: (session?.user as any)?.approvalStatus,
        approvedCategories: (session?.user as any)?.approvedCategories,
        approvedCategory: (session?.user as any)?.approvedCategory,
        isBlocked: (session?.user as any)?.isBlocked,
      }),
    [session]
  );

  const teamsMap = useMemo(
    () => ensureAgentTeamsState(store?.agentTeams, perms),
    [store?.agentTeams, perms]
  );

  const [expandedTeamId, setExpandedTeamId] = useState<AgentTeamId | null>(null);
  const [togglingTeamId, setTogglingTeamId] = useState<AgentTeamId | null>(null);
  const [evolvingTeamId, setEvolvingTeamId] = useState<AgentTeamId | null>(null);
  const [savingRuleTeamId, setSavingRuleTeamId] = useState<AgentTeamId | null>(null);
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, string>>({});
  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});
  const [actingProposalId, setActingProposalId] = useState<string | null>(null);

  // Executive consolidated report & council meeting
  const [runningReport, setRunningReport] = useState(false);
  const [togglingAll, setTogglingAll] = useState(false);
  const [councilOpen, setCouncilOpen] = useState(false);
  const [councilTopic, setCouncilTopic] = useState('');
  const [councilTeamIds, setCouncilTeamIds] = useState<AgentTeamId[]>([]);
  const [runningCouncil, setRunningCouncil] = useState(false);

  const allowedDefs = useMemo(
    () => AGENT_TEAM_CATALOG.filter((def) => canDirectorHireTeam(def.id, perms)),
    [perms]
  );

  const hiredDefs = useMemo(
    () =>
      allowedDefs.filter((def) => teamsMap[def.id]?.hired),
    [allowedDefs, teamsMap]
  );

  const allAllowedHired = allowedDefs.length > 0 && hiredDefs.length === allowedDefs.length;

  const stats = useMemo(() => {
    let totalKnowledge = 0;
    let openProposals = 0;
    let totalEvolutions = 0;
    for (const def of AGENT_TEAM_CATALOG) {
      const rec = teamsMap[def.id];
      if (!rec) continue;
      totalKnowledge += rec.knowledgeEntries.length;
      openProposals += rec.proposals.filter((p) => p.status === 'proposed').length;
      totalEvolutions += rec.evolutionCount;
    }
    return {
      hiredCount: hiredDefs.length,
      totalKnowledge,
      openProposals,
      totalEvolutions,
    };
  }, [teamsMap, hiredDefs.length]);

  const cardBg = isDark
    ? 'bg-[#171A1F] border-white/10 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';
  const subCardBg = isDark
    ? 'bg-white/[0.03] border-white/10'
    : 'bg-slate-50 border-slate-200/80';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputCls = isDark
    ? 'bg-[#0F1115] border-white/15 text-white placeholder-slate-500 focus:border-[#0064E0]'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#0064E0]';

  const callTeamsApi = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/ai-partner/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '요청을 처리하지 못했습니다.');
    }
    if (data.store) onStoreUpdated(data.store);
    return data;
  };

  const handleToggleHireAll = async () => {
    const nextHired = !allAllowedHired;
    try {
      setTogglingAll(true);
      const data = await callTeamsApi({ action: 'hire_all_approved', hired: nextHired });
      toast.success(
        nextHired
          ? `승인된 ${data.changedCount || allowedDefs.length}개 팀을 모두 채용했습니다!`
          : '모든 팀을 잠시 쉬게 했습니다.'
      );
    } catch (err: any) {
      toast.error(err?.message || '일괄 변경 오류');
    } finally {
      setTogglingAll(false);
    }
  };

  const handleToggleHire = async (def: AgentTeamDefinition) => {
    if (!canDirectorHireTeam(def.id, perms)) {
      toast.error(`「${def.name}」은 ${def.requiredApprovalLabel} 권한이 있어야 채용할 수 있습니다.`);
      return;
    }
    const nextHired = !teamsMap[def.id]?.hired;
    try {
      setTogglingTeamId(def.id);
      await callTeamsApi({ action: 'toggle_hire', teamId: def.id, hired: nextHired });
      toast.success(
        nextHired
          ? `${def.name} 채용 완료! 이제 자가 학습과 보고를 시작할 수 있어요.`
          : `${def.name}을 잠시 쉬게 했습니다.`
      );
      if (nextHired) {
        setExpandedTeamId(def.id);
      }
    } catch (err: any) {
      toast.error(err?.message || '채용 상태 변경 오류');
    } finally {
      setTogglingTeamId(null);
    }
  };

  const handleSaveRules = async (teamId: AgentTeamId) => {
    const rules =
      ruleDrafts[teamId] !== undefined ? ruleDrafts[teamId] : teamsMap[teamId]?.customRules || '';
    try {
      setSavingRuleTeamId(teamId);
      await callTeamsApi({ action: 'save_rules', teamId, customRules: rules });
      toast.success('우리 한의원 전용 규칙을 비밀 저장했습니다.');
    } catch (err: any) {
      toast.error(err?.message || '규칙 저장 오류');
    } finally {
      setSavingRuleTeamId(null);
    }
  };

  const handleEvolveTeam = async (def: AgentTeamDefinition) => {
    const focusTopic = (topicDrafts[def.id] || '').trim();
    try {
      setEvolvingTeamId(def.id);
      const data = await callTeamsApi({
        action: 'evolve_team',
        teamId: def.id,
        focusTopic: focusTopic || undefined,
      });
      setTopicDrafts((prev) => ({ ...prev, [def.id]: '' }));
      setExpandedTeamId(def.id);
      toast.success(
        `${def.name} 자가 발전 완료! 최신 지식 1건 + 개선 설계 3건이 올라왔습니다.${
          data?.knowledge?.groundedByWeb ? ' (실시간 웹 검색 반영)' : ''
        }`
      );
    } catch (err: any) {
      toast.error(err?.message || '자가 발전 학습 오류');
    } finally {
      setEvolvingTeamId(null);
    }
  };

  const handleAdoptProposal = async (teamId: AgentTeamId, proposalId: string) => {
    try {
      setActingProposalId(proposalId);
      await callTeamsApi({ action: 'adopt_proposal', teamId, proposalId });
      toast.success('개선 제안을 채택해 목표·미션 보드에 바로 등록했습니다!');
    } catch (err: any) {
      toast.error(err?.message || '채택 실패');
    } finally {
      setActingProposalId(null);
    }
  };

  const handleDismissProposal = async (teamId: AgentTeamId, proposalId: string) => {
    try {
      setActingProposalId(proposalId);
      await callTeamsApi({ action: 'dismiss_proposal', teamId, proposalId });
      toast.success('해당 제안을 보류 처리했습니다.');
    } catch (err: any) {
      toast.error(err?.message || '보류 처리 오류');
    } finally {
      setActingProposalId(null);
    }
  };

  const handleConsolidatedReport = async () => {
    if (hiredDefs.length === 0) {
      toast.error('먼저 아래에서 1개 이상의 메뉴 팀을 채용해 주세요.');
      return;
    }
    try {
      setRunningReport(true);
      await callTeamsApi({ action: 'consolidated_report' });
      toast.success(`${partnerName} 전체 팀 종합 보고서를 대화창에 올렸습니다!`);
      onJumpToMainChat();
    } catch (err: any) {
      toast.error(err?.message || '종합 보고 생성 오류');
    } finally {
      setRunningReport(false);
    }
  };

  const handleRunCouncil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!councilTopic.trim()) {
      toast.error('임원회의에서 논의할 주제를 입력해 주세요.');
      return;
    }
    if (hiredDefs.length === 0) {
      toast.error('먼저 1개 이상의 팀을 채용해 주세요.');
      return;
    }
    try {
      setRunningCouncil(true);
      await callTeamsApi({
        action: 'executive_council',
        topic: councilTopic.trim(),
        teamIds: councilTeamIds.length > 0 ? councilTeamIds : undefined,
      });
      setCouncilTopic('');
      setCouncilOpen(false);
      toast.success('임원회의가 완료되어 대화창에 회의록과 최종 결론을 올렸습니다!');
      onJumpToMainChat();
    } catch (err: any) {
      toast.error(err?.message || '임원회의 소집 오류');
    } finally {
      setRunningCouncil(false);
    }
  };

  const toggleCouncilParticipant = (id: AgentTeamId) => {
    setCouncilTeamIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 5)
    );
  };

  if (!perms.isMaster) {
    return (
      <div className={`rounded-3xl border p-8 text-center space-y-3 ${cardBg}`}>
        <Lock size={28} className="mx-auto text-amber-500" />
        <h3 className="text-base font-black">마스터 전용 공간입니다</h3>
        <p className={`text-xs ${mutedText}`}>
          아지트 자가 발전 AI 팀은 마스터 관리자만 열람하고 운영할 수 있습니다.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Top Executive Command Banner */}
      <div className={`rounded-3xl border p-5 sm:p-6 space-y-5 ${cardBg}`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-500 text-[11px] font-black">
              <Sparkles size={12} /> 마스터 전용 (일반 원장님 비노출) · {partnerName} 총괄
            </div>
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              아지트 발전 전담 {AGENT_TEAM_CATALOG.length}개 AI 팀 본부
            </h2>
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              일반 원장님 화면에는 보이지 않는 마스터 전용 연구 본부입니다. {AGENT_TEAM_CATALOG.length}개 전담 팀이 최신 정보를 실시간 검색해
              <strong> 아지트 시스템 문제점 · 사용자 불편 · 경영 개선 설계</strong>를 지속적으로 제안합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={togglingAll || allowedDefs.length === 0}
              onClick={handleToggleHireAll}
              className={`px-3.5 py-2.5 rounded-2xl border text-xs font-black inline-flex items-center gap-1.5 transition-all disabled:opacity-45 ${
                allAllowedHired
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
              }`}
            >
              {togglingAll ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              {allAllowedHired ? `승인 ${allowedDefs.length}팀 전체 가동 중` : `승인 ${allowedDefs.length}팀 모두 채용`}
            </button>
            <button
              type="button"
              disabled={runningReport || hiredDefs.length === 0}
              onClick={handleConsolidatedReport}
              className="px-4 py-2.5 rounded-2xl bg-[#0064E0] hover:bg-[#0055C2] disabled:opacity-45 text-white text-xs font-black inline-flex items-center gap-2 shadow-sm transition-all"
            >
              {runningReport ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              {partnerName} 전체 팀 종합 보고
            </button>
            <button
              type="button"
              disabled={hiredDefs.length === 0}
              onClick={() => setCouncilOpen((v) => !v)}
              className={`px-4 py-2.5 rounded-2xl border text-xs font-black inline-flex items-center gap-1.5 transition-all disabled:opacity-45 ${
                isDark
                  ? 'bg-white/5 border-white/15 hover:bg-white/10 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-white'
              }`}
            >
              <Users size={14} /> 임원회의 소집
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: '채용 가동 중', value: `${stats.hiredCount} / 12팀`, accent: 'text-[#0064E0]' },
            { label: '누적 자가 학습', value: `${stats.totalEvolutions}회`, accent: 'text-emerald-500' },
            { label: '축적 전문 지식', value: `${stats.totalKnowledge}건`, accent: 'text-sky-500' },
            { label: '검토 대기 제안', value: `${stats.openProposals}건`, accent: 'text-amber-500' },
          ].map((item) => (
            <div key={item.label} className={`rounded-2xl border px-3.5 py-3 ${subCardBg}`}>
              <p className={`text-[10px] font-bold ${mutedText}`}>{item.label}</p>
              <p className={`text-base sm:text-lg font-black mt-0.5 ${item.accent}`}>{item.value}</p>
            </div>
          ))}
        </div>

        {/* Expandable Executive Council Drawer */}
        {councilOpen && (
          <form
            onSubmit={handleRunCouncil}
            className={`rounded-2xl border p-4 space-y-3 ${subCardBg}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black flex items-center gap-1.5">
                <Users size={14} className="text-[#0064E0]" />
                채용 팀장 임원회의 소집 (최대 5팀 참석 · {partnerName} 최종 결론)
              </p>
              <button
                type="button"
                onClick={() => setCouncilOpen(false)}
                className={`p-1 rounded-lg ${mutedText}`}
              >
                <X size={14} />
              </button>
            </div>
            <input
              type="text"
              value={councilTopic}
              onChange={(e) => setCouncilTopic(e.target.value)}
              placeholder="예: 이번 달 초진 환자가 2회차에 안 오는 문제와 비급여 상담 전환을 같이 개선하려면?"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-medium focus:outline-none ${inputCls}`}
            />
            <div className="space-y-1.5">
              <p className={`text-[11px] font-bold ${mutedText}`}>
                참석할 팀 선택 (선택 안 하면 채용 팀 중 4팀이 자동 참석합니다)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {hiredDefs.map((def) => {
                  const selected = councilTeamIds.includes(def.id);
                  return (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => toggleCouncilParticipant(def.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                        selected
                          ? 'bg-[#0064E0] border-[#0064E0] text-white'
                          : isDark
                          ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {selected ? '✓ ' : ''}
                      {def.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={runningCouncil || !councilTopic.trim()}
                className="px-4 py-2 rounded-xl bg-[#0064E0] hover:bg-[#0055C2] disabled:opacity-45 text-white text-xs font-black inline-flex items-center gap-1.5"
              >
                {runningCouncil ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                임원회의 시작하기
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 3 Grouped Sections (Strict Approval Separation) */}
      {GROUP_SECTIONS.map((section) => {
        const groupTeams = AGENT_TEAM_CATALOG.filter((d) => d.group === section.id);
        return (
          <section key={section.id} className="space-y-3">
            <div className="px-1">
              <h3 className="text-sm font-black">{section.title}</h3>
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>{section.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {groupTeams.map((def) => {
                const allowed = canDirectorHireTeam(def.id, perms);
                const rec = teamsMap[def.id];
                const hired = allowed && Boolean(rec?.hired);
                const expanded = expandedTeamId === def.id && allowed;
                const openProps = (rec?.proposals || []).filter((p) => p.status === 'proposed');
                const draftRules =
                  ruleDrafts[def.id] !== undefined
                    ? ruleDrafts[def.id]
                    : rec?.customRules || '';
                const isEvolving = evolvingTeamId === def.id;
                const isToggling = togglingTeamId === def.id;

                return (
                  <div
                    key={def.id}
                    className={`rounded-3xl border p-4 sm:p-5 flex flex-col gap-3.5 transition-all ${cardBg} ${
                      !allowed ? 'opacity-65' : hired ? 'ring-1 ring-[#0064E0]/25' : ''
                    } ${expanded ? 'md:col-span-2' : ''}`}
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: def.accentColor }}
                          />
                          <h4 className="text-sm font-black truncate">{def.name}</h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {def.menuLabel}
                          </span>
                          {hired && rec?.lastBriefing && (
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                rec.lastBriefing.statusLevel === '긴급'
                                  ? 'bg-rose-500/15 text-rose-500'
                                  : rec.lastBriefing.statusLevel === '주의'
                                  ? 'bg-amber-500/15 text-amber-500'
                                  : 'bg-emerald-500/15 text-emerald-500'
                              }`}
                            >
                              {rec.lastBriefing.statusLevel}
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] font-semibold ${mutedText}`}>
                          {def.leaderTitle} · {def.authorityFramework}
                        </p>
                      </div>

                      {/* Strict Approval Lock OR Hire Toggle */}
                      {!allowed ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-black shrink-0 ${
                            isDark
                              ? 'bg-white/5 text-slate-400 border border-white/10'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          <Lock size={11} /> {def.requiredApprovalLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleHire(def)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 inline-flex items-center gap-1 transition-all ${
                            hired
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25'
                              : 'bg-[#0064E0] hover:bg-[#0055C2] text-white'
                          }`}
                        >
                          {isToggling ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : hired ? (
                            <Check size={12} />
                          ) : null}
                          {hired ? '채용 중' : '채용하기'}
                        </button>
                      )}
                    </div>

                    <p className={`text-xs leading-relaxed ${mutedText}`}>{def.missionSummary}</p>

                    {/* Latest Team Briefing Preview */}
                    {hired && rec?.lastBriefing && (
                      <div className={`rounded-2xl border px-3.5 py-2.5 text-xs space-y-1 ${subCardBg}`}>
                        <p className="font-bold">{rec.lastBriefing.headline}</p>
                        <p className={`text-[11px] ${mutedText}`}>
                          👉 추천 행동: {rec.lastBriefing.recommendedAction}
                        </p>
                      </div>
                    )}

                    {/* Action Bar (only for approved teams) */}
                    {allowed && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className={`flex items-center gap-2 text-[10.5px] font-bold ${mutedText}`}>
                          <span>자가학습 {rec?.evolutionCount || 0}회</span>
                          <span>·</span>
                          <span>지식 {rec?.knowledgeEntries?.length || 0}건</span>
                          <span>·</span>
                          <span className={openProps.length > 0 ? 'text-amber-500' : ''}>
                            제안 {openProps.length}건
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {hired && (
                            <>
                              <button
                                type="button"
                                disabled={isEvolving}
                                onClick={() => handleEvolveTeam(def)}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-black inline-flex items-center gap-1"
                              >
                                {isEvolving ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Globe size={11} />
                                )}
                                자가 발전
                              </button>
                              <button
                                type="button"
                                onClick={() => onDirectCallTeam(def.id)}
                                className="px-2.5 py-1.5 rounded-xl bg-[#0064E0]/10 hover:bg-[#0064E0]/20 text-[#0064E0] text-[11px] font-black inline-flex items-center gap-1"
                              >
                                <MessageSquare size={11} /> 지시
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTeamId((prev) => (prev === def.id ? null : def.id))
                            }
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 ${
                              isDark
                                ? 'border-white/10 text-slate-300 hover:bg-white/5'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {expanded ? '접기' : '규칙·지식·제안'}
                            <ChevronDown
                              size={12}
                              className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
                            />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Expanded Team Workspace: Custom Rules + Live Web Search + Proposals + Knowledge */}
                    {expanded && (
                      <div className={`pt-4 mt-1 border-t space-y-5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                        {/* 1. 우리 한의원 전용 규칙 & 실시간 검색 주제 지정 */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                          <div className={`rounded-2xl border p-3.5 space-y-2 ${subCardBg}`}>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-black flex items-center gap-1.5">
                                <ShieldCheck size={13} className="text-emerald-500" />
                                우리 한의원 전용 규칙 (원장님 비밀 저장)
                              </p>
                              <button
                                type="button"
                                onClick={() => onNavigate(def.menuPath)}
                                className="text-[10.5px] font-bold text-[#0064E0] hover:underline inline-flex items-center gap-0.5"
                              >
                                메뉴 열기 <ArrowUpRight size={11} />
                              </button>
                            </div>
                            <textarea
                              rows={3}
                              value={draftRules}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [def.id]: e.target.value.slice(0, 800),
                                }))
                              }
                              placeholder={`예: 우리 한의원은 ${def.menuLabel}에서 과한 권유보다 환자 안심을 최우선으로 합니다.`}
                              className={`w-full rounded-xl border p-2.5 text-xs focus:outline-none resize-none ${inputCls}`}
                            />
                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={savingRuleTeamId === def.id}
                                onClick={() => handleSaveRules(def.id)}
                                className="px-3 py-1.5 rounded-xl bg-[#0064E0] hover:bg-[#0055C2] disabled:opacity-50 text-white text-[11px] font-black inline-flex items-center gap-1"
                              >
                                {savingRuleTeamId === def.id ? (
                                  <Loader2 size={11} className="animate-spin" />
                                ) : (
                                  <Save size={11} />
                                )}
                                규칙 저장
                              </button>
                            </div>
                          </div>

                          <div className={`rounded-2xl border p-3.5 space-y-2.5 flex flex-col justify-between ${subCardBg}`}>
                            <div className="space-y-1.5">
                              <p className="text-xs font-black flex items-center gap-1.5">
                                <Search size={13} className="text-[#0064E0]" />
                                실시간 웹 검색 · 자가 발전 학습
                              </p>
                              <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                                비워 두고 누르면 최신 트렌드·환자 불편을 자동 검색하고, 궁금한 주제를 적으면 그 분야를 집중 조사해 개선 설계서를 올려줍니다.
                              </p>
                              <input
                                type="text"
                                value={topicDrafts[def.id] || ''}
                                onChange={(e) =>
                                  setTopicDrafts((prev) => ({
                                    ...prev,
                                    [def.id]: e.target.value.slice(0, 140),
                                  }))
                                }
                                placeholder={`예: ${def.defaultResearchTopics[0].slice(0, 42)}...`}
                                className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${inputCls}`}
                              />
                            </div>
                            <button
                              type="button"
                              disabled={isEvolving}
                              onClick={() => handleEvolveTeam(def)}
                              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
                            >
                              {isEvolving ? (
                                <>
                                  <Loader2 size={13} className="animate-spin" />
                                  실시간 검색 · 문제점·개선 설계 분석 중...
                                </>
                              ) : (
                                <>
                                  <Globe size={13} />
                                  지금 최신 지식 검색 & 자가 발전 실행
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* 2. 자가 발견 3축 개선 제안 · 설계서 */}
                        <div className="space-y-2.5">
                          <h5 className="text-xs font-black flex items-center gap-1.5">
                            <Lightbulb size={14} className="text-amber-500" />
                            이 팀이 찾아낸 문제점 · 불편 해결 · 경영 개선 설계 ({rec?.proposals?.length || 0}건)
                          </h5>

                          {(rec?.proposals || []).length === 0 ? (
                            <p className={`text-xs rounded-2xl border p-4 text-center ${subCardBg} ${mutedText}`}>
                              아직 생성된 개선 설계가 없습니다. 위 <strong>「지금 최신 지식 검색 & 자가 발전 실행」</strong>을 누르면 시스템 문제점·환자 불편·경영 개선안 3가지를 바로 설계합니다.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                              {rec.proposals.slice(0, 6).map((prop) => {
                                const meta = PROPOSAL_META[prop.category] || PROPOSAL_META.management_idea;
                                const isActing = actingProposalId === prop.id;
                                return (
                                  <div
                                    key={prop.id}
                                    className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 ${subCardBg} ${
                                      prop.status === 'dismissed' ? 'opacity-50' : ''
                                    }`}
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between gap-1.5">
                                        <span
                                          className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                            isDark ? meta.clsDark : meta.clsLight
                                          }`}
                                        >
                                          {meta.label}
                                        </span>
                                        {prop.status === 'adopted' && (
                                          <span className="text-[10px] font-black text-emerald-500">
                                            ✓ 미션 채택됨
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs font-black leading-snug">{prop.title}</p>
                                      <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                                        <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>
                                          발견 문제:
                                        </strong>{' '}
                                        {prop.problemDetected}
                                      </p>
                                      <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                                        <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>
                                          현장 불편:
                                        </strong>{' '}
                                        {prop.userFriction}
                                      </p>
                                      <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                                        <strong className="text-[#0064E0]">개선 설계:</strong>{' '}
                                        {prop.proposedDesign}
                                      </p>
                                      <p className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                                        ✨ 기대 효과: {prop.expectedImpact}
                                      </p>
                                    </div>

                                    {prop.status === 'proposed' && (
                                      <div className="flex items-center gap-1.5 pt-1">
                                        <button
                                          type="button"
                                          disabled={isActing}
                                          onClick={() => handleAdoptProposal(def.id, prop.id)}
                                          className="flex-1 py-1.5 rounded-xl bg-[#0064E0] hover:bg-[#0055C2] disabled:opacity-50 text-white text-[11px] font-black"
                                        >
                                          {isActing ? '처리 중...' : '미션으로 채택'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isActing}
                                          onClick={() => handleDismissProposal(def.id, prop.id)}
                                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${
                                            isDark
                                              ? 'border-white/10 text-slate-400 hover:bg-white/5'
                                              : 'border-slate-200 text-slate-500 hover:bg-slate-100'
                                          }`}
                                        >
                                          보류
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* 3. 축적된 최신 지식 노트 (실시간 웹 검색 출처 포함) */}
                        <div className="space-y-2">
                          <h5 className="text-xs font-black flex items-center gap-1.5">
                            <BookOpen size={14} className="text-sky-500" />
                            축적된 최신 전문 지식 노트 ({rec?.knowledgeEntries?.length || 0}건)
                          </h5>
                          {(rec?.knowledgeEntries || []).length === 0 ? (
                            <p className={`text-[11px] ${mutedText}`}>
                              자가 발전을 실행하거나 매일 아침 자동 학습이 돌면 이곳에 최신 지식과 출처가 차곡차곡 쌓입니다.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {rec.knowledgeEntries.slice(0, 4).map((kn) => (
                                <div key={kn.id} className={`rounded-2xl border p-3.5 space-y-1.5 ${subCardBg}`}>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs font-black">{kn.title}</p>
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                          kn.groundedByWeb
                                            ? 'bg-emerald-500/15 text-emerald-500'
                                            : 'bg-sky-500/15 text-sky-500'
                                        }`}
                                      >
                                        {kn.groundedByWeb ? '🌐 실시간 웹 검색 근거' : '🧠 심층 전문 분석'}
                                      </span>
                                      <span className={`text-[10px] ${mutedText}`}>{kn.dateKst}</span>
                                    </div>
                                  </div>
                                  <p className={`text-[11px] leading-relaxed ${mutedText}`}>
                                    {kn.keyFinding}
                                  </p>
                                  <p className="text-[11px] font-bold text-[#0064E0]">
                                    🏥 우리 한의원 적용: {kn.clinicApplication}
                                  </p>
                                  {kn.citations && kn.citations.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                      {kn.citations.slice(0, 4).map((c, idx) => (
                                        <a
                                          key={idx}
                                          href={c.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                                            isDark
                                              ? 'border-white/10 text-sky-300 hover:bg-white/10'
                                              : 'border-slate-200 text-sky-700 hover:bg-sky-50'
                                          }`}
                                        >
                                          <ExternalLink size={9} />
                                          <span className="max-w-[180px] truncate">{c.title}</span>
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Security & Safety Notice */}
      <div className={`rounded-2xl border px-4 py-3 text-[11px] flex items-start gap-2 ${subCardBg} ${mutedText}`}>
        <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
        <span>
          모든 팀의 검색·학습·규칙·보고 내용은 <strong>원장님 개인 계정에만 암호화되어 비밀 보관</strong>되며,
          환자 실명·전화번호는 외부 검색이나 AI에 절대 전송되지 않습니다. 외부 문자 발송은 항상 원장님 1초 결재 후에만 실행됩니다.
        </span>
      </div>
    </div>
  );
}
