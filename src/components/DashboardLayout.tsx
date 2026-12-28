"use client";

import React from "react";
import DashboardSidebar from "./DashboardSidebar";
import AzitUnifiedSidebar from "./AzitUnifiedSidebar";
import { motion } from "framer-motion";
import { useSession, signOut } from "next-auth/react";
import { Activity, Lock, Menu, X } from "lucide-react";

import { usePathname, useRouter } from "next/navigation";
import Watermark from "./Watermark";
import FloatingMiniPartner from "./ai-partner/FloatingMiniPartner";
import {
  checkDirectorRouteAccess,
  resolveClinicMenuPermissions,
} from "@/lib/menuPermissions";

interface DashboardLayoutProps {
  children: React.ReactNode;
  hideSidebar?: boolean;
}

export default function DashboardLayout({ children, hideSidebar = false }: DashboardLayoutProps) {
  const { data: session, status } = useSession();
  const masterEmail = process.env.NEXT_PUBLIC_MASTER_EMAIL || "wei0508@naver.com";
  const isMaster = session?.user?.email?.toLowerCase() === masterEmail.toLowerCase();
  const pathname = usePathname();
  const router = useRouter();

  const approvalStatus = (session?.user as any)?.approvalStatus || "pending";
  const isBlocked = Boolean((session?.user as any)?.isBlocked) || approvalStatus === "blocked";
  const userRole = (session?.user as any)?.role || "director";

  const realName = (session?.user as any)?.realName;
  const clinicName = (session?.user as any)?.clinicName;
  const phone = (session?.user as any)?.phone;

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  // Close mobile drawer automatically on navigation
  React.useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Redirect unauthenticated visitors to login instead of flashing "승인 대기 중"
  React.useEffect(() => {
    if (status === "unauthenticated" && pathname !== "/") {
      router.replace("/");
    }
  }, [status, pathname, router]);

  // Protect routes for staff (초진 시스템 /first-visit 및 교육 자료실 /training-board 포함 허용)
  React.useEffect(() => {
    if (status === "authenticated" && userRole === "staff") {
      const allowedPaths = [
        "/employee",
        "/notice",
        "/requests",
        "/happycall",
        "/first-visit",
        "/training-board",
      ];
      if (!allowedPaths.some((p) => pathname.startsWith(p))) {
        router.push("/employee/reception");
      }
    }
  }, [status, userRole, pathname, router]);

  // Security: Auto-logout after 1 hour of inactivity (director/staff work protection)
  React.useEffect(() => {
    if (status !== "authenticated") return;
    let timeoutId: NodeJS.Timeout;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        signOut({ callbackUrl: "/" });
      }, 60 * 60 * 1000);
    };

    window.addEventListener("mousemove", resetTimer);
    window.addEventListener("keydown", resetTimer);
    window.addEventListener("scroll", resetTimer);
    window.addEventListener("click", resetTimer);

    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("mousemove", resetTimer);
      window.removeEventListener("keydown", resetTimer);
      window.removeEventListener("scroll", resetTimer);
      window.removeEventListener("click", resetTimer);
    };
  }, [status]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#031C13] text-white/70 flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen bg-[#031C13] text-white/70 flex items-center justify-center">
        로그인 페이지로 이동 중...
      </div>
    );
  }

  // Enforce Profile Completion for Directors globally
  if (
    status === "authenticated" &&
    userRole === "director" &&
    (!realName || !clinicName || !phone)
  ) {
    if (pathname !== "/") {
      router.replace("/");
      return (
        <div className="min-h-screen bg-[#031C13] text-white/70 flex items-center justify-center">
          프로필 설정 페이지로 이동 중...
        </div>
      );
    }
  }

  if (!isMaster && (isBlocked || approvalStatus !== "approved")) {
    return (
      <div className="flex min-h-screen bg-[#031C13] items-center justify-center p-6">
        <div className="max-w-md w-full bg-white/5 p-12 rounded-[2rem] shadow-xl border border-white/5 text-center space-y-8 animate-in fade-in zoom-in duration-500">
          <div className="w-20 h-20 bg-amber-500/10 text-amber-500 rounded-full flex items-center justify-center mx-auto">
            {approvalStatus === "pending" ? <Activity size={40} /> : <Lock size={40} />}
          </div>
          <div className="space-y-4">
            <h1 className="text-2xl font-black text-white">
              {isBlocked
                ? "계정 접근 차단됨"
                : approvalStatus === "pending"
                ? "승인 대기 중"
                : "접근 제한됨"}
            </h1>
            <p className="text-white/50 font-medium">
              {isBlocked
                ? "보안 정책 또는 퇴사 처리로 인해 해당 계정의 접근이 차단되었습니다. 소속 원장님 또는 관리자에게 문의해주세요."
                : approvalStatus === "pending"
                ? "관리자가 원장님의 가입 신청을 확인 중입니다. 승인이 완료되면 모든 서비스를 이용하실 수 있습니다."
                : "죄송합니다. 계정은 접근이 거부되었습니다. 마스터에게 문의해주세요."}
            </p>
          </div>
          <button
            onClick={() => signOut()}
            className="w-full py-4 bg-emerald-950 text-white rounded-2xl font-bold hover:bg-emerald-900 transition-all"
          >
            로그아웃
          </button>
        </div>
      </div>
    );
  }

  const perms = resolveClinicMenuPermissions({
    email: session?.user?.email,
    role: userRole,
    approvalStatus,
    approvedCategories: (session?.user as any)?.approvedCategories,
    approvedCategory: (session?.user as any)?.approvedCategory,
    isBlocked,
  });
  const routeAccess = checkDirectorRouteAccess(pathname, perms);

  const mainOffsetCls = hideSidebar
    ? ""
    : userRole === "staff"
    ? "ml-0 lg:ml-72 print:ml-0"
    : "ml-0 lg:ml-[272px] print:ml-0";

  return (
    <div className="flex min-h-screen bg-[#031C13]">
      <Watermark />
      {!hideSidebar && (
        <>
          {/* Desktop Fixed Sidebar (lg and up) */}
          <div className="hidden lg:block print:hidden">
            {userRole === "staff" ? (
              <DashboardSidebar />
            ) : (
              <AzitUnifiedSidebar mode="page" theme="dark" />
            )}
          </div>

          {/* Mobile Slide-Over Drawer (< lg) */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-[70] lg:hidden print:hidden flex">
              <div
                className="fixed inset-0 bg-black/65 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="relative z-10 h-full flex">
                {userRole === "staff" ? (
                  <div className="relative h-full">
                    <DashboardSidebar isMobileDrawer />
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      className="absolute top-3 right-3 p-2 rounded-xl bg-white/10 text-white/80 hover:text-white"
                      aria-label="메뉴 닫기"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <AzitUnifiedSidebar
                    mode="page"
                    theme="dark"
                    isMobileDrawer
                    onCloseMobile={() => setMobileMenuOpen(false)}
                  />
                )}
              </div>
            </div>
          )}
        </>
      )}
      <main className={`flex-1 min-w-0 ${mainOffsetCls} overflow-x-hidden`}>
        {/* Mobile Top Navigation Bar (< lg, when outer sidebar is enabled) */}
        {!hideSidebar && (
          <div className="lg:hidden sticky top-0 z-40 h-14 px-3.5 bg-[#041D14]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold active:scale-95 transition-transform"
              aria-label="메뉴 열기"
            >
              <Menu size={17} />
              <span>메뉴</span>
            </button>
            <button
              type="button"
              onClick={() => router.push(userRole === "staff" ? "/employee/reception" : "/ai-partner")}
              className="inline-flex items-center gap-2 text-white font-black text-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/avatars/azit-mascot.jpg"
                alt="아지트"
                className="w-7 h-7 rounded-full object-cover border border-emerald-400/50"
              />
              <span>아지트</span>
            </button>
            <div className="w-14" />
          </div>
        )}
        {!routeAccess.allowed ? (
          <div className="min-h-screen bg-[#031C13] flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white/5 p-10 rounded-[2rem] shadow-2xl border border-white/10 text-center space-y-6">
              <div className="w-16 h-16 bg-amber-500/10 text-amber-400 rounded-full flex items-center justify-center mx-auto">
                <Lock size={30} />
              </div>
              <div className="space-y-2">
                <h1 className="text-xl font-black text-white">승인된 과정 전용 메뉴입니다</h1>
                <p className="text-sm text-white/60 leading-relaxed">
                  현재 페이지는 <span className="text-amber-300 font-bold">{routeAccess.requiredLabel}</span> 권한이 있는 원장님만 이용할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push("/ai-partner")}
                className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-[#031C13] rounded-2xl font-black text-sm transition-all"
              >
                아지트 대화창으로 돌아가기
              </button>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-full h-full"
          >
            {children}
          </motion.div>
        )}
      </main>
      <div className="fixed top-0 right-0 w-[500px] h-[500px] bg-emerald-600/5 blur-[120px] rounded-full -mr-64 -mt-64 pointer-events-none z-0"></div>
      {userRole !== "staff" && <FloatingMiniPartner />}
    </div>
  );
}
