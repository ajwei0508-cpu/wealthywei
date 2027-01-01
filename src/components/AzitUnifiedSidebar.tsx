'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  ClipboardList,
  Compass,
  CreditCard,
  FileText,
  FolderOpen,
  Gem,
  GitBranch,
  Home,
  LayoutDashboard,
  Lightbulb,
  Lock,
  LogOut,
  MailCheck,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Monitor,
  Newspaper,
  Pencil,
  PhoneForwarded,
  Pill,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Stethoscope,
  Target,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import PartnerAvatar, { type PartnerAvatarState } from '@/components/ai-partner/PartnerAvatar';
import {
  DEFAULT_PARTNER_CHARACTER,
  getVoicePreset,
} from '@/lib/partnerCharacterCatalog';
import { resolveClinicMenuPermissions } from '@/lib/menuPermissions';
import {
  AGENT_TEAM_CATALOG,
  canDirectorHireTeam,
  ensureAgentTeamsState,
} from '@/lib/agentTeamCatalog';
import type {
  AiPartnerStoreData,
  PartnerCharacterConfig,
  PartnerSideChat,
} from '@/types/aiPartner';
import type { MuseSpaceViewId } from '@/components/ai-partner/MuseSpacesView';

export type UnifiedMuseNavId = 'main_chat' | 'side_chat' | MuseSpaceViewId;

export interface AzitUnifiedSidebarProps {
  mode: 'partner' | 'page';
  theme?: 'light' | 'dark';
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
  // Partner-mode live state (passed from /ai-partner for 0ms instant switching)
  activeNav?: UnifiedMuseNavId;
  activeSideChatId?: string | null;
  applicantGradeFilter?: 'ALL' | 'A' | 'B' | 'C';
  character?: PartnerCharacterConfig;
  avatarState?: PartnerAvatarState;
  audioLevel?: number;
  store?: AiPartnerStoreData | null;
  rescanning?: boolean;
  onSelectNav?: (nav: UnifiedMuseNavId) => void;
  onSelectSideChat?: (sideChatId: string) => void;
  onCreateSideChat?: () => void;
  onDeleteSideChat?: (sideChatId: string) => void;
  onSelectApplicantGrade?: (grade: 'ALL' | 'A' | 'B' | 'C') => void;
  onOpenCharacterStudio?: () => void;
  onOpenMorningAlert?: () => void;
  onOpenPersonality?: () => void;
  onRescan?: () => void;
}

interface ConsultingSubGroup {
  label: string;
  soon?: boolean;
  items?: Array<{ label: string; url: string; isPopup?: boolean }>;
}

export default function AzitUnifiedSidebar({
  mode,
  theme = 'dark',
  isMobileDrawer = false,
  onCloseMobile,
  activeNav,
  activeSideChatId,
  applicantGradeFilter = 'ALL',
  character: propCharacter,
  avatarState = 'idle',
  audioLevel = 0,
  store: propStore,
  rescanning = false,
  onSelectNav,
  onSelectSideChat,
  onCreateSideChat,
  onDeleteSideChat,
  onSelectApplicantGrade,
  onOpenCharacterStudio,
  onOpenMorningAlert,
  onOpenPersonality,
  onRescan,
}: AzitUnifiedSidebarProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  const isDark = theme === 'dark';

  // In page mode, fetch director's own private Azit summary so custom name/badges match everywhere
  const [fetchedStore, setFetchedStore] = useState<AiPartnerStoreData | null>(null);

  useEffect(() => {
    if (mode !== 'page') return;
    if (!session?.user?.email) return;
    let active = true;
    fetch('/api/ai-partner', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.ok && data?.store) {
          setFetchedStore(data.store);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, session?.user?.email, pathname]);

  const effectiveStore = mode === 'partner' ? propStore || null : fetchedStore;
  const character =
    propCharacter || effectiveStore?.character || DEFAULT_PARTNER_CHARACTER;
  const activeVoicePreset = getVoicePreset(character.voicePresetId);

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

  // Notice / Request red dot notification check (30s throttle)
  const [hasNewNotice, setHasNewNotice] = useState(false);
  const [hasNewRequest, setHasNewRequest] = useState(false);
  const lastCheckRef = useRef(0);

  useEffect(() => {
    const checkNewItems = async () => {
      if (!session?.user?.email) return;
      const now = Date.now();
      if (now - lastCheckRef.current < 30000) return;
      lastCheckRef.current = now;
      try {
        const [noticesRes, requestsRes] = await Promise.all([
          fetch('/api/notices'),
          fetch('/api/requests'),
        ]);
        if (noticesRes.ok) {
          const notices = await noticesRes.json();
          const latestId = notices.length > 0 ? Math.max(...notices.map((n: any) => n.id)) : 0;
          const readId = parseInt(
            localStorage.getItem(`read_notice_${session.user.email}`) || '0',
            10
          );
          setHasNewNotice(latestId > readId);
        }
        if (requestsRes.ok) {
          const requests = await requestsRes.json();
          const latestId = requests.length > 0 ? Math.max(...requests.map((r: any) => r.id)) : 0;
          const readId = parseInt(
            localStorage.getItem(`read_request_${session.user.email}`) || '0',
            10
          );
          setHasNewRequest(latestId > readId);
        }
      } catch {
        // ignore transient poll failure
      }
    };
    checkNewItems();
  }, [session?.user?.email, pathname]);

  // Collapsible folder states
  const [isTabsOpen, setIsTabsOpen] = useState(mode === 'partner');
  const [isConsultingOpen, setIsConsultingOpen] = useState(false);
  const [isPrescriptionOpen, setIsPrescriptionOpen] = useState(false);
  const [isLiftingOpen, setIsLiftingOpen] = useState(false);
  const [isContourDiagOpen, setIsContourDiagOpen] = useState(true);
  const [isMarketingOpen, setIsMarketingOpen] = useState(false);
  const [isFooterToolsOpen, setIsFooterToolsOpen] = useState(false);
  const [openConsultingSubs, setOpenConsultingSubs] = useState<string[]>([]);

  useEffect(() => {
    if (pathname.startsWith('/lifting')) {
      setIsLiftingOpen(true);
      if (pathname.startsWith('/lifting/contour-diagnosis')) {
        setIsContourDiagOpen(true);
      }
    }
    if (pathname.startsWith('/prescription')) {
      setIsPrescriptionOpen(true);
    }
    if (
      pathname.startsWith('/director') ||
      pathname.startsWith('/employee') ||
      pathname.startsWith('/training-board') ||
      pathname.startsWith('/jinmaek') ||
      pathname.startsWith('/herbal') ||
      pathname.startsWith('/admin/scheduler')
    ) {
      setIsConsultingOpen(true);
    }
  }, [pathname]);

  const toggleConsultingSub = (label: string) => {
    setOpenConsultingSubs((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const openGeminiPopup = (url: string, name: string) => {
    if (typeof window === 'undefined') return;
    const width = 1200;
    const height = 850;
    const left = Math.max(0, (window.screen.width - width) / 2);
    const top = Math.max(0, (window.screen.height - height) / 2);
    window.open(
      url,
      name,
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no,location=yes,toolbar=no,menubar=no`
    );
  };

  const notifyLocked = (menuLabel: string) => {
    toast.error(`「${menuLabel}」 메뉴는 해당 과정 승인 회원만 이용할 수 있습니다.`);
  };

  const handlePartnerNav = (nav: UnifiedMuseNavId, extraQuery = '') => {
    if (mode === 'partner' && onSelectNav) {
      onSelectNav(nav);
      onCloseMobile?.();
      return;
    }
    if (nav === 'main_chat') {
      router.push('/ai-partner');
    } else {
      router.push(`/ai-partner?view=${nav}${extraQuery}`);
    }
    onCloseMobile?.();
  };

  const handleApplicantGradeClick = (grade: 'ALL' | 'A' | 'B' | 'C') => {
    if (mode === 'partner' && onSelectApplicantGrade && onSelectNav) {
      onSelectApplicantGrade(grade);
      onSelectNav('applicants');
      onCloseMobile?.();
      return;
    }
    router.push(`/ai-partner?view=applicants${grade === 'ALL' ? '' : `&grade=${grade}`}`);
    onCloseMobile?.();
  };

  const pendingApprovalsCount = (effectiveStore?.approvalQueue || []).filter(
    (b) => b.status === 'pending'
  ).length;
  const openIssuesCount = (effectiveStore?.issues || []).filter(
    (i) => i.status === 'open' || i.status === 'in_progress'
  ).length;
  const applicants = effectiveStore?.applicants || [];
  const sideChats: PartnerSideChat[] = effectiveStore?.sideChats || [];
  const normalizedTeams = useMemo(
    () => ensureAgentTeamsState(effectiveStore?.agentTeams, perms),
    [effectiveStore?.agentTeams, perms]
  );
  const hiredTeamsCount = useMemo(
    () =>
      AGENT_TEAM_CATALOG.filter(
        (def) => canDirectorHireTeam(def.id, perms) && normalizedTeams[def.id]?.hired
      ).length,
    [perms, normalizedTeams]
  );

  const consultingSubMenus: ConsultingSubGroup[] = [
    { label: 'AI 차팅', soon: true },
    {
      label: '원장',
      items: [
        { label: '상담법 시스템', url: '/director/consultation-system' },
        { label: '질환별 차팅', url: '/director/charting' },
        { label: '수양명경락검사 설명', url: '/director/meridian-test' },
        { label: '진료법', url: '/director/treatment' },
        { label: '이학적검사', url: '/director/physical-exam' },
      ],
    },
    {
      label: '직원',
      items: [
        { label: '접수실 영상 교육', url: '/employee/reception' },
        { label: '치료실 영상 교육', url: '/employee/treatment' },
        { label: '실장 시뮬레이션', url: '/training-board?category=실장' },
        { label: '교육 자료실 (PPT)', url: '/training-board' },
      ],
    },
    { label: '실비', soon: true },
    {
      label: '眞장부맥법',
      items: [{ label: '강의 영상 모음', url: '/jinmaek' }],
    },
    {
      label: '한약 시스템',
      items: [
        { label: '바른복용법', url: 'https://naver.me/FJOi4ygo' },
        { label: '상담 영상', url: '/herbal/consulting' },
        { label: '한약 문자 안내', url: '/herbal/sms-guide' },
        { label: '환불 대응 매뉴얼', url: '/herbal/refund-manual' },
      ],
    },
    {
      label: '마케팅',
      items: [
        {
          label: '플레이스 리뷰',
          url: 'https://gemini.google.com/customize/skills/d/1b_8vPBnItEWf4TNdSOrCCThIQJXAdyqk?usp=sharing',
          isPopup: true,
        },
        {
          label: '블로그 생성',
          url: 'https://gemini.google.com/customize/skills/d/1N7pxEmsjqjMMivv00CLEUAQl8MAVwGTJ?usp=sharing',
          isPopup: true,
        },
        ...(perms.isMaster ? [{ label: '자동화 글쓰기', url: '/admin/scheduler' }] : []),
      ],
    },
  ];

  // Theme tokens (Exact Meta Muse Light / Dark unified with Azit)
  const railBg = isDark
    ? mode === 'page'
      ? 'bg-[#071912] border-white/10 text-slate-100'
      : 'bg-[#111318] border-white/10 text-slate-100'
    : 'bg-[#F7F8FA] border-slate-200/80 text-slate-900';

  const dividerCls = isDark ? 'border-white/10' : 'border-slate-200/80';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const railActive = isDark
    ? 'bg-white/12 text-white font-bold shadow-sm'
    : 'bg-white text-slate-900 font-bold shadow-sm border border-slate-200/80';
  const railHover = isDark
    ? 'text-slate-300 hover:bg-white/5 hover:text-white'
    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900';
  const lockedRowCls = isDark
    ? 'text-slate-500/75 hover:bg-white/[0.02] cursor-not-allowed'
    : 'text-slate-400 hover:bg-slate-200/40 cursor-not-allowed';
  const subLinkActive = isDark ? 'text-amber-300 font-bold' : 'text-[#0064E0] font-bold';
  const subLinkIdle = isDark
    ? 'text-slate-400 hover:text-amber-300'
    : 'text-slate-500 hover:text-slate-900';

  const renderSectionTitle = (label: string) => (
    <p className={`px-3 text-[10px] font-black tracking-wider uppercase ${mutedText}`}>
      {label}
    </p>
  );

  const renderMenuButton = ({
    icon: Icon,
    iconColor,
    label,
    active,
    locked,
    hasNew,
    badge,
    onClick,
    expandable,
    isOpen,
  }: {
    icon: React.ElementType;
    iconColor?: string;
    label: string;
    active?: boolean;
    locked?: boolean;
    hasNew?: boolean;
    badge?: string | number | null;
    onClick: () => void;
    expandable?: boolean;
    isOpen?: boolean;
  }) => (
    <button
      type="button"
      onClick={() => {
        if (locked) {
          notifyLocked(label);
          return;
        }
        onClick();
        if (!expandable) {
          onCloseMobile?.();
        }
      }}
      title={locked ? `${label} (승인 후 이용 가능)` : label}
      className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
        locked ? lockedRowCls : active ? railActive : railHover
      }`}
    >
      <Icon
        size={15}
        className={`shrink-0 ${
          locked ? 'opacity-45' : active ? 'text-[#0064E0] dark:text-amber-400' : iconColor || mutedText
        }`}
      />
      <span className="flex-1 text-left truncate flex items-center gap-1.5">
        <span className="truncate">{label}</span>
        {!locked && hasNew && (
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500" />
          </span>
        )}
      </span>
      {locked ? (
        <span
          className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
            isDark ? 'bg-white/5 text-slate-500' : 'bg-slate-200/80 text-slate-400'
          }`}
        >
          <Lock size={10} /> 잠금
        </span>
      ) : expandable ? (
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform ${mutedText} ${isOpen ? 'rotate-180' : ''}`}
        />
      ) : badge !== undefined && badge !== null && badge !== 0 ? (
        <span className="px-1.5 py-0.5 rounded-full bg-[#0064E0] text-white text-[9px] font-black shrink-0">
          {badge}
        </span>
      ) : null}
    </button>
  );

  const asidePositionCls = isMobileDrawer
    ? 'w-[280px] max-w-[85vw] h-full border-r flex flex-col select-none shadow-2xl'
    : mode === 'page'
    ? 'w-[272px] h-screen fixed left-0 top-0 z-50 border-r flex flex-col select-none shadow-2xl'
    : 'w-[272px] shrink-0 h-full border-r flex flex-col select-none z-20';

  return (
    <aside className={`${asidePositionCls} ${railBg}`}>
      {/* Top Official Azit Brand & Partner Switcher */}
      <div className={`h-14 px-3.5 border-b flex items-center justify-between gap-2 shrink-0 ${dividerCls}`}>
        <button
          type="button"
          onClick={() => handlePartnerNav('main_chat')}
          className="flex items-center gap-2.5 min-w-0 text-left group"
          title="아지트 메인 대화로 이동"
        >
          <PartnerAvatar
            avatar={character.avatar}
            state={avatarState}
            audioLevel={audioLevel}
            size="xs"
            preferMotion
          />
          <div className="min-w-0">
            <p className={`text-xs font-black truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {character.name || '아지트'}
            </p>
            <p className={`text-[10px] truncate ${mutedText}`}>
              {perms.approvedLabels.length > 0
                ? `승인: ${perms.approvedLabels.slice(0, 2).join(' · ')}`
                : activeVoicePreset.badge}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (mode === 'partner' && onOpenCharacterStudio) {
                onOpenCharacterStudio();
              } else {
                router.push('/ai-partner?open=character');
              }
            }}
            className={`p-1.5 rounded-lg transition-colors ${railHover} ${mutedText}`}
            title="이름 · 모션 · 목소리 설정"
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'partner' && onCreateSideChat) {
                onCreateSideChat();
                onCloseMobile?.();
              } else {
                router.push('/ai-partner?open=new_side_chat');
                onCloseMobile?.();
              }
            }}
            className={`p-1.5 rounded-lg transition-colors ${railHover} ${mutedText}`}
            title="새 사이드 채팅"
          >
            <Plus size={15} />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className={`lg:hidden p-1.5 rounded-lg transition-colors ${railHover} ${mutedText}`}
              title="메뉴 닫기"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Unified Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5 custom-scrollbar">
        {/* 1. 아지트 AI 대화 & 공간 (원장님 전용) */}
        <div className="space-y-1">
          {renderSectionTitle('아지트 대화 · 공간')}

          <button
            type="button"
            onClick={() => handlePartnerNav('main_chat')}
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
              (mode === 'partner' && activeNav === 'main_chat') ||
              (mode === 'page' && pathname === '/ai-partner')
                ? railActive
                : railHover
            }`}
          >
            <MessageCircle size={15} className="text-[#0064E0] shrink-0" />
            <span className="flex-1 text-left truncate">메인 대화</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#0064E0] text-white text-[9px] font-black">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (mode === 'partner' && onCreateSideChat) {
                onCreateSideChat();
              } else {
                router.push('/ai-partner?open=new_side_chat');
              }
            }}
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${railHover}`}
          >
            <GitBranch size={15} className="text-violet-500 shrink-0" />
            <span className="flex-1 text-left truncate">사이드 채팅 추가</span>
            <Plus size={12} className={mutedText} />
          </button>

          {sideChats.length > 0 && (
            <div className="pl-3 pt-0.5 space-y-0.5">
              {sideChats.slice(0, 6).map((sc) => {
                const active = mode === 'partner' && activeNav === 'side_chat' && activeSideChatId === sc.id;
                return (
                  <div
                    key={sc.id}
                    className={`group flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] transition-all ${
                      active ? railActive : railHover
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (mode === 'partner' && onSelectSideChat) {
                          onSelectSideChat(sc.id);
                        } else {
                          router.push(`/ai-partner?sideChat=${encodeURIComponent(sc.id)}`);
                        }
                      }}
                      className="flex-1 text-left truncate"
                    >
                      {sc.title}
                    </button>
                    {mode === 'partner' && onDeleteSideChat && (
                      <button
                        type="button"
                        onClick={() => onDeleteSideChat(sc.id)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-slate-400 hover:text-rose-500 transition-opacity"
                        title="사이드 채팅 삭제"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* SPACES */}
          {perms.isMaster && (
            <button
              type="button"
              onClick={() => handlePartnerNav('teams')}
              className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
                mode === 'partner' && activeNav === 'teams' ? railActive : railHover
              }`}
              title="마스터 전용 · 아지트 발전 12개 AI 팀"
            >
              <Sparkles size={15} className="text-[#0064E0] shrink-0" />
              <span className="flex-1 text-left truncate">아지트 발전 팀</span>
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-500 text-[9px] font-black">
                마스터 {hiredTeamsCount}/12
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handlePartnerNav('sms')}
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
              mode === 'partner' && activeNav === 'sms' ? railActive : railHover
            }`}
          >
            <MailCheck size={15} className="text-amber-500 shrink-0" />
            <span className="flex-1 text-left truncate">문자 결재함</span>
            {pendingApprovalsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleApplicantGradeClick('ALL')}
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
              mode === 'partner' && activeNav === 'applicants' && applicantGradeFilter === 'ALL'
                ? railActive
                : railHover
            }`}
          >
            <Users size={15} className="text-emerald-500 shrink-0" />
            <span className="flex-1 text-left truncate">채용 지원자 보드</span>
            {applicants.length > 0 && (
              <span className={`text-[10px] font-bold ${mutedText}`}>{applicants.length}</span>
            )}
          </button>

          {/* A / B / C 등급 이력서 직통 클릭 */}
          <div className="pl-5 space-y-0.5">
            {(
              [
                {
                  grade: 'A' as const,
                  label: 'A등급 이력서',
                  dot: 'bg-emerald-500',
                  count: applicants.filter((a) => a.grade === 'A').length,
                },
                {
                  grade: 'B' as const,
                  label: 'B등급 이력서',
                  dot: 'bg-amber-400',
                  count: applicants.filter((a) => a.grade === 'B').length,
                },
                {
                  grade: 'C' as const,
                  label: 'C등급 이력서',
                  dot: 'bg-rose-500',
                  count: applicants.filter((a) => a.grade === 'C').length,
                },
              ]
            ).map((g) => {
              const active =
                mode === 'partner' && activeNav === 'applicants' && applicantGradeFilter === g.grade;
              return (
                <button
                  key={g.grade}
                  type="button"
                  onClick={() => handleApplicantGradeClick(g.grade)}
                  className={`w-full px-2.5 py-1 rounded-xl text-[11px] flex items-center gap-2 transition-all ${
                    active ? railActive : railHover
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${g.dot}`} />
                  <span className="flex-1 text-left truncate">{g.label}</span>
                  <span className={`text-[10px] font-bold ${mutedText}`}>{g.count}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handlePartnerNav('okchart')}
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${
              mode === 'partner' && activeNav === 'okchart' ? railActive : railHover
            }`}
          >
            <BarChart3 size={15} className="text-sky-500 shrink-0" />
            <span className="flex-1 text-left truncate">오케이차트 현황</span>
          </button>

          {/* Collapsible Muse TABS & CHANNELS */}
          <button
            type="button"
            onClick={() => setIsTabsOpen((prev) => !prev)}
            className={`w-full px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-between transition-all ${railHover}`}
          >
            <span className="flex items-center gap-2">
              <Sparkles size={13} className="text-amber-400" />
              <span>피드 · 목표 · 알림 설정</span>
              {openIssuesCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 text-[9px] font-black">
                  {openIssuesCount}
                </span>
              )}
            </span>
            <ChevronDown
              size={12}
              className={`transition-transform ${isTabsOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <AnimatePresence>
            {isTabsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden pl-2 space-y-0.5"
              >
                {(
                  [
                    { id: 'feed', label: '피드', icon: Newspaper, badge: 0 },
                    { id: 'ideas', label: '아이디어', icon: Lightbulb, badge: 0 },
                    { id: 'goals', label: '목표 · 미해결', icon: Target, badge: openIssuesCount },
                    { id: 'library', label: '라이브러리', icon: FolderOpen, badge: 0 },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = mode === 'partner' && activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePartnerNav(item.id)}
                      className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-2 transition-all ${
                        active ? railActive : railHover
                      }`}
                    >
                      <Icon size={13} className={active ? 'text-[#0064E0]' : mutedText} />
                      <span className="flex-1 text-left truncate">{item.label}</span>
                      {item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-500 text-[9px] font-black">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'partner' && onOpenMorningAlert) {
                      onOpenMorningAlert();
                    } else {
                      router.push('/ai-partner?open=morning');
                    }
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-2 transition-all ${railHover}`}
                >
                  <Bell
                    size={13}
                    className={effectiveStore?.morningAlert?.enabled ? 'text-emerald-500' : mutedText}
                  />
                  <span className="flex-1 text-left truncate">아침 08:30 알림</span>
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                      effectiveStore?.morningAlert?.enabled
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : isDark
                        ? 'bg-white/10 text-slate-400'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {effectiveStore?.morningAlert?.enabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'partner' && onOpenPersonality) {
                      onOpenPersonality();
                    } else {
                      router.push('/ai-partner?open=personality');
                    }
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-2 transition-all ${railHover}`}
                >
                  <UserCheck
                    size={13}
                    className={effectiveStore?.careerDna?.linked ? 'text-[#0064E0]' : mutedText}
                  />
                  <span className="flex-1 text-left truncate">원장님 성향 설정</span>
                  <span className="text-[9px] font-bold text-[#0064E0]">
                    {effectiveStore?.careerDna?.linked
                      ? '연동'
                      : effectiveStore?.personality
                      ? '완료'
                      : '진단'}
                  </span>
                </button>

                {mode === 'partner' && onRescan && (
                  <button
                    type="button"
                    onClick={onRescan}
                    disabled={rescanning}
                    className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-2 transition-all disabled:opacity-50 ${railHover}`}
                  >
                    <RefreshCw
                      size={13}
                      className={rescanning ? 'animate-spin text-[#0064E0]' : mutedText}
                    />
                    <span className="flex-1 text-left truncate">차트 지금 재점검</span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. 내 한의원 실무 메뉴 (승인 상태 엄격 반영) */}
        <div className={`space-y-1 pt-3 border-t ${dividerCls}`}>
          {renderSectionTitle('내 한의원 실무')}

          {renderMenuButton({
            icon: CreditCard,
            iconColor: 'text-amber-400',
            label: '개인카드 통합분류',
            active: pathname.startsWith('/cards'),
            locked: !perms.canUseCards,
            onClick: () => router.push('/cards'),
          })}

          {renderMenuButton({
            icon: Compass,
            iconColor: 'text-sky-400',
            label: '직업 찾기',
            active: pathname.startsWith('/career-finder'),
            locked: !perms.canUseCareerFinder,
            onClick: () => router.push('/career-finder'),
          })}

          {renderMenuButton({
            icon: UserPlus,
            iconColor: 'text-emerald-400',
            label: '초진 시스템',
            active: pathname.startsWith('/first-visit'),
            locked: !perms.canUseFirstVisit,
            onClick: () => router.push('/first-visit'),
          })}

          {renderMenuButton({
            icon: PhoneForwarded,
            iconColor: 'text-emerald-400',
            label: '재내원 시스템',
            active: pathname.startsWith('/happycall'),
            locked: !perms.canUseHappycall,
            onClick: () => router.push('/happycall'),
          })}

          {renderMenuButton({
            icon: Sparkles,
            iconColor: 'text-violet-400',
            label: 'AI 경영 분석',
            active: pathname.startsWith('/emr'),
            locked: !perms.canUseAiEmr,
            onClick: () => {
              const selEmr = (session?.user as any)?.selectedEmr;
              if (selEmr) {
                router.push(`/emr/${selEmr}`);
              } else {
                router.push('/?change=true');
              }
            },
          })}
        </div>

        {/* 3. 컨설팅 · 진료 과정 (카테고리별 승인 상태 100% 철저 분리) */}
        <div className={`space-y-1 pt-3 border-t ${dividerCls}`}>
          {renderSectionTitle('컨설팅 · 진료 과정')}

          {/* 바른컨설팅 (Accordion) */}
          <div>
            {renderMenuButton({
              icon: LayoutDashboard,
              iconColor: 'text-amber-400',
              label: '바른컨설팅',
              active:
                pathname === '/details' ||
                pathname.startsWith('/director') ||
                pathname.startsWith('/jinmaek') ||
                pathname.startsWith('/herbal'),
              locked: !perms.canUseConsulting,
              expandable: true,
              isOpen: isConsultingOpen,
              onClick: () => setIsConsultingOpen((prev) => !prev),
            })}

            <AnimatePresence>
              {isConsultingOpen && perms.canUseConsulting && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden pl-4 pr-1 py-1 space-y-1"
                >
                  {consultingSubMenus.map((sub, idx) => {
                    const hasItems = sub.items && sub.items.length > 0;
                    const isSubOpen = openConsultingSubs.includes(sub.label);

                    if (hasItems) {
                      return (
                        <div key={idx}>
                          <button
                            type="button"
                            onClick={() => toggleConsultingSub(sub.label)}
                            className={`w-full flex items-center justify-between py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition-colors ${railHover}`}
                          >
                            <span className="flex items-center gap-2">
                              <span className="w-1 h-1 bg-sky-400 rounded-full" />
                              {sub.label}
                            </span>
                            <ChevronDown
                              size={11}
                              className={`transition-transform ${isSubOpen ? 'rotate-180' : ''}`}
                            />
                          </button>
                          <AnimatePresence>
                            {isSubOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden pl-4 space-y-0.5 py-0.5"
                              >
                                {sub.items!.map((item, i) => {
                                  if (item.isPopup) {
                                    return (
                                      <button
                                        key={i}
                                        type="button"
                                        onClick={() => openGeminiPopup(item.url, `gemini_popup_${i}`)}
                                        className={`w-full flex items-center gap-1.5 py-1 text-[11px] text-left transition-colors ${subLinkIdle}`}
                                      >
                                        <span className="w-1 h-[1px] bg-current opacity-40" />
                                        {item.label}
                                      </button>
                                    );
                                  }
                                  const isExternal = item.url.startsWith('http');
                                  const activeSub = !isExternal && pathname === item.url;
                                  return (
                                    <Link
                                      key={i}
                                      href={item.url}
                                      target={isExternal ? '_blank' : undefined}
                                      rel={isExternal ? 'noopener noreferrer' : undefined}
                                      className={`flex items-center gap-1.5 py-1 text-[11px] transition-colors ${
                                        activeSub ? subLinkActive : subLinkIdle
                                      }`}
                                    >
                                      <span className="w-1 h-[1px] bg-current opacity-40" />
                                      {item.label}
                                    </Link>
                                  );
                                })}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={idx}
                        className={`px-2 py-1 text-[11px] flex items-center gap-2 opacity-45 cursor-not-allowed ${mutedText}`}
                        title={`${sub.label} 서비스는 현재 준비 중입니다.`}
                      >
                        <span className="w-1 h-1 bg-current rounded-full" />
                        <span>{sub.label}</span>
                        <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded bg-white/5">
                          SOON
                        </span>
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 바른개원법 (진단설문) */}
          {renderMenuButton({
            icon: FileText,
            iconColor: 'text-emerald-400',
            label: '바른개원법 (진단설문)',
            active: pathname.startsWith('/survey'),
            locked: !perms.canUseOpening,
            onClick: () => router.push('/survey'),
          })}

          {/* 바른진료법 */}
          {renderMenuButton({
            icon: Stethoscope,
            iconColor: 'text-sky-400',
            label: '바른진료법',
            active: pathname === '/treatment',
            locked: !perms.canUseTreatment,
            onClick: () => router.push('/treatment'),
          })}

          {/* 바른처방법 */}
          <div>
            {renderMenuButton({
              icon: Pill,
              iconColor: 'text-emerald-400',
              label: '바른처방법',
              active: pathname.startsWith('/prescription'),
              locked: !perms.canUsePrescription,
              expandable: true,
              isOpen: isPrescriptionOpen,
              onClick: () => {
                setIsPrescriptionOpen((prev) => !prev);
                if (pathname !== '/prescription/diagnosis') {
                  router.push('/prescription/diagnosis');
                }
              },
            })}
            <AnimatePresence>
              {isPrescriptionOpen && perms.canUsePrescription && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden pl-7 py-1"
                >
                  <Link
                    href="/prescription/diagnosis"
                    className={`flex items-center gap-1.5 py-1.5 text-[11px] transition-colors ${
                      pathname === '/prescription/diagnosis' ? subLinkActive : subLinkIdle
                    }`}
                  >
                    <span className="w-1 h-[1px] bg-current opacity-40" />
                    한열허실 진단
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 바른 리프팅 */}
          <div>
            {renderMenuButton({
              icon: Gem,
              iconColor: 'text-amber-400',
              label: '바른 리프팅',
              active: pathname.startsWith('/lifting'),
              locked: !perms.canUseLifting,
              expandable: true,
              isOpen: isLiftingOpen,
              onClick: () => {
                setIsLiftingOpen((prev) => !prev);
                if (pathname !== '/lifting') {
                  router.push('/lifting');
                }
              },
            })}
            <AnimatePresence>
              {isLiftingOpen && perms.canUseLifting && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden pl-6 pr-1 py-1 space-y-1"
                >
                  <Link
                    href="/lifting?tab=video"
                    className={`flex items-center gap-1.5 py-1 text-[11px] transition-colors ${
                      pathname === '/lifting' ? subLinkActive : subLinkIdle
                    }`}
                  >
                    <span className="w-1 h-[1px] bg-current opacity-40" />
                    초진상담 영상
                  </Link>
                  <Link
                    href="/lifting/system"
                    className={`flex items-center gap-1.5 py-1 text-[11px] transition-colors ${
                      pathname.startsWith('/lifting/system') ? subLinkActive : subLinkIdle
                    }`}
                  >
                    <span className="w-1 h-[1px] bg-current opacity-40" />
                    리프팅 시스템
                  </Link>

                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsContourDiagOpen((prev) => !prev);
                        if (!pathname.startsWith('/lifting/contour-diagnosis')) {
                          router.push('/lifting/contour-diagnosis');
                        }
                      }}
                      className={`w-full flex items-center justify-between py-1 text-[11px] font-bold transition-colors ${
                        pathname.startsWith('/lifting/contour-diagnosis')
                          ? 'text-emerald-400'
                          : subLinkIdle
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        윤곽진단
                        <span className="px-1 py-0.5 text-[8px] rounded bg-emerald-500/20 text-emerald-400 font-black">
                          NEW
                        </span>
                      </span>
                      <ChevronDown
                        size={11}
                        className={`transition-transform ${isContourDiagOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    <AnimatePresence>
                      {isContourDiagOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden pl-4"
                        >
                          <Link
                            href="/lifting/contour-diagnosis"
                            className={`flex items-center gap-1.5 py-1 text-[11px] transition-colors ${
                              pathname.startsWith('/lifting/contour-diagnosis')
                                ? subLinkActive
                                : subLinkIdle
                            }`}
                          >
                            <span className="w-1 h-[1px] bg-emerald-400/50" />
                            리프팅 윤곽비교
                          </Link>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <Link
                    href="/lifting?tab=psychology"
                    className={`flex items-center gap-1.5 py-1 text-[11px] transition-colors ${subLinkIdle}`}
                  >
                    <span className="w-1 h-[1px] bg-current opacity-40" />
                    소비자 심리 상담 & 티켓팅
                  </Link>

                  <div
                    className="flex items-center justify-between py-1 text-[11px] opacity-40 cursor-not-allowed"
                    title="임상 프로토콜 (현재 잠금 상태)"
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="w-1 h-[1px] bg-current opacity-40" />
                      임상 프로토콜 & 매선술
                    </span>
                    <Lock size={10} />
                  </div>

                  <div
                    className="flex items-center justify-between py-1 text-[11px] opacity-40 cursor-not-allowed"
                    title="안면 벡터 맵 & SOP (현재 잠금 상태)"
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="w-1 h-[1px] bg-current opacity-40" />
                      안면 벡터 맵 & SOP
                    </span>
                    <Lock size={10} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 바른마케팅 */}
          <div>
            {renderMenuButton({
              icon: Megaphone,
              iconColor: 'text-rose-400',
              label: '바른마케팅',
              locked: !perms.canUseMarketing,
              expandable: true,
              isOpen: isMarketingOpen,
              onClick: () => setIsMarketingOpen((prev) => !prev),
            })}
            <AnimatePresence>
              {isMarketingOpen && perms.canUseMarketing && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden pl-7 py-1 space-y-1"
                >
                  <button
                    type="button"
                    onClick={() =>
                      openGeminiPopup(
                        'https://gemini.google.com/customize/skills/d/1b_8vPBnItEWf4TNdSOrCCThIQJXAdyqk?usp=sharing',
                        'gemini_place_review'
                      )
                    }
                    className={`w-full flex items-center gap-1.5 py-1 text-[11px] text-left transition-colors ${subLinkIdle}`}
                  >
                    <span className="w-1 h-[1px] bg-current opacity-40" />
                    플레이스 리뷰
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openGeminiPopup(
                        'https://gemini.google.com/customize/skills/d/1N7pxEmsjqjMMivv00CLEUAQl8MAVwGTJ?usp=sharing',
                        'gemini_blog_create'
                      )
                    }
                    className={`w-full flex items-center gap-1.5 py-1 text-[11px] text-left transition-colors ${subLinkIdle}`}
                  >
                    <span className="w-1 h-[1px] bg-current opacity-40" />
                    블로그 생성
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* 4. 지원 · 관리 */}
        <div className={`space-y-1 pt-3 border-t ${dividerCls}`}>
          {renderSectionTitle('지원 · 관리')}

          {renderMenuButton({
            icon: Bell,
            label: '공지사항',
            active: pathname.startsWith('/notice'),
            locked: !perms.canUseNotices,
            hasNew: hasNewNotice,
            onClick: () => router.push('/notice'),
          })}

          {renderMenuButton({
            icon: MessageSquare,
            label: '요청사항',
            active: pathname.startsWith('/requests'),
            locked: !perms.canUseRequests,
            hasNew: hasNewRequest,
            onClick: () => router.push('/requests'),
          })}

          {renderMenuButton({
            icon: Settings,
            label: '직원 계정 관리',
            active: pathname.startsWith('/settings/staff'),
            locked: !perms.canUseStaffSettings,
            onClick: () => router.push('/settings/staff'),
          })}

          {renderMenuButton({
            icon: Home,
            label: '클래식 홈 요약',
            active: pathname === '/',
            locked: false,
            onClick: () => router.push('/?view=classic'),
          })}
        </div>

        {/* 5. 바른스타터 스토어 · 추가 서비스 신청/결제 */}
        <div className={`space-y-1 pt-3 border-t ${dividerCls}`}>
          {renderSectionTitle('바른스타터 스토어')}

          <a
            href="https://bareunstarter.com/consulting"
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${railHover}`}
            title="바른컨설팅 7기 (단 5명 선발) 상세 안내 및 신청"
          >
            <Sparkles size={15} className="text-amber-400 shrink-0" />
            <span className="flex-1 text-left truncate font-semibold">바른컨설팅 7기</span>
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-400 text-[9px] font-black">5명</span>
          </a>

          <a
            href="https://bareunstarter.com/demo"
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${railHover}`}
            title="48시간 한의원 전용 AI 홈페이지 체험 및 도입 신청"
          >
            <Monitor size={15} className="text-emerald-400 shrink-0" />
            <span className="flex-1 text-left truncate">48h 홈페이지 신청</span>
          </a>

          <a
            href="https://bareunstarter.com/master-marketing"
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${railHover}`}
            title="마스터마케팅(블로그·인스타·스레드 자동화) 구독 신청"
          >
            <Megaphone size={15} className="text-sky-400 shrink-0" />
            <span className="flex-1 text-left truncate">마스터마케팅 구독</span>
          </a>

          <a
            href="https://bareunstarter.com/"
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition-all ${railHover}`}
            title="(주)바른스타터 통합 안내 및 묶음 도입 상담"
          >
            <CreditCard size={15} className="text-violet-400 shrink-0" />
            <span className="flex-1 text-left truncate">통합 요금 · 추가 결제</span>
          </a>
        </div>
      </div>

      {/* Bottom Profile + Quick Tools + Secret Encryption Badge */}
      <div className={`px-3 py-2.5 border-t space-y-2 shrink-0 ${dividerCls}`}>
        {/* Expandable Quick Tools (Master + Survey + EMR Change) */}
        <AnimatePresence>
          {isFooterToolsOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden space-y-1.5 pb-1.5"
            >
              {perms.canUseMasterTools && (
                <div className="space-y-1">
                  <Link
                    href="/master"
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/30 hover:bg-sky-500/25 text-sky-400 text-[11px] font-bold transition-all"
                  >
                    <BarChart3 size={12} /> 마스터 통합 관리
                  </Link>
                  <Link
                    href="/survey/admin?tab=studio"
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 text-amber-400 text-[11px] font-bold transition-all"
                  >
                    <Sparkles size={12} /> 마스터 설문 스튜디오
                  </Link>
                  <Link
                    href="/master?tab=analytics"
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 hover:bg-emerald-500/25 text-emerald-400 text-[11px] font-bold transition-all"
                  >
                    <Activity size={12} /> 실시간 방문·트래픽 통계
                  </Link>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  href="/survey?mode=edit"
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border text-[10.5px] font-bold transition-all ${
                    isDark
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  <ClipboardList size={11} /> 설문 작성
                </Link>
                <Link
                  href="/survey?mode=view"
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border text-[10.5px] font-bold transition-all ${
                    isDark
                      ? 'bg-amber-400/10 border-amber-400/25 text-amber-300 hover:bg-amber-400/20'
                      : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  <FileText size={11} /> 내 설문지
                </Link>
              </div>

              <button
                type="button"
                onClick={() => router.push('/?change=true')}
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-amber-300 hover:bg-white/10'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <RefreshCw size={11} /> 사용 차트(EMR) 변경
              </button>

              <button
                type="button"
                onClick={() => signOut()}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[11px] font-bold transition-all"
              >
                <LogOut size={11} /> 로그아웃
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact User Row (click to expand tools / master / logout) */}
        <button
          type="button"
          onClick={() => setIsFooterToolsOpen((prev) => !prev)}
          className={`w-full flex items-center gap-2.5 p-1.5 rounded-xl transition-colors ${railHover}`}
          title="설문 · 차트 변경 · 마스터 · 로그아웃 열기"
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden shrink-0 border ${
              isDark ? 'bg-white/10 border-white/10' : 'bg-slate-200 border-slate-300/70'
            }`}
          >
            {session?.user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={session.user.image} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User size={15} className={mutedText} />
            )}
          </div>
          <div className="min-w-0 flex-1 text-left">
            <p className={`text-xs font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {session?.user?.name || '원장님'}
            </p>
            <p className={`text-[10px] truncate ${mutedText}`}>
              🔒 원장님 전용 암호화 · {perms.isMaster ? '마스터' : '설문/계정'}
            </p>
          </div>
          <ChevronDown
            size={13}
            className={`shrink-0 transition-transform ${mutedText} ${
              isFooterToolsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
    </aside>
  );
}
