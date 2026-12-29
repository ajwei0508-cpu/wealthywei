"use client";

import React, { useMemo, useState } from "react";
import {
  FileDown,
  Share2,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  MessageSquare,
  Copy,
  Check,
  X,
  TrendingUp,
  Lock,
  Layers,
  HeartHandshake,
  Target,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  buildDirectorManualV2,
  DirectorManualV2,
  ImprovementItem,
} from "@/lib/career-finder/engine/directorManualEngine";
import {
  DefenseTierBars,
  FutureTrajectoryChart,
  HollandHexagonChart,
} from "./CareerRadarCharts";

interface DirectorManualTabProps {
  report: any;
  profile: any;
  currentReportId: string | null;
  directorName: string;
  clinicName: string;
  onReportEvolved: (payload: {
    report: any;
    profile: any;
    savedReportId: string | null;
    items?: any[];
  }) => void;
  onAskBrain: (prompt: string) => void;
}

const CATEGORY_FILTERS: Array<"전체" | ImprovementItem["category"]> = [
  "전체",
  "진료·상담",
  "직원·위임",
  "돈·경영",
  "에너지·시간",
  "감정·소통",
];

const FIX_TYPE_FILTERS: Array<"전체" | ImprovementItem["fixType"]> = [
  "전체",
  "장치",
  "맡기기",
  "습관",
];

export default function DirectorManualTab({
  report,
  profile,
  directorName,
  clinicName,
  onReportEvolved,
  onAskBrain,
}: DirectorManualTabProps) {
  const isLegacyReport = report?.directorManual?.version !== "2.0";

  const manual: DirectorManualV2 = useMemo(() => {
    if (report?.directorManual?.version === "2.0") {
      return report.directorManual as DirectorManualV2;
    }
    return buildDirectorManualV2({
      profile: profile || {},
      profilingSummary: report?.profilingSummary || {},
      chairVerdict: report?.chairVerdict || {},
      editionNumber: 1,
    });
  }, [report, profile]);

  // Filters for 20 improvements
  const [catFilter, setCatFilter] = useState<"전체" | ImprovementItem["category"]>("전체");
  const [fixFilter, setFixFilter] = useState<"전체" | ImprovementItem["fixType"]>("전체");

  // Downloads
  const [downloading, setDownloading] = useState<"private" | "staff_card" | null>(null);

  // Staff public card modal
  const [showStaffCardModal, setShowStaffCardModal] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);

  // Monthly 3-question evolution modal
  const [showEvolveModal, setShowEvolveModal] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [monthlyQuestions, setMonthlyQuestions] = useState<
    Array<{ id: string; question: string; placeholder: string }>
  >([]);
  const [monthlyAnswers, setMonthlyAnswers] = useState<Record<string, string>>({});
  const [isEvolving, setIsEvolving] = useState(false);

  const openEvolveModal = async () => {
    setShowEvolveModal(true);
    setLoadingQuestions(true);
    setMonthlyAnswers({});
    try {
      const res = await fetch("/api/career-finder/interview");
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.monthlyCheckinQuestions) && data.monthlyCheckinQuestions.length > 0) {
        setMonthlyQuestions(data.monthlyCheckinQuestions);
      } else {
        setMonthlyQuestions([
          {
            id: "monthly_q1",
            question: "지난 한 달 동안 원장님 손을 가장 많이 덜어낸 변화 1가지는 무엇이었나요?",
            placeholder: "예: 초진 요약 카드는 잘 썼는데, 비용 안내는 아직 직접 했어요.",
          },
          {
            id: "monthly_q2",
            question: "여전히 기운이 확 빠지거나 자꾸 미뤄진 일 1가지는 무엇이었나요?",
            placeholder: "예: 오후에 밀려서 재내원 연락을 놓치거나, 직원 피드백을 미뤘어요.",
          },
          {
            id: "monthly_q3",
            question: "다음 한 달 동안 딱 1가지만 바뀌어도 훨씬 편해질 목표는 무엇인가요?",
            placeholder: "예: 수요일 오후 2시간은 비워 두고, 마감 정리를 데스크에 맡길래요.",
          },
        ]);
      }
    } catch {
      toast.error("질문을 불러오지 못해 기본 3문항으로 열어 드렸어요.");
      setMonthlyQuestions([
        {
          id: "monthly_q1",
          question: "지난 한 달 동안 원장님 손을 가장 많이 덜어낸 변화 1가지는 무엇이었나요?",
          placeholder: "예: 반복되는 안내를 체크표로 만들었어요.",
        },
        {
          id: "monthly_q2",
          question: "여전히 기운이 확 빠지거나 자꾸 미뤄진 일 1가지는 무엇이었나요?",
          placeholder: "예: 마감 정리를 아직 혼자 다 보고 있어요.",
        },
        {
          id: "monthly_q3",
          question: "다음 한 달 동안 딱 1가지만 바뀌어도 훨씬 편해질 목표는 무엇인가요?",
          placeholder: "예: 주 1회 30분만 직원과 숫자를 같이 볼래요.",
        },
      ]);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleRunEvolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEvolving) return;
    const answersPayload = monthlyQuestions
      .map((q) => ({
        question: q.question,
        answer: (monthlyAnswers[q.id] || "").trim(),
      }))
      .filter((x) => x.answer.length > 0);

    setIsEvolving(true);
    try {
      const res = await fetch("/api/career-finder/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "evolve",
          profile,
          monthlyAnswers: answersPayload,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.report) {
        throw new Error(data?.error?.message || "다음 판을 만드는 중 오류가 생겼어요.");
      }
      onReportEvolved({
        report: data.report,
        profile: data.profile || profile,
        savedReportId: data.savedReportId || null,
        items: data.items,
      });
      setShowEvolveModal(false);
      toast.success(
        `${data.editionNumber}판 나 설명서가 완성되어 전후 성장 비교표가 열렸어요!`
      );
    } catch (err: any) {
      toast.error(err?.message || "다음 판 생성에 실패했어요.");
    } finally {
      setIsEvolving(false);
    }
  };

  const handleDownloadHtml = async (variant: "private" | "staff_card") => {
    if (downloading) return;
    setDownloading(variant);
    try {
      const res = await fetch("/api/career-finder/export/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variant, report, profile }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error?.message || "파일 저장에 실패했어요.");
      }
      const htmlText = await res.text();
      const blob = new Blob([htmlText], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        variant === "staff_card"
          ? `우리원장님_협업카드_${manual.editionNumber}판_공개판.html`
          : `원장님_나설명서_${manual.editionNumber}판_비밀판.html`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        variant === "staff_card"
          ? "직원 공유용 1장 카드(HTML)를 저장했어요!"
          : "원장님 비밀 설명서(HTML)를 저장했어요!"
      );
    } catch (err: any) {
      toast.error(err?.message || "HTML 저장 중 오류가 생겼어요.");
    } finally {
      setDownloading(null);
    }
  };

  const handleCopyStaffCardText = async () => {
    const c = manual.staffCollabCard;
    const text = [
      `[${clinicName || "우리 한의원"} 원장님 협업 가이드 (${manual.editionNumber}판)]`,
      c.directorDisplayTitle,
      "",
      "■ 한눈에 보는 일하는 방식",
      ...c.styleSummary3Lines.map((s) => `- ${s}`),
      "",
      "■ 이렇게 보고해 주시면 제일 잘 통해요",
      ...c.bestReportingTop3.map((s, i) => `${i + 1}. ${s}`),
      "",
      "■ 이건 피하면 서로 훨씬 편해요",
      ...c.avoidCommTop3.map((s, i) => `${i + 1}. ${s}`),
      "",
      "■ 원장님 집중 영역 / 직원 주도 영역",
      ...c.roleBoundary.map((r) => `- ${r.area}: 원장님(${r.directorFocus}) · 직원(${r.staffLead})`),
      "",
      `■ 고마움을 느끼는 순간: ${c.favoriteAppreciationStyle}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 2500);
      toast.success("직원 공유용 1장 카드 문구를 복사했어요! 단톡방에 붙여 넣으시면 돼요.");
    } catch {
      toast.error("복사에 실패했어요. HTML 파일로 저장해 공유해 보세요.");
    }
  };

  const top3Set = new Set(manual.improvement20.weeklyTop3Ids);
  const filteredItems = manual.improvement20.items.filter((item) => {
    if (catFilter !== "전체" && item.category !== catFilter) return false;
    if (fixFilter !== "전체" && item.fixType !== fixFilter) return false;
    return true;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    const aTop = top3Set.has(a.id) ? 0 : 1;
    const bTop = top3Set.has(b.id) ? 0 : 1;
    return aTop - bTop;
  });

  return (
    <div className="space-y-6">
      {/* 예전 분석 결과 안내 배너 */}
      {isLegacyReport && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-100">
            <AlertTriangle size={16} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="block text-amber-300">
                이전 버전의 분석 결과를 새 나 설명서 형식으로 미리 보여드리고 있어요
              </strong>
              <span className="text-amber-100/75">
                오른쪽 버튼을 누르면 실제 한의원 숫자 대조까지 반영된 최신 판으로 바로 저장돼요.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={openEvolveModal}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#031C13] font-black cursor-pointer"
          >
            최신 판으로 저장하기
          </button>
        </div>
      )}

      {/* 상단 헤더 & 3대 핵심 액션 */}
      <article className="p-6 md:p-7 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-[#042419] to-black/50 border border-emerald-400/30 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-amber-400 text-[#031C13] text-xs font-black">
                {manual.editionNumber}판 나 설명서
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-emerald-200 font-bold flex items-center gap-1">
                <Lock size={11} />
                {directorName}님 비밀 보관
              </span>
              <span className="text-[11px] text-white/50">
                {manual.generatedAt
                  ? new Date(manual.generatedAt).toLocaleString("ko-KR")
                  : ""}
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              나를 꿰뚫어 보는 설명서 &amp; 매달 성장 기록
            </h2>
            <p className="text-xs text-white/70 max-w-2xl leading-relaxed">
              {manual.disclaimer}
            </p>
          </div>
        </div>

        {/* 실제로 사용한 재료 목록 (100% 솔직 표기) */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-white/50 font-bold mr-1">사용한 실제 재료:</span>
          {manual.materialsUsed.map((m, i) => (
            <span
              key={i}
              className="px-2.5 py-1 rounded-full bg-black/30 border border-white/10 text-emerald-100/90"
            >
              {m}
            </span>
          ))}
        </div>

        {/* 3대 핵심 버튼 */}
        <div className="flex flex-wrap gap-2.5 print:hidden">
          <button
            type="button"
            onClick={openEvolveModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-[#031C13] text-xs font-black flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            <RefreshCw size={14} />
            다음 판({manual.editionNumber + 1}판)으로 진화 · 3문항 재점검
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownloadHtml("private")}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <FileDown size={14} className="text-amber-300" />
            {downloading === "private" ? "만드는 중..." : "원장님 비밀 설명서 저장 (HTML)"}
          </button>
          <button
            type="button"
            onClick={() => setShowStaffCardModal(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Share2 size={14} />
            직원 공유용 1장 카드 보기 · 저장
          </button>
        </div>
      </article>

      {/* ④-b 판별 성장 비교표 (2판 이상일 때 상단 눈에 잘 띄는 곳에 표시) */}
      {manual.editionDiff && (
        <section className="p-6 rounded-3xl bg-amber-500/10 border border-amber-400/35 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-amber-300" />
              <h3 className="text-base md:text-lg font-black text-white">
                {manual.editionDiff.previousEditionNumber}판 → {manual.editionNumber}판 달라진 점 비교
              </h3>
            </div>
            <span className="px-3 py-1 rounded-full bg-black/30 border border-amber-400/30 text-xs font-bold text-amber-200">
              {manual.editionDiff.daysElapsed}일 만의 재점검 · 성숙 대처{" "}
              {manual.editionDiff.defenseMaturityDelta >= 0
                ? `+${manual.editionDiff.defenseMaturityDelta}`
                : manual.editionDiff.defenseMaturityDelta}
              점
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="overflow-x-auto rounded-2xl bg-black/30 border border-white/10">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10 text-white/55">
                    <th className="px-3.5 py-2.5">성향 항목</th>
                    <th className="px-3.5 py-2.5">이전</th>
                    <th className="px-3.5 py-2.5">지금</th>
                    <th className="px-3.5 py-2.5">변화</th>
                  </tr>
                </thead>
                <tbody>
                  {manual.editionDiff.traitDeltas.map((d) => (
                    <tr key={d.key} className="border-b border-white/5 last:border-b-0">
                      <td className="px-3.5 py-2 font-bold text-white/90">{d.label}</td>
                      <td className="px-3.5 py-2 text-white/60">{d.before}</td>
                      <td className="px-3.5 py-2 text-white font-bold">{d.after}</td>
                      <td
                        className={`px-3.5 py-2 font-black ${
                          d.delta > 0
                            ? "text-emerald-300"
                            : d.delta < 0
                              ? "text-amber-300"
                              : "text-white/40"
                        }`}
                      >
                        {d.delta > 0 ? `+${d.delta}` : d.delta === 0 ? "유지" : d.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3">
              {manual.editionDiff.clinicMetricChanges.length > 0 && (
                <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                  <h4 className="text-xs font-black text-emerald-300">실제 한의원 숫자 변화</h4>
                  {manual.editionDiff.clinicMetricChanges.map((m, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="text-white/75">{m.label}</span>
                      <span className="font-bold text-white">
                        {m.before} →{" "}
                        <strong className={m.improved ? "text-emerald-300" : "text-amber-200"}>
                          {m.after}
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2 text-xs">
                <h4 className="text-xs font-black text-amber-300">눈에 띄는 성장 포인트</h4>
                <ul className="list-disc pl-4 space-y-1 text-white/85">
                  {manual.editionDiff.growthHighlights.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
                <p className="pt-2 border-t border-white/10 text-emerald-200/90">
                  <strong>다음 30일 딱 1가지 집중:</strong> {manual.editionDiff.next30DayFocus}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ① 내 생각 vs 실제 한의원 숫자 대조 (거울) */}
      <section className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-black text-emerald-300">
              1장 · 생각하는 나 vs 실제 행동 숫자
            </span>
            <h3 className="text-lg font-black text-white mt-0.5">
              솔직한 거울 대조
            </h3>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
              manual.realityMirror.hasLiveClinicData
                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                : "bg-white/5 border-white/15 text-white/60"
            }`}
          >
            {manual.realityMirror.hasLiveClinicData
              ? "실제 한의원 기록 연결됨"
              : "한의원 숫자 미연결 (가짜 숫자 없음)"}
          </span>
        </div>

        <p className="text-xs text-white/80 leading-relaxed bg-black/25 px-4 py-3 rounded-2xl border border-white/10">
          {manual.realityMirror.summaryLine}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {manual.realityMirror.gaps.map((gap) => {
            const badgeStyle =
              gap.gapSeverity === "높음"
                ? "bg-rose-500/20 border-rose-400/40 text-rose-200"
                : gap.gapSeverity === "주의"
                  ? "bg-amber-500/20 border-amber-400/40 text-amber-200"
                  : "bg-emerald-500/20 border-emerald-400/40 text-emerald-200";
            return (
              <article
                key={gap.id}
                className="p-5 rounded-2xl bg-black/30 border border-white/10 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm font-black text-white">{gap.area}</strong>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${badgeStyle}`}>
                      차이 {gap.gapSeverity}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-white/80 leading-relaxed">
                    <p>
                      <span className="text-white/50 font-bold">내가 생각한 나:</span>{" "}
                      {gap.statedBelief}
                    </p>
                    <p>
                      <span className="text-amber-300 font-bold">실제 보이는 모습:</span>{" "}
                      {gap.observedReality}
                    </p>
                  </div>
                  <p className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-emerald-100/90 leading-relaxed">
                    {gap.executiveInsight}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onAskBrain(gap.tailQuestion)}
                  className="w-full px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <MessageSquare size={13} />
                  이 질문으로 AI 두뇌와 이야기하기
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* ② 7가지 도구 교차 점검 & 수렴도 */}
      <section className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-black text-amber-300 flex items-center gap-1">
              <Layers size={12} /> 2장 · 7가지 검사 렌즈로 교차 확인
            </span>
            <h3 className="text-lg font-black text-white mt-0.5">
              여러 도구로 본 나의 일관된 핵심 (수렴도)
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-[10.5px] font-bold text-amber-200">
            직접 입력한 결과 외에는 모두 AI 추정 · 정식 검사 아님
          </span>
        </div>

        {/* 수렴 결론 (C = k ÷ 7) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {manual.convergence.conclusions.map((c, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-white font-black">{c.title}</strong>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10.5px] font-black whitespace-nowrap">
                  {c.agreeingTools} / {c.totalTools} 일치
                </span>
              </div>
              <p className="text-[10.5px] text-amber-300/90 font-bold">{c.ratioFormula}</p>
              <p className="text-white/75 leading-relaxed">{c.explanation}</p>
            </div>
          ))}
        </div>

        {manual.convergence.divergences.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/25 space-y-2 text-xs">
            <h4 className="font-black text-amber-300">도구끼리 살짝 다르게 본 긴장 포인트</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {manual.convergence.divergences.map((dv, idx) => (
                <div key={idx} className="space-y-0.5">
                  <strong className="text-white">{dv.topic}:</strong>{" "}
                  <span className="text-amber-100/90">{dv.tension}</span>
                  <p className="text-white/60 text-[11px]">{dv.reason}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7개 렌즈 시각 그리드 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 흥미 유형 6각형 */}
          <div className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">
                흥미 유형 6각형 ({manual.sevenLenses.holland.code3})
              </h4>
              <span className="text-[10px] text-white/50">
                {manual.sevenLenses.holland.source}
              </span>
            </div>
            <HollandHexagonChart scores={manual.sevenLenses.holland.scores} />
          </div>

          {/* 강점 34 Top 5 & Bottom 5 */}
          <div className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">대표 강점 TOP 5 · 보완할 하위 5</h4>
              <span className="text-[10px] text-white/50">
                {manual.sevenLenses.gallup.source}
              </span>
            </div>
            <div className="space-y-2">
              {manual.sevenLenses.gallup.top5.map((g) => (
                <div
                  key={g.name}
                  className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-emerald-200">
                      {g.rank}위 · {g.name}
                    </strong>
                  </div>
                  <p className="text-[11px] text-white/70 mt-0.5">{g.evidence}</p>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <span className="text-[11px] font-bold text-white/55">
                에너지를 아끼려면 시스템·직원에게 맡길 하위 영역
              </span>
              <div className="flex flex-wrap gap-1.5">
                {manual.sevenLenses.gallup.bottom5.map((b) => (
                  <span
                    key={b.name}
                    title={b.mitigationHint}
                    className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/70"
                  >
                    {b.name} ({b.rank}위)
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* MBTI & 성격 5요인 범위 */}
          <div className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">
                성격 유형 ({manual.sevenLenses.mbti.code}) · 4축 비율
              </h4>
              <span className="text-[10px] text-white/50">
                {manual.sevenLenses.mbti.source}
              </span>
            </div>
            <div className="space-y-2.5">
              {manual.sevenLenses.mbti.axes.map((ax, i) => (
                <div key={i} className="space-y-1 text-[11px]">
                  <div className="flex justify-between text-white/80 font-bold">
                    <span>
                      {ax.left} {ax.percentLeft}%
                    </span>
                    <span>
                      {ax.percentRight}% {ax.right}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden flex">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${ax.percentLeft}%` }}
                    />
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${ax.percentRight}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-white/55">{manual.sevenLenses.mbti.note}</p>
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white/85">성격 5요인 (범위로 표시)</span>
                <span className="text-[10px] text-white/50">
                  {manual.sevenLenses.bigFive.source}
                </span>
              </div>
              {manual.sevenLenses.bigFive.ranges.map((r) => (
                <div key={r.name} className="text-[11px] space-y-0.5">
                  <div className="flex justify-between text-white/80">
                    <strong className="text-white">{r.name}</strong>
                    <span className="text-amber-300 font-bold">
                      {r.min}~{r.max}점
                    </span>
                  </div>
                  <p className="text-white/55">{r.interpretation}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 다중지능 8 & 마음건강 검사 안내 (MMPI 가짜 점수 0%) */}
          <div className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">잘 쓰는 지능 8가지</h4>
              <span className="text-[10px] text-white/50">
                {manual.sevenLenses.multipleIntelligences.source}
              </span>
            </div>
            <div className="space-y-2">
              {manual.sevenLenses.multipleIntelligences.items.map((it) => (
                <div key={it.name} className="space-y-1 text-[11px]">
                  <div className="flex justify-between text-white/85">
                    <span>
                      {it.name}
                      {it.lowEvidence ? " (자료 적음)" : ""}
                    </span>
                    <strong className="text-emerald-300">{it.score}점</strong>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${Math.max(0, Math.min(100, it.score))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-sky-300">심리 상태 정식 검사 안내 (MMPI)</strong>
                <span className="text-[10px] text-white/50">점수 추정 안 함</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-white/75">
                {manual.sevenLenses.mmpi.workStyleNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
              <p className="text-[10.5px] text-white/50 pt-1">
                {manual.sevenLenses.mmpi.professionalNotice}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ③ 위기 습관 · 돈 마음 · 강점 그림자 · 고칠 것 20가지 */}
      <section className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-5">
        <div>
          <span className="text-[11px] font-black text-rose-300">
            3장 · 돈·사람을 잃기 쉬운 습관 &amp; 고칠 것 20가지
          </span>
          <h3 className="text-lg font-black text-white mt-0.5">
            성격을 억지로 바꾸지 않고 장치·맡기기로 지키기
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-3">
            <h4 className="text-sm font-black text-white">힘들 때 나오는 대처 습관 (3단계 평균)</h4>
            <DefenseTierBars
              maturityAvg={manual.sevenLenses.defenseMechanisms.maturityAvg}
              neuroticAvg={manual.sevenLenses.defenseMechanisms.neuroticAvg}
              immatureAvg={manual.sevenLenses.defenseMechanisms.immatureAvg}
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {manual.sevenLenses.defenseMechanisms.items.map((d) => (
                <span
                  key={d.name}
                  title={d.clinicScene}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                    d.tier === "성숙"
                      ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-200"
                      : d.tier === "신경증"
                        ? "bg-amber-500/15 border-amber-400/30 text-amber-200"
                        : "bg-rose-500/15 border-rose-400/30 text-rose-200"
                  }`}
                >
                  {d.name} {d.score}
                </span>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-400/25 space-y-2.5 text-xs">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10.5px] font-black">
              돈 · 가격 마음 습관
            </span>
            <h4 className="text-base font-black text-white">
              {manual.crisisBrakes.moneyPsychology.archetype}
            </h4>
            <p className="text-white/85 leading-relaxed">
              <strong className="text-amber-200">가격 설명 습관: </strong>
              {manual.crisisBrakes.moneyPsychology.pricingHabit}
            </p>
            <p className="text-white/85 leading-relaxed">
              <strong className="text-amber-200">지출 습관: </strong>
              {manual.crisisBrakes.moneyPsychology.spendingHabit}
            </p>
            <p className="text-rose-200/90 leading-relaxed">
              <strong>조심할 수익 누수: </strong>
              {manual.crisisBrakes.moneyPsychology.profitLeakWarning}
            </p>
            <p className="p-3 rounded-xl bg-black/30 border border-emerald-400/25 text-emerald-200 leading-relaxed">
              <strong className="block text-emerald-300 mb-0.5">내일부터 지킬 딱 1줄 규칙</strong>
              {manual.crisisBrakes.moneyPsychology.concreteRule}
            </p>
          </div>
        </div>

        {/* 위기 때 밟기 쉬운 브레이크 Top 3 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {manual.crisisBrakes.top3CrisisTraps.map((t, i) => (
            <div
              key={i}
              className="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/25 space-y-2 text-xs"
            >
              <strong className="text-rose-200 block">함정 {i + 1}. {t.trigger}</strong>
              <p className="text-white/80"><span className="text-white/50">자동 습관:</span> {t.automaticHabit}</p>
              <p className="text-rose-200/90"><span className="text-rose-300/80">한의원 손실:</span> {t.costToClinic}</p>
              <p className="p-2.5 rounded-xl bg-black/30 text-emerald-200">
                <strong>안전장치:</strong> {t.lockMechanism}
                <span className="block text-white/60 mt-1">맡길 사람: {t.delegateTo}</span>
              </p>
            </div>
          ))}
        </div>

        {/* 강점의 그림자 */}
        <div className="space-y-2.5">
          <h4 className="text-sm font-black text-white">내 강점 TOP 5가 지나칠 때 생기는 그림자</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {manual.strengthShadows.map((sh) => (
              <div
                key={sh.title}
                className="p-4 rounded-2xl bg-black/25 border border-white/10 space-y-1.5 text-xs"
              >
                <strong className="text-amber-300 block">{sh.title}</strong>
                <p className="text-emerald-200/90">
                  <strong>빛나는 자리:</strong> {sh.highestValueSeat}
                </p>
                <p className="text-rose-200/85">
                  <strong>지나친 그림자:</strong> {sh.overuseShadow}
                </p>
                <p className="text-[11px] text-white/55 pt-1">{sh.reflectionQuestion}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 고칠 것 20가지 (Top 3 강조 + 필터) */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-base font-black text-white flex items-center gap-2">
                <Target size={16} className="text-amber-400" />
                더 편해지기 위해 고칠 것 20가지
              </h4>
              <p className="text-[11px] text-white/55 mt-0.5">
                {manual.improvement20.weeklyTop3Reason}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-[11px] text-white"
              >
                {CATEGORY_FILTERS.map((c) => (
                  <option key={c} value={c}>
                    분야: {c}
                  </option>
                ))}
              </select>
              <select
                value={fixFilter}
                onChange={(e) => setFixFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-[11px] text-white"
              >
                {FIX_TYPE_FILTERS.map((f) => (
                  <option key={f} value={f}>
                    방법: {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sortedItems.map((item) => {
              const isTop3 = top3Set.has(item.id);
              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border space-y-2 text-xs ${
                    isTop3
                      ? "bg-amber-500/10 border-amber-400/50"
                      : "bg-black/25 border-white/10"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <strong className="text-white font-black flex items-center gap-1.5">
                      {isTop3 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#031C13] text-[10px] font-black">
                          이번 주 TOP 3
                        </span>
                      )}
                      {item.title}
                    </strong>
                    <div className="flex gap-1">
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] text-white/75">
                        {item.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-[10px] text-emerald-200 font-bold">
                        {item.fixType}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-white/60">근거: {item.sourceEvidence}</p>
                  <p className="text-white/80">
                    <strong className="text-white/95">자주 나오는 장면:</strong> {item.clinicScene}
                  </p>
                  <p className="text-emerald-100/90">
                    <strong className="text-emerald-300">해결 방법:</strong> {item.fixMethod}
                  </p>
                  <p className="text-amber-200 bg-black/30 px-2.5 py-1.5 rounded-lg text-[11px]">
                    <strong>오늘 첫 1걸음:</strong> {item.todayFirstStep}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ④ 3년·5년 3갈래 미래 지도 */}
      <section className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-5">
        <div>
          <span className="text-[11px] font-black text-sky-300">
            4장 · 앞으로 3년 · 5년 미래 지도
          </span>
          <h3 className="text-lg font-black text-white mt-0.5">
            세 갈래 미래 기대값과 먼저 보아야 할 신호 3가지
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
          <div className="p-4 rounded-2xl bg-black/25 border border-white/10">
            <FutureTrajectoryChart
              year3={manual.futureProjection.year3}
              year5={manual.futureProjection.year5}
            />
          </div>
          <div className="space-y-3 text-xs">
            {[
              { title: "3년 뒤 기대값", data: manual.futureProjection.year3 },
              { title: "5년 뒤 기대값", data: manual.futureProjection.year5 },
            ].map((h) => (
              <div
                key={h.title}
                className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-white font-black">{h.title}</strong>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-black">
                    {h.data.expectedValue}점
                  </span>
                </div>
                <p className="text-[11px] text-white/55 font-mono">{h.data.formulaText}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {h.data.branches.map((b) => (
                    <div
                      key={b.label}
                      className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <strong className="text-white">{b.label}</strong>
                        <span className="text-amber-200">{b.probability}%</span>
                      </div>
                      <p className="text-[10.5px] text-white/65 leading-snug">{b.clinicPicture}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 미래가 바뀔 신호 3개 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {manual.futureProjection.trajectorySignals.map((sg, i) => (
            <div
              key={i}
              className="p-4 rounded-2xl bg-black/25 border border-white/10 space-y-1.5 text-xs"
            >
              <strong className="text-amber-300 block">신호 {i + 1}. {sg.signal}</strong>
              <p className="text-emerald-200/90">좋아지는 방향: {sg.goodDirection}</p>
              <p className="text-rose-200/85">위험해지는 방향: {sg.dangerDirection}</p>
              <p className="text-[11px] text-white/55 pt-1">현재 상태: {sg.currentStatus}</p>
            </div>
          ))}
        </div>

        {/* 원장님이 직접 결정할 5가지 · 이 분석이 틀릴 수 있는 3가지 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 space-y-2">
            <h4 className="font-black text-emerald-300">원장님이 직접 고르실 5가지 질문</h4>
            <ol className="list-decimal pl-5 space-y-1.5 text-white/85">
              {manual.futureProjection.decisionsForDirector.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
            <h4 className="font-black text-white/90">이 분석이 틀릴 수 있는 3가지 경우 (솔직한 한계)</h4>
            <ul className="list-disc pl-5 space-y-1.5 text-white/75">
              {manual.futureProjection.whenAnalysisMayBeWrong.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 직원 공유용 1장 협업 카드 모달 */}
      {showStaffCardModal && (
        <div
          className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowStaffCardModal(false)}
        >
          <div
            className="max-w-xl w-full max-h-[86vh] overflow-y-auto bg-[#06261b] border border-emerald-400/35 rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[10.5px] font-black">
                  <ShieldCheck size={12} /> 민감정보 0% · 안심 공개판
                </span>
                <h3 className="text-lg font-black text-white mt-1">
                  우리 원장님과 일 잘하는 1장 카드 ({manual.editionNumber}판)
                </h3>
                <p className="text-[11px] text-white/55 mt-0.5">
                  매출, 환자 수, 개인 고민, 이메일, 방어 습관 점수는 단 한 글자도 들어가지 않아요.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStaffCardModal(false)}
                className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-black/35 border border-white/10 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-base font-black text-amber-300">
                  {manual.staffCollabCard.directorDisplayTitle}
                </strong>
                <div className="flex flex-wrap gap-1">
                  {manual.staffCollabCard.top5StrengthBadges.map((b) => (
                    <span
                      key={b}
                      className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10.5px] font-bold"
                    >
                      #{b}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <h4 className="font-black text-white">한눈에 보는 일하는 스타일</h4>
                <ul className="list-disc pl-4 space-y-1 text-white/80">
                  {manual.staffCollabCard.styleSummary3Lines.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/20 space-y-1">
                  <strong className="text-emerald-300 block">이렇게 보고하면 제일 좋아요</strong>
                  <ol className="list-decimal pl-4 space-y-1 text-white/80">
                    {manual.staffCollabCard.bestReportingTop3.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/20 space-y-1">
                  <strong className="text-rose-300 block">이건 피하면 서로 편해요</strong>
                  <ol className="list-decimal pl-4 space-y-1 text-white/80">
                    {manual.staffCollabCard.avoidCommTop3.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-black text-white">역할 나누기 약속</h4>
                {manual.staffCollabCard.roleBoundary.map((r, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04]"
                  >
                    <strong className="text-amber-200">{r.area}</strong>
                    <span className="text-white/75">
                      원장님: {r.directorFocus} · 직원: {r.staffLead}
                    </span>
                  </div>
                ))}
              </div>

              <p className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-100 flex items-center gap-2">
                <HeartHandshake size={15} className="text-amber-300 flex-shrink-0" />
                <span>
                  <strong>고마움을 크게 느끼는 순간:</strong>{" "}
                  {manual.staffCollabCard.favoriteAppreciationStyle}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyStaffCardText}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCard ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copiedCard ? "복사 완료" : "단톡방용 문구 복사"}
              </button>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => handleDownloadHtml("staff_card")}
                className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#031C13] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileDown size={14} />
                {downloading === "staff_card" ? "만드는 중..." : "HTML 파일로 저장"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 매달 3문항 빠른 재점검 & 다음 판 진화 모달 */}
      {showEvolveModal && (
        <div
          className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isEvolving && setShowEvolveModal(false)}
        >
          <form
            onSubmit={handleRunEvolution}
            className="max-w-xl w-full max-h-[86vh] overflow-y-auto bg-[#06261b] border border-amber-400/35 rounded-3xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10.5px] font-black">
                  <Sparkles size={12} /> 매달 3문항 빠른 성장 점검
                </span>
                <h3 className="text-lg font-black text-white mt-1">
                  {manual.editionNumber + 1}판 나 설명서로 한 단계 올리기
                </h3>
                <p className="text-[11px] text-white/60 mt-0.5">
                  짧게 한 줄씩만 적어 주시면, 이전 판({manual.editionNumber}판)과 비교해 달라진 점과
                  다음 30일 목표를 자동으로 정리해 드려요.
                </p>
              </div>
              <button
                type="button"
                disabled={isEvolving}
                onClick={() => setShowEvolveModal(false)}
                className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {loadingQuestions ? (
              <div className="py-10 text-center text-xs text-white/60">
                이전 판과 한의원 기록을 보고 질문을 고르고 있어요...
              </div>
            ) : (
              <div className="space-y-4">
                {monthlyQuestions.map((q, idx) => (
                  <div key={q.id} className="space-y-1.5">
                    <label className="block text-xs font-bold text-white">
                      {idx + 1}. {q.question}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={800}
                      placeholder={q.placeholder}
                      value={monthlyAnswers[q.id] || ""}
                      onChange={(e) =>
                        setMonthlyAnswers((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      className="w-full p-3 rounded-xl bg-black/40 border border-white/15 focus:border-amber-400/60 focus:outline-none text-xs text-white placeholder:text-white/30 select-text"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isEvolving}
                onClick={() => setShowEvolveModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={isEvolving || loadingQuestions}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-[#031C13] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isEvolving ? "animate-spin" : ""} />
                {isEvolving
                  ? `${manual.editionNumber + 1}판 만드는 중...`
                  : `${manual.editionNumber + 1}판 만들고 비교표 보기`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
