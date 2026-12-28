'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import DashboardLayout from '@/components/DashboardLayout';
import AzitUnifiedSidebar from '@/components/AzitUnifiedSidebar';
import AgentTeamsView from '@/components/ai-partner/AgentTeamsView';
import LiveBrowserView, {
  type LiveBrowserLaunchRequest,
} from '@/components/ai-partner/LiveBrowserView';
import { detectLiveBrowserChatIntent } from '@/lib/liveBrowserUrl';
import toast from 'react-hot-toast';
import {
  ArrowUp,
  BarChart3,
  Bell,
  Brain,
  Check,
  FolderOpen,
  GitBranch,
  Headphones,
  Lightbulb,
  Loader2,
  MailCheck,
  MessageCircle,
  Mic,
  MicOff,
  Moon,
  Newspaper,
  PanelLeft,
  PanelRight,
  Pencil,
  Phone,
  PhoneOff,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Target,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import PartnerAvatar, { type PartnerAvatarState } from '@/components/ai-partner/PartnerAvatar';
import CharacterStudioModal from '@/components/ai-partner/CharacterStudioModal';
import MuseSpacesView, { type MuseSpaceViewId } from '@/components/ai-partner/MuseSpacesView';
import BarunDeskModal from '@/components/happycall/BarunDeskModal';
import type { BarunDeskStatus } from '@/types/happycall';
import {
  DEFAULT_PARTNER_CHARACTER,
  formatKoreanSubject,
  getVoicePreset,
} from '@/lib/partnerCharacterCatalog';
import { resolveClinicMenuPermissions } from '@/lib/menuPermissions';
import {
  AGENT_TEAM_CATALOG,
  AGENT_TEAM_MAP,
  canDirectorHireTeam,
  ensureAgentTeamsState,
} from '@/lib/agentTeamCatalog';
import {
  prefetchPartnerVoice,
  speakPartnerText,
  stopPartnerSpeech,
} from '@/lib/partnerVoicePlayer';
import type {
  AgentTeamId,
  AiPartnerStoreData,
  ClinicLiveSnapshot,
  ClinicMission,
  DirectorPersonalityAnswers,
  MissionTarget,
  MorningAlertConfig,
  PartnerCharacterConfig,
  PartnerChatMessage,
  SmsApprovalBatch,
  SmsDraftFilter,
  TrackedIssue,
} from '@/types/aiPartner';

interface MinimalSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type ActiveMuseNav = 'main_chat' | 'side_chat' | MuseSpaceViewId;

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

function renderSimpleMarkdown(text: string, isDark: boolean, isUserBubble = false) {
  const lines = String(text || '').split('\n');
  const bodyCls = isUserBubble
    ? 'text-white'
    : isDark
    ? 'text-slate-100'
    : 'text-slate-800';
  const strongCls = isUserBubble
    ? 'font-bold text-white'
    : isDark
    ? 'font-bold text-white'
    : 'font-bold text-slate-950';
  const headingCls = isUserBubble
    ? 'text-[13px] font-black text-white pt-1.5'
    : isDark
    ? 'text-[13px] font-black text-sky-300 pt-1.5'
    : 'text-[13px] font-black text-[#0064E0] pt-1.5';

  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className={headingCls}>
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} className={headingCls}>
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
              <strong key={idx} className={strongCls}>
                {seg.slice(2, -2)}
              </strong>
            );
          }
          if (seg.startsWith('*') && seg.endsWith('*')) {
            return (
              <em
                key={idx}
                className={
                  isUserBubble
                    ? 'italic text-white/95'
                    : isDark
                    ? 'italic text-emerald-300'
                    : 'italic text-emerald-700'
                }
              >
                {seg.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={idx}>{seg}</React.Fragment>;
        });

        if (isBullet) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className={isUserBubble ? 'text-white/80 mt-0.5 shrink-0' : 'text-[#0064E0] mt-0.5 shrink-0'}>
                •
              </span>
              <p className={bodyCls}>{rendered}</p>
            </div>
          );
        }
        return (
          <p key={i} className={bodyCls}>
            {rendered}
          </p>
        );
      })}
    </div>
  );
}

export default function AiPartnerPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [store, setStore] = useState<AiPartnerStoreData | null>(null);
  const [snapshot, setSnapshot] = useState<ClinicLiveSnapshot | null>(null);
  const [directorName, setDirectorName] = useState('원장');
  const [targetTeamId, setTargetTeamId] = useState<AgentTeamId | null>(null);
  const [runningTeamReport, setRunningTeamReport] = useState(false);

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

  const hiredTeamDefs = useMemo(() => {
    if (!perms.isMaster) return [];
    const teamsMap = ensureAgentTeamsState(store?.agentTeams, perms);
    return AGENT_TEAM_CATALOG.filter(
      (def) => canDirectorHireTeam(def.id, perms) && teamsMap[def.id]?.hired
    );
  }, [store?.agentTeams, perms]);

  // Meta Muse Layout States (default collapsed on mobile so full chat opens cleanly)
  const [isDark, setIsDark] = useState(false); // Crisp Meta Muse Light default
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [showAvatarDock, setShowAvatarDock] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobileViewport(mobile);
      setSidebarOpen(!mobile);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);
  const [activeNav, setActiveNav] = useState<ActiveMuseNav>('main_chat');
  const [activeSideChatId, setActiveSideChatId] = useState<string | null>(null);
  const [callOverlay, setCallOverlay] = useState<'none' | 'fullscreen' | 'voice'>('none');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  // Personality Modal
  const [isPersonalityOpen, setIsPersonalityOpen] = useState(false);
  const [answers, setAnswers] = useState<DirectorPersonalityAnswers>(DEFAULT_ANSWERS);
  const [savingPersonality, setSavingPersonality] = useState(false);

  // Chat
  const [chatInput, setChatInput] = useState('');
  const [chatMode, setChatMode] = useState<'fast' | 'deep'>('fast');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // SMS Approval Queue
  const [smsConfigured, setSmsConfigured] = useState(false);
  const [draftingFilter, setDraftingFilter] = useState<SmsDraftFilter | null>(null);
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [batchEdits, setBatchEdits] = useState<
    Record<string, Record<string, { text: string; included: boolean }>>
  >({});
  const [actingBatchId, setActingBatchId] = useState<string | null>(null);

  // Morning Alert Modal
  const [isMorningOpen, setIsMorningOpen] = useState(false);
  const [morningDraft, setMorningDraft] = useState<MorningAlertConfig | null>(null);
  const [savingMorning, setSavingMorning] = useState(false);
  const [testingMorning, setTestingMorning] = useState(false);
  const [morningPreview, setMorningPreview] = useState('');

  // Insight
  const [refreshingInsight, setRefreshingInsight] = useState(false);

  // Applicants
  const [clinicRegion, setClinicRegion] = useState('');
  const [targetRole, setTargetRole] = useState('치료실 간호조무사 / 데스크');
  const [applicantText, setApplicantText] = useState('');
  const [analyzingApplicants, setAnalyzingApplicants] = useState(false);
  const [applicantGradeFilter, setApplicantGradeFilter] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const applicantFileRef = useRef<HTMLInputElement>(null);

  // Character Studio & Voice
  const [isCharacterStudioOpen, setIsCharacterStudioOpen] = useState(false);
  const [isPcModalOpen, setIsPcModalOpen] = useState(false);
  const [deskStatus, setDeskStatus] = useState<BarunDeskStatus | null>(null);
  const [canManagePcToken, setCanManagePcToken] = useState(true);
  const [browserPanelOpen, setBrowserPanelOpen] = useState(false);
  const [browserRunning, setBrowserRunning] = useState(false);
  const [browserLaunchReq, setBrowserLaunchReq] = useState<LiveBrowserLaunchRequest | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isMicListening, setIsMicListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [autoSpeakOverride, setAutoSpeakOverride] = useState<boolean | null>(null);
  const recognitionRef = useRef<MinimalSpeechRecognition | null>(null);

  const character = store?.character || DEFAULT_PARTNER_CHARACTER;
  const activeVoicePreset = getVoicePreset(character.voicePresetId);
  const autoSpeakEnabled =
    autoSpeakOverride !== null ? autoSpeakOverride : character.autoSpeakInVoiceMode;

  const avatarState: PartnerAvatarState = useMemo(() => {
    if (speakingMessageId !== null) return 'speaking';
    if (sendingChat) return 'thinking';
    if (isMicListening || chatInput.trim().length > 0) return 'listening';
    return 'idle';
  }, [speakingMessageId, sendingChat, isMicListening, chatInput]);

  useEffect(() => {
    return () => {
      stopPartnerSpeech();
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, []);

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
      setSmsConfigured(Boolean(data.smsConfigured));
      if (data.directorName) setDirectorName(data.directorName);
      if (data.store?.personality?.answers) {
        setAnswers(data.store.personality.answers);
      }
      if (data.store?.morningAlert) {
        setMorningDraft({
          ...data.store.morningAlert,
          recipientPhone:
            data.store.morningAlert.recipientPhone || data.defaultDirectorPhone || '',
        });
        setMorningPreview(data.store.morningAlert.lastPreview || '');
      }
      const topDist = data.snapshot?.happycall?.topDistricts?.[0]?.label;
      if (topDist) {
        setClinicRegion((prev) => prev || topDist.split(' ').slice(0, 2).join(' '));
      }
      const firstPending = (data.store?.approvalQueue || []).find(
        (b: SmsApprovalBatch) => b.status === 'pending'
      );
      if (firstPending) setExpandedBatchId(firstPending.id);
    } catch (err: any) {
      toast.error(err?.message || '불러오기 오류');
    } finally {
      setLoading(false);
    }
  };

  const fetchPcStatus = async () => {
    try {
      const res = await fetch('/api/happycall/sync', { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      if (d.status) setDeskStatus(d.status);
      if (typeof d.canManageToken === 'boolean') setCanManagePcToken(d.canManageToken);
    } catch {}
  };

  useEffect(() => {
    fetchState();
    fetchPcStatus();
    const t = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchPcStatus();
    }, 15000);
    return () => clearInterval(t);
  }, []);

  // Support 1-click deep links from unified sidebar on other pages (?view=..., ?grade=..., ?sideChat=..., ?open=...)
  const deepLinkAppliedRef = useRef(false);
  useEffect(() => {
    if (deepLinkAppliedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    const grade = params.get('grade');
    const sideChatParam = params.get('sideChat');
    const openParam = params.get('open');
    if (!view && !grade && !sideChatParam && !openParam) return;
    if ((view === 'teams' || view === 'browser') && !session?.user?.email) return;
    deepLinkAppliedRef.current = true;

    const validViews: ActiveMuseNav[] = [
      'main_chat',
      'feed',
      'ideas',
      'goals',
      'library',
      'teams',
      'sms',
      'applicants',
      'okchart',
    ];
    if (view === 'browser' && perms.isMaster) {
      setActiveNav('main_chat');
      setBrowserPanelOpen(true);
    } else if (view && validViews.includes(view as ActiveMuseNav)) {
      if (view !== 'teams' || perms.isMaster) {
        setActiveNav(view as ActiveMuseNav);
      }
    }
    if (grade === 'A' || grade === 'B' || grade === 'C') {
      setApplicantGradeFilter(grade);
      setActiveNav('applicants');
    }
    if (sideChatParam) {
      setActiveSideChatId(sideChatParam);
      setActiveNav('side_chat');
    }
    if (openParam === 'character') {
      setIsCharacterStudioOpen(true);
    } else if (openParam === 'morning') {
      setIsMorningOpen(true);
    } else if (openParam === 'personality') {
      setIsPersonalityOpen(true);
    } else if (openParam === 'new_side_chat') {
      handleCreateSideChat();
    }
  }, [session?.user?.email, perms.isMaster]);

  const activeSideChat = useMemo(() => {
    if (activeNav !== 'side_chat' || !activeSideChatId) return null;
    return (store?.sideChats || []).find((sc) => sc.id === activeSideChatId) || null;
  }, [activeNav, activeSideChatId, store?.sideChats]);

  const activeMessages: PartnerChatMessage[] = useMemo(() => {
    if (activeNav === 'side_chat' && activeSideChat) return activeSideChat.messages;
    return store?.messages || [];
  }, [activeNav, activeSideChat, store?.messages]);

  useEffect(() => {
    if (activeNav === 'main_chat' || activeNav === 'side_chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, sendingChat, activeNav]);

  const stopMic = () => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    recognitionRef.current = null;
    setIsMicListening(false);
    setInterimTranscript('');
  };

  const stopSpeaking = () => {
    stopPartnerSpeech();
    setSpeakingMessageId(null);
    setAudioLevel(0);
  };

  const playMessageSpeech = (msgId: string, content: string) => {
    if (speakingMessageId === msgId) {
      stopSpeaking();
      return;
    }
    stopMic();
    setSpeakingMessageId(msgId);
    speakPartnerText({
      text: content,
      voicePresetId: character.voicePresetId,
      engine: character.voiceEngine,
      onStart: () => setSpeakingMessageId(msgId),
      onLevel: (lvl) => setAudioLevel(lvl),
      onEnd: () => {
        setSpeakingMessageId(null);
        setAudioLevel(0);
      },
      onFallbackNotice: (notice) => toast(notice, { icon: '🔊' }),
    });
  };

  const handleSaveCharacter = async (nextCharacter: PartnerCharacterConfig) => {
    const res = await fetch('/api/ai-partner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_character', character: nextCharacter }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast.error(data.error || '캐릭터 저장 실패');
      throw new Error(data.error || '캐릭터 저장 실패');
    }
    setStore(data.store);
    setAutoSpeakOverride(null);
    toast.success(`캐릭터 '${data.store.character?.name || nextCharacter.name}' 저장 완료!`);
  };

  const handleCreateSideChat = async () => {
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_side_chat' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '생성 실패');
      setStore(data.store);
      if (data.sideChat?.id) {
        setActiveSideChatId(data.sideChat.id);
        setActiveNav('side_chat');
      }
      setPlusMenuOpen(false);
      toast.success('새 사이드 채팅을 열었습니다.');
    } catch (err: any) {
      toast.error(err?.message || '사이드 채팅 생성 오류');
    }
  };

  const handleDeleteSideChat = async (sideChatId: string) => {
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_side_chat', sideChatId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '삭제 실패');
      setStore(data.store);
      if (activeSideChatId === sideChatId) {
        setActiveSideChatId(null);
        setActiveNav('main_chat');
      }
    } catch (err: any) {
      toast.error(err?.message || '삭제 오류');
    }
  };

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
      setPlusMenuOpen(false);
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

  const handleSendChat = async (presetText?: string, forceMainChat = false) => {
    const text = (presetText ?? chatInput).trim();
    if (!text || sendingChat) return;
    stopSpeaking();
    stopMic();
    setPlusMenuOpen(false);
    setChatInput('');

    const useSideChatId = !forceMainChat && activeNav === 'side_chat' ? activeSideChatId : null;
    if (forceMainChat || (activeNav !== 'main_chat' && activeNav !== 'side_chat')) {
      setActiveNav('main_chat');
    }

    const activeDirectTeam =
      !useSideChatId && targetTeamId && canDirectorHireTeam(targetTeamId, perms)
        ? AGENT_TEAM_MAP[targetTeamId]
        : null;

    // Master-only: if the chat message asks to open/browse a live website, launch Live Browser right inside chat!
    if (perms.isMaster && !activeDirectTeam) {
      const browserIntent = detectLiveBrowserChatIntent(text);
      if (browserIntent.trigger) {
        setBrowserPanelOpen(true);
        setBrowserLaunchReq({
          id: Date.now(),
          url: browserIntent.url,
          goal: browserIntent.goal,
          autoRun: browserIntent.autoRun,
        });
        toast.success('대화창 안에서 라이브 브라우저를 바로 실행합니다!');
        return;
      }
    }

    setSendingChat(true);

    const tempId = `temp_${Date.now()}`;
    const optimisticMsg: PartnerChatMessage = {
      id: tempId,
      role: 'user',
      content: activeDirectTeam ? `@${activeDirectTeam.name} ${text}` : text,
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => {
      if (!prev) return prev;
      if (useSideChatId) {
        return {
          ...prev,
          sideChats: (prev.sideChats || []).map((sc) =>
            sc.id === useSideChatId
              ? { ...sc, messages: [...sc.messages, optimisticMsg] }
              : sc
          ),
        };
      }
      return { ...prev, messages: [...prev.messages, optimisticMsg] };
    });

    try {
      if (activeDirectTeam) {
        const res = await fetch('/api/ai-partner/teams', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ask_team',
            teamId: activeDirectTeam.id,
            message: text,
            mode: chatMode,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || '팀 응답 실패');
        setStore(data.store);
        if (data.snapshot) setSnapshot(data.snapshot);
        if (
          data.reply?.replyText &&
          (callOverlay !== 'none' || autoSpeakOverride === true) &&
          autoSpeakEnabled
        ) {
          const latestMsg = (data.store?.messages || []).slice(-1)[0];
          if (latestMsg?.id) playMessageSpeech(latestMsg.id, data.reply.replyText);
        }
        return;
      }

      const res = await fetch('/api/ai-partner/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          mode: chatMode,
          sideChatId: useSideChatId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '응답 실패');
      setStore(data.store);
      setSnapshot(data.snapshot);
      if (data.reply?.createdMissionIds?.length > 0) {
        toast.success(`새 미션 ${data.reply.createdMissionIds.length}건이 [목표]에 등록되었습니다.`);
      }
      if (data.reply?.createdApprovalBatchId) {
        setExpandedBatchId(data.reply.createdApprovalBatchId);
        toast.success('문자 결재 카드가 대화창과 [문자 결재함]에 올라왔습니다!');
      }
      if (
        data.reply?.id &&
        data.reply?.content &&
        (callOverlay !== 'none' || autoSpeakOverride === true) &&
        autoSpeakEnabled
      ) {
        playMessageSpeech(data.reply.id, data.reply.content);
      }
    } catch (err: any) {
      toast.error(err?.message || '대화 오류');
    } finally {
      setSendingChat(false);
    }
  };

  const toggleMicListening = () => {
    if (typeof window === 'undefined') return;
    if (isMicListening) {
      stopMic();
      return;
    }
    stopSpeaking();

    const SpeechRecCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecCtor) {
      toast.error('이 브라우저에서는 음성 인식을 지원하지 않습니다. 크롬 또는 엣지를 이용해 주세요.');
      return;
    }

    try {
      const rec: MinimalSpeechRecognition = new SpeechRecCtor();
      rec.lang = 'ko-KR';
      rec.continuous = false;
      rec.interimResults = true;
      let latestFinal = '';

      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) latestFinal += chunk;
          else interim += chunk;
        }
        setInterimTranscript((latestFinal + ' ' + interim).trim());
      };

      rec.onerror = () => {
        setIsMicListening(false);
        setInterimTranscript('');
        toast.error('마이크 권한을 확인하거나 다시 말씀해 주세요.');
      };

      rec.onend = () => {
        setIsMicListening(false);
        const spoken = latestFinal.trim();
        setInterimTranscript('');
        recognitionRef.current = null;
        if (spoken) handleSendChat(spoken);
      };

      recognitionRef.current = rec;
      setIsMicListening(true);
      rec.start();
    } catch {
      setIsMicListening(false);
      toast.error('음성 인식을 시작하지 못했습니다.');
    }
  };

  const handleQuickConsolidatedReport = async () => {
    if (hiredTeamDefs.length === 0) {
      setActiveNav('teams');
      toast('먼저 AI 팀 채용관에서 1개 이상의 메뉴 팀을 채용해 주세요!', { icon: '✨' });
      return;
    }
    try {
      setRunningTeamReport(true);
      setPlusMenuOpen(false);
      setActiveNav('main_chat');
      const res = await fetch('/api/ai-partner/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'consolidated_report' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '종합 보고 실패');
      setStore(data.store);
      if (data.snapshot) setSnapshot(data.snapshot);
      toast.success(`${character.name} 전체 팀 종합 보고가 완료되었습니다!`);
    } catch (err: any) {
      toast.error(err?.message || '종합 보고 오류');
    } finally {
      setRunningTeamReport(false);
    }
  };

  const handleResetChat = async () => {
    if (!confirm('메인 대화 기록을 정리하고 오늘의 새 브리핑으로 다시 시작할까요?')) return;
    try {
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_chat' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '초기화 실패');
      setStore(data.store);
      setActiveNav('main_chat');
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
      if (nextStatus === 'completed') toast.success(`미션 완료! (${mission.target})`);
    } catch (err: any) {
      toast.error(err?.message || '미션 변경 오류');
    }
  };

  const handleCreateMission = async (target: MissionTarget, title: string, description: string) => {
    const res = await fetch('/api/ai-partner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_mission', target, title, description }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast.error(data.error || '등록 실패');
      return;
    }
    setStore(data.store);
    toast.success('새 미션을 등록했습니다.');
  };

  const handleDraftSms = async (filter: SmsDraftFilter) => {
    try {
      setDraftingFilter(filter);
      setPlusMenuOpen(false);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'draft_sms', filter }),
      });
      const data = await res.json();
      if (!data.ok) {
        toast(data.error || '조건에 맞는 미연락 환자가 없습니다.', { icon: 'ℹ️' });
        return;
      }
      setStore(data.store);
      if (data.batch?.id) setExpandedBatchId(data.batch.id);
      toast.success(`문자 결재 카드가 준비되었습니다 (${data.batch?.recipients?.length || 0}명).`);
    } catch (err: any) {
      toast.error(err?.message || '초안 생성 오류');
    } finally {
      setDraftingFilter(null);
    }
  };

  const getRecipientDraft = (
    batch: SmsApprovalBatch,
    patientId: string,
    fallbackText: string,
    fallbackIncluded: boolean
  ) => {
    return batchEdits[batch.id]?.[patientId] || { text: fallbackText, included: fallbackIncluded };
  };

  const setRecipientDraft = (
    batchId: string,
    patientId: string,
    patch: { text?: string; included?: boolean },
    base: { text: string; included: boolean }
  ) => {
    setBatchEdits((prev) => ({
      ...prev,
      [batchId]: {
        ...(prev[batchId] || {}),
        [patientId]: {
          text: patch.text ?? prev[batchId]?.[patientId]?.text ?? base.text,
          included: patch.included ?? prev[batchId]?.[patientId]?.included ?? base.included,
        },
      },
    }));
  };

  const handleApproveSms = async (
    batch: SmsApprovalBatch,
    mode: 'live' | 'dry-run',
    overrideNightGuard = false
  ) => {
    const editedRecipients = batch.recipients.map((r) => {
      const ed = getRecipientDraft(batch, r.patient_id, r.text, r.included);
      return { patient_id: r.patient_id, text: ed.text, included: ed.included };
    });
    const selectedCount = editedRecipients.filter((e) => e.included && e.text.trim()).length;
    if (selectedCount === 0) {
      toast.error('발송할 환자를 1명 이상 선택해 주세요.');
      return;
    }

    if (mode === 'live' && !overrideNightGuard) {
      const ok = confirm(
        `선택하신 ${selectedCount}명에게 실제 문자를 발송합니다.\n(수신거부 환자는 자동 차단됩니다.)\n지금 승인 발송할까요?`
      );
      if (!ok) return;
    }

    try {
      setActingBatchId(batch.id);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve_sms',
          batchId: batch.id,
          mode,
          overrideNightGuard,
          editedRecipients,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.code === 'NIGHT_GUARD_BLOCKED') {
          const force = confirm(
            `${data.error}\n\n지금 바로 예외 발송하시겠습니까? (취소를 누르시면 아침 8시 이후 발송 권장)`
          );
          if (force) await handleApproveSms(batch, 'live', true);
          return;
        }
        throw new Error(data.error || '승인 발송 실패');
      }
      setStore(data.store);
      toast.success(data.result?.summary || '처리되었습니다.');
    } catch (err: any) {
      toast.error(err?.message || '발송 오류');
    } finally {
      setActingBatchId(null);
    }
  };

  const handleRejectSms = async (batchId: string) => {
    try {
      setActingBatchId(batchId);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject_sms', batchId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '보류 실패');
      setStore(data.store);
      toast('결재 카드를 보류했습니다.', { icon: '🗂️' });
    } catch (err: any) {
      toast.error(err?.message || '보류 오류');
    } finally {
      setActingBatchId(null);
    }
  };

  const handleSaveMorningAlert = async () => {
    if (!morningDraft) return;
    try {
      setSavingMorning(true);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_morning_alert',
          enabled: morningDraft.enabled,
          recipientPhone: morningDraft.recipientPhone,
          skipClosedDays: morningDraft.skipClosedDays,
          closedDaysOfWeek: morningDraft.closedDaysOfWeek,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '저장 실패');
      setStore(data.store);
      toast.success(
        morningDraft.enabled ? '매일 아침 08:30 자동 알림이 켜졌습니다!' : '아침 자동 알림을 껐습니다.'
      );
    } catch (err: any) {
      toast.error(err?.message || '설정 저장 오류');
    } finally {
      setSavingMorning(false);
    }
  };

  const handleSendMorningNow = async (mode: 'live' | 'dry-run') => {
    if (!morningDraft) return;
    try {
      setTestingMorning(true);
      await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_morning_alert',
          enabled: morningDraft.enabled,
          recipientPhone: morningDraft.recipientPhone,
          skipClosedDays: morningDraft.skipClosedDays,
          closedDaysOfWeek: morningDraft.closedDaysOfWeek,
        }),
      });
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_morning_alert_now', mode }),
      });
      const data = await res.json();
      if (data.preview) setMorningPreview(data.preview);
      if (data.store) setStore(data.store);
      if (data.snapshot) setSnapshot(data.snapshot);
      if (!data.ok) {
        toast.error(data.error || '발송 실패');
        return;
      }
      toast.success(
        mode === 'dry-run'
          ? '아침 브리핑 미리보기를 만들었습니다 (비용 0원).'
          : '내 휴대폰으로 아침 브리핑을 보냈습니다!'
      );
    } catch (err: any) {
      toast.error(err?.message || '알림 실행 오류');
    } finally {
      setTestingMorning(false);
    }
  };

  const handleRefreshInsight = async () => {
    try {
      setRefreshingInsight(true);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'refresh_insight' }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '인사이트 갱신 실패');
      setStore(data.store);
      setSnapshot(data.snapshot);
      toast.success('오늘의 경영 권위자 인사이트를 새로 받았습니다.');
    } catch (err: any) {
      toast.error(err?.message || '인사이트 오류');
    } finally {
      setRefreshingInsight(false);
    }
  };

  const handleAnalyzeApplicantText = async () => {
    if (!applicantText.trim()) return;
    try {
      setAnalyzingApplicants(true);
      const res = await fetch('/api/ai-partner/applicants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: applicantText, clinicRegion, targetRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '지원자 분석 실패');
      setStore(data.store);
      setApplicantText('');
      toast.success(`지원자 ${data.count}명 적합도 분석을 마쳤습니다.`);
    } catch (err: any) {
      toast.error(err?.message || '분석 오류');
    } finally {
      setAnalyzingApplicants(false);
    }
  };

  const handleAnalyzeApplicantFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setPlusMenuOpen(false);
    const toastId = toast.loading(`이력서 분석 준비 중... (총 ${files.length}개 · 개수 제한 없음)`);

    let successApplicants = 0;
    const failedFiles: string[] = [];

    try {
      setAnalyzingApplicants(true);
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        toast.loading(`이력서 분석 중 (${i + 1}/${files.length}): ${f.name}`, { id: toastId });
        try {
          const fd = new FormData();
          fd.append('files', f);
          fd.append('clinicRegion', clinicRegion);
          fd.append('targetRole', targetRole);
          const res = await fetch('/api/ai-partner/applicants', { method: 'POST', body: fd });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            failedFiles.push(`${f.name} (${data.error || '분석 실패'})`);
            continue;
          }
          successApplicants += Number(data.count || 0);
          if (data.store) setStore(data.store);
        } catch (err: any) {
          failedFiles.push(`${f.name} (${err?.message || '연결 오류'})`);
        }
      }

      if (successApplicants > 0 && failedFiles.length === 0) {
        toast.success(`총 ${successApplicants}명 적합도 분석 완료 (원본·연락처 자동 보호)`, {
          id: toastId,
        });
        setActiveNav('applicants');
      } else if (successApplicants > 0 && failedFiles.length > 0) {
        toast.success(
          `${successApplicants}명 분석 완료 · 실패 ${failedFiles.length}개 (${failedFiles[0]})`,
          { id: toastId, duration: 6000 }
        );
        setActiveNav('applicants');
      } else {
        toast.error(failedFiles[0] || '지원자 파일을 분석하지 못했습니다.', { id: toastId });
      }
    } finally {
      setAnalyzingApplicants(false);
      if (applicantFileRef.current) applicantFileRef.current.value = '';
    }
  };

  const handleClearApplicants = async () => {
    if (!confirm('저장된 지원자 분석 목록과 암호화 이력서 파일을 모두 비울까요?')) return;
    const res = await fetch('/api/ai-partner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear_applicants' }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setStore(data.store);
      toast.success('지원자 목록과 암호화 이력서를 모두 삭제했습니다.');
    }
  };

  const handleDeleteApplicant = async (applicantId: string) => {
    const res = await fetch('/api/ai-partner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_applicant', applicantId }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setStore(data.store);
      toast.success('지원자와 암호화 이력서를 삭제했습니다.');
    }
  };

  const handleReanalyzeApplicants = async () => {
    const toastId = toast.loading('원장님 성향·한의원 거리·사진 기준으로 전체 재분석 중...');
    try {
      setAnalyzingApplicants(true);
      const res = await fetch('/api/ai-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reanalyze_applicants',
          clinicRegion,
          targetRole,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || '재분석 실패');
      setStore(data.store);
      toast.success(`지원자 ${data.count}명을 원장님 성향 기준으로 새로 분석했습니다!`, { id: toastId });
    } catch (err: any) {
      toast.error(err?.message || '재분석 오류', { id: toastId });
    } finally {
      setAnalyzingApplicants(false);
    }
  };

  const handleCopyOneLinerAndAddMission = async (issue: TrackedIssue) => {
    if (!issue.delegationOneLiner) return;
    try {
      await navigator.clipboard.writeText(issue.delegationOneLiner);
      toast.success('직원 전달용 1줄 지시문을 복사했습니다!');
    } catch {
      toast('복사 권한을 확인해 주세요.', { icon: 'ℹ️' });
    }
    await handleCreateMission('직원', `[위임] ${issue.title}`, issue.delegationOneLiner);
  };

  const pendingApprovals = useMemo(
    () => (store?.approvalQueue || []).filter((b) => b.status === 'pending'),
    [store?.approvalQueue]
  );
  const openIssues = useMemo(
    () => (store?.issues || []).filter((i) => i.status === 'open' || i.status === 'in_progress'),
    [store?.issues]
  );

  const lastAssistantMsg = useMemo(() => {
    return [...activeMessages].reverse().find((m) => m.role === 'assistant') || null;
  }, [activeMessages]);

  const quickPrompts = [
    '예정치료 안 온 VIP 환자 안부 문자 초안 올려줘',
    '지금 미해결 문제 중 뭐부터 해결하면 좋을까?',
    '이번 주 직원 미션 1개 만들어줘',
  ];

  // Meta Muse theme classes
  const shellBg = isDark ? 'bg-[#0F1115] text-white' : 'bg-[#FFFFFF] text-slate-900';
  const railBg = isDark
    ? 'bg-[#15171A] border-white/10 text-slate-200'
    : 'bg-[#F7F8FA] border-slate-200/90 text-slate-700';
  const topBarBg = isDark
    ? 'bg-[#0F1115]/90 border-white/10'
    : 'bg-white/90 border-slate-200/80';
  const railHover = isDark ? 'hover:bg-white/5' : 'hover:bg-slate-200/60';
  const railActive = isDark
    ? 'bg-white/10 text-white font-bold'
    : 'bg-white text-slate-950 font-bold shadow-[0_1px_2px_rgba(15,23,42,0.06)]';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';

  const navTitle =
    activeNav === 'main_chat'
      ? character.name
      : activeNav === 'side_chat'
      ? activeSideChat?.title || '사이드 채팅'
      : activeNav === 'feed'
      ? '피드'
      : activeNav === 'ideas'
      ? '아이디어'
      : activeNav === 'goals'
      ? '목표'
      : activeNav === 'library'
      ? '라이브러리'
      : activeNav === 'teams'
      ? '아지트 발전 팀 (마스터)'
      : activeNav === 'sms'
      ? '문자 결재함'
      : activeNav === 'applicants'
      ? '채용 지원자 보드'
      : '오케이차트 현황';

  return (
    <DashboardLayout hideSidebar>
      {/* Hidden unlimited resume uploader accessible from chat (+) and Spaces */}
      <input
        ref={applicantFileRef}
        type="file"
        multiple
        accept=".xlsx,.xls,.csv,.txt,.pdf,.png,.jpg,.jpeg,.webp"
        onChange={handleAnalyzeApplicantFile}
        className="hidden"
      />

      <div className={`h-[100dvh] w-full overflow-hidden flex relative ${shellBg}`}>
        {/* ZONE 1: Unified Azit & Clinic Left Sidebar (Desktop Inline / Mobile Slide-Over Drawer) */}
        {sidebarOpen && !isMobileViewport && (
          <AzitUnifiedSidebar
            mode="partner"
            theme={isDark ? 'dark' : 'light'}
            activeNav={activeNav}
            activeSideChatId={activeSideChatId}
            applicantGradeFilter={applicantGradeFilter}
            character={character}
            avatarState={avatarState}
            audioLevel={audioLevel}
            store={store}
            rescanning={rescanning}
            onSelectNav={(nav) => setActiveNav(nav)}
            onSelectSideChat={(id) => {
              setActiveSideChatId(id);
              setActiveNav('side_chat');
            }}
            onCreateSideChat={handleCreateSideChat}
            onDeleteSideChat={handleDeleteSideChat}
            onSelectApplicantGrade={(g) => setApplicantGradeFilter(g)}
            onOpenCharacterStudio={() => setIsCharacterStudioOpen(true)}
            onOpenMorningAlert={() => {
              if (store?.morningAlert) {
                setMorningDraft((prev) => prev || store.morningAlert);
                setMorningPreview(store.morningAlert.lastPreview || morningPreview);
              }
              setIsMorningOpen(true);
            }}
            onOpenPersonality={() => setIsPersonalityOpen(true)}
            onRescan={handleRescan}
          />
        )}

        {sidebarOpen && isMobileViewport && (
          <div className="fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative z-10 h-full">
              <AzitUnifiedSidebar
                mode="partner"
                theme={isDark ? 'dark' : 'light'}
                isMobileDrawer
                onCloseMobile={() => setSidebarOpen(false)}
                activeNav={activeNav}
                activeSideChatId={activeSideChatId}
                applicantGradeFilter={applicantGradeFilter}
                character={character}
                avatarState={avatarState}
                audioLevel={audioLevel}
                store={store}
                rescanning={rescanning}
                onSelectNav={(nav) => setActiveNav(nav)}
                onSelectSideChat={(id) => {
                  setActiveSideChatId(id);
                  setActiveNav('side_chat');
                }}
                onCreateSideChat={handleCreateSideChat}
                onDeleteSideChat={handleDeleteSideChat}
                onSelectApplicantGrade={(g) => setApplicantGradeFilter(g)}
                onOpenCharacterStudio={() => {
                  setSidebarOpen(false);
                  setIsCharacterStudioOpen(true);
                }}
                onOpenMorningAlert={() => {
                  if (store?.morningAlert) {
                    setMorningDraft((prev) => prev || store.morningAlert);
                    setMorningPreview(store.morningAlert.lastPreview || morningPreview);
                  }
                  setSidebarOpen(false);
                  setIsMorningOpen(true);
                }}
                onOpenPersonality={() => {
                  setSidebarOpen(false);
                  setIsPersonalityOpen(true);
                }}
                onRescan={() => {
                  setSidebarOpen(false);
                  handleRescan();
                }}
              />
            </div>
          </div>
        )}

        {/* ZONE 2: Center Meta Muse Main Canvas */}
        <div className="flex-1 flex flex-col min-w-0 h-full">
          {/* Crisp 56px Muse Top Bar */}
          <header className={`h-14 px-4 border-b flex items-center justify-between gap-3 shrink-0 backdrop-blur-md ${topBarBg}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                className={`p-2 rounded-xl transition-colors ${railHover} ${mutedText}`}
                title="사이드바 열기/접기"
              >
                <PanelLeft size={17} />
              </button>
              <div className="min-w-0 flex items-center gap-2">
                <h1 className="text-sm font-black truncate">{navTitle}</h1>
                {(activeNav === 'main_chat' || activeNav === 'side_chat') && (
                  <span className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-medium ${mutedText}`}>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        avatarState === 'speaking'
                          ? 'bg-[#0064E0] animate-ping'
                          : avatarState === 'listening'
                          ? 'bg-emerald-500 animate-pulse'
                          : avatarState === 'thinking'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-emerald-500'
                      }`}
                    />
                    {avatarState === 'speaking'
                      ? '말하는 중'
                      : avatarState === 'listening'
                      ? '듣는 중'
                      : avatarState === 'thinking'
                      ? '분석 중'
                      : activeVoicePreset.label}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Clinic PC Azit Helper Live Pill */}
              <button
                type="button"
                onClick={() => {
                  fetchPcStatus();
                  setIsPcModalOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-black border transition-all ${
                  deskStatus?.agentChannel?.presence?.onlineState === 'online'
                    ? isDark
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                    : isDark
                    ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                }`}
                title="한의원 PC 아지트 연결 상태 · 오케이차트 원격 수집"
              >
                <img
                  src="/azit-icon.png"
                  alt="아지트 PC"
                  className="w-4 h-4 rounded object-cover shrink-0"
                />
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    deskStatus?.agentChannel?.presence?.onlineState === 'online'
                      ? 'bg-emerald-400 animate-pulse'
                      : deskStatus?.agentChannel?.presence?.onlineState === 'stale'
                      ? 'bg-amber-400'
                      : 'bg-slate-400'
                  }`}
                />
                <span className="hidden sm:inline">
                  {deskStatus?.agentChannel?.presence?.onlineState === 'online'
                    ? '한의원 PC 연결'
                    : 'PC 연결'}
                </span>
              </button>

              {activeNav === 'main_chat' && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  className={`p-2 rounded-full transition-colors ${railHover} ${mutedText}`}
                  title="대화 새로 시작"
                >
                  <RotateCcw size={15} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAvatarDock((v) => !v)}
                className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  showAvatarDock
                    ? 'bg-[#0064E0]/12 text-[#0064E0]'
                    : `${railHover} ${mutedText}`
                }`}
                title="아바타 분할 화면 켜기/끄기"
              >
                <PanelRight size={14} /> 아바타
              </button>

              <button
                type="button"
                onClick={() => setIsDark((v) => !v)}
                className={`p-2 rounded-full transition-colors ${railHover} ${mutedText}`}
                title={isDark ? '화이트 테마로 전환' : '다크 테마로 전환'}
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              {/* Signature Meta Muse Top-Right Phone Call Icon */}
              <button
                type="button"
                onClick={() => setCallOverlay('fullscreen')}
                className="w-9 h-9 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white inline-flex items-center justify-center shadow-sm transition-all"
                title="실시간 음성·아바타 통화 (Muse Call)"
              >
                <Phone size={15} />
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          {loading || !store ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3">
              <Loader2 size={26} className="animate-spin text-[#0064E0]" />
              <p className={`text-xs font-semibold ${mutedText}`}>
                원장님 전용 암호화 워크스페이스를 불러오는 중...
              </p>
            </div>
          ) : activeNav === 'main_chat' || activeNav === 'side_chat' ? (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Inline Master-only Live Browser Drawer directly inside Azit Chat */}
              {perms.isMaster && (browserPanelOpen || browserRunning) && (
                <div
                  className={
                    browserPanelOpen
                      ? `border-b overflow-y-auto custom-scrollbar max-h-[68dvh] shrink-0 ${
                          isDark ? 'bg-[#0D1014] border-white/10' : 'bg-slate-50/90 border-slate-200'
                        }`
                      : 'hidden'
                  }
                >
                  <div className="max-w-4xl mx-auto px-3 sm:px-5 pt-3 pb-1">
                    <LiveBrowserView
                      isDark={isDark}
                      partnerName={character.name}
                      inChat
                      launchRequest={browserLaunchReq}
                      onCollapse={() => setBrowserPanelOpen(false)}
                      onRunningChange={(r) => setBrowserRunning(r)}
                      onStoreUpdated={(nextStore) => setStore(nextStore)}
                      onJumpToMainChat={() => setBrowserPanelOpen(false)}
                    />
                  </div>
                </div>
              )}

              {/* Centered Muse Chat Stream */}
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                <div className="max-w-[760px] mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
                  {activeMessages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const isPlayingThis = speakingMessageId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser && (
                          <div className="pt-0.5 shrink-0">
                            <PartnerAvatar
                              avatar={character.avatar}
                              state={isPlayingThis ? 'speaking' : 'idle'}
                              audioLevel={isPlayingThis ? audioLevel : 0}
                              size="xs"
                            />
                          </div>
                        )}
                        <div
                          className={`max-w-[82%] rounded-[22px] px-4 py-3 ${
                            isUser
                              ? 'bg-[#0064E0] text-white rounded-br-md shadow-sm'
                              : isDark
                              ? 'bg-[#1B1E24] border border-white/10 rounded-bl-md'
                              : 'bg-[#F2F4F7] border border-slate-200/70 rounded-bl-md'
                          }`}
                        >
                          {!isUser && (
                            <div className="flex items-center justify-between gap-3 mb-1.5">
                              <span className={`text-[11px] font-black ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                                {character.name}
                              </span>
                              <button
                                type="button"
                                onMouseEnter={() =>
                                  prefetchPartnerVoice(msg.content, character.voicePresetId)
                                }
                                onClick={() => playMessageSpeech(msg.id, msg.content)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                                  isPlayingThis
                                    ? 'bg-rose-500 text-white'
                                    : isDark
                                    ? 'bg-white/10 text-slate-300 hover:bg-[#0064E0] hover:text-white'
                                    : 'bg-white text-slate-600 hover:bg-[#0064E0] hover:text-white shadow-xs'
                                }`}
                              >
                                {isPlayingThis ? (
                                  <>
                                    <Square size={8} fill="currentColor" /> 멈춤
                                  </>
                                ) : (
                                  <>
                                    <Volume2 size={10} /> 듣기
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                          {renderSimpleMarkdown(msg.content, isDark, isUser)}

                          {msg.createdMissionIds && msg.createdMissionIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setActiveNav('goals')}
                              className="mt-2.5 px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1.5"
                            >
                              <Target size={12} /> 새 목표/미션 {msg.createdMissionIds.length}건 등록됨 · 보러가기 →
                            </button>
                          )}
                          {msg.createdApprovalBatchId && (
                            <button
                              type="button"
                              onClick={() => setActiveNav('sms')}
                              className="mt-2.5 px-3 py-1.5 rounded-full bg-[#0064E0]/15 text-[#0064E0] text-[11px] font-bold inline-flex items-center gap-1.5"
                            >
                              <MailCheck size={12} /> 문자 결재 카드 생성됨 · 확인하기 →
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Inline Meta Muse Human-in-the-Loop Approval Cards RIGHT IN CHAT */}
                  {activeNav === 'main_chat' &&
                    pendingApprovals.map((batch) => {
                      const includedCount = batch.recipients.filter(
                        (r) => getRecipientDraft(batch, r.patient_id, r.text, r.included).included
                      ).length;
                      const busy = actingBatchId === batch.id;
                      const isExpanded = expandedBatchId === batch.id;
                      return (
                        <div key={batch.id} className="flex gap-3 justify-start">
                          <div className="w-9 shrink-0" />
                          <div
                            className={`w-full max-w-[82%] rounded-3xl p-4 space-y-3 border ${
                              isDark
                                ? 'bg-[#171B24] border-[#0064E0]/45'
                                : 'bg-white border-[#0064E0]/35 shadow-[0_6px_24px_rgba(0,100,224,0.08)]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-[#0064E0]/12 text-[#0064E0]">
                                  <MailCheck size={11} /> 원장님 승인 요청
                                </span>
                                <p className="text-sm font-black mt-1">{batch.title}</p>
                                <p className={`text-xs mt-0.5 ${mutedText}`}>{batch.reason}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setExpandedBatchId(isExpanded ? null : batch.id)}
                                className={`text-[11px] font-bold px-3 py-1 rounded-full shrink-0 ${
                                  isDark ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {isExpanded ? '접기' : '문구 확인'}
                              </button>
                            </div>

                            {isExpanded && (
                              <div className="space-y-2 max-h-52 overflow-y-auto pr-1 custom-scrollbar">
                                {batch.recipients.map((r) => {
                                  const draft = getRecipientDraft(
                                    batch,
                                    r.patient_id,
                                    r.text,
                                    r.included
                                  );
                                  return (
                                    <div
                                      key={r.patient_id}
                                      className={`rounded-2xl p-2.5 space-y-1.5 ${
                                        isDark ? 'bg-black/30' : 'bg-[#F7F8FA]'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 text-xs">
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
                                        <span className="font-bold">{r.patient_name}</span>
                                        <span className={`text-[11px] ${mutedText}`}>{r.phone_masked}</span>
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
                                        className={`w-full rounded-xl px-2.5 py-1.5 text-xs resize-none focus:outline-none border ${
                                          isDark
                                            ? 'bg-[#0F1115] border-white/10 text-white'
                                            : 'bg-white border-slate-200 text-slate-800'
                                        }`}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApproveSms(batch, 'live')}
                                className="px-4 py-2 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                승인 발송 ({includedCount}명)
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApproveSms(batch, 'dry-run')}
                                className="px-3.5 py-2 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-xs font-bold"
                              >
                                무과금 테스트
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRejectSms(batch.id)}
                                className={`px-3.5 py-2 rounded-full text-xs font-bold ${
                                  isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                보류
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {sendingChat && (
                    <div className="flex items-start gap-3">
                      <PartnerAvatar avatar={character.avatar} state="thinking" size="xs" preferMotion />
                      <div
                        className={`rounded-[22px] rounded-bl-md px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
                          isDark ? 'bg-[#1B1E24] text-slate-200' : 'bg-[#F2F4F7] text-slate-600'
                        }`}
                      >
                        <Loader2 size={14} className="animate-spin text-[#0064E0]" />
                        {formatKoreanSubject(character.name)} 차트를 확인하며 생각 중이에요...
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </div>

              {/* Exact Meta Muse Floating Bottom Input Bar */}
              <div className="px-4 pb-5 pt-2 shrink-0">
                <div className="max-w-[760px] mx-auto w-full space-y-2 relative">
                  {/* Context Pills & Quick Suggestions */}
                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    {snapshot && (
                      <button
                        type="button"
                        onClick={() => setActiveNav('okchart')}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                          isDark
                            ? 'bg-white/5 border-white/10 text-slate-300 hover:border-[#0064E0]'
                            : 'bg-[#F7F8FA] border-slate-200 text-slate-600 hover:border-[#0064E0]'
                        }`}
                      >
                        차트 {snapshot.happycall.totalProfiles.toLocaleString()}명
                      </button>
                    )}
                    {quickPrompts.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleSendChat(q)}
                        disabled={sendingChat}
                        className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 ${
                          isDark
                            ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  {/* Direct Team Call & Executive Report Strip (Master Only — Hidden from Directors) */}
                  {activeNav === 'main_chat' && perms.isMaster && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setTargetTeamId(null)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 border transition-all ${
                          targetTeamId === null
                            ? 'bg-[#0064E0] border-[#0064E0] text-white'
                            : isDark
                            ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {character.name} (총괄)
                      </button>

                      {hiredTeamDefs.map((def) => {
                        const active = targetTeamId === def.id;
                        return (
                          <button
                            key={def.id}
                            type="button"
                            onClick={() => setTargetTeamId(active ? null : def.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition-all inline-flex items-center gap-1 ${
                              active
                                ? 'bg-emerald-600 border-emerald-500 text-white'
                                : isDark
                                ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: active ? '#fff' : def.accentColor }}
                            />
                            @{def.name}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={runningTeamReport}
                        onClick={handleQuickConsolidatedReport}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 border inline-flex items-center gap-1 transition-all ${
                          isDark
                            ? 'bg-amber-400/15 border-amber-400/30 text-amber-300 hover:bg-amber-400/25'
                            : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                        }`}
                      >
                        {runningTeamReport ? (
                          <Loader2 size={10} className="animate-spin" />
                        ) : (
                          <Sparkles size={10} />
                        )}
                        전체 팀 보고
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveNav('teams')}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition-all ${
                          isDark
                            ? 'bg-white/5 border-white/10 text-sky-300 hover:bg-white/10'
                            : 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100'
                        }`}
                      >
                        + 아지트 발전 팀 ({hiredTeamDefs.length}/12)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (browserPanelOpen) {
                            setBrowserPanelOpen(false);
                          } else {
                            setBrowserPanelOpen(true);
                            if (!browserRunning) {
                              setBrowserLaunchReq({
                                id: Date.now(),
                                url: 'https://www.naver.com',
                                goal: '',
                                autoRun: false,
                              });
                            }
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border transition-all inline-flex items-center gap-1 ${
                          browserRunning
                            ? isDark
                              ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                              : 'bg-emerald-100 border-emerald-400 text-emerald-800'
                            : isDark
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {browserRunning && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        )}
                        {browserPanelOpen
                          ? '🌐 브라우저 접기'
                          : browserRunning
                          ? '브라우저 켜짐 · 화면 열기'
                          : '🌐 라이브 브라우저'}
                      </button>
                    </div>
                  )}

                  {/* Plus (+) Popover Menu */}
                  {plusMenuOpen && (
                    <div
                      className={`absolute bottom-16 left-0 z-30 w-64 rounded-2xl border p-1.5 shadow-2xl space-y-0.5 ${
                        isDark
                          ? 'bg-[#1B1E24] border-white/15 text-white'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          applicantFileRef.current?.click();
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                      >
                        <Upload size={14} className="text-[#0064E0]" />
                        이력서 올리기 (엑셀·PDF·PNG)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDraftSms('vip_or_planned')}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                      >
                        <MailCheck size={14} className="text-amber-500" />
                        VIP·예정치료 문자 초안 올리기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          fetchPcStatus();
                          setIsPcModalOpen(true);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                      >
                        <img
                          src="/azit-icon.png"
                          alt="아지트 PC"
                          className="w-3.5 h-3.5 rounded object-cover shrink-0"
                        />
                        한의원 PC 오케이차트 원격 수집
                      </button>
                      {perms.isMaster && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlusMenuOpen(false);
                            setBrowserPanelOpen(true);
                            if (!browserRunning) {
                              setBrowserLaunchReq({
                                id: Date.now(),
                                url: 'https://www.naver.com',
                                goal: '',
                                autoRun: false,
                              });
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                        >
                          <Sparkles size={14} className="text-emerald-500" />
                          대화창에서 라이브 브라우저 열기
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRescan}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                      >
                        <RefreshCw size={14} className="text-emerald-500" />
                        차트 지금 재점검
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateSideChat}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                      >
                        <GitBranch size={14} className="text-violet-500" />
                        새 사이드 채팅 열기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChatMode(chatMode === 'fast' ? 'deep' : 'fast');
                          setPlusMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 ${railHover}`}
                      >
                        {chatMode === 'deep' ? (
                          <Zap size={14} className="text-sky-500" />
                        ) : (
                          <Brain size={14} className="text-amber-500" />
                        )}
                        {chatMode === 'deep' ? '빠른 대화로 전환' : '심층 자문 모드로 전환'}
                      </button>
                    </div>
                  )}

                  {/* Elevated Floating Pill Composer */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendChat();
                    }}
                    className={`flex items-center gap-1.5 rounded-[28px] border px-2.5 py-2 transition-all ${
                      isDark
                        ? 'bg-[#181B21] border-white/15 focus-within:border-[#0064E0]'
                        : 'bg-white border-slate-200/90 shadow-[0_6px_28px_rgba(15,23,42,0.08)] focus-within:border-[#0064E0]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPlusMenuOpen((v) => !v)}
                      className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                        plusMenuOpen
                          ? 'bg-[#0064E0] text-white'
                          : isDark
                          ? 'bg-white/10 text-slate-200 hover:bg-white/15'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                      title="파일 첨부 · 에이전트 도구"
                    >
                      <Plus size={18} />
                    </button>

                    {chatMode === 'deep' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-600 dark:text-amber-300 text-[10px] font-black shrink-0">
                        심층
                      </span>
                    )}

                    {targetTeamId && AGENT_TEAM_MAP[targetTeamId] && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 text-[10px] font-black shrink-0 inline-flex items-center gap-1">
                        @{AGENT_TEAM_MAP[targetTeamId].shortName}
                        <button
                          type="button"
                          onClick={() => setTargetTeamId(null)}
                          className="hover:opacity-70"
                          title="총괄 대화로 돌아가기"
                        >
                          <X size={10} />
                        </button>
                      </span>
                    )}

                    <input
                      type="text"
                      value={isMicListening ? interimTranscript : chatInput}
                      onChange={(e) => {
                        if (!isMicListening) setChatInput(e.target.value);
                      }}
                      placeholder={
                        targetTeamId && AGENT_TEAM_MAP[targetTeamId]
                          ? `${AGENT_TEAM_MAP[targetTeamId].name}에게 직접 지시하거나 질문해 보세요...`
                          : `${character.name}에게 무엇이든 물어보거나 일을 맡겨 보세요...`
                      }
                      className={`flex-1 bg-transparent px-2 py-1.5 text-sm focus:outline-none min-w-0 ${
                        isDark
                          ? 'text-white placeholder-slate-500'
                          : 'text-slate-900 placeholder-slate-400'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => setAutoSpeakOverride(!autoSpeakEnabled)}
                      className={`p-2 rounded-full transition-colors shrink-0 ${
                        autoSpeakEnabled
                          ? 'text-[#0064E0] bg-[#0064E0]/10'
                          : `${mutedText} ${railHover}`
                      }`}
                      title={autoSpeakEnabled ? '자동 읽기 켜짐' : '자동 읽기 꺼짐'}
                    >
                      {autoSpeakEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                    </button>

                    <button
                      type="button"
                      onClick={toggleMicListening}
                      className={`p-2 rounded-full transition-all shrink-0 ${
                        isMicListening
                          ? 'bg-rose-500 text-white animate-pulse'
                          : `${mutedText} ${railHover}`
                      }`}
                      title="음성으로 말하기"
                    >
                      {isMicListening ? <MicOff size={16} /> : <Mic size={16} />}
                    </button>

                    <button
                      type="submit"
                      disabled={sendingChat || !chatInput.trim()}
                      className="w-9 h-9 rounded-full bg-[#0064E0] hover:bg-[#0055C2] text-white inline-flex items-center justify-center shrink-0 transition-all disabled:opacity-30"
                      title="보내기"
                    >
                      <ArrowUp size={17} strokeWidth={2.6} />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          ) : activeNav === 'teams' && perms.isMaster ? (
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5">
                <AgentTeamsView
                  isDark={isDark}
                  store={store}
                  partnerName={character.name}
                  onStoreUpdated={(nextStore) => setStore(nextStore)}
                  onDirectCallTeam={(tid) => {
                    setTargetTeamId(tid);
                    setActiveNav('main_chat');
                    toast.success(`${AGENT_TEAM_MAP[tid]?.name || '팀'}을 대화창에 바로 호출했습니다!`);
                  }}
                  onJumpToMainChat={() => {
                    setTargetTeamId(null);
                    setActiveNav('main_chat');
                  }}
                  onNavigate={(path) => router.push(path)}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <MuseSpacesView
                activeView={activeNav}
                isDark={isDark}
                store={store}
                snapshot={snapshot}
                smsConfigured={smsConfigured}
                rescanning={rescanning}
                refreshingInsight={refreshingInsight}
                draftingFilter={draftingFilter}
                actingBatchId={actingBatchId}
                expandedBatchId={expandedBatchId}
                setExpandedBatchId={setExpandedBatchId}
                getRecipientDraft={getRecipientDraft}
                setRecipientDraft={setRecipientDraft}
                clinicRegion={clinicRegion}
                setClinicRegion={setClinicRegion}
                targetRole={targetRole}
                setTargetRole={setTargetRole}
                applicantText={applicantText}
                setApplicantText={setApplicantText}
                analyzingApplicants={analyzingApplicants}
                applicantGradeFilter={applicantGradeFilter}
                setApplicantGradeFilter={setApplicantGradeFilter}
                onTriggerApplicantUpload={() => applicantFileRef.current?.click()}
                onAnalyzeApplicantText={handleAnalyzeApplicantText}
                onReanalyzeApplicants={handleReanalyzeApplicants}
                onClearApplicants={handleClearApplicants}
                onDeleteApplicant={handleDeleteApplicant}
                onRescan={handleRescan}
                onRefreshInsight={handleRefreshInsight}
                onOpenMorningModal={() => {
                  if (store.morningAlert) {
                    setMorningDraft((prev) => prev || store.morningAlert);
                    setMorningPreview(store.morningAlert.lastPreview || morningPreview);
                  }
                  setIsMorningOpen(true);
                }}
                onDraftSms={handleDraftSms}
                onApproveSms={(b, m) => handleApproveSms(b, m)}
                onRejectSms={handleRejectSms}
                onUpdateIssueStatus={handleUpdateIssueStatus}
                onCopyOneLinerAndAddMission={handleCopyOneLinerAndAddMission}
                onToggleMission={handleToggleMission}
                onCreateMission={handleCreateMission}
                onAskInChat={(prompt) => handleSendChat(prompt, true)}
                onNavigate={(path) => router.push(path)}
              />
            </div>
          )}
        </div>

        {/* ZONE 3: Toggleable Meta Muse Side-by-Side Expressive Avatar Dock */}
        {showAvatarDock && !loading && store && (
          <aside
            className={`hidden xl:flex w-[290px] shrink-0 h-full border-l flex-col items-center justify-between p-5 select-none ${railBg}`}
          >
            <div className="w-full flex items-center justify-between">
              <span className={`text-[11px] font-black uppercase tracking-wider ${mutedText}`}>
                LIVE AVATAR
              </span>
              <button
                type="button"
                onClick={() => setIsCharacterStudioOpen(true)}
                className="text-[11px] font-bold text-[#0064E0] hover:underline inline-flex items-center gap-1"
              >
                <Pencil size={11} /> 꾸미기
              </button>
            </div>

            <div className="flex flex-col items-center text-center gap-4 py-4">
              <PartnerAvatar
                avatar={character.avatar}
                state={avatarState}
                audioLevel={audioLevel}
                size="md"
              />
              <div className="space-y-1">
                <h3 className={`text-base font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {character.name}
                </h3>
                <p className={`text-xs font-semibold ${mutedText}`}>{activeVoicePreset.label}</p>
                <p className="text-[11px] font-bold text-[#0064E0]">
                  {avatarState === 'speaking'
                    ? '목소리로 답변하는 중...'
                    : avatarState === 'listening'
                    ? '원장님 말씀을 듣고 있어요'
                    : avatarState === 'thinking'
                    ? '차트에서 답을 찾는 중...'
                    : '언제든 편하게 불러 주세요'}
                </p>
              </div>

              {/* Audio level bars */}
              <div className="flex items-end gap-1 h-6">
                {[0.4, 0.8, 1, 0.7, 0.45].map((w, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-100 ${
                      avatarState === 'speaking'
                        ? 'bg-[#0064E0]'
                        : avatarState === 'listening'
                        ? 'bg-emerald-500 animate-pulse'
                        : isDark
                        ? 'bg-white/15'
                        : 'bg-slate-300'
                    }`}
                    style={{
                      height:
                        avatarState === 'speaking'
                          ? `${6 + audioLevel * 18 * w}px`
                          : avatarState === 'listening'
                          ? `${8 + idx * 2}px`
                          : '6px',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="w-full space-y-2">
              {lastAssistantMsg && (
                <button
                  type="button"
                  onMouseEnter={() =>
                    prefetchPartnerVoice(lastAssistantMsg.content, character.voicePresetId)
                  }
                  onClick={() => playMessageSpeech(lastAssistantMsg.id, lastAssistantMsg.content)}
                  className={`w-full py-2.5 rounded-2xl text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all ${
                    speakingMessageId === lastAssistantMsg.id
                      ? 'bg-rose-500 text-white'
                      : 'bg-[#0064E0] hover:bg-[#0055C2] text-white'
                  }`}
                >
                  {speakingMessageId === lastAssistantMsg.id ? (
                    <>
                      <Square size={11} fill="currentColor" /> 말 멈추기
                    </>
                  ) : (
                    <>
                      <Volume2 size={14} /> 방금 답 목소리로 듣기
                    </>
                  )}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCallOverlay('fullscreen')}
                  className={`py-2 rounded-2xl text-[11px] font-bold inline-flex items-center justify-center gap-1 border transition-colors ${
                    isDark
                      ? 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Phone size={12} className="text-[#0064E0]" /> 전체 통화
                </button>
                <button
                  type="button"
                  onClick={() => setCallOverlay('voice')}
                  className={`py-2 rounded-2xl text-[11px] font-bold inline-flex items-center justify-center gap-1 border transition-colors ${
                    isDark
                      ? 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Headphones size={12} className="text-emerald-500" /> 음성 전용
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* FULL-SCREEN / VOICE-ONLY META MUSE LIVE CALL OVERLAY */}
        {callOverlay !== 'none' && (
          <div className="fixed inset-0 z-[60] bg-gradient-to-b from-[#0E1320] via-[#0B0E17] to-[#07090F] flex flex-col justify-between p-5 sm:p-8 text-white">
            <div className="flex items-center justify-between gap-3 max-w-4xl w-full mx-auto">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-black">
                <span
                  className={`w-2 h-2 rounded-full ${
                    avatarState === 'speaking'
                      ? 'bg-sky-400 animate-ping'
                      : avatarState === 'listening'
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-emerald-400/70'
                  }`}
                />
                {character.name} · {activeVoicePreset.label}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCallOverlay(callOverlay === 'fullscreen' ? 'voice' : 'fullscreen')
                  }
                  className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  {callOverlay === 'fullscreen' ? '음성 전용으로' : '아바타 보기'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsCharacterStudioOpen(true)}
                  className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Pencil size={12} /> 꾸미기
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center gap-6 max-w-2xl w-full mx-auto text-center">
              {callOverlay === 'fullscreen' ? (
                <PartnerAvatar
                  avatar={character.avatar}
                  state={avatarState}
                  audioLevel={audioLevel}
                  size="lg"
                />
              ) : (
                <div className="relative flex items-center justify-center w-48 h-48">
                  <div
                    className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#0064E0]/50 via-sky-400/40 to-emerald-400/40 blur-2xl transition-transform duration-150"
                    style={{
                      transform: `scale(${
                        avatarState === 'speaking' ? 1 + audioLevel * 0.45 : 1.05
                      })`,
                    }}
                  />
                  <div className="relative w-36 h-36 rounded-full bg-[#121726] border-2 border-sky-400/60 flex items-center justify-center gap-1.5 shadow-2xl">
                    {[0.5, 0.9, 1, 0.75, 0.5].map((w, i) => (
                      <span
                        key={i}
                        className="w-2 rounded-full bg-sky-400 transition-all duration-100"
                        style={{
                          height:
                            avatarState === 'speaking'
                              ? `${12 + audioLevel * 44 * w}px`
                              : avatarState === 'listening'
                              ? `${18 + i * 4}px`
                              : '10px',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5 w-full">
                <p className="text-xs font-black text-sky-300">
                  {isMicListening
                    ? '듣고 있어요...'
                    : avatarState === 'thinking'
                    ? `${formatKoreanSubject(character.name)} 차트를 확인하는 중...`
                    : avatarState === 'speaking'
                    ? '말하는 중 — 언제든 말을 끊고 질문하실 수 있어요'
                    : '마이크를 누르거나 아래에 입력해 대화를 이어가세요'}
                </p>
                <div className="rounded-3xl bg-white/5 border border-white/10 px-5 py-4 backdrop-blur-md min-h-[82px] flex items-center justify-center">
                  <p className="text-sm sm:text-base text-slate-100 leading-relaxed line-clamp-4">
                    {isMicListening
                      ? interimTranscript || '편하게 말씀해 주세요...'
                      : lastAssistantMsg
                      ? lastAssistantMsg.content.replace(/[#*_`]/g, '').slice(0, 260)
                      : `${directorName} 원장님, 안녕하세요! 무엇부터 같이 볼까요?`}
                  </p>
                </div>
              </div>
            </div>

            <div className="max-w-xl w-full mx-auto space-y-4">
              <div className="flex items-center justify-center gap-4">
                {speakingMessageId && (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      toggleMicListening();
                    }}
                    className="px-4 py-3 rounded-full bg-white/10 hover:bg-white/20 text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <Square size={12} fill="currentColor" /> 말 끊고 질문하기
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleMicListening}
                  className={`w-16 h-16 rounded-full inline-flex items-center justify-center shadow-2xl transition-all ${
                    isMicListening
                      ? 'bg-emerald-500 text-white scale-110 ring-4 ring-emerald-400/40'
                      : 'bg-[#0064E0] hover:bg-[#0055C2] text-white'
                  }`}
                >
                  {isMicListening ? <MicOff size={26} /> : <Mic size={26} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopMic();
                    stopSpeaking();
                    setCallOverlay('none');
                  }}
                  className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white inline-flex items-center justify-center shadow-xl"
                  title="통화 종료"
                >
                  <PhoneOff size={22} />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 backdrop-blur-xl"
              >
                <input
                  type="text"
                  value={isMicListening ? interimTranscript : chatInput}
                  onChange={(e) => {
                    if (!isMicListening) setChatInput(e.target.value);
                  }}
                  placeholder="글로 입력해서 대화할 수도 있어요..."
                  className="flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder-white/45 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatInput.trim()}
                  className="w-9 h-9 rounded-full bg-[#0064E0] text-white inline-flex items-center justify-center disabled:opacity-35"
                >
                  <ArrowUp size={16} strokeWidth={2.8} />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Morning Auto-Alert Modal (08:30 KST) */}
        {isMorningOpen && morningDraft && (
          <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-[#06261A] border border-amber-300/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-white">
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black flex items-center gap-2">
                    <Bell size={17} className="text-amber-400" />
                    매일 아침 자동 알림 (08:30)
                  </h3>
                  <p className="text-[11px] text-emerald-100/65 mt-0.5">
                    아지트에 안 들어와도 매일 아침 미해결 과제와 오늘의 미션을 휴대폰으로 먼저 보내드립니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMorningOpen(false)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#041D14] border border-white/10 cursor-pointer">
                  <div>
                    <p className="text-xs font-black">매일 아침 08:30 자동 알림 켜기</p>
                    <p className="text-[10px] text-white/50 mt-0.5">환자 실명 없이 핵심 숫자·미해결·미션만 발송됩니다.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={morningDraft.enabled}
                    onChange={(e) =>
                      setMorningDraft((prev) => (prev ? { ...prev, enabled: e.target.checked } : prev))
                    }
                    className="w-5 h-5 accent-amber-400"
                  />
                </label>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-emerald-100/80 block">알림 받을 원장님 휴대폰 번호</label>
                  <input
                    type="tel"
                    value={morningDraft.recipientPhone}
                    onChange={(e) =>
                      setMorningDraft((prev) =>
                        prev ? { ...prev, recipientPhone: e.target.value } : prev
                      )
                    }
                    placeholder="예: 01012345678"
                    className="w-full bg-[#031C13] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={morningDraft.skipClosedDays}
                    onChange={(e) =>
                      setMorningDraft((prev) =>
                        prev ? { ...prev, skipClosedDays: e.target.checked } : prev
                      )
                    }
                    className="accent-amber-400"
                  />
                  일요일(휴진일)에는 알림 쉬기
                </label>

                {!smsConfigured && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-[11px] text-rose-200">
                    실제 문자 알림을 받으시려면 재내원 화면의 [문자 설정]에서 솔라피 키와 발신번호를 먼저 등록해 주세요. (무과금 미리보기는 지금 바로 됩니다!)
                  </div>
                )}

                {morningPreview && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-amber-300">아침 브리핑 문자 미리보기</p>
                    <pre className="whitespace-pre-wrap rounded-2xl bg-black/35 border border-white/10 p-3.5 text-[11px] text-slate-200 font-sans leading-relaxed">
                      {morningPreview}
                    </pre>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={testingMorning}
                    onClick={() => handleSendMorningNow('dry-run')}
                    className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold disabled:opacity-50"
                  >
                    무과금 미리보기
                  </button>
                  <button
                    type="button"
                    disabled={testingMorning}
                    onClick={() => handleSendMorningNow('live')}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-400/30 text-emerald-100 text-xs font-bold disabled:opacity-50"
                  >
                    지금 내 폰으로 받기
                  </button>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-white/10 flex justify-end gap-2 bg-[#041D14]">
                <button
                  type="button"
                  onClick={() => setIsMorningOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-white/70 text-xs font-bold"
                >
                  닫기
                </button>
                <button
                  type="button"
                  disabled={savingMorning}
                  onClick={handleSaveMorningAlert}
                  className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {savingMorning ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  설정 저장
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 1-Minute Director Personality Modal */}
        {isPersonalityOpen && (
          <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-2xl max-h-[90vh] bg-[#06261A] border border-emerald-500/30 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white">
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black flex items-center gap-2">
                    <Brain size={18} className="text-amber-400" />
                    원장님 성향 분석 & 직업찾기 연동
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
                <div className="flex items-center justify-between rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-3.5 text-xs">
                  <span>
                    {store?.careerDna?.linked
                      ? `직업 찾기 5단계 성향 연동 중: ${store.careerDna.archetypeTitle}`
                      : '직업 찾기 5단계 성향을 완료하면 자동으로 정밀 연동됩니다.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => router.push('/career-finder')}
                    className="px-3 py-1 rounded-full bg-amber-400 text-[#031C13] font-black text-[11px] shrink-0"
                  >
                    직업 찾기 →
                  </button>
                </div>

                {PERSONALITY_QUESTIONS.map((q) => (
                  <div key={q.key} className="space-y-2">
                    <p className="text-xs font-black">{q.title}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const active = answers[q.key] === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.key]: opt.value as any }))
                            }
                            className={`text-left p-3 rounded-2xl border transition-all ${
                              active
                                ? 'bg-amber-400/15 border-amber-300 text-white'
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
                  성향 저장하기
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Character & Voice Customization Studio Modal */}
        <CharacterStudioModal
          open={isCharacterStudioOpen}
          initialCharacter={character}
          onClose={() => setIsCharacterStudioOpen(false)}
          onSave={handleSaveCharacter}
        />

        {/* Clinic PC Azit Helper Modal (OKChart 3-Tier Remote Sync & 1-Click Installer) */}
        <BarunDeskModal
          isOpen={isPcModalOpen}
          onClose={() => setIsPcModalOpen(false)}
          status={deskStatus}
          canManageToken={canManagePcToken}
          onUpdated={() => {
            fetchPcStatus();
          }}
        />
      </div>
    </DashboardLayout>
  );
}
