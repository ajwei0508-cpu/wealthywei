"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Settings,
  BarChart3,
  Wallet,
  Send,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  KeyRound,
  Moon,
  Link2,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  RevisitRecoveryReport,
  SmsConfigPublic,
  SmsSendLog,
  SolapiBalanceInfo,
} from "@/types/happycall";
import { calcClientSmsBytes, formatKrw } from "@/lib/happycallSmsUtils";

interface Props {
  isOpen: boolean;
  initialTab: "settings" | "report";
  onClose: () => void;
  config: SmsConfigPublic | null;
  balance: SolapiBalanceInfo | null;
  report: RevisitRecoveryReport | null;
  recentLogs: SmsSendLog[];
  canEditConfig: boolean;
  onConfigUpdated: () => void;
}

export default function SmsSettingsAndReportModal({
  isOpen,
  initialTab,
  onClose,
  config,
  balance,
  report,
  recentLogs,
  canEditConfig,
  onConfigUpdated,
}: Props) {
  const [activeTab, setActiveTab] = useState<"settings" | "report">(initialTab);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [sender, setSender] = useState("");
  const [pfId, setPfId] = useState("");
  const [dryRunDefault, setDryRunDefault] = useState(true);
  const [nightGuardEnabled, setNightGuardEnabled] = useState(true);
  const [avgVisitFee, setAvgVisitFee] = useState(35000);
  const [reservationUrl, setReservationUrl] = useState("");
  const [saving, setSaving] = useState(false);

  // Self Test Send State
  const [testPhone, setTestPhone] = useState("");
  const [testText, setTestText] = useState(
    "[바른한의원] 재내원 해피콜 솔라피 연동 테스트 문자입니다. 정상 수신 확인용 메시지입니다."
  );
  const [testMode, setTestMode] = useState<"dry-run" | "live">("dry-run");
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (config) {
      setSender(config.sender || "");
      setPfId(config.pfId || "");
      setDryRunDefault(config.dryRunDefault);
      setNightGuardEnabled(config.nightGuardEnabled);
      setAvgVisitFee(config.avgVisitFee || 35000);
      setReservationUrl(config.reservationUrl || "");
      setTestPhone((prev) => prev || config.sender || "");
    }
  }, [config]);

  if (!isOpen) return null;

  const testBytes = calcClientSmsBytes(testText);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/happycall/sms/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "solapi",
          apiKey: apiKey.trim() || undefined,
          apiSecret: apiSecret.trim() || undefined,
          sender: sender.trim(),
          pfId: pfId.trim(),
          dryRunDefault,
          nightGuardEnabled,
          avgVisitFee: Number(avgVisitFee) || 35000,
          reservationUrl: reservationUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "설정 저장 실패");

      setApiKey("");
      setApiSecret("");
      toast.success(
        data.balance?.ok
          ? `저장 완료! 솔라피 잔액 ${formatKrw(data.balance.balance + data.balance.point)}원 확인됨`
          : "문자 설정이 저장되었습니다."
      );
      onConfigUpdated();
    } catch (err: any) {
      toast.error(err.message || "설정 저장 중 오류");
    } finally {
      setSaving(false);
    }
  };

  const handleSendSelfTest = async () => {
    if (!testPhone.trim()) {
      toast.error("테스트 수신 번호를 입력해 주세요.");
      return;
    }
    if (testMode === "live") {
      if (
        !confirm(
          `실제 솔라피 잔액에서 약 ${testBytes.estimatedCostKrw}원이 차감되며 ${testPhone} 번호로 문자가 발송됩니다. 진행하시겠습니까?`
        )
      ) {
        return;
      }
    }

    setSendingTest(true);
    try {
      const res = await fetch("/api/happycall/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: testMode,
          testSelf: {
            phone: testPhone,
            text: testText,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "테스트 발송 실패");

      toast.success(
        testMode === "live"
          ? `✅ 실제 문자가 ${testPhone}로 발송되었습니다! (예상 ${data.totalCostKrw}원)`
          : "✅ 무과금 테스트(Dry-Run) 검증 및 로그 기록 완료! (과금 0원)"
      );
      onConfigUpdated();
    } catch (err: any) {
      toast.error(err.message || "테스트 발송 오류");
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative bg-[#083021] border border-white/15 w-full max-w-4xl rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-[#0B3A28]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-amber-300 flex items-center justify-center shrink-0">
              <Wallet size={21} />
            </div>
            <div>
              <h3 className="font-black text-lg text-white">
                솔라피 문자 연동 · 직접 충전 · 복귀율 리포트
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                각 한의원 원장님 계정의 솔라피 잔액을 직접 사용하며, 소속 직원과 안전하게 공유됩니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 bg-[#07291C] border-b border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`px-4 py-2.5 rounded-t-2xl text-xs font-black flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "settings"
                ? "border-amber-400 text-amber-300 bg-[#083021]"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Settings size={14} /> 문자 연동 설정 & 테스트 발송
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("report")}
            className={`px-4 py-2.5 rounded-t-2xl text-xs font-black flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "report"
                ? "border-amber-400 text-amber-300 bg-[#083021]"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <BarChart3 size={14} /> 발송 이력 & 재내원 복귀율 리포트 ({recentLogs.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-[#031C13]/60">
          {activeTab === "settings" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Credentials & Policy Form */}
              <form onSubmit={handleSave} className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h4 className="font-black text-sm text-amber-300 flex items-center gap-2">
                    <KeyRound size={15} /> 솔라피 API 연동 설정
                  </h4>
                  <a
                    href="https://console.solapi.com/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-emerald-300 hover:underline flex items-center gap-1"
                  >
                    키 발급 콘솔 <ExternalLink size={11} />
                  </a>
                </div>

                {/* Current Status Banner */}
                <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">현재 연결 상태</span>
                    {config?.configured && balance?.ok ? (
                      <span className="text-[11px] font-black text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 size={13} /> 정상 연동 ({config.source === "env-master" ? "본원 마스터 키" : "한의원 전용 키"})
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                        <AlertTriangle size={13} /> 미연동
                      </span>
                    )}
                  </div>
                  {config?.apiKeyMasked && (
                    <div className="text-[11px] text-slate-400 font-mono">
                      등록된 API Key: {config.apiKeyMasked}
                    </div>
                  )}
                  {balance?.ok && (
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/5 text-xs">
                      <span className="text-slate-400">충전 잔액:</span>
                      <span className="font-black text-amber-300">
                        {formatKrw(balance.balance + balance.point)}원 (LMS 약 {formatKrw(balance.estimatedLmsCount)}건)
                      </span>
                    </div>
                  )}
                </div>

                {!canEditConfig && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
                    직원 계정에서는 원장님이 설정한 문자 연동 잔액을 공유해 사용하며, API 키 수정은 원장님 계정에서만 가능합니다.
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      솔라피 API Key {config?.configured && "(변경 시에만 입력)"}
                    </label>
                    <input
                      type="text"
                      disabled={!canEditConfig}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={config?.apiKeyMasked || "NCS..."}
                      className="w-full bg-[#0B3A28] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      솔라피 API Secret {config?.hasApiSecret && "(AES-256 암호화 보관 중)"}
                    </label>
                    <input
                      type="password"
                      disabled={!canEditConfig}
                      value={apiSecret}
                      onChange={(e) => setApiSecret(e.target.value)}
                      placeholder={config?.hasApiSecret ? "•••••••• (변경 시에만 입력)" : "API Secret 입력"}
                      className="w-full bg-[#0B3A28] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">
                        사전등록 발신번호 *
                      </label>
                      <input
                        type="text"
                        disabled={!canEditConfig}
                        value={sender}
                        onChange={(e) => setSender(e.target.value)}
                        placeholder="01056311275"
                        className="w-full bg-[#0B3A28] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">
                        1회 평균 진료비 (원)
                      </label>
                      <input
                        type="number"
                        disabled={!canEditConfig}
                        value={avgVisitFee}
                        onChange={(e) => setAvgVisitFee(Number(e.target.value))}
                        min={5000}
                        step={1000}
                        className="w-full bg-[#0B3A28] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1 mb-1">
                      <Link2 size={12} className="text-emerald-400" /> 문자 하단 자동 예약 링크 (네이버 예약 / 카톡 채널)
                    </label>
                    <input
                      type="url"
                      disabled={!canEditConfig}
                      value={reservationUrl}
                      onChange={(e) => setReservationUrl(e.target.value)}
                      placeholder="https://booking.naver.com/..."
                      className="w-full bg-[#0B3A28] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-center justify-between p-3 rounded-xl bg-black/25 border border-white/5 cursor-pointer">
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                        <FlaskConical size={14} className="text-amber-300" />
                        기본 안전 모드 (무과금 테스트 우선)
                      </span>
                      <input
                        type="checkbox"
                        disabled={!canEditConfig}
                        checked={dryRunDefault}
                        onChange={(e) => setDryRunDefault(e.target.checked)}
                        className="w-4 h-4 accent-emerald-500"
                      />
                    </label>
                    <label className="flex items-center justify-between p-3 rounded-xl bg-black/25 border border-white/5 cursor-pointer">
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                        <Moon size={14} className="text-indigo-300" />
                        야간(21:00~08:00) 발송 자동 차단
                      </span>
                      <input
                        type="checkbox"
                        disabled={!canEditConfig}
                        checked={nightGuardEnabled}
                        onChange={(e) => setNightGuardEnabled(e.target.checked)}
                        className="w-4 h-4 accent-emerald-500"
                      />
                    </label>
                  </div>
                </div>

                {canEditConfig && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-lg transition-all disabled:opacity-50"
                  >
                    {saving ? "저장 및 솔라피 검증 중..." : "설정 저장 및 잔액 확인"}
                  </button>
                )}
              </form>

              {/* Right: Self Test Send & Direct Recharge Guide */}
              <div className="space-y-4 flex flex-col justify-between">
                <div className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <h4 className="font-black text-sm text-emerald-300 flex items-center gap-2">
                      <Send size={15} /> 내 번호로 1건 테스트 발송
                    </h4>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        testBytes.msgType === "SMS"
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                          : "bg-amber-500/20 text-amber-300 border-amber-400/30"
                      }`}
                    >
                      {testBytes.msgType} · {testBytes.bytes}/{testBytes.maxBytes}B (~{testBytes.estimatedCostKrw}원)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-black/30 p-1 rounded-2xl border border-white/5">
                    <button
                      type="button"
                      onClick={() => setTestMode("dry-run")}
                      className={`py-2 rounded-xl text-xs font-black transition-all ${
                        testMode === "dry-run"
                          ? "bg-amber-400 text-slate-950 shadow"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      🧪 무과금 테스트 (0원)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestMode("live")}
                      className={`py-2 rounded-xl text-xs font-black transition-all ${
                        testMode === "live"
                          ? "bg-emerald-500 text-slate-950 shadow"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      ⚡ 실제 솔라피 발송
                    </button>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      테스트 수신 휴대폰 번호 (원장님 본인 번호)
                    </label>
                    <input
                      type="text"
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="010-5631-1275"
                      className="w-full bg-[#0B3A28] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      테스트 메시지 내용
                    </label>
                    <textarea
                      rows={4}
                      value={testText}
                      onChange={(e) => setTestText(e.target.value)}
                      className="w-full bg-[#0B3A28] border border-white/10 rounded-xl p-3 text-xs text-white leading-relaxed focus:outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSendSelfTest}
                    disabled={sendingTest}
                    className={`w-full py-3 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                      testMode === "live"
                        ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-lg"
                        : "bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg"
                    }`}
                  >
                    <Send size={14} />
                    {sendingTest
                      ? "발송 처리 중..."
                      : testMode === "live"
                      ? `실제 테스트 문자 발송하기 (~${testBytes.estimatedCostKrw}원)`
                      : "무과금 시뮬레이션 테스트 실행 (0원)"}
                  </button>
                </div>

                {/* Direct Billing Info */}
                <div className="bg-emerald-950/50 border border-emerald-500/20 rounded-3xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck size={14} /> 원장님 직접 충전 · 법적 안전 구조
                    </span>
                    <a
                      href="https://console.solapi.com/payment"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 text-[11px] font-black flex items-center gap-1 hover:bg-amber-400/30"
                    >
                      솔라피 충전하기 <ExternalLink size={11} />
                    </a>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    문자 요금은 원장님 솔라피 계정에서 원가 그대로 차감됩니다(SMS 약 20원 · LMS 약 50원, VAT 포함). 발신번호 사전등록 및 세금계산서도 솔라피에서 직접 처리되어 법적·세무 리스크가 없습니다.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Report & Logs Tab */
            <div className="space-y-6">
              {/* KPI Summary */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#083021] border border-white/10 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-400 font-bold">실제 발송 (테스트)</div>
                  <div className="text-xl font-black text-white mt-1">
                    {formatKrw(report?.totalSentLive || 0)}건
                    <span className="text-xs text-slate-400 font-bold ml-1.5">
                      ({formatKrw(report?.totalSentDryRun || 0)})
                    </span>
                  </div>
                </div>
                <div className="bg-[#083021] border border-emerald-500/25 rounded-2xl p-4">
                  <div className="text-[11px] text-emerald-300 font-bold">14일 내 실제 복귀율</div>
                  <div className="text-xl font-black text-emerald-300 mt-1">
                    {report?.recoveryRatePercent ?? 0}%
                    <span className="text-xs text-slate-300 font-bold ml-1.5">
                      ({report?.returnedPatientsCount || 0}/{report?.uniquePatientsSent || 0}명)
                    </span>
                  </div>
                </div>
                <div className="bg-[#083021] border border-amber-400/25 rounded-2xl p-4">
                  <div className="text-[11px] text-amber-300 font-bold">추정 방어 매출</div>
                  <div className="text-xl font-black text-amber-300 mt-1">
                    {formatKrw(report?.estimatedProtectedRevenue || 0)}원
                  </div>
                </div>
                <div className="bg-[#083021] border border-white/10 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-400 font-bold">누적 문자 실비</div>
                  <div className="text-xl font-black text-white mt-1">
                    {formatKrw(report?.totalSmsCostKrw || 0)}원
                  </div>
                </div>
              </div>

              {/* Returned Patients List */}
              {report && report.returnedPatients.length > 0 && (
                <div className="bg-[#083021] border border-emerald-500/20 rounded-3xl p-5 space-y-3">
                  <h4 className="font-black text-sm text-emerald-300">
                    🎉 문자 발송 후 실제 재내원 복귀 환자 ({report.returnedPatients.length}명)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {report.returnedPatients.map((rp) => (
                      <div
                        key={`${rp.patient_id}_${rp.returned_visit_date}`}
                        className="bg-[#0B3A28] border border-white/5 rounded-xl p-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-black text-white">{rp.patient_name}</span>
                          <span className="text-slate-400 ml-1.5">#{rp.chart_no}</span>
                        </div>
                        <span className="text-emerald-300 font-bold">
                          +{rp.days_to_return}일 뒤 재내원 ({rp.returned_visit_date})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent SMS Logs */}
              <div className="bg-[#083021] border border-white/10 rounded-3xl p-5 space-y-3">
                <h4 className="font-black text-sm text-white">최근 문자 발송 · 시뮬레이션 이력</h4>
                {recentLogs.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-400">
                    아직 문자 발송 기록이 없습니다. 상단 테스트 발송이나 환자 일괄 발송을 실행해 보세요.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[340px] overflow-y-auto custom-scrollbar pr-1">
                    {recentLogs.map((log) => (
                      <div
                        key={log.id}
                        className="bg-[#0B3A28] border border-white/5 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                log.status === "SENT"
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                                  : log.status === "DRY_RUN"
                                  ? "bg-amber-400/20 text-amber-300 border-amber-400/30"
                                  : log.status === "BLOCKED"
                                  ? "bg-slate-500/20 text-slate-300 border-slate-400/30"
                                  : "bg-rose-500/20 text-rose-300 border-rose-400/30"
                              }`}
                            >
                              {log.status === "SENT"
                                ? "실발송 완료"
                                : log.status === "DRY_RUN"
                                ? "무과금 테스트"
                                : log.status === "BLOCKED"
                                ? "안전 차단"
                                : "실패"}
                            </span>
                            <span className="text-xs font-black text-white">
                              {log.patient_name}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {log.phone_masked}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/30 text-slate-300 font-bold">
                              {log.msg_type} {log.bytes}B
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 truncate">
                            {log.error_msg ? `사유: ${log.error_msg}` : log.text_preview}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-black text-amber-300">
                            {log.cost_krw > 0 ? `${formatKrw(log.cost_krw)}원` : "0원"}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(log.sent_at).toLocaleString()} · {log.sent_by}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
