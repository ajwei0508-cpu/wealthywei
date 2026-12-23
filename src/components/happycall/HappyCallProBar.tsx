"use client";

import React from "react";
import {
  Wallet,
  FolderSync,
  TrendingUp,
  Settings,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  CalendarCheck2,
  ExternalLink,
} from "lucide-react";
import {
  BarunDeskStatus,
  RevisitRecoveryReport,
  SmsConfigPublic,
  SolapiBalanceInfo,
} from "@/types/happycall";
import { formatKrw, formatRelativeTimeKo } from "@/lib/happycallSmsUtils";

interface Props {
  smsConfig: SmsConfigPublic | null;
  balance: SolapiBalanceInfo | null;
  report: RevisitRecoveryReport | null;
  deskStatus: BarunDeskStatus | null;
  reservedExcludedCount: number;
  hideReserved: boolean;
  onToggleHideReserved: () => void;
  onRefreshProData: () => void;
  refreshing: boolean;
  onOpenSmsModal: (tab: "settings" | "report") => void;
  onOpenDeskModal: () => void;
}

export default function HappyCallProBar({
  smsConfig,
  balance,
  report,
  deskStatus,
  reservedExcludedCount,
  hideReserved,
  onToggleHideReserved,
  onRefreshProData,
  refreshing,
  onOpenSmsModal,
  onOpenDeskModal,
}: Props) {
  const isSolapiLive = Boolean(smsConfig?.configured && balance?.ok);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Card 1: Solapi SMS & Live Balance */}
      <div className="bg-gradient-to-br from-[#0A3826] via-[#072B1E] to-[#041D14] border border-emerald-500/25 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
              <Wallet size={19} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">솔라피 문자 연동</span>
                {isSolapiLive ? (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    연결됨
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                    설정 필요
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {smsConfig?.sender
                  ? `발신번호 ${smsConfig.sender}`
                  : "원장님 직접 충전 · 소속 직원 잔액 공유"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefreshProData}
            disabled={refreshing}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all"
            title="잔액 및 동기화 상태 새로고침"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="bg-black/25 border border-white/5 rounded-2xl px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold text-slate-400">실시간 충전 잔액</div>
            {balance?.ok ? (
              <div className="text-xl font-black text-amber-300 tracking-tight">
                {formatKrw(balance.balance + balance.point)}
                <span className="text-xs font-bold text-slate-300 ml-1">원</span>
              </div>
            ) : (
              <div className="text-xs font-bold text-amber-300/90 mt-0.5 flex items-center gap-1">
                <AlertTriangle size={13} />
                {balance?.error ? balance.error.slice(0, 26) : "솔라피 키 미연결"}
              </div>
            )}
          </div>
          {balance?.ok && (
            <div className="text-right">
              <div className="text-[10px] text-slate-400 font-bold">발송 가능 수량</div>
              <div className="text-xs font-black text-emerald-300">
                LMS 약 {formatKrw(balance.estimatedLmsCount)}건
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSmsModal("settings")}
            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/30 text-emerald-200 text-xs font-black flex items-center justify-center gap-1.5 transition-all"
          >
            <Settings size={13} />
            문자 설정 · 테스트
          </button>
          <a
            href="https://console.solapi.com/payment"
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-black flex items-center gap-1 transition-all"
          >
            충전 <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Card 2: Barun Desk 2.0 Dual-Mode Auto-Sync */}
      <div className="bg-gradient-to-br from-[#0A3826] via-[#072B1E] to-[#041D14] border border-emerald-400/35 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0 shadow-inner">
              <img src="/barun-heart.svg" alt="바른 데스크" className="w-7 h-7 object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">바른 데스크 2.0</span>
                {deskStatus?.hasToken ? (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    연결 활성
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/10">
                    설치 전
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                시그마 무클릭 자동 · 오케이/한의사랑 5초 폴더 동기화
              </p>
            </div>
          </div>
        </div>

        <div className="bg-black/25 border border-white/5 rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-400">최근 자동 동기화</div>
            {deskStatus?.lastSyncAt ? (
              <div className="text-xs font-black text-white truncate mt-0.5">
                {formatRelativeTimeKo(deskStatus.lastSyncAt)} ·{" "}
                <span className="text-emerald-300">{deskStatus.lastRecordCount}건</span>
              </div>
            ) : (
              <div className="text-xs font-bold text-slate-400 mt-0.5">
                아직 자동 동기화 기록 없음
              </div>
            )}
            {deskStatus?.lastFileName && (
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                {deskStatus.lastFileName}
              </div>
            )}
          </div>
          {reservedExcludedCount > 0 && (
            <button
              type="button"
              onClick={onToggleHideReserved}
              className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[10px] font-black border transition-all flex items-center gap-1 ${
                hideReserved
                  ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                  : "bg-amber-500/20 border-amber-400/40 text-amber-300"
              }`}
              title="예약된 환자를 해피콜 목록에서 자동 제외/표시 전환"
            >
              <CalendarCheck2 size={12} />
              예약 {reservedExcludedCount}명 {hideReserved ? "제외중" : "표시중"}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenDeskModal}
          className="w-full py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-black flex items-center justify-center gap-1.5 transition-all"
        >
          <FolderSync size={13} />
          바른 데스크 원클릭 설치 · 설정
        </button>
      </div>

      {/* Card 3: Revisit Recovery Rate & Protected Revenue */}
      <div className="bg-gradient-to-br from-[#0A3826] via-[#072B1E] to-[#041D14] border border-amber-400/25 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <TrendingUp size={19} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">재내원 복귀율 · 방어 매출</span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                  <Sparkles size={10} /> 14일 추적
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                문자 발송 후 실제 재내원 복귀 자동 산출
              </p>
            </div>
          </div>
        </div>

        <div className="bg-black/25 border border-white/5 rounded-2xl px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold text-slate-400">추정 방어 매출</div>
            <div className="text-xl font-black text-emerald-300 tracking-tight">
              {formatKrw(report?.estimatedProtectedRevenue || 0)}
              <span className="text-xs font-bold text-slate-300 ml-1">원</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold text-slate-400">
              복귀 {report?.returnedPatientsCount || 0} / 발송 {report?.uniquePatientsSent || 0}명
            </div>
            <div className="text-sm font-black text-amber-300">
              복귀율 {report?.recoveryRatePercent ?? 0}%
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSmsModal("report")}
            className="flex-1 py-2 px-3 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-200 text-xs font-black flex items-center justify-center gap-1.5 transition-all"
          >
            <ShieldCheck size={13} />
            발송 로그 · 복귀 리포트 ({(report?.totalSentLive || 0) + (report?.totalSentDryRun || 0)}건)
          </button>
        </div>
      </div>
    </div>
  );
}
