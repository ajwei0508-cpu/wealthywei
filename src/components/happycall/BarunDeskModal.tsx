"use client";

import React, { useState } from "react";
import {
  X,
  FolderSync,
  Copy,
  KeyRound,
  Download,
  RefreshCw,
  Trash2,
  CheckCircle2,
  CalendarCheck2,
  FileSpreadsheet,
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

  if (!isOpen) return null;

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
      toast.success("Barun Desk 전용 연동 토큰이 발급되었습니다!");
      onUpdated();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWorking(false);
    }
  };

  const handleRevokeToken = async () => {
    if (!confirm("Barun Desk 연동 토큰을 폐기하시겠습니까?")) return;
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
    toast.success("Barun Desk 연동 토큰이 복사되었습니다!");
  };

  const handleDownloadConfig = () => {
    if (!status?.tokenPlain) {
      toast.error("먼저 연동 토큰을 발급해 주세요.");
      return;
    }
    const serverUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const configObj = {
      serverUrl,
      syncToken: status.tokenPlain,
      watchDir: "",
      pollIntervalMs: 2000,
      sourceLabel: "Barun Desk PC",
    };
    const blob = new Blob([JSON.stringify(configObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "barun-desk-config.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("barun-desk-config.json 다운로드 완료! barun-desk 폴더에 넣어주세요.");
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative bg-[#083021] border border-cyan-400/30 w-full max-w-3xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#0B3A28]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
              <FolderSync size={21} />
            </div>
            <div>
              <h3 className="font-black text-lg text-white">Barun Desk — 5초 폴더 자동동기화 설정</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                오케이차트·한의사랑 DB를 건드리지 않고, 엑셀 저장 1번으로 1초 만에 자동 반영됩니다.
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
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar bg-[#031C13]/60">
          {/* 3-Step Routine Guide */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                step: "1단계",
                title: "토큰 발급 & 설정 저장",
                desc: "아래에서 토큰 발급 후 barun-desk-config.json을 PC 에이전트 폴더에 저장",
              },
              {
                step: "2단계",
                title: "차트에서 [엑셀 저장] 1번",
                desc: "퇴근 전 오케이차트/한의사랑에서 바탕화면 [바른자동동기화] 폴더로 저장",
              },
              {
                step: "3단계",
                title: "1초 자동 분류 · 예약 제외",
                desc: "웹 로그인·업로드 없이 자동 반영! 파일명에 '예약' 포함 시 예약자 자동 제외",
              },
            ].map((item) => (
              <div key={item.step} className="bg-[#083021] border border-white/10 rounded-2xl p-4 space-y-1.5">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                  {item.step}
                </span>
                <div className="text-xs font-black text-white">{item.title}</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Token Management Box */}
          <div className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-sm text-cyan-300 flex items-center gap-2">
                <KeyRound size={15} /> 한의원 전용 연동 토큰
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
                      className="flex-1 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg transition-all"
                    >
                      <Download size={14} /> barun-desk-config.json 다운로드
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
                  아직 발급된 Barun Desk 연동 토큰이 없습니다. 토큰을 발급하면 접수실 PC에서 무로그인 자동 동기화가 가능합니다.
                </p>
                {canManageToken && (
                  <button
                    type="button"
                    onClick={handleIssueToken}
                    disabled={working}
                    className="px-6 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs shadow-lg"
                  >
                    {working ? "발급 중..." : "🔑 Barun Desk 전용 토큰 즉시 발급"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Reservations Auto-Exclude Status */}
          <div className="bg-[#083021] border border-emerald-500/20 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CalendarCheck2 size={18} className="text-emerald-300 shrink-0" />
              <div>
                <div className="text-xs font-black text-white">
                  예약자 자동 제외 명단: <span className="text-emerald-300">{status?.activeReservationsCount || 0}명</span> 활성
                </div>
                <p className="text-[11px] text-slate-400">
                  파일명에 &quot;예약&quot;이 포함된 엑셀을 폴더에 넣으면 이미 예약된 환자는 해피콜 대상에서 자동 제외됩니다.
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
          <div className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-3">
            <h4 className="font-black text-sm text-white flex items-center gap-2">
              <FileSpreadsheet size={15} className="text-cyan-300" /> 최근 폴더 자동동기화 기록
            </h4>
            {!status?.recentSyncLogs || status.recentSyncLogs.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                아직 자동 동기화된 파일이 없습니다. 바탕화면 [바른자동동기화] 폴더에 엑셀을 저장해 보세요.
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
