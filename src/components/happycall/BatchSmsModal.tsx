"use client";

import React, { useMemo, useState, useEffect } from "react";
import {
  X,
  Send,
  ShieldAlert,
  Moon,
  Copy,
  CheckCircle2,
  FlaskConical,
  Zap,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { Patient, SmsConfigPublic, SolapiBalanceInfo } from "@/types/happycall";
import { DEFAULT_TEMPLATES, CARRYOVER_TEMPLATES, replaceTemplate } from "@/lib/happycallTemplates";
import {
  buildChartMemoSnippet,
  calcClientSmsBytes,
  formatKrw,
  isClientNightTimeKST,
} from "@/lib/happycallSmsUtils";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  selectedPatients: Patient[];
  clinicName: string;
  staffName: string;
  smsConfig: SmsConfigPublic | null;
  balance: SolapiBalanceInfo | null;
  onCompleted: () => void;
}

export default function BatchSmsModal({
  isOpen,
  onClose,
  selectedPatients,
  clinicName,
  staffName,
  smsConfig,
  balance,
  onCompleted,
}: Props) {
  const [templateMode, setTemplateMode] = useState<"stage-auto" | "custom">("stage-auto");
  const [customTemplate, setCustomTemplate] = useState(
    `안녕하세요 [환자명]님, ${clinicName || "바른한의원"} ${staffName || "담당자"}입니다.\n지난 진료 후 컨디션은 괜찮으신지 안부 여쭙고자 연락드렸습니다. 불편하신 부분이 있으시면 편하게 내원해 주세요.`
  );
  const [includeReservationLink, setIncludeReservationLink] = useState(true);
  const [sendMode, setSendMode] = useState<"dry-run" | "live">("dry-run");
  const [overrideNightGuard, setOverrideNightGuard] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<{
    mode: string;
    sentCount: number;
    blockedCount: number;
    failedCount: number;
    totalCostKrw: number;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSendMode(smsConfig?.dryRunDefault === false && smsConfig?.configured ? "live" : "dry-run");
      setOverrideNightGuard(false);
      setLastResult(null);
    }
  }, [isOpen, smsConfig]);

  const isNight = isClientNightTimeKST();

  const evaluatedList = useMemo(() => {
    const resUrl = includeReservationLink && smsConfig?.reservationUrl ? `\n▶ 간편 예약: ${smsConfig.reservationUrl}` : "";

    return selectedPatients.map((p) => {
      const stage = (
        p.target_stage && p.target_stage !== "대기" ? p.target_stage : "4일차"
      ) as "4일차" | "7일차" | "8일 이상";

      const isRefused = p.latest_call?.status === "거부";
      const cleanPhone = String(p.phone || "").replace(/[^0-9]/g, "");
      const hasValidPhone = cleanPhone.length >= 10 && !String(p.phone || "").includes("*");

      let excludeReason = "";
      if (isRefused) excludeReason = "수신 거부('거부' 상태)";
      else if (p.is_reserved) excludeReason = `이미 예약됨 (${p.reserved_date})`;
      else if (!hasValidPhone) excludeReason = "유효 연락처 없음";

      let messageText = "";
      if (templateMode === "stage-auto") {
        const source = p.is_carryover ? CARRYOVER_TEMPLATES : DEFAULT_TEMPLATES;
        const tpl = source[stage] || DEFAULT_TEMPLATES["4일차"];
        messageText = replaceTemplate(tpl, {
          patientName: p.name,
          clinicName: clinicName || "바른한의원",
          staffName: staffName || "담당자",
          treatmentItem: "치료",
          isCarryover: p.is_carryover,
        });
      } else {
        messageText = customTemplate
          .replace(/\[환자명\]/g, p.name)
          .replace(/\[한의원명\]/g, clinicName || "바른한의원")
          .replace(/\[담당자명\]/g, staffName || "담당자");
      }

      const fullText = `${messageText.trim()}${resUrl}`;
      const byteInfo = calcClientSmsBytes(fullText);

      return {
        patient: p,
        stage,
        text: fullText,
        byteInfo,
        excludeReason,
      };
    });
  }, [selectedPatients, templateMode, customTemplate, includeReservationLink, smsConfig, clinicName, staffName]);

  if (!isOpen) return null;

  const sendableItems = evaluatedList.filter((i) => !i.excludeReason);
  const excludedItems = evaluatedList.filter((i) => Boolean(i.excludeReason));
  const totalEstimatedCost = sendableItems.reduce((acc, i) => acc + i.byteInfo.estimatedCostKrw, 0);
  const previewItem = sendableItems[0] || evaluatedList[0];

  const handleExecuteSend = async () => {
    if (sendableItems.length === 0) {
      toast.error("발송 가능한 대상자가 없습니다.");
      return;
    }
    if (isNight && smsConfig?.nightGuardEnabled !== false && !overrideNightGuard) {
      toast.error("야간 시간대(21:00~08:00)입니다. 아래 야간 발송 예외 확인을 체크해 주세요.");
      return;
    }
    if (sendMode === "live") {
      if (
        !confirm(
          `[실제 솔라피 발송 확인]\n발송 대상: ${sendableItems.length}명\n예상 차감액: 약 ${formatKrw(
            totalEstimatedCost
          )}원\n\n실제 환자 휴대폰으로 문자가 즉시 발송됩니다. 계속하시겠습니까?`
        )
      ) {
        return;
      }
    }

    setSending(true);
    try {
      const res = await fetch("/api/happycall/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: sendMode,
          overrideNightGuard,
          items: sendableItems.map((i) => ({
            patient_id: i.patient.id,
            stage: i.stage,
            text: i.text,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "일괄 문자 발송 실패");

      setLastResult({
        mode: data.mode,
        sentCount: data.sentCount,
        blockedCount: data.blockedCount,
        failedCount: data.failedCount,
        totalCostKrw: data.totalCostKrw,
      });

      toast.success(
        data.mode === "live"
          ? `🎉 ${data.sentCount}명에게 실제 문자가 발송되었습니다!`
          : `🧪 ${data.sentCount}명 무과금 테스트(Dry-Run) 시뮬레이션 완료! (과금 0원)`
      );
      onCompleted();
    } catch (err: any) {
      toast.error(err.message || "일괄 발송 중 오류");
    } finally {
      setSending(false);
    }
  };

  const handleCopyBatchChartMemo = () => {
    const snippet = buildChartMemoSnippet({
      actionLabel: `단체 문자발송 (${sendableItems.length}명)`,
      memo: sendMode === "live" ? "솔라피 연동 발송 완료" : "무과금 테스트 완료",
    });
    navigator.clipboard.writeText(snippet);
    toast.success("차트 붙여넣기용 메모가 복사되었습니다! (Ctrl+V)");
  };

  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative bg-[#083021] border border-amber-400/30 w-full max-w-4xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#0B3A28]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
              <Send size={20} />
            </div>
            <div>
              <h3 className="font-black text-lg text-white flex items-center gap-2">
                선택 환자 원클릭 일괄 문자 발송
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  발송 가능 {sendableItems.length}명 / 선택 {selectedPatients.length}명
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                [환자명] 자동 치환 · 거부/예약자 자동 제외 · 발송 시 해피콜 완료 자동 기록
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
          {/* Safety Mode Selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSendMode("dry-run")}
              className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                sendMode === "dry-run"
                  ? "bg-amber-400/15 border-amber-400 ring-2 ring-amber-400/30"
                  : "bg-[#083021] border-white/10 opacity-70 hover:opacity-100"
              }`}
            >
              <FlaskConical size={20} className="text-amber-300 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-black text-amber-300">무과금 테스트 모드 (Dry-Run · 0원)</div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  실제 환자에게 문자가 나가지 않고, 안전장치·바이트·발송 로그만 안전하게 테스트합니다.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSendMode("live")}
              disabled={!smsConfig?.configured}
              className={`p-4 rounded-2xl border text-left transition-all flex items-start gap-3 disabled:opacity-40 ${
                sendMode === "live"
                  ? "bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/30"
                  : "bg-[#083021] border-white/10 opacity-70 hover:opacity-100"
              }`}
            >
              <Zap size={20} className="text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-black text-emerald-300">
                  실제 솔라피 일괄 발송 (LIVE · 약 {formatKrw(totalEstimatedCost)}원)
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {balance?.ok
                    ? `현재 잔액 ${formatKrw(balance.balance + balance.point)}원에서 차감되며 즉시 실제 발송됩니다.`
                    : "솔라피 설정 완료 후 활성화됩니다."}
                </p>
              </div>
            </button>
          </div>

          {/* Night Warning */}
          {isNight && smsConfig?.nightGuardEnabled !== false && (
            <div className="p-4 rounded-2xl bg-indigo-950/60 border border-indigo-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Moon size={18} className="text-indigo-300 shrink-0 mt-0.5" />
                <div className="text-xs text-indigo-100">
                  <strong className="text-indigo-300">야간 시간대(21:00~08:00) 자동 보호 작동 중:</strong>{" "}
                  정보통신망법 준수를 위해 야간 발송이 기본 차단되어 있습니다.
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-indigo-200 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overrideNightGuard}
                  onChange={(e) => setOverrideNightGuard(e.target.checked)}
                  className="w-4 h-4 accent-indigo-400"
                />
                야간 발송 예외 확인
              </label>
            </div>
          )}

          {/* Excluded Summary */}
          {excludedItems.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2">
              <div className="text-xs font-black text-rose-300 flex items-center gap-1.5">
                <ShieldAlert size={14} /> 안전 필터로 자동 제외된 환자 ({excludedItems.length}명)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {excludedItems.map((ex) => (
                  <span
                    key={ex.patient.id}
                    className="text-[11px] px-2.5 py-1 rounded-xl bg-black/30 border border-rose-400/20 text-rose-200"
                  >
                    {ex.patient.name} ({ex.excludeReason})
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Template & Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Sparkles size={14} /> 발송 멘트 구성
                </span>
                <div className="flex bg-black/30 p-0.5 rounded-xl border border-white/5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTemplateMode("stage-auto")}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      templateMode === "stage-auto" ? "bg-emerald-600 text-white" : "text-slate-400"
                    }`}
                  >
                    단계별 자동
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateMode("custom")}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      templateMode === "custom" ? "bg-emerald-600 text-white" : "text-slate-400"
                    }`}
                  >
                    공통 멘트
                  </button>
                </div>
              </div>

              {templateMode === "stage-auto" ? (
                <div className="p-4 rounded-2xl bg-black/25 border border-white/5 text-xs text-slate-300 space-y-2 leading-relaxed">
                  <p className="font-bold text-emerald-300">
                    ✅ 4일차 · 7일차 · 8일 이상 · 연휴 이월 단계별 맞춤 멘트가 자동 적용됩니다.
                  </p>
                  <p>
                    각 환자의 성함이 <code className="text-amber-300">[환자명]</code> 위치에 자동 치환되어 1:1 개인화 메시지로 발송됩니다.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    rows={6}
                    value={customTemplate}
                    onChange={(e) => setCustomTemplate(e.target.value)}
                    className="w-full bg-[#0B3A28] border border-white/10 rounded-2xl p-3.5 text-xs text-white leading-relaxed focus:outline-none focus:border-emerald-500 resize-none"
                  />
                  <p className="text-[10px] text-slate-400">
                    사용 가능 변수: <code className="text-amber-300">[환자명]</code>,{" "}
                    <code className="text-amber-300">[한의원명]</code>,{" "}
                    <code className="text-amber-300">[담당자명]</code>
                  </p>
                </div>
              )}

              {smsConfig?.reservationUrl && (
                <label className="flex items-center gap-2 text-xs font-bold text-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeReservationLink}
                    onChange={(e) => setIncludeReservationLink(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                  하단에 간편 예약 링크 자동 삽입
                </label>
              )}
            </div>

            {/* Live Preview */}
            <div className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-white">
                  실제 발송 미리보기 {previewItem ? `(${previewItem.patient.name}님 · ${previewItem.stage})` : ""}
                </span>
                {previewItem && (
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                      previewItem.byteInfo.msgType === "SMS"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                        : "bg-amber-400/20 text-amber-300 border-amber-400/30"
                    }`}
                  >
                    {previewItem.byteInfo.msgType} · {previewItem.byteInfo.bytes}B (~
                    {previewItem.byteInfo.estimatedCostKrw}원/건)
                  </span>
                )}
              </div>
              <div className="bg-[#031C13] border border-white/10 rounded-2xl p-4 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed min-h-[150px] max-h-[210px] overflow-y-auto custom-scrollbar">
                {previewItem?.text || "발송 가능한 대상자가 없습니다."}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>발송 가능 인원: {sendableItems.length}명</span>
                <span className="font-black text-amber-300">
                  총 예상 비용: {sendMode === "live" ? `약 ${formatKrw(totalEstimatedCost)}원` : "0원 (테스트)"}
                </span>
              </div>
            </div>
          </div>

          {/* Result Banner */}
          {lastResult && (
            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-emerald-100">
                <CheckCircle2 size={18} className="text-emerald-300 shrink-0" />
                <span>
                  <strong>{lastResult.mode === "live" ? "실발송" : "무과금 테스트"} 완료:</strong> 성공{" "}
                  <strong>{lastResult.sentCount}건</strong> · 차단 {lastResult.blockedCount}건 · 실패{" "}
                  {lastResult.failedCount}건 (차감 {formatKrw(lastResult.totalCostKrw)}원)
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyBatchChartMemo}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <Copy size={13} /> 1초 차트 메모 복사
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-white/10 bg-[#0B3A28] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold"
          >
            닫기
          </button>
          <button
            type="button"
            onClick={handleExecuteSend}
            disabled={sending || sendableItems.length === 0}
            className={`px-7 py-3 rounded-2xl font-black text-sm flex items-center gap-2 shadow-xl transition-all disabled:opacity-40 ${
              sendMode === "live"
                ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950"
                : "bg-gradient-to-r from-amber-400 to-amber-300 text-slate-950"
            }`}
          >
            <Send size={16} />
            {sending
              ? "발송 처리 중..."
              : sendMode === "live"
              ? `실제 문자 ${sendableItems.length}명 일괄 발송 (~${formatKrw(totalEstimatedCost)}원)`
              : `무과금 테스트 ${sendableItems.length}명 시뮬레이션 실행 (0원)`}
          </button>
        </div>
      </div>
    </div>
  );
}
