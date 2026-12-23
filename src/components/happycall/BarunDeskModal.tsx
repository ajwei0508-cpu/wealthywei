"use client";

import React, { useState } from "react";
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

export default function BarunDeskModal({
  isOpen,
  onClose,
  status,
  canManageToken,
  onUpdated,
}: Props) {
  const [working, setWorking] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [guideTab, setGuideTab] = useState<"sigma" | "other">("sigma");

  if (!isOpen) return null;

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
      a.download = "BarunDesk_원클릭설치.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(
        "바른 데스크 원클릭 설치 패키지(.zip) 다운로드 완료! 압축 해제 후 [바른데스크_원클릭설치.bat]만 더블클릭하세요."
      );
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleIssueToken = async () => {
    if (
      status?.hasToken &&
      !confirm("새 토큰을 발급하면 기존 PC의 토큰은 즉시 만료됩니다. 재발급하시겠습니까?")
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
      if (!res.ok) throw new Error(data.error || "토큰 발급 실패");
      toast.success("바른 데스크 전용 연동 토큰이 발급되었습니다!");
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleRevokeToken = async () => {
    if (!confirm("바른 데스크 연동 토큰을 폐기하시겠습니까?")) return;
    setWorking(true);
    try {
      const res = await fetch("/api/happycall/sync", { method: "DELETE" });
      if (!res.ok) throw new Error("토큰 폐기 실패");
      toast.success("연동 토큰이 폐기되었습니다.");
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
      toast.error("복사할 토큰이 없습니다. 먼저 토큰을 발급해 주세요.");
      return;
    }
    navigator.clipboard.writeText(status.tokenPlain);
    toast.success("바른 데스크 연동 토큰이 복사되었습니다!");
  };

  const handleDownloadConfig = () => {
    if (!status?.tokenPlain) {
      toast.error("먼저 연동 토큰을 발급해 주세요.");
      return;
    }
    const serverUrl =
      typeof window !== "undefined" ? window.location.origin : "https://wealthywei.vercel.app";
    const configObj = {
      serverUrl,
      syncToken: status.tokenPlain,
      mode: "dual",
      watchDir: "",
      pollIntervalMs: 2000,
      sourceLabel: "바른 데스크 PC",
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
    a.download = "barun-desk-config.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("barun-desk-config.json 다운로드 완료!");
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative bg-[#06291D] border border-emerald-400/35 w-full max-w-3xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header with Emerald Green Heart */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#093626]">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0 shadow-lg">
              <img src="/barun-heart.svg" alt="바른 데스크" className="w-8 h-8 object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg text-white">바른 데스크 2.0 — 원클릭 EMR 자동동기화</h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                  초록 하트 에이전트
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                시그마 EMR 완전 무클릭 자동연동 + 오케이차트·한의사랑 5초 폴더 동기화를 하나로!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar bg-[#021810]/70">
          {/* 1-Click All-in-One ZIP Download Banner */}
          {canManageToken && (
            <div className="bg-gradient-to-br from-emerald-500/20 via-[#083021] to-[#06291D] border border-emerald-400/40 rounded-3xl p-5 space-y-3 shadow-xl">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-300">
                    <Sparkles size={13} /> 토큰·서버주소·초록하트 아이콘 전부 자동 포함
                  </div>
                  <h4 className="text-base font-black text-white">
                    1번 클릭으로 우리 한의원 전용 「바른 데스크」 설치 패키지 받기
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    ZIP 압축 해제 후 <strong className="text-emerald-300">바른데스크_원클릭설치.bat</strong>만 더블클릭하면 바탕화면에 초록색 하트 아이콘 + 자동실행까지 한 번에 끝납니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadOneClickPackage}
                disabled={downloadingZip}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl transition-all disabled:opacity-60"
              >
                <PackageCheck size={18} />
                {downloadingZip
                  ? "한의원 전용 패키지 생성 중..."
                  : "바른 데스크 2.0 원클릭 설치 패키지 다운로드 (.zip)"}
              </button>
            </div>
          )}

          {/* Dual-Mode Step-by-Step Guide Tabs */}
          <div className="bg-[#06291D] border border-white/10 rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGuideTab("sigma")}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                  guideTab === "sigma"
                    ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-200"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                시그마 EMR (바른한의원 본원 · 무클릭)
              </button>
              <button
                type="button"
                onClick={() => setGuideTab("other")}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                  guideTab === "other"
                    ? "bg-emerald-500/25 border-emerald-400/50 text-emerald-200"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                오케이차트 · 한의사랑 · 한차트 (5초 폴더)
              </button>
            </div>

            {guideTab === "sigma" ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    step: "1단계 (최초 1회)",
                    title: "원클릭 설치 후 초록하트 실행",
                    desc: "위 ZIP을 받아 [바른데스크_원클릭설치.bat] 더블클릭 → 바탕화면 초록 하트 생성 & 시작프로그램 자동등록",
                  },
                  {
                    step: "2단계 (최초 1회)",
                    title: "[간편 설정] → [시그마 자동감지]",
                    desc: "조종석에서 [🔍 시그마 자동감지] 클릭 후 저장하면 본원 시그마 서버와 공식 API로 자동 연결",
                  },
                  {
                    step: "3단계 (매일 자동)",
                    title: "클릭 0번 · 10분마다 자동 동기화",
                    desc: "PC만 켜두면 최근 내원자 + 향후 14일 예약자를 자동 반영! 급할 땐 [지금 바로 원클릭 동기화] 클릭",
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
                    step: "1단계 (최초 1회)",
                    title: "원클릭 설치 완료",
                    desc: "ZIP 압축 해제 → [바른데스크_원클릭설치.bat] 더블클릭 1번으로 바탕화면 초록 하트 + [바른자동동기화] 폴더 자동 생성",
                  },
                  {
                    step: "2단계 (하루 1회)",
                    title: "차트에서 [엑셀 저장] 1번",
                    desc: "점심·퇴근 전 오케이차트/한의사랑에서 내원자 명단을 바탕화면 [바른자동동기화] 폴더로 저장",
                  },
                  {
                    step: "3단계 (1초 자동)",
                    title: "자동 업로드 · 예약자 자동 제외",
                    desc: "웹 로그인 없이 1초 만에 자동 반영 & [처리완료] 정리! 파일명에 '예약' 포함 시 예약자 자동 제외",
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
                <KeyRound size={15} /> 한의원 전용 연동 토큰 (고급/수동 설정용)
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
                      <Download size={14} /> 설정 파일만 받기 (barun-desk-config.json)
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
                  위 [원클릭 설치 패키지 다운로드]를 누르면 토큰이 자동 발급되어 패키지에 포함됩니다.
                </p>
                {canManageToken && (
                  <button
                    type="button"
                    onClick={handleIssueToken}
                    disabled={working}
                    className="px-6 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-emerald-200 border border-emerald-400/30 font-black text-xs"
                  >
                    {working ? "발급 중..." : "토큰만 먼저 발급하기"}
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
                  시그마 예약 API 또는 파일명에 &quot;예약&quot;이 포함된 엑셀 동기화 시, 이미 예약된 환자는 해피콜 대상에서 자동 제외됩니다.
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
              <FileSpreadsheet size={15} className="text-emerald-300" /> 최근 바른 데스크 자동동기화 기록
            </h4>
            {!status?.recentSyncLogs || status.recentSyncLogs.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                아직 자동 동기화된 기록이 없습니다. 바탕화면 초록 하트 [바른 데스크]에서 원클릭 동기화를 실행해 보세요.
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
