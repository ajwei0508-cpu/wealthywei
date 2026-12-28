"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Copy,
  KeyRound,
  Download,
  RefreshCw,
  Trash2,
  CheckCircle2,
  CalendarCheck2,
  FileSpreadsheet,
  PackageCheck,
  Sparkles,
  Smartphone,
  FolderSearch,
  Loader2,
  ShieldCheck,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";
import { BarunDeskStatus } from "@/types/happycall";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  status: BarunDeskStatus | null;
  canManageToken: boolean;
  onUpdated: () => void;
}

function formatPresenceLabel(status: BarunDeskStatus | null) {
  const p = status?.agentChannel?.presence;
  if (!p || !p.lastHeartbeatAt || p.onlineState === "offline") {
    return {
      dotCls: "bg-slate-400",
      badgeCls: "bg-white/10 text-slate-300 border-white/15",
      text: "한의원 PC 꺼짐 또는 설치 전",
    };
  }
  if (p.onlineState === "stale") {
    const mins = Math.max(1, Math.floor((p.secondsAgo || 60) / 60));
    return {
      dotCls: "bg-amber-400",
      badgeCls: "bg-amber-500/20 text-amber-200 border-amber-400/40",
      text: `연결 확인 중 (${mins}분 전)`,
    };
  }
  const sec = p.secondsAgo ?? 0;
  const extra = p.sessionLocked
    ? " · 화면 잠금"
    : p.okchartRunning
    ? " · 오케이차트 열림"
    : "";
  return {
    dotCls: "bg-emerald-400 animate-pulse",
    badgeCls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/45",
    text: `한의원 PC 아지트 연결됨 (${sec}초 전${extra})`,
  };
}

export default function BarunDeskModal({
  isOpen,
  onClose,
  status,
  canManageToken,
  onUpdated,
}: Props) {
  const [working, setWorking] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [remoteBusy, setRemoteBusy] = useState(false);
  const [guideTab, setGuideTab] = useState<"okchart" | "sigma">("okchart");

  const activeCmd = status?.agentChannel?.activeCommand || null;

  // Poll every 3s while modal is open and a remote command is active
  useEffect(() => {
    if (!isOpen) return;
    if (!activeCmd) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      onUpdated();
    }, 3000);
    return () => clearInterval(timer);
  }, [isOpen, activeCmd?.id, activeCmd?.status, onUpdated]);

  if (!isOpen) return null;

  const presenceUi = formatPresenceLabel(status);

  const handleDownloadOneClickPackage = async () => {
    setDownloadingZip(true);
    try {
      const res = await fetch("/api/happycall/barun-desk-download", {
        method: "GET",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "설치 패키지 다운로드에 실패했습니다.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Azit_원클릭설치.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(
        "한의원 PC용 아지트 설치 파일(.zip) 다운로드 완료! 압축 해제 후 [아지트_원클릭설치.bat]만 더블클릭하세요."
      );
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleRemoteCommand = async (
    commandType: "okchart_assist_export" | "scan_folders" | "ping",
    params: Record<string, unknown> = {}
  ) => {
    setRemoteBusy(true);
    try {
      const res = await fetch("/api/happycall/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "enqueue_command",
          commandType,
          params,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "원격 요청 전송 실패");
      }
      toast.success(
        commandType === "okchart_assist_export"
          ? "한의원 PC 아지트로 오케이차트 수집 요청을 보냈습니다! (3초 내 반응)"
          : commandType === "scan_folders"
          ? "한의원 PC 아지트 폴더를 즉시 확인하도록 요청했습니다."
          : "한의원 PC 연결 확인 신호를 보냈습니다."
      );
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRemoteBusy(false);
    }
  };

  const handleIssueToken = async () => {
    if (
      status?.hasToken &&
      !confirm("새 연동 열쇠를 발급하면 기존 PC 연결은 즉시 만료됩니다. 재발급하시겠습니까?")
    ) {
      return;
    }
    setWorking(true);
    try {
      const res = await fetch("/api/happycall/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "issue" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "연동 열쇠 발급 실패");
      toast.success("한의원 전용 아지트 연동 열쇠가 발급되었습니다!");
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleRevokeToken = async () => {
    if (!confirm("한의원 PC 아지트 연동 열쇠를 폐기하시겠습니까?")) return;
    setWorking(true);
    try {
      const res = await fetch("/api/happycall/sync", { method: "DELETE" });
      if (!res.ok) throw new Error("폐기 실패");
      toast.success("연동 열쇠가 안전하게 폐기되었습니다.");
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleClearReservations = async () => {
    if (!confirm("동기화된 예약자 자동 제외 목록을 초기화하시겠습니까?")) return;
    setWorking(true);
    try {
      const res = await fetch("/api/happycall/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_reservations" }),
      });
      if (!res.ok) throw new Error("초기화 실패");
      toast.success("예약자 목록이 초기화되었습니다.");
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleCopyToken = () => {
    if (!status?.tokenPlain) {
      toast.error("복사할 연동 열쇠가 없습니다. 먼저 발급해 주세요.");
      return;
    }
    navigator.clipboard.writeText(status.tokenPlain);
    toast.success("한의원 전용 아지트 연동 열쇠가 복사되었습니다!");
  };

  const handleDownloadConfig = () => {
    if (!status?.tokenPlain) {
      toast.error("먼저 연동 열쇠를 발급해 주세요.");
      return;
    }
    const serverUrl =
      typeof window !== "undefined" ? window.location.origin : "https://wealthywei.vercel.app";
    const configObj = {
      serverUrl,
      syncToken: status.tokenPlain,
      emrMode: "okchart",
      watchDir: "",
      watchDownloads: true,
      noSleepEnabled: false,
      pollIntervalMs: 2000,
      sourceLabel: "아지트 PC",
      okchartAssist: {
        enabled: false,
        buttonName: "",
        windowTitleHint: "OKChart",
        idleGuardSeconds: 10,
      },
      sigma: {
        enabled: false,
        serverUrl: "https://192.168.45.146:57443",
        apiKey: "",
        lookbackDays: 14,
        futureReservationDays: 14,
        intervalMinutes: 10,
      },
    };
    const blob = new Blob([JSON.stringify(configObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "azit-config.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("azit-config.json 다운로드 완료!");
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative bg-[#06291D] border border-emerald-400/35 w-full max-w-3xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header with Official Azit Mascot Icon */}
        <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between bg-[#093626]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border border-emerald-400/50 shrink-0 shadow-lg bg-[#EFECE6]">
              <img src="/azit-icon.png" alt="아지트" className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-base sm:text-lg text-white">
                  한의원 PC용 아지트 — 오케이차트 자동 연결
                </h3>
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1.5 ${presenceUi.badgeCls}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${presenceUi.dotCls}`} />
                  {presenceUi.text}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                휴대폰 버튼 1번으로 1·2·3단계 오케이차트 안전 수집 + 개인정보 PC 사전 보호
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 custom-scrollbar bg-[#021810]/70">
          {/* Live Remote Control Card (Director-only) */}
          {canManageToken && (
            <div className="bg-[#06291D] border border-emerald-400/35 rounded-3xl p-5 space-y-3.5 shadow-lg">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Smartphone size={16} className="text-emerald-300" />
                  <h4 className="text-sm font-black text-white">
                    휴대폰 · 웹에서 한의원 PC 아지트 바로 부르기
                  </h4>
                </div>
                {status?.agentChannel?.presence?.sessionLocked && (
                  <span className="text-[11px] font-bold text-amber-300 inline-flex items-center gap-1">
                    <Lock size={12} /> 현재 PC 화면 잠금
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={remoteBusy || !status?.hasToken}
                  onClick={() => handleRemoteCommand("okchart_assist_export", { target: "visits" })}
                  className="py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                >
                  {remoteBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  지금 오케이차트 최신화 (1·2·3단계)
                </button>
                <button
                  type="button"
                  disabled={remoteBusy || !status?.hasToken}
                  onClick={() => handleRemoteCommand("scan_folders", { includeDownloads: true })}
                  className="py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-emerald-400/30 text-emerald-100 font-black text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <FolderSearch size={15} />
                  저장된 폴더만 즉시 확인
                </button>
              </div>

              {activeCmd && (
                <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-2xl p-3 text-xs text-emerald-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Loader2 size={14} className="animate-spin text-emerald-300 shrink-0" />
                    <span className="font-bold truncate">
                      {activeCmd.status === "awaiting_user_save"
                        ? activeCmd.resultSummary || "데스크 PC에 알림을 보냈습니다. 엑셀 저장 즉시 완료됩니다."
                        : "한의원 PC 아지트가 요청을 처리하는 중입니다..."}
                    </span>
                  </div>
                  <span className="text-[10px] font-black text-emerald-300 shrink-0">실시간 확인 중</span>
                </div>
              )}

              {!activeCmd && status?.agentChannel?.recentCommands?.[0]?.resultSummary && (
                <div className="bg-black/30 border border-white/10 rounded-2xl px-3.5 py-2.5 text-[11px] text-slate-200 flex items-center justify-between gap-2">
                  <span className="truncate">
                    최근 원격 결과: <strong className="text-emerald-300">{status.agentChannel.recentCommands[0].resultSummary}</strong>
                  </span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(
                      status.agentChannel.recentCommands[0].finishedAt ||
                        status.agentChannel.recentCommands[0].createdAt
                    ).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 1-Click All-in-One ZIP Download Banner */}
          {canManageToken && (
            <div className="bg-gradient-to-br from-emerald-500/20 via-[#083021] to-[#06291D] border border-emerald-400/40 rounded-3xl p-5 space-y-3 shadow-xl">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-300">
                  <ShieldCheck size={13} /> 아지트 마스코트 아이콘 · 오케이차트 기본 세팅 · 연동 열쇠 전부 자동 포함
                </div>
                <h4 className="text-base font-black text-white">
                  한의원 데스크 PC에 「아지트」 30초 원클릭 설치하기
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  압축을 푼 뒤 <strong className="text-emerald-300">아지트_원클릭설치.bat</strong>만 더블클릭하세요.
                  바탕화면에 <strong className="text-white">아지트 아이콘</strong>과 <strong className="text-white">[아지트] 폴더</strong>, 시계 옆 상주 아이콘까지 한 번에 설치됩니다.
                </p>
                <p className="text-[11px] text-amber-200/90">
                  * 윈도우 보안 파란 창(&quot;Windows의 PC 보호&quot;)이 뜨면 <strong>[추가 정보] → [실행]</strong>을 누르시면 됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadOneClickPackage}
                disabled={downloadingZip}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl transition-all disabled:opacity-60"
              >
                <PackageCheck size={18} />
                {downloadingZip
                  ? "한의원 전용 아지트 패키지 생성 중..."
                  : "한의원 PC용 「아지트」 원클릭 설치 파일 받기 (.zip)"}
              </button>
            </div>
          )}

          {/* Step-by-Step Guide Tabs (OKChart FIRST!) */}
          <div className="bg-[#06291D] border border-white/10 rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGuideTab("okchart")}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                  guideTab === "okchart"
                    ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-200"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                오케이차트 · 한의사랑 (3단계 안심 수집 · 기본)
              </button>
              <button
                type="button"
                onClick={() => setGuideTab("sigma")}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                  guideTab === "sigma"
                    ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-200"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                시그마 차트 함께 사용 시 (무클릭)
              </button>
            </div>

            {guideTab === "okchart" ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    step: "1단계 · 즉시 감지",
                    title: "저장 1초 만에 자동 수집",
                    desc: "오케이차트 [엑셀 저장] 시 바탕화면 [아지트] 폴더나 다운로드 폴더에 저장되면 1초 만에 안전 반영됩니다.",
                  },
                  {
                    step: "2단계 · 자동 도우미",
                    title: "유휴 시간 직접 버튼 클릭",
                    desc: "PC 아지트 설정에서 [오케이차트 버튼 학습 (3초)]을 켜두면 직원이 안 쓰는 틈에 아지트가 직접 저장합니다.",
                  },
                  {
                    step: "3단계 · 안전 알림",
                    title: "잠금·진료 중 데스크 안내",
                    desc: "화면이 잠겨 있거나 진료 중이면 방해하지 않고 데스크 알림을 띄워 저장 즉시 휴대폰에 완료 보고합니다.",
                  },
                ].map((item) => (
                  <div key={item.step} className="bg-[#021810]/70 border border-emerald-500/20 rounded-2xl p-3.5 space-y-1.5">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                      {item.step}
                    </span>
                    <div className="text-xs font-black text-white">{item.title}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    step: "1단계",
                    title: "PC 아지트 설정 열기",
                    desc: "바탕화면 [아지트] 아이콘 → [⚙️ 연결·자동저장 설정]으로 들어가세요.",
                  },
                  {
                    step: "2단계",
                    title: "시그마 차트 스위치 켜기",
                    desc: "[시그마 차트 함께 사용] 스위치를 켜고 시그마 주소와 키를 입력 후 저장하세요.",
                  },
                  {
                    step: "3단계",
                    title: "10분마다 무클릭 자동",
                    desc: "PC만 켜져 있으면 내원자·예약자가 10분마다 클릭 0번으로 자동 반영됩니다.",
                  },
                ].map((item) => (
                  <div key={item.step} className="bg-[#021810]/70 border border-emerald-500/20 rounded-2xl p-3.5 space-y-1.5">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                      {item.step}
                    </span>
                    <div className="text-xs font-black text-white">{item.title}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Token Management Box */}
          <div className="bg-[#06291D] border border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-sm text-emerald-300 flex items-center gap-2">
                <KeyRound size={15} /> 우리 한의원 전용 연동 열쇠 (수동 설정용)
              </h4>
              {status?.hasToken && (
                <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 size={13} /> 활성화됨
                </span>
              )}
            </div>

            {status?.hasToken ? (
              <div className="space-y-3">
                <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                  <code className="text-xs text-amber-300 font-mono truncate">
                    {status.tokenPlain || status.tokenPrefix}
                  </code>
                  {status.tokenPlain && (
                    <button
                      type="button"
                      onClick={handleCopyToken}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <Copy size={12} /> 복사
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {status.tokenPlain && (
                    <button
                      type="button"
                      onClick={handleDownloadConfig}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-emerald-200 border border-emerald-400/30 font-black text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Download size={14} /> 설정 파일만 받기 (azit-config.json)
                    </button>
                  )}
                  {canManageToken && (
                    <>
                      <button
                        type="button"
                        onClick={handleIssueToken}
                        disabled={working}
                        className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <RefreshCw size={13} /> 재발급
                      </button>
                      <button
                        type="button"
                        onClick={handleRevokeToken}
                        disabled={working}
                        className="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 size={13} /> 폐기
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-4 space-y-3">
                <p className="text-xs text-slate-400">
                  위 [한의원 PC용 아지트 설치 파일 받기]를 누르면 연동 열쇠가 자동으로 발급되어 함께 들어갑니다.
                </p>
                {canManageToken && (
                  <button
                    type="button"
                    onClick={handleIssueToken}
                    disabled={working}
                    className="px-6 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-emerald-200 border border-emerald-400/30 font-black text-xs"
                  >
                    {working ? "발급 중..." : "연동 열쇠만 먼저 발급하기"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Reservations Auto-Exclude Status */}
          <div className="bg-[#06291D] border border-emerald-500/20 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CalendarCheck2 size={18} className="text-emerald-300 shrink-0" />
              <div>
                <div className="text-xs font-black text-white">
                  예약자 자동 제외 명단:{" "}
                  <span className="text-emerald-300">{status?.activeReservationsCount || 0}명</span> 활성
                </div>
                <p className="text-[11px] text-slate-400">
                  파일명에 &quot;예약&quot;이 포함된 오케이차트 엑셀이 올라오면 이미 예약된 환자분은 해피콜에서 자동 제외됩니다.
                </p>
              </div>
            </div>
            {canManageToken && (status?.activeReservationsCount || 0) > 0 && (
              <button
                type="button"
                onClick={handleClearReservations}
                disabled={working}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-bold shrink-0"
              >
                목록 비우기
              </button>
            )}
          </div>

          {/* Recent Sync History */}
          <div className="bg-[#06291D] border border-white/10 rounded-3xl p-5 space-y-3">
            <h4 className="font-black text-sm text-white flex items-center gap-2">
              <FileSpreadsheet size={15} className="text-emerald-300" /> 최근 아지트 PC 자동동기화 기록
            </h4>
            {!status?.recentSyncLogs || status.recentSyncLogs.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                아직 동기화 기록이 없습니다. 한의원 PC에 [아지트]를 설치한 뒤 오케이차트 엑셀을 저장해 보세요.
              </div>
            ) : (
              <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                {status.recentSyncLogs.map((log) => (
                  <div
                    key={log.id}
                    className="bg-[#0B3A28] border border-white/5 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            log.mode === "reservations"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-cyan-500/20 text-cyan-300"
                          }`}
                        >
                          {log.mode === "reservations" ? "예약자" : "내원자"}
                        </span>
                        <span className="font-bold text-white truncate">{log.file_name}</span>
                        <span className="text-[10px] text-slate-400">({log.detected_emr})</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        처리 {log.total_rows}행 · 신규 내원 {log.visits_inserted}건 · {log.source}
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 shrink-0">
                      {new Date(log.synced_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
