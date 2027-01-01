"use client";

import React from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import KakaoLogin from "@/components/KakaoLogin";
import DashboardLayout from "@/components/DashboardLayout";
import Image from "next/image";
import Link from "next/link";
import {
  TrendingUp,
  Stethoscope,
  Activity,
  FileText,
  BarChart2,
  Sparkles,
  Search,
  ArrowRight,
  BrainCircuit,
  MessageSquare,
  Zap,
  Target,
  Ticket,
  Printer,
  CreditCard
} from "lucide-react";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import { useData } from "@/context/DataContext";
import { DailyMissionCard } from "@/components/DailyMissionCard";
import HomePartnerBriefingBar from "@/components/ai-partner/HomePartnerBriefingBar";
import PartnerAvatar from "@/components/ai-partner/PartnerAvatar";
import { DEFAULT_PARTNER_CHARACTER } from "@/lib/partnerCharacterCatalog";
import ReactMarkdown from "react-markdown";

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isChangeMode = searchParams.get("change") === "true";
  const isClassicView = searchParams.get("view") === "classic";
  const { data: session, status, update } = useSession();
  const { data: currentData, monthlyData, selectedMonth } = useData();

  const selectedEmr = (session?.user as any)?.selectedEmr;
  const userName = session?.user?.name || "원장";
  const realName = (session?.user as any)?.realName;
  const clinicName = (session?.user as any)?.clinicName;
  const age = (session?.user as any)?.age;
  const phone = (session?.user as any)?.phone;
  const userRole = (session?.user as any)?.role || "director";
  const approvalStatus = (session?.user as any)?.approvalStatus || "pending";
  const isBlocked = Boolean((session?.user as any)?.isBlocked) || approvalStatus === "blocked";
  const masterEmail = process.env.NEXT_PUBLIC_MASTER_EMAIL || "wei0508@naver.com";
  const isMaster = session?.user?.email?.toLowerCase() === masterEmail.toLowerCase();
  const canOpenUnifiedAzit =
    status === "authenticated" &&
    userRole !== "staff" &&
    (isMaster || (approvalStatus === "approved" && !isBlocked)) &&
    Boolean(realName && clinicName && phone) &&
    Boolean(selectedEmr) &&
    !isChangeMode &&
    !isClassicView;

  const [showProfileSetup, setShowProfileSetup] = React.useState(false);
  const [profileForm, setProfileForm] = React.useState({ realName: userName, clinicName: "", age: "", phone: "" });
  const [isSaving, setIsSaving] = React.useState(false);

  // AI Chat State
  const [chatInput, setChatInput] = React.useState("");
  const [chatResponse, setChatResponse] = React.useState("");
  const [isChatLoading, setIsChatLoading] = React.useState(false);
  const [lastChatTime, setLastChatTime] = React.useState(0);
  const chatRef = React.useRef<HTMLDivElement>(null);

  // Staff Login & Signup State
  const [loginMode, setLoginMode] = React.useState<"director" | "staff" | "staff-signup">("director");
  const [staffUsername, setStaffUsername] = React.useState("");
  const [staffPassword, setStaffPassword] = React.useState("");
  const [isStaffLogining, setIsStaffLogining] = React.useState(false);
  const [signupForm, setSignupForm] = React.useState({
    clinic_name: "",
    name: "",
    phone: "",
    password: "",
    invite_code: ""
  });
  const [isSigningUp, setIsSigningUp] = React.useState(false);

  React.useEffect(() => {
    if (status === "authenticated") {
      if (!realName || !clinicName || !phone) {
        setShowProfileSetup(true);
        setProfileForm(prev => ({
          ...prev,
          realName: realName || userName,
          clinicName: clinicName || "",
          age: age?.toString() || "",
          phone: phone || ""
        }));
        
        if (realName && clinicName && !phone) {
          toast("기존 회원님의 원활한 서비스 이용을 위해 전화번호를 추가로 입력해주세요.", { icon: "🔔", id: "profile-update", duration: 5000 });
        }
      } else {
        setShowProfileSetup(false);
      }
    }
  }, [status, realName, clinicName, phone, age, userName]);

  // A안: 승인된 원장님·마스터는 로그인 시 통합 아지트 화면(/ai-partner)을 기본 홈으로 바로 오픈
  React.useEffect(() => {
    if (status === "authenticated" && userRole === "staff") {
      router.replace("/employee/reception");
      return;
    }
    if (canOpenUnifiedAzit) {
      router.replace("/ai-partner");
    }
  }, [status, userRole, canOpenUnifiedAzit, router]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.realName || !profileForm.clinicName || !profileForm.age || !profileForm.phone) {
      toast.error("모든 항목을 입력해주세요.");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm)
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("정보가 성공적으로 저장되었습니다.");
        await update(); // 세션 업데이트
        setShowProfileSetup(false);
      } else {
        toast.error(data.error || "저장에 실패했습니다.");
      }
    } catch (err) {
      toast.error("오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleChatSubmit = async (e?: React.FormEvent, presetMessage?: string) => {
    e?.preventDefault();
    const query = presetMessage || chatInput;
    if (!query) return;

    // 1단계 프론트엔드 방어막: 5초 쿨타임
    const now = Date.now();
    if (now - lastChatTime < 5000) {
      toast.error("너무 잦은 요청입니다. 5초 후 다시 시도해 주세요.");
      return;
    }
    setLastChatTime(now);

    setChatResponse("");
    setIsChatLoading(true);
    setChatInput(query);

    // Auto scroll to chat area
    setTimeout(() => {
      chatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          data: Object.keys(monthlyData || {}).length > 0 ? monthlyData : currentData,
          selectedMonth,
          emrType: selectedEmr
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "API Error");
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder("utf-8");

      if (reader) {
        let text = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          setChatResponse(text);
        }
      }
    } catch (err: any) {
      const errorMsg = err.message || "";
      if (errorMsg.includes("비정상적인 과도한 요청")) {
        // 백엔드 방어막에 걸렸을 때
        setChatResponse("🚨 " + errorMsg);
        toast.error("비정상적인 요청이 감지되어 차단되었습니다.");
      } else if (errorMsg.includes("429") || errorMsg.includes("exceeded")) {
        setChatResponse("Google Gemini API 결제 한도가 초과되었습니다.\nGoogle AI Studio에서 결제 설정을 확인하거나 API 키를 교체해 주세요.");
      } else {
        setChatResponse("데이터 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
      }
    } finally {
      setIsChatLoading(false);
      setChatInput(""); // Clear input after complete
    }
  };

  // 로딩 상태
  if (status === "loading") {
    return (
      <main className="min-h-screen bg-[#031C13] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
      </main>
    );
  }

  // 1. 비로그인 상태 — A안 옵시디언 생츄어리 55:45 분할 하이엔드 포털
  if (status === "unauthenticated") {
    return (
      <main className="min-h-screen bg-[#020A07] text-[#F7F5EE] relative overflow-x-clip flex flex-col">
        {/* Background Volumetric Ambient Glows */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-[18%] -left-[8%] w-[620px] h-[620px] rounded-full bg-emerald-700/20 blur-[140px]" />
          <div className="absolute top-[12%] right-[-10%] w-[540px] h-[540px] rounded-full bg-amber-400/10 blur-[140px]" />
          <div className="absolute bottom-[-15%] left-[35%] w-[520px] h-[520px] rounded-full bg-emerald-900/25 blur-[130px]" />
        </div>

        {/* Minimal Floating Top Portal Header */}
        <header className="relative z-10 w-full max-w-6xl mx-auto px-5 pt-5 pb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-300/10 border border-amber-300/30 text-amber-200 text-xs font-extrabold tracking-wide">
              <Sparkles size={13} />
              BARUN AZIT · (주)바른스타터
            </span>
          </div>
          <a
            href="https://bareunstarter.com/#sandbox"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-emerald-500/15 border border-white/15 hover:border-emerald-300/40 text-xs font-bold text-emerald-100 transition-all"
          >
            로그인 없이 5초 아지트 체험 <ArrowRight size={13} />
          </a>
        </header>

        {/* Main 55:45 Split-Stage Container */}
        <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* LEFT 55% (7 cols): Living Azit Showcase Stage */}
          <section className="lg:col-span-7 space-y-6 order-2 lg:order-1">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
              <div className="shrink-0">
                <PartnerAvatar
                  avatar={DEFAULT_PARTNER_CHARACTER.avatar}
                  state="idle"
                  size="md"
                  preferMotion
                  interactiveWink
                />
                <p className="text-[11px] font-bold text-amber-200/80 text-center mt-2">
                  눌러보시면 윙크해요 ✨
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/10 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                  전국 46+ 파트너 한의원 매일 실운영 중
                </div>
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-[1.16] text-white break-keep">
                  진료만 하세요.
                  <br />
                  <span className="text-amber-300">매일 아침 08:30</span>, 아지트가 먼저 출근합니다.
                </h1>
                <p className="text-sm sm:text-base text-emerald-100/75 leading-relaxed break-keep">
                  오케이차트 22항목 자동 분석부터 재내원 1초 문자 결재, 원장 &lsquo;나 설명서&rsquo;, 직원 16강 교육까지 한의원 운영의 모든 숫자를 한곳에서 지휘합니다.
                </p>
              </div>
            </div>

            {/* 4 Real Live Azit Superpowers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-[#071D15]/80 border border-white/10 hover:border-amber-300/30 transition-colors">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold mb-1.5">
                  <Zap size={14} /> 08:30 모닝 브리핑 · 1초 결재
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  4·7·8일+ 골든타임 미내원 환자를 자동 선별해 원장님 1초 승인만으로 맞춤 안부문자를 보냅니다.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#071D15]/80 border border-white/10 hover:border-emerald-300/30 transition-colors">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold mb-1.5">
                  <Target size={14} /> 직업찾기 2.0 &lsquo;나 설명서&rsquo;
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  원장님 비밀 보관판과 민감정보 0% 직원 공유용 1장 카드를 분리해 매달 3문항으로 진화합니다.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#071D15]/80 border border-white/10 hover:border-emerald-300/30 transition-colors">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold mb-1.5">
                  <TrendingUp size={14} /> 사람인 이력서 궁합 · 직원 16강
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  원장님 성향과 지원자 궁합·통근 거리를 분석하고, 신입 직원은 16강 영상으로 스스로 익힙니다.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#071D15]/80 border border-white/10 hover:border-amber-300/30 transition-colors">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold mb-1.5">
                  <Stethoscope size={14} /> 리프팅 윤곽진단 · 진장부 진맥
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  3점 중심축 자동 교정 윤곽 비교와 초진·비급여 임상 가이드를 진료실에서 3초 만에 띄웁니다.
                </p>
              </div>
            </div>

            {/* Ecosystem Bridge Strip to bareunstarter.com */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0A251B]/90 to-[#061812]/90 border border-amber-300/25 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm">
                <span className="text-amber-300 font-extrabold block">아지트가 처음이시거나 추가 서비스가 필요하신가요?</span>
                <span className="text-white/70">바른스타터 공식 쇼케이스에서 5초 체험 후 바로 도입하실 수 있습니다.</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://bareunstarter.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-[#071A12] text-xs font-black transition-all"
                >
                  공식 쇼케이스 ↗
                </a>
                <a
                  href="https://bareunstarter.com/consulting"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all"
                >
                  바른컨설팅 7기
                </a>
                <a
                  href="https://bareunstarter.com/demo"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all"
                >
                  48h 홈페이지
                </a>
              </div>
            </div>
          </section>

          {/* RIGHT 45% (5 cols): Precision Frosted-Glass Login Vault */}
          <section className="lg:col-span-5 w-full max-w-md mx-auto space-y-5 order-1 lg:order-2">
            <div className="text-center lg:text-left space-y-1">
              <p className="text-xs font-extrabold tracking-widest uppercase text-amber-300/90">MEMBER ACCESS VAULT</p>
              <h2 className="text-2xl font-black text-white tracking-tight">바른 아지트 로그인</h2>
              <p className="text-xs text-white/60">승인된 원장님·소속 직원은 바로 우리 한의원 전용 공간으로 입장합니다.</p>
            </div>

            <div className="bg-white/5 rounded-full p-1.5 flex shadow-sm border border-white/10">
              <button
                onClick={() => setLoginMode("director")}
                className={`flex-1 py-2.5 rounded-full text-sm font-bold transition-all ${loginMode === "director" ? "bg-emerald-950 text-amber-200 shadow-md border border-amber-300/30" : "text-white/55 hover:bg-white/5"
                  }`}
              >
                원장님 로그인
              </button>
              <button
                onClick={() => setLoginMode("staff")}
                className={`flex-1 py-2.5 rounded-full text-sm font-bold transition-all ${(loginMode === "staff" || loginMode === "staff-signup") ? "bg-emerald-700 text-white shadow-md" : "text-white/55 hover:bg-white/5"
                  }`}
              >
                직원 로그인
              </button>
            </div>

            <div className="bg-[#072118]/90 backdrop-blur-xl rounded-[28px] p-7 shadow-2xl border border-amber-200/20">
              {loginMode === "director" ? (
                <div className="space-y-6">
                  <div className="text-center space-y-1.5">
                    <h3 className="text-lg font-black text-white">원장님 전용 시작하기</h3>
                    <p className="text-sm text-white/60">카카오 계정으로 1초 만에 안전하게 입장합니다.</p>
                  </div>
                  <KakaoLogin />
                  <div className="pt-4 border-t border-white/10 text-center text-xs text-white/55 space-y-1">
                    <p>원장님별 암호화 독립 보관함 · 타인 열람 원천 차단</p>
                    <p>도입·승인 문의: <a href="tel:01088770508" className="text-amber-300 font-bold hover:underline">010-8877-0508</a></p>
                  </div>
                </div>
              ) : loginMode === "staff" ? (
                <div className="space-y-5 text-left">
                  <div className="text-center space-y-1.5 mb-5">
                    <h3 className="text-lg font-black text-amber-300">직원 교육 · 업무 로그인</h3>
                    <p className="text-sm text-white/60">가입하신 휴대폰 번호로 로그인해 주세요.</p>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!staffUsername || !staffPassword) {
                        toast.error("휴대폰 번호와 비밀번호를 입력해주세요.");
                        return;
                      }
                      setIsStaffLogining(true);
                      try {
                        const { signIn } = await import("next-auth/react");
                        const res = await signIn("staff-login", {
                          redirect: false,
                          phone: staffUsername,
                          password: staffPassword
                        });
                        if (res?.error) {
                          toast.error("가입 정보가 없거나 비밀번호가 일치하지 않습니다.");
                        } else {
                          window.location.href = "/employee/reception";
                        }
                      } catch (e) {
                        toast.error("로그인 중 오류가 발생했습니다.");
                      } finally {
                        setIsStaffLogining(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 ml-1">휴대폰 번호</label>
                      <input
                        type="text"
                        value={staffUsername}
                        onChange={(e) => setStaffUsername(e.target.value)}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-sm font-medium text-white"
                        placeholder="숫자만 입력하세요"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 ml-1">비밀번호</label>
                      <input
                        type="password"
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-sm font-medium text-white"
                        placeholder="비밀번호를 입력하세요"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isStaffLogining}
                      className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-600 disabled:bg-emerald-900 text-white rounded-xl font-bold shadow-lg shadow-emerald-900/30 transition-all active:scale-95"
                    >
                      {isStaffLogining ? "로그인 중..." : "로그인"}
                    </button>
                  </form>
                  <div className="pt-4 border-t border-white/10 text-center">
                    <p className="text-sm text-white/55">
                      아직 계정이 없으신가요?
                      <button
                        onClick={() => setLoginMode("staff-signup")}
                        className="ml-2 font-bold text-amber-300 hover:text-amber-200 underline"
                      >
                        직원 가입하기
                      </button>
                    </p>
                  </div>
                </div>
              ) : loginMode === "staff-signup" ? (
                <div className="space-y-5 text-left">
                  <div className="text-center space-y-1.5 mb-5">
                    <h3 className="text-lg font-black text-amber-300">직원 전용 회원가입</h3>
                    <p className="text-sm text-white/60">원장님께 받은 초대 코드를 입력해 주세요.</p>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!signupForm.clinic_name || !signupForm.name || !signupForm.phone || !signupForm.password || !signupForm.invite_code) {
                        toast.error("모든 항목을 입력해주세요.");
                        return;
                      }
                      setIsSigningUp(true);
                      try {
                        const res = await fetch("/api/staff", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(signupForm)
                        });
                        const data = await res.json();
                        if (res.ok) {
                          toast.success("가입이 완료되었습니다! 로그인해주세요.");
                          setLoginMode("staff");
                          setStaffUsername(signupForm.phone);
                        } else {
                          toast.error(data.error || "가입에 실패했습니다.");
                        }
                      } catch (e) {
                        toast.error("오류가 발생했습니다.");
                      } finally {
                        setIsSigningUp(false);
                      }
                    }}
                    className="space-y-3.5"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 ml-1">한의원명</label>
                        <input
                          type="text"
                          value={signupForm.clinic_name}
                          onChange={(e) => setSignupForm({ ...signupForm, clinic_name: e.target.value })}
                          className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-sm font-medium text-white"
                          placeholder="예: 바른한의원"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-white/80 ml-1">이름</label>
                        <input
                          type="text"
                          value={signupForm.name}
                          onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })}
                          className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-sm font-medium text-white"
                          placeholder="홍길동"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 ml-1">휴대폰 번호 (아이디로 사용됨)</label>
                      <input
                        type="text"
                        value={signupForm.phone}
                        onChange={(e) => setSignupForm({ ...signupForm, phone: e.target.value.replace(/[^0-9]/g, '') })}
                        className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-sm font-medium text-white"
                        placeholder="- 제외 숫자만 입력"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 ml-1">비밀번호</label>
                      <input
                        type="password"
                        value={signupForm.password}
                        onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                        className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-sm font-medium text-white"
                        placeholder="비밀번호 설정"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-white/80 ml-1 flex items-center gap-1">
                        원장님 초대 코드 <Ticket size={12} className="text-amber-400" />
                      </label>
                      <input
                        type="text"
                        value={signupForm.invite_code}
                        onChange={(e) => setSignupForm({ ...signupForm, invite_code: e.target.value.toUpperCase() })}
                        className="w-full px-4 py-2.5 bg-amber-500/10 border border-amber-300/40 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400/30 text-sm font-bold tracking-wider uppercase text-amber-100"
                        placeholder="6자리 코드 입력"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSigningUp || !signupForm.clinic_name || !signupForm.name || !signupForm.phone || !signupForm.password || !signupForm.invite_code}
                      className="w-full py-3.5 mt-1 bg-amber-300 hover:bg-amber-200 disabled:bg-white/10 disabled:text-white/40 disabled:cursor-not-allowed text-[#071A12] rounded-xl font-black transition-all active:scale-95"
                    >
                      {isSigningUp ? "가입 처리 중..." : "가입하기"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoginMode("staff")}
                      className="w-full py-2.5 text-white/55 hover:text-white text-sm font-bold"
                    >
                      돌아가기
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <footer className="relative z-10 py-5 px-5 border-t border-white/10 text-center space-y-2 text-xs text-white/55">
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="https://bareunstarter.com/" target="_blank" rel="noopener noreferrer" className="text-amber-300 hover:underline font-bold">
              (주)바른스타터 공식 홈
            </a>
            <Link href="/privacy" className="hover:text-amber-300 underline">
              개인정보처리방침
            </Link>
            <Link href="/terms" className="hover:text-amber-300 underline">
              서비스 이용약관
            </Link>
            <Link href="/account-deletion" className="hover:text-amber-300 underline">
              계정·데이터 삭제
            </Link>
          </div>
          <p className="text-[11px] text-white/40">
            주식회사 바른스타터 · 바른 아지트 | 대표 안정위 · 통신판매업신고 제 2026-대전서구-1870 호 · 010-8877-0508
          </p>
        </footer>
      </main>
    );
  }

  // 1.5 프로필 설정 모달 (신규 가입자)
  if (showProfileSetup) {
    return (
      <div className="min-h-screen bg-white/5 p-8 md:p-12 lg:p-20 flex items-center justify-center">
        <div className="max-w-md w-full bg-white/5 rounded-[32px] p-8 shadow-2xl space-y-8 animate-in fade-in slide-in-from-bottom-8">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-amber-500/10 text-amber-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles size={32} />
            </div>
            <h2 className="text-2xl font-black text-white">환영합니다!</h2>
            <p className="text-white/50 font-medium">서비스 이용을 위해 원장님의 정보를 입력해주세요.</p>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-white/80">원장님 성함</label>
              <input
                type="text"
                required
                value={profileForm.realName}
                onChange={e => setProfileForm({ ...profileForm, realName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all text-white font-medium"
                placeholder="홍길동"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-white/80">한의원명</label>
              <input
                type="text"
                required
                value={profileForm.clinicName}
                onChange={e => setProfileForm({ ...profileForm, clinicName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all text-white font-medium"
                placeholder="바른한의원"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-white/80">연령 (나이)</label>
              <input
                type="number"
                required
                min="20"
                max="100"
                value={profileForm.age}
                onChange={e => setProfileForm({ ...profileForm, age: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all text-white font-medium"
                placeholder="35"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-white/80">휴대폰 번호</label>
              <input
                type="text"
                required
                value={profileForm.phone}
                onChange={e => setProfileForm({ ...profileForm, phone: e.target.value.replace(/[^0-9]/g, '') })}
                className="w-full px-4 py-3 rounded-xl border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-white font-medium"
                placeholder="- 제외 숫자만 입력"
              />
            </div>

            <button
              type="submit"
              disabled={isSaving || !profileForm.realName || !profileForm.clinicName || !profileForm.age || !profileForm.phone}
              className="w-full py-4 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-white/50 disabled:cursor-not-allowed text-white rounded-xl font-bold text-lg shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:transform-none disabled:shadow-none"
            >
              {isSaving ? "저장 중..." : "저장하고 시작하기"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. 차트 선택 모드 (미선택자 또는 변경 모드)
  if (!selectedEmr || isChangeMode) {
    const emrs = [
      {
        id: "hanchart",
        name: "한차트",
        description: "한의원 맞춤 초진/재진 및 항목별 매출 정밀 분석",
        color: "bg-amber-500/10 text-amber-400 border-emerald-500/20 hover:border-emerald-600",
        icon: <FileText size={40} className="mb-4" />
      },
      {
        id: "okchart",
        name: "오케이차트",
        description: "통합 매출 및 보험/비보험 상세 분석 체계",
        color: "bg-emerald-500/10 text-emerald-400 border-emerald-200 hover:border-emerald-500",
        icon: <Activity size={40} className="mb-4" />
      },
      {
        id: "hanisarang",
        name: "한의사랑",
        description: "환자 유입 및 수납액 비교 분석 특화",
        color: "bg-emerald-500/10 text-emerald-400 border-emerald-200 hover:border-emerald-500",
        icon: <Stethoscope size={40} className="mb-4" />
      },
      {
        id: "donguibogam",
        name: "동의보감",
        description: "종합 치료 항목별 통계 및 객단가 진단",
        color: "bg-amber-500/10 text-amber-400 border-amber-200 hover:border-amber-500",
        icon: <BarChart2 size={40} className="mb-4" />
      }
    ];

    return (
      <DashboardLayout>
        <div className="min-h-screen bg-white/5 p-8 md:p-12 lg:p-20">
          <div className="max-w-7xl mx-auto space-y-16">
            <header className="space-y-4">
              <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
                반갑습니다, {userName}님<br />
                <span className="text-amber-400">사용하시는 차트</span>를 선택해 주세요.
              </h2>
              <p className="text-white/50 font-medium text-xl">선택하신 차트에 맞춰 대시보드가 자동으로 구성됩니다.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-150">
              {emrs.map((emr) => (
                <button
                  key={emr.id}
                  onClick={async () => {
                    try {
                      const res = await fetch("/api/user/emr", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ emrId: emr.id })
                      });
                      if (res.ok) {
                        toast.success(`${emr.name}로 차트가 귀속되었습니다.`);
                        await update();
                        router.push(`/ai-partner`);
                      } else {
                        router.push(`/emr/${emr.id}`);
                      }
                    } catch {
                      router.push(`/emr/${emr.id}`);
                    }
                  }}
                  className={`flex flex-col items-center text-center p-8 rounded-3xl border-2 transition-all duration-300 hover:scale-105 active:scale-95 shadow-sm hover:shadow-xl ${emr.color}`}
                >
                  <div className="p-4 bg-white/5/60 rounded-2xl shadow-sm mb-4">
                    {emr.icon}
                  </div>
                  <h3 className="text-2xl font-bold mb-3 text-white/90">{emr.name}</h3>
                  <p className="text-sm font-medium text-white/70/90 leading-relaxed">
                    {emr.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // 3. 승인된 원장님 기본 홈 -> 통합 아지트(/ai-partner)로 매끄럽게 진입 (classic view 제외)
  if (canOpenUnifiedAzit) {
    return (
      <main className="min-h-screen bg-[#031C13] flex flex-col items-center justify-center gap-4 text-white/80">
        <PartnerAvatar
          avatar={DEFAULT_PARTNER_CHARACTER.avatar}
          state="idle"
          size="sm"
          preferMotion
          interactiveWink
        />
        <p className="text-sm font-bold text-emerald-100/80">아지트 통합 화면을 여는 중...</p>
      </main>
    );
  }

  // 3.5 클래식 대시보드 요약 (?view=classic)
  const formatNumber = (num: number) => new Intl.NumberFormat("ko-KR").format(num || 0);

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#031C13] text-white font-sans selection:bg-emerald-600/30 overflow-x-hidden">
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 pt-32 space-y-20">
          <HomePartnerBriefingBar />

          {/* AI Secretary Hero Section */}
          <section className="relative">
            {/* Background Glows */}
            <div className="absolute -top-40 -left-40 w-[600px] h-[600px] bg-emerald-700/10 rounded-full blur-[150px] pointer-events-none" />
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="relative z-10 space-y-12">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3"
              >
                <span className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-600/10 border border-emerald-600/20 text-amber-400 text-[10px] font-black uppercase tracking-[0.2em] shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                  <BrainCircuit size={14} className="animate-pulse" />
                  AI Management Secretary Active
                </span>
              </motion.div>

              <div className="space-y-4">
                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="text-6xl md:text-8xl font-black tracking-tighter leading-[0.9]"
                >
                  안녕하세요, <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-white to-blue-500">{userName} 원장님.</span>
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-slate-400 text-xl font-light leading-relaxed max-w-2xl"
                >
                  오늘 우리 병원의 데이터를 정밀 분석했습니다. <br />
                  궁금하신 지표나 개선 전략을 비서에게 물어보세요.
                </motion.p>
              </div>

              {/* AI Interaction Area */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="relative max-w-4xl"
                ref={chatRef}
              >
                <div className="absolute -inset-1 bg-gradient-to-r from-emerald-700 to-cyan-500 rounded-[3rem] blur opacity-20 group-hover:opacity-40 transition duration-1000 pointer-events-none"></div>
                <form
                  onSubmit={handleChatSubmit}
                  className="relative bg-[#083021]/80 backdrop-blur-2xl border border-white/10 rounded-[2.5rem] p-2 flex items-center shadow-2xl group"
                >
                  <div className="pl-8 text-amber-500">
                    {isChatLoading ? <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" /> : <Sparkles size={24} className="animate-pulse" />}
                  </div>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    disabled={isChatLoading}
                    placeholder="지난달 비급여 매출 비중은 어때? (입력하여 질문하기)"
                    className="w-full bg-transparent border-none px-6 py-6 text-lg font-medium text-white placeholder-slate-600 focus:outline-none focus:ring-0 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={isChatLoading || !chatInput.trim()}
                    className="mr-2 p-5 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white rounded-[2rem] transition-all shadow-xl shadow-blue-600/20 active:scale-95 group/btn"
                  >
                    <ArrowRight size={24} className="group-hover/btn:translate-x-1 transition-transform" />
                  </button>
                </form>

                {/* AI Chat Response Area */}
                <AnimatePresence>
                  {(chatResponse || isChatLoading) && (
                    <motion.div
                      initial={{ opacity: 0, y: -20, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -20, height: 0 }}
                      className="mt-6 p-8 bg-[#083021]/60 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 flex-1">
                          <div className="w-10 h-10 rounded-full bg-emerald-600/10 flex items-center justify-center text-amber-400 shrink-0 border border-emerald-600/20 mt-1">
                            <BrainCircuit size={20} />
                          </div>
                          <div className="flex-1 space-y-2">
                            <h4 className="text-sm font-bold text-amber-400 uppercase tracking-widest">AI Management Secretary</h4>
                            <div className="prose prose-invert prose-sm max-w-none text-slate-300 leading-relaxed font-light">
                              {chatResponse ? (
                                <ReactMarkdown>{chatResponse}</ReactMarkdown>
                              ) : (
                                "데이터를 분석하고 있습니다..."
                              )}
                              {isChatLoading && <span className="inline-block ml-1 animate-pulse">▋</span>}
                            </div>
                          </div>
                        </div>
                        {chatResponse && !isChatLoading && (
                          <button
                            onClick={() => window.print()}
                            className="p-2 px-4 bg-emerald-600/10 hover:bg-emerald-600/30 text-emerald-400 rounded-full transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest border border-emerald-600/20 whitespace-nowrap"
                            title="답변 인쇄 / PDF 저장"
                          >
                            <Printer size={16} />
                            <span className="hidden sm:inline">인쇄 / PDF</span>
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Smart Suggestion Chips */}
                <div className="relative z-10 flex flex-wrap gap-3 mt-6 ml-4">
                  {[
                    { label: "최근 3개월 비급여 매출 트렌드 분석해줘", icon: <Zap size={12} /> },
                    { label: "신규 환자 유입을 늘리기 위한 마케팅 플랜 짜줘", icon: <Target size={12} /> },
                    { label: "보험 청구액이 유독 낮았던 달의 원인이 뭘까?", icon: <MessageSquare size={12} /> },
                    { label: "초진 환자 재진율을 높이는 상담 스크립트 작성해줘", icon: <Sparkles size={12} /> }
                  ].map((chip, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleChatSubmit(undefined, chip.label)}
                      disabled={isChatLoading}
                      className="px-4 py-2 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 hover:border-emerald-600/50 text-[11px] font-bold text-slate-400 hover:text-amber-400 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {chip.icon} {chip.label}
                    </button>
                  ))}
                </div>
              </motion.div>
            </div>
          </section>

          {/* Personal Card Ledger Quick Access Banner */}
          <section className="mb-8">
            <Link href="/cards">
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-neutral-900 via-[#0d2319] to-neutral-950 border border-amber-500/30 p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-2xl hover:border-amber-400/60 transition-all cursor-pointer group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-400/20 text-amber-400 flex items-center justify-center border border-amber-400/30 group-hover:scale-105 transition-transform">
                    <CreditCard size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">NEW SERVICE</span>
                      <h3 className="text-lg font-bold text-white">개인카드 통합 사용 분석 & 소비 자동 분류 시스템</h3>
                    </div>
                    <p className="text-xs text-white/50 mt-1">엑셀 명세서, 카드 문자/알림톡 일괄 인식 및 AI 소비 심리 분석 원장 바로가기</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300 bg-amber-500/10 px-4 py-2 rounded-xl border border-amber-500/20 group-hover:bg-amber-500/20 transition-all">
                  <span>원장 열기</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Link>
          </section>

          {/* Daily Mission & Management Quotes */}
          <section>
            <DailyMissionCard data={currentData} userName={userName} emrType={(selectedEmr as any) || "okchart"} />
          </section>

          {/* Quick Support Footer */}
          <footer className="pt-20 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-8 text-white/70 text-[10px] font-bold uppercase tracking-widest">
            <div className="flex items-center gap-6">
              <span className="hover:text-slate-400 cursor-pointer transition-colors">이용약관</span>
              <span className="hover:text-slate-400 cursor-pointer transition-colors">개인정보처리방침</span>
              <span className="hover:text-slate-400 cursor-pointer transition-colors">고객센터</span>
            </div>
            <p>© 2026 AZIT · BARUN CONSULTING. ALL RIGHTS RESERVED.</p>
          </footer>
        </main>
      </div>
    </DashboardLayout>
  );
}

export default function Home() {
  return (
    <React.Suspense
      fallback={
        <main className="min-h-screen bg-[#031C13] flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </main>
      }
    >
      <HomeContent />
    </React.Suspense>
  );
}
