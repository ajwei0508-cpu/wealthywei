"use client";

import React, { useState, useEffect } from "react";
import { 
  BarChart3, 
  Lock, 
  ChevronDown, 
  LayoutDashboard, 
  FileText, 
  Stethoscope, 
  Pill,
  TrendingUp,
  Settings,
  LogOut,
  User,
  Crown,
  ClipboardList,
  Sparkles,
  RefreshCw,
  Bell,
  MessageSquare,
  PhoneCall,
  Home,
  PhoneForwarded,
  Users,
  Presentation,
  Gem,
  Activity,
  CreditCard,
  Megaphone,
  UserPlus,
  Compass
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";

interface NavItemProps {
  icon: React.ElementType;
  label: string;
  isLocked?: boolean;
  isOpen?: boolean;
  onClick?: () => void;
  children?: React.ReactNode;
  isActive?: boolean;
  hasNew?: boolean;
}

const NavItem = ({ icon: Icon, label, isLocked, isOpen, onClick, children, isActive, hasNew }: NavItemProps) => {
  return (
    <div className="mb-2">
      <button
        onClick={isLocked ? undefined : onClick}
        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${
          isLocked 
            ? "cursor-not-allowed text-white/30" 
            : isActive 
              ? "bg-white/10 text-white shadow-lg" 
              : "text-white/60 hover:bg-white/5 hover:text-white"
        }`}
      >
        <div className="flex items-center gap-3">
          <Icon size={20} className={isLocked ? "text-white/20" : isActive ? "text-amber-400" : "group-hover:text-amber-400"} />
          <span className="text-sm font-semibold tracking-tight flex items-center gap-2">
            {label}
            {hasNew && (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)]"></span>
              </span>
            )}
          </span>
        </div>
        {isLocked ? (
          <Lock size={14} className="text-white/20" />
        ) : children ? (
          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <ChevronDown size={16} />
          </motion.div>
        ) : null}
      </button>

      <AnimatePresence>
        {isOpen && !isLocked && children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden overflow-y-auto"
          >
            <div className="pl-11 pr-4 py-2 space-y-1">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function DashboardSidebar() {
  const { data: session } = useSession();
  const [isConsultingOpen, setIsConsultingOpen] = useState(false);
  const [isLiftingOpen, setIsLiftingOpen] = useState(true);
  const [isContourDiagOpen, setIsContourDiagOpen] = useState(true);
  const [isPrescriptionOpen, setIsPrescriptionOpen] = useState(false);
  const [isStaffMenuOpen, setIsStaffMenuOpen] = useState(false);
  const [isMarketingOpen, setIsMarketingOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname.startsWith("/lifting")) {
      setIsLiftingOpen(true);
      if (pathname.startsWith("/lifting/contour-diagnosis")) {
        setIsContourDiagOpen(true);
      }
    }
    if (pathname.startsWith("/first-visit") || pathname.startsWith("/employee") || (session?.user as any)?.role === 'staff') {
      setIsStaffMenuOpen(true);
    }
  }, [pathname, (session?.user as any)?.role]);

  const [hasNewNotice, setHasNewNotice] = useState(false);
  const [hasNewRequest, setHasNewRequest] = useState(false);

  const lastCheckTimeRef = React.useRef(0);

  useEffect(() => {
    const checkNewItems = async () => {
      if (!session?.user?.email) return;
      const now = Date.now();
      // Throttle: 30초 이내 중복 호출 방지
      if (now - lastCheckTimeRef.current < 30000) return;
      lastCheckTimeRef.current = now;

      try {
        const [noticesRes, requestsRes] = await Promise.all([
          fetch('/api/notices'),
          fetch('/api/requests')
        ]);
        
        if (noticesRes.ok) {
          const notices = await noticesRes.json();
          const latestNoticeId = notices.length > 0 ? Math.max(...notices.map((n:any) => n.id)) : 0;
          const readNoticeId = parseInt(localStorage.getItem(`read_notice_${session.user.email}`) || '0', 10);
          setHasNewNotice(latestNoticeId > readNoticeId);
        }
        
        if (requestsRes.ok) {
          const requests = await requestsRes.json();
          const latestRequestId = requests.length > 0 ? Math.max(...requests.map((r:any) => r.id)) : 0;
          const readRequestId = parseInt(localStorage.getItem(`read_request_${session.user.email}`) || '0', 10);
          setHasNewRequest(latestRequestId > readRequestId);
        }
      } catch (e) {
        console.error(e);
      }
    };
    checkNewItems();
  }, [session?.user?.email, pathname]);

  const masterEmail = process.env.NEXT_PUBLIC_MASTER_EMAIL || "wei0508@naver.com";
  const isMaster = session?.user?.email?.toLowerCase() === masterEmail.toLowerCase();

  const userStatus = (session?.user as any)?.approvalStatus || 'pending';
  const approvedCategories = (session?.user as any)?.approvedCategories || [];
  const userCategory = (session?.user as any)?.approvedCategory || '';
  const userRole = (session?.user as any)?.role || 'director';

  const isConsultingApproved = userStatus === 'approved' && (
    approvedCategories.includes('consulting') || 
    approvedCategories.includes('바른컨설팅') || 
    userCategory === 'consulting' || 
    userCategory === '바른컨설팅'
  );
  const isTreatmentApproved = userStatus === 'approved' && (
    approvedCategories.includes('treatment') || 
    approvedCategories.includes('treatment_no_download') || 
    approvedCategories.includes('consulting') || 
    approvedCategories.includes('바른진료법') || 
    approvedCategories.includes('바른컨설팅') || 
    userCategory === 'treatment' || 
    userCategory === 'consulting' || 
    userCategory === '바른진료법' || 
    userCategory === '바른컨설팅'
  );
  const isOpeningApproved = userStatus === 'approved' && (
    approvedCategories.includes('opening') || 
    approvedCategories.includes('consulting') || 
    approvedCategories.includes('바른개원법') || 
    approvedCategories.includes('바른컨설팅') || 
    userCategory === 'opening' || 
    userCategory === 'consulting' || 
    userCategory === '바른개원법' || 
    userCategory === '바른컨설팅'
  );
  const isPrescriptionApproved = userStatus === 'approved' && (
    approvedCategories.includes('prescription') || 
    approvedCategories.includes('consulting') || 
    approvedCategories.includes('바른처방법') || 
    approvedCategories.includes('바른컨설팅') ||
    userCategory === 'prescription' || 
    userCategory === 'consulting' ||
    userCategory === '바른처방법' || 
    userCategory === '바른컨설팅'
  );
  const isLiftingApproved = userStatus === 'approved' && (
    approvedCategories.includes('lifting') || 
    approvedCategories.includes('consulting') || 
    approvedCategories.includes('바른리프팅') || 
    approvedCategories.includes('바른컨설팅') ||
    userCategory === 'lifting' || 
    userCategory === 'consulting' ||
    userCategory === '바른리프팅' ||
    userCategory === '바른컨설팅'
  );

  const consultingSubMenus = [
    { label: "AI 차팅", soon: true },
    { 
      label: "원장", 
      items: [
        { label: "상담법 시스템", url: "/director/consultation-system" },
        { label: "질환별 차팅", url: "/director/charting" },
        { label: "수양명경락검사 설명", url: "/director/meridian-test" },
        { label: "진료법", url: "/director/treatment" },
        { label: "이학적검사", url: "/director/physical-exam" }
      ] 
    },
    { 
      label: "직원", 
      items: [
        { label: "접수실 영상 교육", url: "/employee/reception" },
        { label: "치료실 영상 교육", url: "/employee/treatment" },
        { label: "실장 시뮬레이션", url: "/training-board?category=실장" },
        { label: "교육 자료실 (PPT)", url: "/training-board" }
      ] 
    },
    { label: "실비", soon: true },
    { 
      label: "眞장부맥법", 
      items: [
        { label: "강의 영상 모음", url: "/jinmaek" }
      ] 
    },
    { 
      label: "한약 시스템", 
      items: [
        { label: "바른복용법", url: "https://naver.me/FJOi4ygo" },
        { label: "상담 영상", url: "/herbal/consulting" },
        { label: "한약 문자 안내", url: "/herbal/sms-guide" },
        { label: "환불 대응 매뉴얼", url: "/herbal/refund-manual" }
      ] 
    },
    { 
      label: "마케팅", 
      items: [
        { label: "플레이스 리뷰", url: "https://gemini.google.com/customize/skills/d/1b_8vPBnItEWf4TNdSOrCCThIQJXAdyqk?usp=sharing", isPopup: true },
        { label: "블로그 생성", url: "https://gemini.google.com/customize/skills/d/1N7pxEmsjqjMMivv00CLEUAQl8MAVwGTJ?usp=sharing", isPopup: true },
        ...(isMaster ? [{ label: "자동화 글쓰기", url: "/admin/scheduler" }] : [])
      ]
    }
  ];

  const [openSubMenus, setOpenSubMenus] = useState<string[]>([]);

  const toggleSubMenu = (label: string) => {
    setOpenSubMenus(prev => 
      prev.includes(label) ? prev.filter(l => l !== label) : [...prev, label]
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

  return (
    <aside className="w-72 h-screen bg-[#031C13] flex flex-col fixed left-0 top-0 z-50 text-white shadow-2xl overflow-hidden border-r border-white/5">
      {/* Logo Section */}
      <Link href="/" className="p-8 pb-10 flex flex-col gap-3 justify-center items-center group">
        <div className="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center bg-[#ECE9E2] border-2 border-emerald-400/50 shadow-[0_0_22px_rgba(16,185,129,0.28)]">
          <div className="relative w-full h-full rounded-full overflow-hidden">
            <video
              src="/avatars/azit-wink-motion.mp4"
              poster="/avatars/azit-mascot.jpg"
              autoPlay
              loop
              muted
              playsInline
              aria-label="아지트 공식 로고"
              className="w-full h-full object-cover scale-[1.24] translate-y-[7%] group-hover:scale-[1.3] transition-transform duration-500 pointer-events-none"
            />
          </div>
        </div>
        <div className="flex flex-col text-center mt-2">
          <h1 className="text-xl font-black tracking-tighter leading-none">아지트</h1>
          <span className="text-[10px] text-amber-300 font-bold uppercase tracking-widest mt-1">AZIT · AI 경영 플랫폼</span>
        </div>
      </Link>

      {/* Navigation Section */}
      <nav className="flex-1 px-4 sidebar-scroll overflow-y-auto">
        <div className="flex justify-center mb-6 mt-2 px-2">
          <Link 
            href="/"
            className={`flex items-center justify-center w-full gap-2 py-3.5 rounded-[1rem] transition-all duration-300 group shadow-lg ${pathname === "/" || pathname === "/details" ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-black/20 text-white/50 hover:bg-black/40 hover:text-white border border-white/5"}`}
          >
            <Home size={16} className={`transition-transform duration-500 ${pathname === "/" ? "" : "group-hover:-translate-y-0.5"}`} />
            <span className="text-xs font-bold tracking-widest uppercase">HOME</span>
          </Link>
        </div>

        <div className="mb-4">
          <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-4">Core Services</p>
          
          {userRole !== 'staff' && (
            <NavItem 
              icon={Sparkles} 
              label="바른 AI 파트너" 
              isActive={pathname.startsWith("/ai-partner")}
              onClick={() => router.push("/ai-partner")}
              hasNew={true}
            />
          )}

          {userRole !== 'staff' && (
            <NavItem 
              icon={CreditCard} 
              label="개인카드 통합분류" 
              isActive={pathname.startsWith("/cards")}
              onClick={() => router.push("/cards")}
              hasNew={true}
            />
          )}

          {userRole !== 'staff' && (
            <NavItem
              icon={Compass}
              label="직업 찾기"
              isActive={pathname.startsWith("/career-finder")}
              onClick={() => router.push("/career-finder")}
              hasNew={true}
            />
          )}

          <NavItem 
            icon={MessageSquare} 
            label="요청사항" 
            isActive={pathname.startsWith("/requests")}
            onClick={() => router.push("/requests")}
            hasNew={hasNewRequest}
          />

          {/* 초진 시스템 (바른컨설팅 승인 회원 + 소속 한의원 직원 + 마스터 전용) */}
          <NavItem 
            icon={UserPlus} 
            label="초진 시스템" 
            isLocked={userRole !== 'staff' && !isConsultingApproved && !isMaster}
            isActive={pathname.startsWith("/first-visit")}
            onClick={() => router.push("/first-visit")}
            hasNew={true}
          />

          {/* 재내원 해피콜 (Moved to top) */}
          <NavItem 
            icon={PhoneForwarded} 
            label="재내원 시스템" 
            isLocked={userRole !== 'staff' && !isConsultingApproved && !isMaster}
            isActive={pathname.startsWith("/happycall")}
            onClick={() => router.push("/happycall")}
          />

          {/* 1. 바른컨설팅 (Accordion) - Not for staff */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={LayoutDashboard} 
              label="바른컨설팅" 
              isLocked={!isConsultingApproved && !isMaster}
              isOpen={isConsultingOpen} 
              onClick={() => setIsConsultingOpen(!isConsultingOpen)}
              isActive={pathname === "/details"}
            >
              {consultingSubMenus.map((sub, idx) => {
                if (typeof sub === "string") return null; // Old format fallback
                
                const isActualMenu = sub.items && sub.items.length > 0;
                const isSubOpen = openSubMenus.includes(sub.label);

                if (isActualMenu) {
                  return (
                    <div key={idx} className="mb-1">
                      <button 
                        onClick={() => toggleSubMenu(sub.label)}
                        className="w-full flex items-center justify-between py-2 text-[13px] font-bold text-blue-200/80 hover:text-white transition-colors group/sub"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-1 h-1 bg-blue-400 rounded-full"></div>
                          {sub.label}
                        </div>
                        <ChevronDown size={12} className={`transition-transform ${isSubOpen ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence>
                        {isSubOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden pl-4 space-y-1"
                          >
                            {sub.items?.map((item: any, i) => {
                              if (item.isHeader) {
                                return (
                                  <div key={i} className="py-2 mt-1 text-[11px] font-bold text-amber-500/80 uppercase tracking-widest flex items-center gap-2">
                                    {item.label}
                                  </div>
                                );
                              }
                              if (item.isPopup) {
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() => openGeminiPopup(item.url, `gemini_popup_${i}`)}
                                    className="w-full flex items-center gap-2 py-1.5 text-[12px] text-white/50 hover:text-amber-300 transition-colors cursor-pointer text-left"
                                  >
                                    <div className="w-1 h-[1px] bg-white/20"></div>
                                    {item.label}
                                    <Sparkles size={10} className="text-amber-400 opacity-50" />
                                  </button>
                                );
                              }
                              const isExternal = item.url?.startsWith('http');
                              return (
                                <Link 
                                  key={i}
                                  href={item.url || "#"}
                                  target={isExternal ? "_blank" : undefined}
                                  rel={isExternal ? "noopener noreferrer" : undefined}
                                  className="flex items-center gap-2 py-1.5 text-[12px] text-white/50 hover:text-amber-300 transition-colors"
                                >
                                  <div className="w-1 h-[1px] bg-white/20"></div>
                                  {item.label}
                                  <Sparkles size={10} className="text-amber-400 opacity-50" />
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
                    className="text-[13px] font-medium py-2 text-white/40 cursor-not-allowed flex items-center gap-2 group/sub"
                    title={`${sub.label} 서비스는 현재 준비 중입니다.`}
                  >
                    <div className="w-1 h-1 bg-white/20 rounded-full group-hover/sub:bg-blue-400 transition-colors"></div>
                    {sub.label}
                    <span className="text-[9px] bg-white/5 px-1.5 py-0.5 rounded-md ml-auto opacity-40">SOON</span>
                  </div>
                );
              })}
            </NavItem>
          )}

          {/* 1.1 AI 경영 분석 - Not for staff */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={Sparkles} 
              label="AI 경영 분석" 
              isLocked={!isConsultingApproved && !isMaster}
              isActive={pathname.startsWith("/emr")}
              onClick={() => {
                const selEmr = (session?.user as any)?.selectedEmr;
                if (selEmr) {
                  router.push(`/emr/${selEmr}`);
                } else {
                  router.push("/");
                }
              }}
            />
          )}

          {/* 2. 바른개원법 - Not for staff */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={FileText} 
              label="바른개원법 (진단설문)" 
              isLocked={!isOpeningApproved && !isMaster}
              isActive={pathname.startsWith("/survey")}
              onClick={() => router.push("/survey")}
            />
          )}
          
          {/* Staff Specific Video Menu */}
          {userRole === 'staff' && (
            <NavItem 
              icon={Stethoscope} 
              label="직원 메뉴" 
              isOpen={isStaffMenuOpen}
              onClick={() => setIsStaffMenuOpen(prev => !prev)}
            >
              <div className="mb-1 space-y-1 pl-4 pt-1">
                 <Link 
                   href="/employee/reception" 
                   className={`flex items-center gap-2 py-2 text-[12px] transition-colors ${pathname.startsWith('/employee/reception') ? 'text-amber-300 font-bold' : 'text-white/50 hover:text-amber-300'}`}
                 >
                    <div className="w-1 h-[1px] bg-white/20"></div>
                    접수실교육
                    <Sparkles size={10} className="text-amber-400 opacity-50" />
                 </Link>
                 <Link 
                   href="/employee/treatment" 
                   className={`flex items-center gap-2 py-2 text-[12px] transition-colors ${pathname.startsWith('/employee/reception') === false && pathname.startsWith('/employee/treatment') ? 'text-amber-300 font-bold' : 'text-white/50 hover:text-amber-300'}`}
                 >
                    <div className="w-1 h-[1px] bg-white/20"></div>
                    치료실교육
                    <Sparkles size={10} className="text-amber-400 opacity-50" />
                 </Link>
                 <Link 
                   href="/training-board" 
                   className={`flex items-center gap-2 py-2 text-[12px] transition-colors ${pathname.startsWith('/training-board') ? 'text-amber-300 font-bold' : 'text-white/50 hover:text-amber-300'}`}
                 >
                    <div className="w-1 h-[1px] bg-white/20"></div>
                    교육 자료실 (PPT)
                    <Sparkles size={10} className="text-amber-400 opacity-50" />
                 </Link>
              </div>
            </NavItem>
          )}

          {/* 3. 바른진료법 (Video Hub) - Directors only */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={Stethoscope} 
              label="바른진료법"
              isLocked={!isTreatmentApproved && !isMaster} 
              isActive={pathname === "/treatment"}
              onClick={() => router.push("/treatment")}
            />
          )}
          
          {/* 4. 바른처방법 - Not for staff */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={Pill} 
              label="바른처방법" 
              isLocked={!isPrescriptionApproved && !isMaster} 
              isOpen={isPrescriptionOpen}
              onClick={() => {
                setIsPrescriptionOpen(prev => !prev);
                if (pathname !== "/prescription/diagnosis") {
                  router.push("/prescription/diagnosis");
                }
              }}
              isActive={pathname.startsWith("/prescription")}
            >
              <div className="space-y-1">
                <Link 
                  href="/prescription/diagnosis" 
                  className={`flex items-center gap-2 py-2 text-[12px] transition-colors ${
                    pathname === '/prescription/diagnosis' ? 'text-amber-300 font-bold' : 'text-white/60 hover:text-amber-300'
                  }`}
                >
                  <div className="w-1 h-[1px] bg-white/20"></div>
                  한열허실 진단
                  <Sparkles size={10} className="text-amber-400 opacity-80" />
                </Link>
              </div>
            </NavItem>
          )}

          {/* 5. 바른 리프팅 - Not for staff */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={Gem} 
              label="바른 리프팅" 
              isLocked={!isLiftingApproved && !isMaster}
              isOpen={isLiftingOpen}
              onClick={() => {
                setIsLiftingOpen(prev => !prev);
                if (pathname !== "/lifting") {
                  router.push("/lifting");
                }
              }}
              isActive={pathname.startsWith("/lifting")}
            >
              <div className="space-y-1">
                {/* 1. 초진상담 영상 (OPEN) */}
                <Link 
                  href="/lifting?tab=video" 
                  className={`flex items-center gap-2 py-2 text-[12px] transition-colors ${
                    pathname === '/lifting' ? 'text-amber-300 font-bold' : 'text-white/60 hover:text-amber-300'
                  }`}
                >
                  <div className="w-1 h-[1px] bg-white/20"></div>
                  초진상담 영상
                  <Sparkles size={10} className="text-amber-400 opacity-80" />
                </Link>

                {/* 2. 리프팅 시스템 (OPEN) */}
                <Link 
                  href="/lifting/system" 
                  className={`flex items-center gap-2 py-2 text-[12px] transition-colors ${
                    pathname.startsWith('/lifting/system') ? 'text-amber-300 font-bold' : 'text-white/60 hover:text-amber-300'
                  }`}
                >
                  <div className="w-1 h-[1px] bg-white/20"></div>
                  리프팅 시스템
                  <Sparkles size={10} className="text-amber-400 opacity-80" />
                </Link>

                {/* 3. 윤곽진단 ➔ 리프팅 윤곽비교 (OPEN) */}
                <div className="mb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsContourDiagOpen(prev => !prev);
                      if (!pathname.startsWith('/lifting/contour-diagnosis')) {
                        router.push('/lifting/contour-diagnosis');
                      }
                    }}
                    className={`w-full flex items-center justify-between py-2 text-[12.5px] font-bold transition-colors cursor-pointer ${
                      pathname.startsWith('/lifting/contour-diagnosis')
                        ? 'text-emerald-300'
                        : 'text-emerald-200/85 hover:text-amber-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full shadow-[0_0_6px_rgba(16,185,129,0.8)]"></div>
                      <span>윤곽진단</span>
                      <span className="px-1.5 py-0.5 text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded font-extrabold">
                        NEW
                      </span>
                    </div>
                    <ChevronDown size={12} className={`transition-transform ${isContourDiagOpen ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence>
                    {isContourDiagOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden pl-4 space-y-1"
                      >
                        <Link
                          href="/lifting/contour-diagnosis"
                          className={`flex items-center gap-2 py-1.5 text-[12px] transition-colors ${
                            pathname.startsWith('/lifting/contour-diagnosis')
                              ? 'text-amber-300 font-bold'
                              : 'text-white/70 hover:text-amber-300'
                          }`}
                        >
                          <div className="w-1 h-[1px] bg-emerald-400/50"></div>
                          <span>리프팅 윤곽비교</span>
                          <Sparkles size={10} className="text-amber-400 opacity-90" />
                        </Link>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* 4. 소비자 심리 상담 & 티켓팅 (OPEN) */}
                <Link 
                  href="/lifting?tab=psychology" 
                  className="flex items-center gap-2 py-2 text-[12px] text-white/60 hover:text-amber-300 transition-colors"
                >
                  <div className="w-1 h-[1px] bg-white/20"></div>
                  소비자 심리 상담 & 티켓팅
                  <Sparkles size={10} className="text-amber-400 opacity-80" />
                </Link>

                {/* 5. 임상 프로토콜 & 매선술 (LOCKED) */}
                <div 
                  className="flex items-center justify-between py-2 text-[12px] text-white/30 cursor-not-allowed select-none px-0.5"
                  title="임상 프로토콜 (현재 잠금 상태)"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-[1px] bg-white/10"></div>
                    임상 프로토콜 & 매선술
                  </div>
                  <Lock size={12} className="text-white/20" />
                </div>

                {/* 6. 안면 벡터 맵 & SOP (LOCKED) */}
                <div 
                  className="flex items-center justify-between py-2 text-[12px] text-white/30 cursor-not-allowed select-none px-0.5"
                  title="안면 벡터 맵 & SOP (현재 잠금 상태)"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-[1px] bg-white/10"></div>
                    안면 벡터 맵 & SOP
                  </div>
                  <Lock size={12} className="text-white/20" />
                </div>
              </div>
            </NavItem>
          )}

          {/* 6. 바른마케팅 (Directors with consulting approval & Master only) */}
          {userRole !== 'staff' && (
            <NavItem 
              icon={Megaphone} 
              label="바른마케팅" 
              isLocked={!isConsultingApproved && !isMaster}
              isOpen={isMarketingOpen}
              onClick={() => setIsMarketingOpen(prev => !prev)}
              hasNew={true}
            >
              <div className="space-y-1">
                <button 
                  type="button"
                  onClick={() => openGeminiPopup("https://gemini.google.com/customize/skills/d/1b_8vPBnItEWf4TNdSOrCCThIQJXAdyqk?usp=sharing", "gemini_place_review")}
                  className="w-full flex items-center justify-between py-2 text-[12px] text-white/70 hover:text-amber-300 transition-colors group cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-[1px] bg-white/20 group-hover:bg-amber-400 transition-colors"></div>
                    플레이스 리뷰
                  </div>
                  <Sparkles size={11} className="text-amber-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                </button>

                <button 
                  type="button"
                  onClick={() => openGeminiPopup("https://gemini.google.com/customize/skills/d/1N7pxEmsjqjMMivv00CLEUAQl8MAVwGTJ?usp=sharing", "gemini_blog_create")}
                  className="w-full flex items-center justify-between py-2 text-[12px] text-white/70 hover:text-amber-300 transition-colors group cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-1 h-[1px] bg-white/20 group-hover:bg-amber-400 transition-colors"></div>
                    블로그 생성
                  </div>
                  <Sparkles size={11} className="text-amber-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                </button>
              </div>
            </NavItem>
          )}

        </div>

        <div className="mt-10 mb-4 pt-10 border-t border-white/5">
          <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-4">Support & Tools</p>
          <NavItem 
            icon={Bell} 
            label="공지사항" 
            isActive={pathname.startsWith("/notice")}
            onClick={() => router.push("/notice")}
            hasNew={hasNewNotice}
          />


          {userRole !== 'staff' && (
            <NavItem 
              icon={Settings} 
              label="직원 계정 관리" 
              isActive={pathname.startsWith("/settings/staff")}
              onClick={() => router.push("/settings/staff")}
            />
          )}
        </div>
      </nav>

      {/* User Info Section */}
      <div className="p-6 mt-auto bg-black/10 border-t border-white/5 relative z-[100] pointer-events-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center border border-white/10 overflow-hidden">
            {session?.user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={session.user.image} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User size={20} className="text-white/40" />
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <p className="text-sm font-bold text-white truncate">{session?.user?.name || "사용자"}</p>
            <p className="text-[10px] text-white/40 truncate">{userRole === 'staff' ? "직원 계정" : (session?.user?.email || "Medical Management")}</p>
          </div>
        </div>

        {/* Master Admin Button (Conditional) */}
        {isMaster && (
          <div className="flex flex-col gap-2 mt-4">
            <Link 
              href="/master"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-br from-blue-400/20 to-blue-500/10 border border-emerald-500/20 hover:from-blue-400/30 hover:to-blue-500/20 hover:border-emerald-500/40 text-blue-200 text-xs font-bold transition-all group shadow-lg shadow-blue-900/10 relative z-10 cursor-pointer active:scale-95"
            >
              <BarChart3 size={14} className="text-amber-400 group-hover:scale-110 transition-transform" />
              마스터 통합 관리
            </Link>
            <Link 
              href="/survey/admin?tab=studio"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/20 to-amber-400/10 border border-amber-400/40 hover:from-amber-500/30 hover:to-amber-400/20 hover:border-amber-300 text-amber-300 text-xs font-black transition-all group relative z-10 cursor-pointer active:scale-95"
            >
              <Sparkles size={14} className="text-amber-400 group-hover:scale-110 transition-transform" />
              마스터 설문 다듬기 스튜디오
            </Link>
            <Link 
              href="/master?tab=analytics"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 hover:from-emerald-500/30 hover:to-teal-500/20 hover:border-emerald-400 text-emerald-300 text-xs font-bold transition-all group relative z-10 cursor-pointer active:scale-95"
            >
              <Activity size={14} className="text-emerald-400 group-hover:scale-110 transition-transform" />
              실시간 방문·트래픽 통계
            </Link>
          </div>
        )}

        {/* Workbook Write & Full View Buttons — For both Master and Directors */}
        {userRole !== 'staff' && (
          <div className="grid grid-cols-2 gap-2 mt-3 mb-3 relative z-10">
            <Link 
              href="/survey?mode=edit"
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-emerald-600/15 border border-emerald-500/30 hover:bg-emerald-600/25 hover:border-emerald-400 text-amber-300 text-[11px] font-black transition-all group cursor-pointer active:scale-95 text-center"
            >
              <ClipboardList size={13} className="group-hover:scale-110 transition-transform flex-shrink-0" />
              <span>설문 작성·수정</span>
            </Link>
            <Link 
              href="/survey?mode=view"
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-amber-400/15 border border-amber-400/35 hover:bg-amber-400/25 hover:border-amber-300 text-amber-300 text-[11px] font-black transition-all group cursor-pointer active:scale-95 text-center"
            >
              <FileText size={13} className="group-hover:scale-110 transition-transform flex-shrink-0" />
              <span>내 설문지 확인</span>
            </Link>
          </div>
        )}

        {/* EMR Change Button - Not for staff */}
        {userRole !== 'staff' && (
          <button 
            onClick={() => router.push("/?change=true")}
            className="w-full flex items-center justify-center gap-2 py-2.5 mb-2 rounded-xl bg-amber-500/10 border border-amber-400/20 hover:bg-amber-500/20 hover:text-amber-400 text-amber-300 text-xs font-bold transition-all group relative z-10 cursor-pointer active:scale-95"
          >
            <RefreshCw size={14} className="group-hover:rotate-180 transition-transform duration-500" />
            사용 차트(EMR) 변경
          </button>
        )}

        <button 
          onClick={() => signOut()}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 hover:text-rose-400 text-white/50 text-xs font-bold transition-all mt-2"
        >
          <LogOut size={14} />
          로그아웃
        </button>
      </div>
    </aside>
  );
}
