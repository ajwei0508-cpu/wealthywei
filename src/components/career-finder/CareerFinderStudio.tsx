"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  Compass,
  Sparkles,
  Lock,
  ShieldCheck,
  History,
  Download,
  FileText,
  Printer,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Send,
  Trash2,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Users,
  Map as MapIcon,
  Brain,
  Sliders,
} from "lucide-react";
import toast from "react-hot-toast";
import { TraitRadarChart, TraitComparisonBars } from "./CareerRadarCharts";
import DirectorManualTab from "./DirectorManualTab";

const CLAIM_TYPE_LABELS: Record<string, string> = {
  argument: "추천 의견",
  rebuttal: "현실 주의점",
  defense: "해결 방법",
  synthesis: "정리 의견",
};

type TabId = "verdict" | "clinic" | "manual" | "brain" | "roundtable" | "roadmap";

const TAB_DEFS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: "verdict", label: "종합 추천 & 직업군", icon: Compass },
  { id: "clinic", label: "한의원 맞춤 운영법", icon: Building2 },
  { id: "manual", label: "나 설명서 & 진화", icon: FileText },
  { id: "brain", label: "살아 있는 AI 두뇌", icon: Brain },
  { id: "roundtable", label: "9명 전문가 의견", icon: Users },
  { id: "roadmap", label: "피할 환경 & 실천 계획", icon: MapIcon },
];

const STEP_LABELS = [
  "일하는 스타일",
  "상황별 선택",
  "힘 · 피로 포인트",
  "중요한 가치",
  "내 이야기 & 분석",
];

function createDefaultProfile() {
  return {
    traits: {
      analyticalDepth: 50,
      extraversion: 50,
      structurePreference: 50,
      executionVsPersuasion: 50,
      riskTolerance: 50,
      empathyVsObjectivity: 50,
      convergentVsDivergent: 50,
      craftDepthVsBreadth: 50,
    } as Record<string, number>,
    situationalChoices: {
      sj_ambiguous_project: "A",
      sj_team_conflict: "B",
      sj_crisis_deadline: "A",
      sj_career_offer: "D",
      sj_routine_vs_pivot: "A",
      sj_ai_disruption: "A",
    } as Record<string, string>,
    energy: {
      recharge: ["deep_solo_flow", "building_tangible"],
      drain: ["meaningless_meetings", "constant_interruptions"],
    },
    tradeoffs: {
      compVsAutonomy: 50,
      depthVsInfluence: 50,
      stabilityVsUpside: 50,
      meaningVsMarket: 50,
      soloOwnershipVsTeamScale: 50,
    } as Record<string, number>,
    narrative: {
      flowExperience: "",
      avoidanceWork: "",
      lifeConstraints: "",
    } as Record<string, string>,
    clinicContext: {
      currentRole: "",
      clinicFocus: "",
      clinicPainPoint: "",
    } as Record<string, string>,
    knowMeMaterials: {
      personalNotes: "",
      externalTests: {
        mbti: "",
        gallupTop5: "",
        other: "",
      },
      interviewAnswers: [] as Array<{ question: string; answer: string; category?: string }>,
    },
  };
}

function mergeProfile(raw: any) {
  const def = createDefaultProfile();
  if (!raw || typeof raw !== "object") return def;
  const rawKm = raw.knowMeMaterials || {};
  return {
    traits: { ...def.traits, ...(raw.traits || {}) },
    situationalChoices: { ...def.situationalChoices, ...(raw.situationalChoices || {}) },
    energy: {
      recharge: Array.isArray(raw.energy?.recharge) ? [...raw.energy.recharge] : def.energy.recharge,
      drain: Array.isArray(raw.energy?.drain) ? [...raw.energy.drain] : def.energy.drain,
    },
    tradeoffs: { ...def.tradeoffs, ...(raw.tradeoffs || {}) },
    narrative: { ...def.narrative, ...(raw.narrative || {}) },
    clinicContext: { ...def.clinicContext, ...(raw.clinicContext || {}) },
    knowMeMaterials: {
      personalNotes: typeof rawKm.personalNotes === "string" ? rawKm.personalNotes : "",
      externalTests: {
        mbti: typeof rawKm.externalTests?.mbti === "string" ? rawKm.externalTests.mbti : "",
        gallupTop5: typeof rawKm.externalTests?.gallupTop5 === "string" ? rawKm.externalTests.gallupTop5 : "",
        other: typeof rawKm.externalTests?.other === "string" ? rawKm.externalTests.other : "",
      },
      interviewAnswers: Array.isArray(rawKm.interviewAnswers)
        ? rawKm.interviewAnswers.filter((x: any) => x && typeof x.answer === "string")
        : [],
    },
  };
}

function buildInitialBrainMemory(profile: any, report: any): string[] {
  const mem: string[] = [];
  const arch = report?.chairVerdict?.personalitySummary?.archetypeTitle;
  const topCluster = report?.chairVerdict?.careerClusters?.[0]?.clusterName;
  const clinicArch = report?.chairVerdict?.clinicStrategy?.directorArchetype;
  if (arch) mem.push(`나의 일하는 유형: ${arch}`);
  if (topCluster) mem.push(`1순위 직업군: ${topCluster}`);
  if (clinicArch) mem.push(`한의원 운영 스타일: ${clinicArch}`);
  if (profile?.clinicContext?.currentRole) mem.push(`지금 하는 일: ${profile.clinicContext.currentRole}`);
  if (profile?.clinicContext?.clinicFocus) mem.push(`주력 분야: ${profile.clinicContext.clinicFocus}`);
  if (profile?.clinicContext?.clinicPainPoint) mem.push(`요즘 고민: ${profile.clinicContext.clinicPainPoint}`);
  return mem;
}

export default function CareerFinderStudio() {
  const { data: session } = useSession();
  const loggedInEmail = session?.user?.email?.toLowerCase().trim() || "";

  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [schema, setSchema] = useState<any>(null);
  const [directorInfo, setDirectorInfo] = useState<{
    ownerEmail: string;
    directorName: string;
    clinicName: string;
  }>({ ownerEmail: "", directorName: "원장님", clinicName: "" });

  const [serverAiReady, setServerAiReady] = useState<{
    provider: string | null;
    gemini: boolean;
  }>({ provider: null, gemini: false });
  const [enginePreference, setEnginePreference] = useState<"auto" | "local">("auto");

  const [mainView, setMainView] = useState<"wizard" | "loading" | "results">("wizard");
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [profile, setProfile] = useState(createDefaultProfile);
  const [draftSavedTime, setDraftSavedTime] = useState<string>("");
  const [wizardErrors, setWizardErrors] = useState<string[]>([]);

  const [report, setReport] = useState<any>(null);
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("verdict");

  // Roundtable filters
  const [roundFilter, setRoundFilter] = useState<string>("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");

  // Living Brain Mentor state
  const [brainMessages, setBrainMessages] = useState<any[]>([]);
  const [brainMemory, setBrainMemory] = useState<string[]>([]);
  const [activeBrainMode, setActiveBrainMode] = useState<boolean>(true);
  const [brainInput, setBrainInput] = useState<string>("");
  const [isBrainThinking, setIsBrainThinking] = useState<boolean>(false);

  // History modal
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [clearConfirmPending, setClearConfirmPending] = useState<boolean>(false);

  // Step 5 Deep Materials & Follow-up Interview state
  const [interviewLoaded, setInterviewLoaded] = useState<boolean>(false);
  const [materialsChecklist, setMaterialsChecklist] = useState<
    Array<{ label: string; ready: boolean; detail: string }>
  >([]);
  const [currentFollowUp, setCurrentFollowUp] = useState<{
    stepNumber: number;
    totalTarget: number;
    category: string;
    question: string;
    exampleAnswer: string;
    readyToAnalyze: boolean;
  } | null>(null);
  const [followUpDraft, setFollowUpDraft] = useState<string>("");
  const [loadingFollowUp, setLoadingFollowUp] = useState<boolean>(false);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Debounced server-only private draft save (NEVER touches shared localStorage)
  const schedulePrivateDraftSave = useCallback(
    (nextProfile: any, nextStep: number) => {
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      draftTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch("/api/career-finder/storage/draft", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              currentStep: nextStep,
              profile: nextProfile,
              savedAt: new Date().toISOString(),
            }),
          });
          if (res.ok) {
            setDraftSavedTime(
              new Date().toLocaleTimeString("ko-KR", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })
            );
          }
        } catch {
          // non-fatal
        }
      }, 600);
    },
    []
  );

  // Initial load scoped strictly to the logged-in director's server session
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      setIsInitializing(true);
      setInitError(null);
      // Reset in-memory state cleanly on login account switch
      setReport(null);
      setCurrentReportId(null);
      setHistoryItems([]);
      setBrainMessages([]);
      setBrainMemory([]);
      setMainView("wizard");
      setCurrentStep(1);

      try {
        const [schemaRes, provRes, histRes, draftRes] = await Promise.all([
          fetch("/api/career-finder/schema"),
          fetch("/api/career-finder/providers"),
          fetch("/api/career-finder/storage/history"),
          fetch("/api/career-finder/storage/draft"),
        ]);

        if (!schemaRes.ok) {
          const errData = await schemaRes.json().catch(() => null);
          throw new Error(
            errData?.error?.message || "직업 찾기 화면을 불러올 권한이 없거나 오류가 생겼어요."
          );
        }

        const schemaData = await schemaRes.json();
        const provData = provRes.ok ? await provRes.json() : null;
        const histData = histRes.ok ? await histRes.json() : null;
        const draftData = draftRes.ok ? await draftRes.json() : null;

        if (cancelled) return;

        setSchema(schemaData);
        const dp = schemaData.directorProfile || {
          ownerEmail: loggedInEmail,
          directorName: "원장님",
          clinicName: "",
        };
        setDirectorInfo(dp);

        if (provData) {
          setServerAiReady({
            provider: provData.defaultServerProvider || null,
            gemini: Boolean(provData.serverConfigured?.gemini),
          });
        }

        if (Array.isArray(histData?.items)) {
          setHistoryItems(histData.items);
        }

        if (draftData?.draft?.profile) {
          const merged = mergeProfile(draftData.draft.profile);
          if (!merged.clinicContext.currentRole && dp.clinicName) {
            merged.clinicContext.currentRole = `${dp.clinicName} 원장`;
          }
          setProfile(merged);
        } else {
          const fresh = createDefaultProfile();
          if (dp.clinicName) {
            fresh.clinicContext.currentRole = `${dp.clinicName} 원장`;
          }
          setProfile(fresh);
        }
      } catch (err: any) {
        if (!cancelled) {
          setInitError(err?.message || "데이터를 불러오는 중 문제가 생겼어요.");
        }
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    }

    if (loggedInEmail) {
      bootstrap();
    }
    return () => {
      cancelled = true;
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [loggedInEmail]);

  const updateProfileAndSave = (updater: (prev: ReturnType<typeof createDefaultProfile>) => ReturnType<typeof createDefaultProfile>, stepOverride?: number) => {
    setProfile((prev) => {
      const next = updater(prev);
      schedulePrivateDraftSave(next, stepOverride ?? currentStep);
      return next;
    });
  };

  const validateStep = (step: number): string[] => {
    const errs: string[] = [];
    if (step === 2 && schema?.situationalScenarios) {
      for (const sc of schema.situationalScenarios) {
        if (!["A", "B", "C", "D"].includes(profile.situationalChoices[sc.key])) {
          errs.push(`'${sc.title}' 문항에서 선택지를 골라 주세요.`);
        }
      }
    }
    if (step === 3) {
      if (profile.energy.recharge.length < 1) {
        errs.push("힘이 나는 순간을 최소 1개 이상 골라 주세요.");
      }
      if (profile.energy.drain.length < 1) {
        errs.push("금방 지치는 순간을 최소 1개 이상 골라 주세요.");
      }
    }
    if (step === 5) {
      const flowLen = (profile.narrative.flowExperience || "").trim().length;
      const avoidLen = (profile.narrative.avoidanceWork || "").trim().length;
      if (flowLen < 5 && avoidLen < 5) {
        errs.push("'즐거웠던 경험' 또는 '피하고 싶은 일' 중 하나 이상을 5글자 넘게 적어 주세요.");
      }
    }
    return errs;
  };

  const handleGoStep = (targetStep: number) => {
    if (targetStep > currentStep) {
      const errs = validateStep(currentStep);
      if (errs.length > 0) {
        setWizardErrors(errs);
        return;
      }
    }
    setWizardErrors([]);
    const clamped = Math.max(1, Math.min(5, targetStep));
    setCurrentStep(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleApplyPreset = (preset: any) => {
    const next = mergeProfile(preset.profile);
    if (!next.clinicContext.currentRole && directorInfo.clinicName) {
      next.clinicContext.currentRole = `${directorInfo.clinicName} 원장`;
    }
    setProfile(next);
    setWizardErrors([]);
    schedulePrivateDraftSave(next, 5);
    toast.success(`'${preset.label}' 예시로 1~5단계가 채워졌어요!`);
  };

  const handleResetDraft = () => {
    const fresh = createDefaultProfile();
    if (directorInfo.clinicName) {
      fresh.clinicContext.currentRole = `${directorInfo.clinicName} 원장`;
    }
    setProfile(fresh);
    setWizardErrors([]);
    setCurrentStep(1);
    schedulePrivateDraftSave(fresh, 1);
    toast.success("답변을 처음 상태로 비웠어요.");
  };

  const refreshPrivateHistory = async () => {
    try {
      const res = await fetch("/api/career-finder/storage/history");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.items)) setHistoryItems(data.items);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (mainView !== "wizard" || currentStep !== 5 || interviewLoaded || !loggedInEmail) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/career-finder/interview");
        const data = await res.json().catch(() => null);
        if (!cancelled && res.ok && data?.ok) {
          setMaterialsChecklist(Array.isArray(data.materialsChecklist) ? data.materialsChecklist : []);
          if (data.firstFollowUpQuestion) {
            setCurrentFollowUp(data.firstFollowUpQuestion);
          }
          setInterviewLoaded(true);
        }
      } catch {
        // non-fatal
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mainView, currentStep, interviewLoaded, loggedInEmail]);

  const handleSubmitFollowUpAnswer = async () => {
    const answerText = followUpDraft.trim();
    if (!answerText || !currentFollowUp || loadingFollowUp) return;
    const nextAnswers = [
      ...(profile.knowMeMaterials?.interviewAnswers || []),
      {
        question: currentFollowUp.question,
        answer: answerText,
        category: currentFollowUp.category,
      },
    ].slice(-20);

    const nextProfile = {
      ...profile,
      knowMeMaterials: {
        ...profile.knowMeMaterials,
        interviewAnswers: nextAnswers,
      },
    };
    setProfile(nextProfile);
    schedulePrivateDraftSave(nextProfile, 5);
    setFollowUpDraft("");
    setLoadingFollowUp(true);
    try {
      const res = await fetch("/api/career-finder/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "followup",
          profile: nextProfile,
          interviewAnswers: nextAnswers,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.nextQuestion) {
        setCurrentFollowUp(data.nextQuestion);
      }
    } catch {
      toast.error("다음 질문을 불러오지 못했어요. 지금 답변은 안전하게 저장됐어요.");
    } finally {
      setLoadingFollowUp(false);
    }
  };

  const handleReportEvolved = (payload: {
    report: any;
    profile: any;
    savedReportId: string | null;
    items?: any[];
  }) => {
    setReport(payload.report);
    if (payload.profile) setProfile(mergeProfile(payload.profile));
    if (payload.savedReportId) setCurrentReportId(payload.savedReportId);
    if (Array.isArray(payload.items)) {
      setHistoryItems(payload.items);
    } else {
      refreshPrivateHistory();
    }
    setBrainMemory(buildInitialBrainMemory(payload.profile || profile, payload.report));
    setActiveTab("manual");
    setMainView("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAskBrainFromManual = (prompt: string) => {
    setActiveTab("brain");
    setBrainInput(prompt);
    setTimeout(() => {
      sendBrainMessage(prompt);
    }, 80);
  };

  const handleSubmitAnalysis = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    for (const s of [2, 3, 5]) {
      const errs = validateStep(s);
      if (errs.length > 0) {
        setCurrentStep(s);
        setWizardErrors(errs);
        return;
      }
    }
    setWizardErrors([]);
    setMainView("loading");

    const normalizedProfile = {
      traits: { ...profile.traits },
      situationalChoices: { ...profile.situationalChoices },
      energy: {
        recharge: [...profile.energy.recharge],
        drain: [...profile.energy.drain],
      },
      tradeoffs: { ...profile.tradeoffs },
      narrative: {
        flowExperience: (profile.narrative.flowExperience || "").trim(),
        avoidanceWork: (profile.narrative.avoidanceWork || "").trim(),
        lifeConstraints: (profile.narrative.lifeConstraints || "").trim(),
      },
      clinicContext: {
        currentRole: (profile.clinicContext.currentRole || "").trim(),
        clinicFocus: (profile.clinicContext.clinicFocus || "").trim(),
        clinicPainPoint: (profile.clinicContext.clinicPainPoint || "").trim(),
      },
      knowMeMaterials: {
        personalNotes: (profile.knowMeMaterials?.personalNotes || "").trim(),
        externalTests: {
          mbti: (profile.knowMeMaterials?.externalTests?.mbti || "").trim(),
          gallupTop5: (profile.knowMeMaterials?.externalTests?.gallupTop5 || "").trim(),
          other: (profile.knowMeMaterials?.externalTests?.other || "").trim(),
        },
        interviewAnswers: Array.isArray(profile.knowMeMaterials?.interviewAnswers)
          ? profile.knowMeMaterials.interviewAnswers
          : [],
      },
    };

    try {
      const res = await fetch("/api/career-finder/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: normalizedProfile,
          aiConfig: {
            mode: enginePreference,
            provider: serverAiReady.provider || "gemini",
            fallbackOnError: true,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) {
        throw new Error(data?.error?.message || "분석 중 문제가 생겼어요.");
      }

      const savedId = res.headers.get("X-Saved-Report-Id");
      setReport(data);
      setCurrentReportId(savedId);
      setBrainMessages([]);
      setBrainMemory(buildInitialBrainMemory(normalizedProfile, data));
      setActiveTab("verdict");
      setMainView("results");
      await refreshPrivateHistory();
      toast.success("맞춤 분석이 완료되어 원장님 개인 보관함에 안전하게 저장됐어요!");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setMainView("wizard");
      toast.error(err?.message || "분석에 실패했어요. 적어주신 답변은 그대로 안전해요.");
    }
  };

  const openSavedEntry = (entry: any) => {
    if (!entry?.report) return;
    if (entry.profile) {
      setProfile(mergeProfile(entry.profile));
    }
    setReport(entry.report);
    setCurrentReportId(entry.id || null);
    setBrainMessages(Array.isArray(entry.brainMessages) ? entry.brainMessages : []);
    setBrainMemory(
      Array.isArray(entry.brainMemory) && entry.brainMemory.length > 0
        ? entry.brainMemory
        : buildInitialBrainMemory(entry.profile || profile, entry.report)
    );
    setActiveTab("verdict");
    setMainView("results");
    setShowHistoryModal(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const persistBrainTurn = async (
    targetReportId: string | null,
    nextMessages: any[],
    nextMemory: string[]
  ) => {
    if (!targetReportId) return;
    try {
      await fetch(`/api/career-finder/storage/history/${encodeURIComponent(targetReportId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brainMessages: nextMessages,
          brainMemory: nextMemory,
        }),
      });
      setHistoryItems((prev) =>
        prev.map((item) =>
          item.id === targetReportId
            ? { ...item, brainMessages: nextMessages, brainMemory: nextMemory }
            : item
        )
      );
    } catch {
      // non-fatal
    }
  };

  const sendBrainMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isBrainThinking || !report) return;

    const optimisticMessages = [...brainMessages, { role: "user", content: text }];
    setBrainMessages(optimisticMessages);
    setBrainInput("");
    setIsBrainThinking(true);

    const apiMessages = optimisticMessages
      .map((m) =>
        m.role === "user"
          ? { role: "user", content: m.content }
          : {
              role: "assistant",
              content: [m.reply?.humanResponse, m.reply?.chairAdvice]
                .filter(Boolean)
                .join(" ")
                .slice(0, 1500),
            }
      )
      .slice(-12);

    try {
      const res = await fetch("/api/career-finder/brain/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          report,
          messages: apiMessages,
          clinicContext: profile.clinicContext,
          brainMemory,
          focusedContext: null,
          activeBrainMode,
          aiConfig: {
            mode: enginePreference,
            provider: serverAiReady.provider || "gemini",
            fallbackOnError: true,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) {
        throw new Error(data?.error?.message || "살아 있는 AI 두뇌 응답 중 오류가 생겼어요.");
      }

      const finalMessages = [
        ...optimisticMessages,
        { role: "assistant", meta: data.meta, reply: data.reply },
      ];
      const detected = Array.isArray(data.reply?.detectedInsights) ? data.reply.detectedInsights : [];
      const nextMemory = [...brainMemory];
      for (const ins of detected) {
        if (ins && !nextMemory.includes(ins)) nextMemory.push(ins);
      }
      const trimmedMemory = nextMemory.slice(-12);

      setBrainMessages(finalMessages);
      setBrainMemory(trimmedMemory);
      await persistBrainTurn(currentReportId, finalMessages, trimmedMemory);
      setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    } catch (err: any) {
      setBrainMessages(brainMessages);
      toast.error(err?.message || "살아 있는 AI 두뇌와 연결이 잠시 끊어졌어요.");
    } finally {
      setIsBrainThinking(false);
    }
  };

  const handleExportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify({ profile, report }, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `barun-career-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("백업 파일(JSON)을 저장했어요.");
  };

  const handleExportMarkdown = async () => {
    if (!report) return;
    try {
      const res = await fetch("/api/career-finder/export/markdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report }),
      });
      if (!res.ok) throw new Error("문서 저장에 실패했어요.");
      const mdText = await res.text();
      const blob = new Blob([mdText], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `barun-career-report-${new Date().toISOString().slice(0, 10)}.md`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("문서 파일(Markdown)을 저장했어요.");
    } catch (err: any) {
      toast.error(err?.message || "문서 저장 중 오류가 생겼어요.");
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const reportObj = parsed?.report?.chairVerdict
        ? parsed.report
        : parsed?.chairVerdict
          ? parsed
          : null;
      if (!reportObj) {
        throw new Error("올바른 직업 찾기 리포트 JSON 파일이 아니에요.");
      }
      const profileObj = parsed?.profile || profile;
      const res = await fetch("/api/career-finder/storage/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry: {
            profile: profileObj,
            report: reportObj,
            savedAt: reportObj?.meta?.analyzedAt || new Date().toISOString(),
          },
        }),
      });
      if (!res.ok) throw new Error("개인 보관함에 복원하지 못했어요.");
      const data = await res.json();
      if (Array.isArray(data?.items)) {
        setHistoryItems(data.items);
        if (data.items[0]) openSavedEntry(data.items[0]);
      }
      toast.success("백업 리포트를 원장님 개인 보관함에 안전하게 복원했어요!");
    } catch (err: any) {
      toast.error(err?.message || "파일을 읽지 못했어요.");
    } finally {
      e.target.value = "";
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      const res = await fetch(`/api/career-finder/storage/history/${encodeURIComponent(entryId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.items)) setHistoryItems(data.items);
        toast.success("선택한 기록을 삭제했어요.");
      }
    } catch {
      toast.error("기록 삭제 중 오류가 생겼어요.");
    }
  };

  const handleClearAllHistory = async () => {
    if (!clearConfirmPending) {
      setClearConfirmPending(true);
      setTimeout(() => setClearConfirmPending(false), 4500);
      return;
    }
    setClearConfirmPending(false);
    try {
      const res = await fetch("/api/career-finder/storage/history", { method: "DELETE" });
      if (res.ok) {
        setHistoryItems([]);
        toast.success("내 개인 보관함 기록을 모두 비웠어요.");
      }
    } catch {
      toast.error("전체 삭제 중 오류가 생겼어요.");
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-amber-400/20 border-t-amber-400 animate-spin mx-auto" />
          <p className="text-white/70 text-sm font-medium">
            원장님 전용 개인 보관함을 안전하게 불러오고 있어요...
          </p>
        </div>
      </div>
    );
  }

  if (initError || !schema) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="max-w-md w-full bg-white/[0.04] border border-white/10 rounded-3xl p-8 text-center space-y-4">
          <Lock className="mx-auto text-amber-400" size={36} />
          <h2 className="text-xl font-black text-white">접근을 확인해 주세요</h2>
          <p className="text-sm text-white/60 leading-relaxed">
            {initError || "승인된 원장님 본인 계정으로 로그인하시면 바로 이용하실 수 있어요."}
          </p>
        </div>
      </div>
    );
  }

  const verdict = report?.chairVerdict || null;
  const summary = verdict?.personalitySummary || null;
  const clinicStrategy = verdict?.clinicStrategy || null;
  const proactive = verdict?.proactiveBriefing || null;
  const weights = verdict?.weights || {
    fit: 0.35,
    profitability: 0.25,
    sustainability: 0.25,
    riskResilience: 0.15,
  };

  const filteredDebate = (report?.debateRounds || []).filter((entry: any) => {
    if (roundFilter !== "all" && String(entry.round) !== roundFilter) return false;
    if (agentFilter !== "all" && entry.speakerId !== agentFilter) return false;
    return true;
  });

  return (
    <div className="min-h-screen text-white pb-12 print:pb-6">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* 상단 원장님 개인 보안 보관함 배너 */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 text-xs">
          <div className="flex items-center gap-2.5 text-emerald-200">
            <ShieldCheck size={16} className="text-emerald-400 flex-shrink-0" />
            <span>
              <strong className="text-white">{directorInfo.directorName}님 전용 개인 보관함</strong>{" "}
              <span className="text-emerald-300/80">({directorInfo.ownerEmail})</span> · 작성 내용과
              분석 결과, AI 대화는 오직 본인 계정에만 암호화 저장되며 다른 원장님·직원과 절대 공유되지 않아요.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setEnginePreference((prev) => (prev === "auto" ? "local" : "auto"))
              }
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-[11px] font-bold text-amber-300 transition flex items-center gap-1.5 cursor-pointer"
              title="실시간 AI와 기본 무료 분석 사이를 전환할 수 있어요"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  enginePreference === "auto" && serverAiReady.gemini
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                    : "bg-amber-400"
                }`}
              />
              {enginePreference === "auto" && serverAiReady.gemini
                ? "실시간 AI 연결 (Gemini 자동)"
                : "기본 무료 맞춤 분석"}
            </button>
          </div>
        </div>

        {/* 히어로 헤더 & 상단 액션 */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-white/10">
          <div className="space-y-2">
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-400">
              BARUN AZIT · 나만의 맞춤 직업 &amp; 한의원 운영 도우미
            </p>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              내 성격에 딱 맞는 직업과 한의원 운영법 찾기
            </h1>
            <p className="text-sm text-white/65 max-w-2xl leading-relaxed">
              간단한 5단계 질문에 편하게 답해 주시면, 9명의 전문가가 원장님께 잘 어울리는 직업군과 덜 지치는
              한의원 운영법을 쉽고 친절하게 정리해 드려요.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setMainView("wizard")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mainView === "wizard"
                  ? "bg-amber-400 text-[#031C13]"
                  : "bg-white/5 text-white/70 hover:bg-white/10 border border-white/10"
              }`}
            >
              1. 5단계 질문
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => {
                if (!report) return;
                if (activeTab === "brain") setActiveTab("verdict");
                setMainView("results");
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                !report
                  ? "bg-white/5 text-white/25 cursor-not-allowed border border-white/5"
                  : mainView === "results" && activeTab !== "brain"
                    ? "bg-amber-400 text-[#031C13] cursor-pointer"
                    : "bg-white/5 text-white/70 hover:bg-white/10 border border-white/10 cursor-pointer"
              }`}
            >
              2. 맞춤 추천 결과
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => {
                if (!report) return;
                setMainView("results");
                setActiveTab("brain");
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition ${
                !report
                  ? "bg-white/5 text-white/25 cursor-not-allowed border border-white/5"
                  : mainView === "results" && activeTab === "brain"
                    ? "bg-emerald-400 text-[#031C13] shadow-lg shadow-emerald-500/25 cursor-pointer"
                    : "bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border border-emerald-400/40 cursor-pointer"
              }`}
            >
              <Brain size={14} />
              3. 살아 있는 AI 두뇌
            </button>
            {historyItems.length > 0 && !report && (
              <button
                type="button"
                onClick={() => openSavedEntry(historyItems[0])}
                className="px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/30 transition cursor-pointer"
              >
                최근 분석 바로 보기 ({historyItems[0].topCareerTitle})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                refreshPrivateHistory();
                setShowHistoryModal(true);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-white flex items-center gap-1.5 transition cursor-pointer"
            >
              <History size={14} className="text-amber-400" />
              지난 기록
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black">
                {historyItems.length}
              </span>
            </button>
            {report && (
              <>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 flex items-center gap-1 transition cursor-pointer"
                >
                  <Download size={13} />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 flex items-center gap-1 transition cursor-pointer"
                >
                  <FileText size={13} />
                  문서(MD)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 flex items-center gap-1 transition cursor-pointer"
                >
                  <Printer size={13} />
                  인쇄
                </button>
              </>
            )}
          </div>
        </header>

        {/* ===================== VIEW 1: 5단계 질문 위저드 ===================== */}
        {mainView === "wizard" && (
          <section className="bg-white/[0.03] border border-white/10 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <Sliders size={18} className="text-amber-400" />
                  나를 알아보는 5단계 질문
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-emerald-300/80 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                  {draftSavedTime
                    ? `개인 보관함 자동 저장됨 (${draftSavedTime})`
                    : "원장님 개인 보관함 자동 저장 켜짐"}
                </span>
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="text-xs text-white/50 hover:text-white flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-white/5 transition cursor-pointer"
                >
                  <RotateCcw size={13} />
                  처음부터 다시 적기
                </button>
              </div>
            </div>

            {/* 5단계 스텝 바 */}
            <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STEP_LABELS.map((lbl, idx) => {
                const sNum = idx + 1;
                const active = currentStep === sNum;
                const done = currentStep > sNum;
                return (
                  <li key={lbl}>
                    <button
                      type="button"
                      onClick={() => handleGoStep(sNum)}
                      className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-bold transition cursor-pointer border ${
                        active
                          ? "bg-amber-400/15 border-amber-400/50 text-amber-300"
                          : done
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                            : "bg-white/[0.02] border-white/10 text-white/55 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black flex-shrink-0 ${
                          active
                            ? "bg-amber-400 text-[#031C13]"
                            : done
                              ? "bg-emerald-400 text-[#031C13]"
                              : "bg-white/10 text-white/60"
                        }`}
                      >
                        {sNum}
                      </span>
                      <span className="truncate">{lbl}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* 유효성 오류 알림 */}
            {wizardErrors.length > 0 && (
              <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-sm space-y-1">
                <p className="font-bold flex items-center gap-2">
                  <AlertTriangle size={16} />
                  잠깐만요, 아래 항목을 한 번 확인해 주세요
                </p>
                <ul className="list-disc pl-5 text-xs space-y-0.5">
                  {wizardErrors.map((er, i) => (
                    <li key={i}>{er}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleSubmitAnalysis} className="space-y-6">
              {/* STEP 1 */}
              {currentStep === 1 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-amber-300">
                      1단계. 평소 내 성격과 일하는 스타일
                    </h3>
                    <p className="text-sm text-white/65 mt-1">
                      왼쪽과 오른쪽 설명을 읽어보시고, 평소 내 모습에 더 가까운 쪽으로 막대를 편하게
                      움직여 주세요. 정답은 없어요!
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(schema.traits || []).map((def: any) => {
                      const val = profile.traits[def.key] ?? 50;
                      return (
                        <div
                          key={def.key}
                          className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`cf-trait-${def.key}`}
                              className="text-sm font-bold text-white"
                            >
                              {def.label}
                            </label>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-black">
                              {val}점
                            </span>
                          </div>
                          <p className="text-xs text-white/60 leading-relaxed">{def.description}</p>
                          <input
                            id={`cf-trait-${def.key}`}
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={val}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              updateProfileAndSave((p) => ({
                                ...p,
                                traits: { ...p.traits, [def.key]: nextVal },
                              }));
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                          <div className="flex items-center justify-between text-[11px] text-white/50 gap-2">
                            <span>0 · {def.lowLabel}</span>
                            <span className="text-right">100 · {def.highLabel}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2 */}
              {currentStep === 2 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-amber-300">
                      2단계. 이런 상황이 오면 나는 어떻게 할까요?
                    </h3>
                    <p className="text-sm text-white/65 mt-1">
                      교과서 같은 모범 답안보다, 실제로 이런 일을 겪었을 때 내가 가장 먼저 떠올릴 행동을
                      솔직하게 골라 주세요.
                    </p>
                  </div>
                  <div className="space-y-4">
                    {(schema.situationalScenarios || []).map((sc: any) => (
                      <fieldset
                        key={sc.key}
                        className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-3"
                      >
                        <legend className="text-sm font-extrabold text-white px-1">
                          {sc.title}
                        </legend>
                        <p className="text-xs text-white/65 leading-relaxed">{sc.prompt}</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {(["A", "B", "C", "D"] as const).map((optKey) => {
                            const opt = sc.options?.[optKey];
                            if (!opt) return null;
                            const checked = profile.situationalChoices[sc.key] === optKey;
                            return (
                              <label
                                key={optKey}
                                className={`flex items-start gap-3 p-3.5 rounded-xl border transition cursor-pointer ${
                                  checked
                                    ? "bg-amber-400/15 border-amber-400/60 text-white"
                                    : "bg-white/[0.02] border-white/10 text-white/75 hover:bg-white/5"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`cf-sj-${sc.key}`}
                                  value={optKey}
                                  checked={checked}
                                  onChange={() => {
                                    setWizardErrors([]);
                                    updateProfileAndSave((p) => ({
                                      ...p,
                                      situationalChoices: {
                                        ...p.situationalChoices,
                                        [sc.key]: optKey,
                                      },
                                    }));
                                  }}
                                  className="mt-1 accent-amber-400"
                                />
                                <span className="space-y-1">
                                  <span className="block text-xs font-bold leading-snug">
                                    {optKey}. {opt.label}
                                  </span>
                                  <span className="block text-[11px] text-white/55 leading-relaxed">
                                    {opt.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 3 */}
              {currentStep === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-amber-300">
                      3단계. 힘이 나는 순간 &amp; 금방 지치는 순간
                    </h3>
                    <p className="text-sm text-white/65 mt-1">
                      오래 즐겁게 일하려면 내 배터리가 언제 채워지고 언제 닳는지 아는 게 중요해요.
                      각각 1개 이상(2~4개 추천) 골라 주세요.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {(
                      [
                        {
                          key: "recharge" as const,
                          title: "힘이 나고 즐거워지는 순간",
                          badgeClass: "bg-emerald-500/20 text-emerald-300",
                          activeClass: "bg-emerald-500/15 border-emerald-400/60",
                          items: schema.energy?.recharge || [],
                        },
                        {
                          key: "drain" as const,
                          title: "금방 지치고 기운이 빠지는 순간",
                          badgeClass: "bg-rose-500/20 text-rose-300",
                          activeClass: "bg-rose-500/15 border-rose-400/60",
                          items: schema.energy?.drain || [],
                        },
                      ] as const
                    ).map((col) => {
                      const selectedList = profile.energy[col.key];
                      return (
                        <div
                          key={col.key}
                          className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-extrabold text-white">{col.title}</h4>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${col.badgeClass}`}
                            >
                              선택 {selectedList.length}개
                            </span>
                          </div>
                          <div className="space-y-2.5">
                            {col.items.map((item: any) => {
                              const checked = selectedList.includes(item.id);
                              return (
                                <label
                                  key={item.id}
                                  className={`flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer ${
                                    checked
                                      ? col.activeClass
                                      : "bg-white/[0.02] border-white/10 hover:bg-white/5"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      setWizardErrors([]);
                                      const nextSet = new Set(selectedList);
                                      if (e.target.checked) nextSet.add(item.id);
                                      else nextSet.delete(item.id);
                                      updateProfileAndSave((p) => ({
                                        ...p,
                                        energy: { ...p.energy, [col.key]: Array.from(nextSet) },
                                      }));
                                    }}
                                    className="mt-0.5 accent-amber-400"
                                  />
                                  <span className="space-y-0.5">
                                    <span className="block text-xs font-bold text-white">
                                      {item.label}
                                    </span>
                                    <span className="block text-[11px] text-white/55">
                                      {item.description}
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 4 */}
              {currentStep === 4 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-amber-300">
                      4단계. 둘 중 하나를 고른다면 내가 더 중요하게 여기는 것
                    </h3>
                    <p className="text-sm text-white/65 mt-1">
                      둘 다 좋지만 딱 하나에 더 무게를 실어야 한다면 어느 쪽이 마음이 편한지 가볍게
                      움직여 주세요.
                    </p>
                  </div>
                  <div className="space-y-4">
                    {(schema.tradeoffs || []).map((def: any) => {
                      const val = profile.tradeoffs[def.key] ?? 50;
                      return (
                        <div
                          key={def.key}
                          className="p-5 rounded-2xl bg-black/25 border border-white/10 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`cf-tr-${def.key}`}
                              className="text-sm font-bold text-white"
                            >
                              {def.label}
                            </label>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-black">
                              {val}점
                            </span>
                          </div>
                          <input
                            id={`cf-tr-${def.key}`}
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={val}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              updateProfileAndSave((p) => ({
                                ...p,
                                tradeoffs: { ...p.tradeoffs, [def.key]: nextVal },
                              }));
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                          <div className="flex items-center justify-between text-xs text-white/55">
                            <span>0 · {def.leftLabel}</span>
                            <span className="text-right">100 · {def.rightLabel}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 5 */}
              {currentStep === 5 && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-extrabold text-amber-300">
                      5단계. 내 이야기 들려주기 (거의 다 왔어요!)
                    </h3>
                    <p className="text-sm text-white/65 mt-1">
                      즐거웠던 경험과 꼭 피하고 싶은 분위기를 편하게 적어 주실수록 원장님께 딱 맞는
                      조언이 나와요. 먼저 구경해 보고 싶다면 아래 예시 버튼을 눌러 보셔도 좋아요.
                    </p>
                  </div>

                  {/* 예시 프로필 빠른 채우기 */}
                  <div className="p-4 rounded-2xl bg-amber-400/5 border border-amber-400/20 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-black text-amber-300">
                        예시 프로필로 한 번에 채워보기
                      </h4>
                      <span className="text-[11px] text-white/50">
                        버튼을 누르면 1~5단계 답변이 예시로 바로 채워져요
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {(schema.samplePresets || []).map((preset: any) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className="p-3.5 rounded-xl bg-black/30 hover:bg-amber-400/15 border border-white/10 hover:border-amber-400/40 text-left transition cursor-pointer space-y-1"
                        >
                          <span className="block text-xs font-extrabold text-white">
                            {preset.label}
                          </span>
                          <span className="block text-[11px] text-white/55 leading-snug">
                            {preset.subtitle}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 자유 서술 3문항 */}
                  <div className="space-y-4">
                    {(schema.narrativeFields || []).map((field: any) => {
                      const val = profile.narrative[field.key] || "";
                      return (
                        <div key={field.key} className="space-y-1.5">
                          <label
                            htmlFor={`cf-nar-${field.key}`}
                            className="block text-sm font-bold text-white"
                          >
                            {field.label}
                          </label>
                          <p className="text-[11px] text-white/50">{field.requiredHint}</p>
                          <textarea
                            id={`cf-nar-${field.key}`}
                            rows={3}
                            maxLength={field.maxLength || 2000}
                            placeholder={field.placeholder}
                            value={val}
                            onChange={(e) => {
                              setWizardErrors([]);
                              const v = e.target.value;
                              updateProfileAndSave((p) => ({
                                ...p,
                                narrative: { ...p.narrative, [field.key]: v },
                              }));
                            }}
                            className="w-full p-3.5 rounded-xl bg-black/35 border border-white/15 focus:border-amber-400/60 focus:outline-none text-sm text-white placeholder:text-white/30 select-text"
                          />
                          <div className="text-right text-[11px] text-white/40">
                            {val.trim().length} / {field.maxLength || 2000}자
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 선택 입력: 한의원·일 상황 */}
                  <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-400/20 space-y-4">
                    <div>
                      <h4 className="text-sm font-extrabold text-emerald-300">
                        지금 운영 중인 한의원·일 이야기 (선택)
                      </h4>
                      <p className="text-xs text-white/55 mt-0.5">
                        적어 주시면 한의원 맞춤 운영법과 AI 멘토 답변이 원장님 실제 상황에 훨씬 꼭
                        맞게 나와요.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {(schema.clinicContextFields || []).map((field: any) => (
                        <div key={field.key} className="space-y-1.5">
                          <label
                            htmlFor={`cf-ctx-${field.key}`}
                            className="block text-xs font-bold text-white/85"
                          >
                            {field.label}
                          </label>
                          <input
                            id={`cf-ctx-${field.key}`}
                            type="text"
                            maxLength={field.maxLength || 500}
                            placeholder={field.placeholder}
                            value={profile.clinicContext[field.key] || ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              updateProfileAndSave((p) => ({
                                ...p,
                                clinicContext: { ...p.clinicContext, [field.key]: v },
                              }));
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 focus:border-emerald-400/60 focus:outline-none text-xs text-white placeholder:text-white/30 select-text"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 선택 입력: 심층 재료 & 꼬리물기 인터뷰 */}
                  <details className="rounded-2xl bg-amber-500/5 border border-amber-400/25 p-5 space-y-4">
                    <summary className="cursor-pointer select-none flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-extrabold text-amber-300">
                          심층 재료 &amp; 꼬리물기 인터뷰 (선택 · 설명서 정확도 2배)
                        </span>
                        <span className="block text-[11px] text-white/55 mt-0.5">
                          직접 받으신 검사나 평소 메모, 짧은 꼬리물기 답변을 보태 주시면 훨씬 날카롭게 정리돼요.
                        </span>
                      </div>
                      {(profile.knowMeMaterials?.interviewAnswers?.length || 0) > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-black">
                          답변 {profile.knowMeMaterials.interviewAnswers.length}개 완료
                        </span>
                      )}
                    </summary>

                    <div className="space-y-4 pt-3 border-t border-white/10">
                      {/* 실제 재료 연결 체크리스트 */}
                      {materialsChecklist.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          {materialsChecklist.map((chk, idx) => (
                            <div
                              key={idx}
                              className={`p-2.5 rounded-xl border ${
                                chk.ready
                                  ? "bg-emerald-500/10 border-emerald-400/25 text-emerald-100"
                                  : "bg-black/25 border-white/10 text-white/60"
                              }`}
                            >
                              <strong className="block">
                                {chk.ready ? "✓ " : "○ "}
                                {chk.label}
                              </strong>
                              <span className="text-[10.5px] opacity-80">{chk.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 직접 받은 정식 검사 결과 입력 */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-white/80">
                            직접 해본 MBTI (선택)
                          </label>
                          <input
                            type="text"
                            maxLength={40}
                            placeholder="예: INTJ"
                            value={profile.knowMeMaterials?.externalTests?.mbti || ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              updateProfileAndSave((p) => ({
                                ...p,
                                knowMeMaterials: {
                                  ...p.knowMeMaterials,
                                  externalTests: {
                                    ...p.knowMeMaterials.externalTests,
                                    mbti: v,
                                  },
                                },
                              }));
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 select-text"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-white/80">
                            갤럽 강점 TOP 5 (선택)
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            placeholder="예: 분석, 체계, 전략, 책임, 학습"
                            value={profile.knowMeMaterials?.externalTests?.gallupTop5 || ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              updateProfileAndSave((p) => ({
                                ...p,
                                knowMeMaterials: {
                                  ...p.knowMeMaterials,
                                  externalTests: {
                                    ...p.knowMeMaterials.externalTests,
                                    gallupTop5: v,
                                  },
                                },
                              }));
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 select-text"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-white/80">
                            다른 검사 결과 (선택)
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            placeholder="예: 에니어그램 5번, 홀랜드 IS"
                            value={profile.knowMeMaterials?.externalTests?.other || ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              updateProfileAndSave((p) => ({
                                ...p,
                                knowMeMaterials: {
                                  ...p.knowMeMaterials,
                                  externalTests: {
                                    ...p.knowMeMaterials.externalTests,
                                    other: v,
                                  },
                                },
                              }));
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 select-text"
                          />
                        </div>
                      </div>

                      {/* 평소 메모·일기 붙여 넣기 */}
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-white/80">
                          나에 대해 적어 둔 메모·일기·직원 피드백 붙여 넣기 (선택 · 이름/전화번호는 자동 가림)
                        </label>
                        <textarea
                          rows={3}
                          maxLength={4000}
                          placeholder="예: 직원들이 회의 때 너무 빨리 결론 난다고 했어요. 혼자 숫자 볼 때는 정말 재밌어요."
                          value={profile.knowMeMaterials?.personalNotes || ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            updateProfileAndSave((p) => ({
                              ...p,
                              knowMeMaterials: {
                                ...p.knowMeMaterials,
                                personalNotes: v,
                              },
                            }));
                          }}
                          className="w-full p-3 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 select-text"
                        />
                      </div>

                      {/* 꼬리물기 1개씩 질문 */}
                      {currentFollowUp && (
                        <div className="p-4 rounded-2xl bg-black/35 border border-emerald-400/25 space-y-2.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <strong className="text-emerald-300">
                              꼬리물기 질문 ({currentFollowUp.stepNumber} / {currentFollowUp.totalTarget}) · {currentFollowUp.category}
                            </strong>
                            <span className="text-white/45">
                              언제든 멈추고 바로 분석하셔도 돼요
                            </span>
                          </div>
                          <p className="text-xs font-bold text-white leading-relaxed">
                            {currentFollowUp.question}
                          </p>
                          <p className="text-[11px] text-white/50">{currentFollowUp.exampleAnswer}</p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              maxLength={600}
                              value={followUpDraft}
                              onChange={(e) => setFollowUpDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleSubmitFollowUpAnswer();
                                }
                              }}
                              placeholder="짧게 한 줄만 적어 주세요..."
                              className="flex-1 px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-xs text-white placeholder:text-white/30 select-text"
                            />
                            <button
                              type="button"
                              disabled={loadingFollowUp || !followUpDraft.trim()}
                              onClick={handleSubmitFollowUpAnswer}
                              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-[#031C13] text-xs font-black cursor-pointer"
                            >
                              {loadingFollowUp ? "불러오는 중..." : "답 저장 · 다음 질문"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              )}

              {/* 하단 이전/다음/분석 버튼 */}
              <div className="flex items-center justify-between pt-5 border-t border-white/10">
                <button
                  type="button"
                  disabled={currentStep === 1}
                  onClick={() => handleGoStep(currentStep - 1)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    currentStep === 1
                      ? "bg-white/5 text-white/25 cursor-not-allowed"
                      : "bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                  }`}
                >
                  <ChevronLeft size={15} />
                  이전
                </button>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-white/50 font-semibold">{currentStep} / 5 단계</span>
                  {currentStep < 5 ? (
                    <button
                      type="button"
                      onClick={() => handleGoStep(currentStep + 1)}
                      className="px-5 py-2.5 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-[#031C13] flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-amber-500/20"
                    >
                      다음으로
                      <ChevronRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="px-6 py-3 rounded-xl text-sm font-black bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-[#031C13] flex items-center gap-2 transition cursor-pointer shadow-xl shadow-amber-500/20"
                    >
                      <Sparkles size={16} />
                      내 맞춤 결과 분석하기
                    </button>
                  )}
                </div>
              </div>
            </form>
          </section>
        )}

        {/* ===================== VIEW 2: 분석 로딩 ===================== */}
        {mainView === "loading" && (
          <section className="bg-white/[0.03] border border-white/10 rounded-3xl p-12 text-center space-y-5">
            <div className="w-14 h-14 rounded-full border-4 border-amber-400/20 border-t-amber-400 animate-spin mx-auto" />
            <h2 className="text-xl font-black text-white">
              9명의 전문가가 원장님 답변을 꼼꼼히 살펴보고 있어요
            </h2>
            <p className="text-sm text-white/65 max-w-xl mx-auto leading-relaxed">
              성향 정리 → 9명의 전문가별 맞춤 의견 → 서로 의견 나누기 → 원장님만의 종합 추천과
              한의원 운영법 정리 순으로 곧 완성해 드릴게요.
            </p>
          </section>
        )}

        {/* ===================== VIEW 3: 결과 리포트 스튜디오 ===================== */}
        {mainView === "results" && report && verdict && (
          <div className="space-y-6">
            {/* 폴백 안내 */}
            {report.meta?.engineMode === "local-fallback" && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-200 flex items-start gap-3">
                <AlertTriangle size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-amber-300">
                    실시간 AI 연결이 잠시 원활하지 않아 기본 무료 분석으로 안전하게 진행했어요
                  </strong>
                  <p className="text-amber-100/80 mt-0.5">{report.meta?.fallbackReason}</p>
                </div>
              </div>
            )}

            {/* 상단 결과 요약 액션 바 */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-white/55">
                분석한 시간:{" "}
                <strong className="text-white/85">
                  {report.meta?.analyzedAt
                    ? new Date(report.meta.analyzedAt).toLocaleString("ko-KR")
                    : "-"}
                </strong>{" "}
                · 분석 방식:{" "}
                <strong className="text-emerald-300">
                  {report.meta?.engineMode === "live"
                    ? `실시간 AI (${report.meta?.provider || "gemini"})`
                    : "기본 무료 맞춤 분석"}
                </strong>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setMainView("wizard");
                    setCurrentStep(5);
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 cursor-pointer"
                >
                  답변 수정하기
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitAnalysis()}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 cursor-pointer"
                >
                  다시 분석하기
                </button>
              </div>
            </div>

            {/* 5대 결과 탭 */}
            <div className="flex flex-wrap gap-2 print:hidden" role="tablist">
              {TAB_DEFS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                const isBrain = tab.id === "brain";
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer border ${
                      active
                        ? isBrain
                          ? "bg-emerald-400 text-[#031C13] border-emerald-300 shadow-lg shadow-emerald-500/25"
                          : "bg-amber-400 text-[#031C13] border-amber-300 shadow-lg shadow-amber-500/20"
                        : isBrain
                          ? "bg-emerald-500/15 text-emerald-200 border-emerald-400/40 hover:bg-emerald-500/25 hover:text-white"
                          : "bg-white/[0.04] text-white/70 border-white/10 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon size={15} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* ---------- TAB 1: 종합 추천 & 어울리는 직업군 ---------- */}
            {activeTab === "verdict" && (
              <div className="space-y-6">
                {/* 총괄 커리어 멘토 카드 */}
                <article className="p-6 md:p-7 rounded-3xl bg-gradient-to-br from-amber-500/15 via-emerald-950/60 to-black/40 border border-amber-400/30 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[11px] font-black">
                        총괄 커리어 멘토의 종합 정리
                      </span>
                      <h2 className="text-xl md:text-2xl font-black text-white">
                        {summary?.archetypeTitle || "나만의 일하는 유형"}
                      </h2>
                    </div>
                    <div className="px-4 py-2.5 rounded-2xl bg-black/30 border border-white/10 text-center">
                      <span className="block text-[10px] text-white/55 font-bold">
                        답변 일관성 점수
                      </span>
                      <strong className="text-lg font-black text-amber-300">
                        {summary?.consistencyScore ?? 80} / 100
                      </strong>
                    </div>
                  </div>
                  <p className="text-sm text-white/90 leading-relaxed">{verdict.executiveVerdict}</p>
                  <p className="text-xs text-white/65 leading-relaxed">
                    {summary?.narrativeSynthesis}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      `성향 적합도 ${Math.round(weights.fit * 100)}%`,
                      `수입·시장성 ${Math.round(weights.profitability * 100)}%`,
                      `오래가는 힘 ${Math.round(weights.sustainability * 100)}%`,
                      `위험 대비 ${Math.round(weights.riskResilience * 100)}%`,
                    ].map((pill) => (
                      <span
                        key={pill}
                        className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/75 font-semibold"
                      >
                        {pill}
                      </span>
                    ))}
                  </div>
                </article>

                {/* 핵심 인사이트 요약 카드 (읽기 전용) */}
                {proactive && (
                  <article className="p-6 rounded-3xl bg-emerald-500/10 border border-emerald-400/30 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[11px] font-black">
                          결과 핵심 요약
                        </span>
                        <h3 className="text-base font-black text-white mt-1">
                          성향과 한의원 상황에서 먼저 눈에 띈 핵심 포인트
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("clinic")}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                      >
                        한의원 운영법 보기
                      </button>
                    </div>
                    <p className="text-sm text-white/90 leading-relaxed">{proactive.coreInsight}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <p className="p-3.5 rounded-2xl bg-black/25 border border-white/10 text-white/80 leading-relaxed">
                        {proactive.hiddenTension}
                      </p>
                      <p className="p-3.5 rounded-2xl bg-black/25 border border-white/10 text-white/80 leading-relaxed">
                        {proactive.clinicOpportunity}
                      </p>
                    </div>
                  </article>
                )}

                {/* 8가지 성향 그래프 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-3">
                    <div>
                      <h3 className="text-sm font-black text-white">한눈에 보는 나의 8가지 성향 그래프</h3>
                      <p className="text-xs text-white/50">평소 성향 + 상황별 선택을 함께 반영했어요</p>
                    </div>
                    <TraitRadarChart
                      effectiveTraits={summary?.effectiveTraits || {}}
                      traitDefinitions={schema.traits || []}
                    />
                  </div>
                  <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-3">
                    <div>
                      <h3 className="text-sm font-black text-white">처음 고른 점수 vs 상황 반영 후 점수</h3>
                      <p className="text-xs text-white/50">내 생각과 실제 행동이 얼마나 비슷한지 볼 수 있어요</p>
                    </div>
                    <TraitComparisonBars
                      effectiveTraits={summary?.effectiveTraits || {}}
                      rawTraits={profile.traits}
                      traitDefinitions={schema.traits || []}
                    />
                  </div>
                </div>

                {/* 강점 · 챙겨볼 점 · 마음속 고민 3단 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-white/[0.03] border border-emerald-500/25 space-y-2.5">
                    <h4 className="text-sm font-black text-emerald-300">나의 반짝이는 강점</h4>
                    <ul className="space-y-2 text-xs text-white/80 leading-relaxed list-disc pl-4">
                      {(summary?.coreStrengths || []).map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-5 rounded-2xl bg-white/[0.03] border border-amber-500/25 space-y-2.5">
                    <h4 className="text-sm font-black text-amber-300">살짝 챙겨보면 좋은 점</h4>
                    <ul className="space-y-2 text-xs text-white/80 leading-relaxed list-disc pl-4">
                      {(summary?.blindSpots || []).map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/15 space-y-2.5">
                    <h4 className="text-sm font-black text-sky-300">마음속에서 부딪히기 쉬운 고민</h4>
                    <ul className="space-y-2 text-xs text-white/80 leading-relaxed list-disc pl-4">
                      {(summary?.contradictions?.length > 0
                        ? summary.contradictions
                        : ["평소 성향과 중요하게 여기는 가치가 아주 잘 어울려요."]
                      ).map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 추천 직업군 포트폴리오 */}
                {Array.isArray(verdict.careerClusters) && verdict.careerClusters.length > 0 && (
                  <section className="space-y-4">
                    <div>
                      <h3 className="text-lg font-black text-white">내 성격에 잘 맞는 추천 직업군</h3>
                      <p className="text-xs text-white/55">
                        직업 하나만 고르기보다, 내 강점이 잘 살아나는 큰 분야와 한의원 연결 방법까지 함께 보여드려요.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {verdict.careerClusters.map((cl: any) => (
                        <article
                          key={cl.clusterName}
                          className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 flex flex-col justify-between"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-[11px] font-black text-amber-300">
                                  추천 직업군 {cl.rank}순위
                                </span>
                                <h4 className="text-base font-black text-white">{cl.clusterName}</h4>
                              </div>
                              <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-black">
                                {cl.clusterScore}점
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {(cl.representativeRoles || []).map((r: any) => (
                                <span
                                  key={r.careerId}
                                  className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 text-[11px] text-white/80"
                                >
                                  {r.title} ({r.weightedTotal}점)
                                </span>
                              ))}
                            </div>
                            <p className="text-xs text-white/80 leading-relaxed">{cl.fitSummary}</p>
                            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-xs text-emerald-100/90 leading-relaxed">
                              <strong className="block text-emerald-300 mb-1">
                                한의원·지금 일과 이렇게 연결해 보세요
                              </strong>
                              {cl.clinicSynergy}
                            </div>
                            <p className="text-[11px] text-amber-200/80">
                              살짝 챙겨볼 점: {cl.watchOut}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* 전문가 의견 조율 */}
                {Array.isArray(verdict.debateResolution) && verdict.debateResolution.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-lg font-black text-white">전문가들의 다른 의견을 이렇게 정리했어요</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {verdict.debateResolution.map((item: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2"
                        >
                          <h4 className="text-xs font-black text-amber-300">{item.issue}</h4>
                          {Array.isArray(item.conflictingAgents) && (
                            <p className="text-[11px] text-white/45">
                              함께 논의: {item.conflictingAgents.join(" · ")}
                            </p>
                          )}
                          <p className="text-xs text-white/80 leading-relaxed">{item.chairDecision}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 추천 직업 TOP 순위 */}
                <section className="space-y-4">
                  <div>
                    <h3 className="text-lg font-black text-white">나에게 잘 어울리는 추천 직업 순위</h3>
                    <p className="text-xs text-white/55">
                      좋은 점만 말하지 않고, 시작하기 전에 미리 알아두면 좋은 현실적인 주의점도 함께 알려드려요.
                    </p>
                  </div>
                  <div className="space-y-4">
                    {(verdict.recommendations || []).map((rec: any) => {
                      const ax = rec.axisScores || {};
                      return (
                        <article
                          key={rec.careerId}
                          className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="w-9 h-9 rounded-xl bg-amber-400 text-[#031C13] font-black text-sm flex items-center justify-center">
                                #{rec.rank}
                              </span>
                              <div>
                                <h4 className="text-base font-black text-white">{rec.title}</h4>
                                <span className="text-xs text-white/55">{rec.cluster}</span>
                              </div>
                            </div>
                            <div className="text-right">
                              <strong className="text-2xl font-black text-amber-300">
                                {rec.weightedTotal}점
                              </strong>
                              <span className="block text-[10px] text-white/50">종합 추천 점수</span>
                            </div>
                          </div>

                          {rec.weightedBreakdown && (
                            <div className="px-3 py-1.5 rounded-xl bg-black/30 text-[11px] text-amber-200/90 font-mono">
                              점수 계산: {rec.weightedBreakdown}
                            </div>
                          )}

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {[
                              { label: "나와 잘 맞는 정도", val: ax.fit ?? 0 },
                              { label: "수입·성장 가능성", val: ax.profitability ?? 0 },
                              { label: "덜 지치고 오래가는 힘", val: ax.sustainability ?? 0 },
                              { label: "위험을 잘 버티는 힘", val: ax.riskResilience ?? 0 },
                            ].map((bar) => (
                              <div key={bar.label} className="space-y-1">
                                <div className="flex justify-between text-[11px]">
                                  <span className="text-white/60">{bar.label}</span>
                                  <strong className="text-white">{bar.val}점</strong>
                                </div>
                                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400"
                                    style={{ width: `${Math.max(0, Math.min(100, bar.val))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-2 text-xs text-white/85 leading-relaxed">
                            <p>
                              <strong className="text-amber-300">추천해 드리는 이유: </strong>
                              {rec.chairRationale}
                            </p>
                            {rec.agentHighlights && (
                              <p>
                                <strong className="text-emerald-300">함께 추천한 전문가들: </strong>
                                {rec.agentHighlights}
                              </p>
                            )}
                            {rec.entryStrategy && (
                              <p>
                                <strong className="text-sky-300">가볍게 시작하는 법: </strong>
                                {rec.entryStrategy}
                              </p>
                            )}
                          </div>

                          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-400/25 space-y-2">
                            <h5 className="text-xs font-black text-rose-300">
                              시작 전 미리 챙겨볼 주의점 (주의 지수{" "}
                              {ax.rawRisk ?? 100 - (ax.riskResilience ?? 0)}/100)
                            </h5>
                            <ul className="space-y-2 text-xs text-white/80">
                              {(rec.devilsAdvocateRisks || []).map((rk: any, idx: number) => (
                                <li key={idx} className="space-y-0.5">
                                  <div>
                                    <strong className="text-rose-200">[{rk.riskType}] </strong>
                                    {rk.description}
                                  </div>
                                  {rk.mitigation && (
                                    <div className="text-emerald-200/90 pl-2">
                                      → 이렇게 대비해 보세요: {rk.mitigation}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* ---------- TAB 2: 한의원 맞춤 운영법 ---------- */}
            {activeTab === "clinic" && clinicStrategy && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <article className="lg:col-span-2 p-6 rounded-3xl bg-gradient-to-br from-amber-500/15 via-emerald-950/60 to-black/40 border border-amber-400/30 space-y-4">
                    <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-black">
                      나에게 가장 편한 한의원 운영 유형
                    </span>
                    <h2 className="text-xl md:text-2xl font-black text-white">
                      {clinicStrategy.directorArchetype}
                    </h2>
                    <p className="text-sm text-white/85 leading-relaxed">
                      {clinicStrategy.executiveSummary}
                    </p>
                  </article>

                  <article className="p-6 rounded-3xl bg-emerald-500/10 border border-emerald-400/30 space-y-3 flex flex-col justify-between">
                    <div className="space-y-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[11px] font-black">
                        가장 먼저 함께하면 좋은 든든한 파트너
                      </span>
                      <h3 className="text-base font-black text-white">
                        {clinicStrategy.keyHireRecommendation?.roleTitle}
                      </h3>
                      <p className="text-xs text-white/80 leading-relaxed">
                        {clinicStrategy.keyHireRecommendation?.whyNeeded}
                      </p>
                      <div className="p-3 rounded-xl bg-black/30 border border-white/10 text-xs text-emerald-100/90 leading-relaxed">
                        <strong className="block text-emerald-300 mb-1">
                          이 분께 맡기면 편해지는 일
                        </strong>
                        {clinicStrategy.keyHireRecommendation?.delegationScope}
                      </div>
                    </div>
                  </article>
                </div>

                {/* 6가지 운영 방법 */}
                <section className="space-y-4">
                  <div>
                    <h3 className="text-lg font-black text-white">
                      한의원을 편하고 탄탄하게 굴리는 6가지 방법
                    </h3>
                    <p className="text-xs text-white/55">
                      의료법 제56조를 안전하게 지키면서, 원장님이 덜 지치고 오래 가실 수 있게 정리했어요.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(clinicStrategy.pillars || []).map((p: any) => (
                      <article
                        key={p.id}
                        className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-2.5">
                          <h4 className="text-sm font-black text-amber-300">{p.title}</h4>
                          <p className="text-xs text-white/85 leading-relaxed">{p.strategy}</p>
                          {p.metric && (
                            <p className="text-[11px] text-emerald-300/90 bg-emerald-500/10 px-3 py-1.5 rounded-lg">
                              {p.metric}
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                {/* 주의점 3가지 */}
                <section className="space-y-3">
                  <h3 className="text-lg font-black text-white">
                    미리 챙겨볼 주의점 — 놓치기 쉬운 한의원 운영 고민
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(clinicStrategy.redTeamWarnings || []).map((w: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-5 rounded-2xl bg-rose-500/10 border border-rose-400/25 space-y-2 text-xs"
                      >
                        <h4 className="font-black text-rose-300">{w.category}</h4>
                        <p className="text-white/85 leading-relaxed">
                          <strong className="text-rose-200">주의할 상황: </strong>
                          {w.risk}
                        </p>
                        <p className="text-emerald-200/90 leading-relaxed">
                          <strong className="text-emerald-300">이렇게 지켜 보세요: </strong>
                          {w.guardrail}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 이번 달 3가지 */}
                <section className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 space-y-3">
                  <h3 className="text-base font-black text-amber-300">
                    이번 달(30일)에 가볍게 시작해 볼 3가지
                  </h3>
                  <ol className="space-y-2.5 text-xs text-white/85 leading-relaxed list-decimal pl-5">
                    {(clinicStrategy.quickWins30Days || []).map((q: string, idx: number) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ol>
                </section>
              </div>
            )}

            {/* ---------- TAB 2.5: 원장님 나 설명서 & 진화 (1판 → 2판 → 3판) ---------- */}
            {activeTab === "manual" && (
              <DirectorManualTab
                report={report}
                profile={profile}
                currentReportId={currentReportId}
                directorName={directorInfo.directorName}
                clinicName={directorInfo.clinicName}
                onReportEvolved={handleReportEvolved}
                onAskBrain={handleAskBrainFromManual}
              />
            )}

            {/* ---------- TAB 3: 살아 있는 AI 두뇌 (단일 전용 문답 메뉴) ---------- */}
            {activeTab === "brain" && (
              <section className="p-6 rounded-3xl bg-white/[0.03] border border-emerald-400/25 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[11px] font-black">
                      단일 전용 문답 메뉴
                    </span>
                    <h3 className="text-lg font-black text-white mt-1">
                      살아 있는 AI 두뇌
                    </h3>
                    <p className="text-xs text-white/60 mt-0.5">
                      방금 나온 성향·직업군·한의원 운영 결과를 전부 기억하고 있는 원장님만의 AI 두뇌예요.
                      모든 문답은 오직 원장님 개인 보관함에만 저장돼요.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveBrainMode((v) => !v)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition cursor-pointer ${
                        activeBrainMode
                          ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                          : "bg-white/5 border-white/15 text-white/60"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          activeBrainMode ? "bg-emerald-400 animate-pulse" : "bg-white/30"
                        }`}
                      />
                      {activeBrainMode ? "먼저 챙겨주는 AI 모드 ON" : "질문 집중 답변 모드"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const freshMem = buildInitialBrainMemory(profile, report);
                        setBrainMessages([]);
                        setBrainMemory(freshMem);
                        persistBrainTurn(currentReportId, [], freshMem);
                        toast.success("대화 기록을 새로 시작했어요.");
                      }}
                      className="px-3 py-2 rounded-xl text-xs text-white/60 hover:text-white bg-white/5 hover:bg-white/10 transition cursor-pointer"
                    >
                      대화 새로 시작
                    </button>
                  </div>
                </div>

                {/* 선택 입력: 한의원·일 상황 메모 (접힘 기본) */}
                <details className="rounded-2xl bg-black/25 border border-white/10 px-4 py-3">
                  <summary className="text-xs font-bold text-white/75 cursor-pointer select-none">
                    내 한의원·일 상황 메모 열기/수정 (선택)
                  </summary>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                    {(
                      [
                        ["currentRole", "지금 하는 일 · 규모", "예: 대전 한의원 원장 (직원 4명)"],
                        ["clinicFocus", "주로 보는 진료 · 관심 분야", "예: 다이어트·탈모·리프팅, AI 자동화"],
                        ["clinicPainPoint", "요즘 가장 큰 고민", "예: 상담 피로, 직원 일 나누기, 안전한 홍보"],
                      ] as const
                    ).map(([k, lbl, ph]) => (
                      <div key={k} className="space-y-1">
                        <label className="block text-[11px] text-white/55">{lbl}</label>
                        <input
                          type="text"
                          placeholder={ph}
                          value={profile.clinicContext[k] || ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            updateProfileAndSave((p) => ({
                              ...p,
                              clinicContext: { ...p.clinicContext, [k]: v },
                            }));
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/30 select-text"
                        />
                      </div>
                    ))}
                  </div>
                </details>

                {/* AI 두뇌 기억 칩 */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-white/50 font-semibold mr-1">AI 두뇌가 기억하는 내 정보:</span>
                  {brainMemory.map((m, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-emerald-200/90"
                    >
                      {m}
                    </span>
                  ))}
                </div>

                {/* 대화 타임라인 */}
                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                  {brainMessages.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-black/25 border border-dashed border-white/15 text-center text-xs text-white/55 leading-relaxed">
                      아래 입력창에 직업군, 한의원 운영, 직원 역할, 앞으로의 방향 등 궁금한 점을 편하게
                      물어보세요. 방금 나온 분석 결과를 모두 기억한 살아 있는 AI 두뇌가 친절하고 쉽게
                      답해 드릴게요.
                    </div>
                  ) : (
                    brainMessages.map((msg, idx) => {
                      if (msg.role === "user") {
                        return (
                          <div key={idx} className="flex justify-end">
                            <div className="max-w-2xl px-4 py-3 rounded-2xl rounded-tr-sm bg-amber-400 text-[#031C13] text-sm font-bold leading-relaxed select-text">
                              {msg.content}
                            </div>
                          </div>
                        );
                      }
                      const reply = msg.reply || {};
                      const paras = String(reply.humanResponse || reply.brainInterpretation || "")
                        .split(/\n+/)
                        .map((s) => s.trim())
                        .filter(Boolean);
                      return (
                        <article
                          key={idx}
                          className="p-5 rounded-2xl bg-black/35 border border-emerald-400/25 space-y-4 select-text"
                        >
                          {reply.activeThinkingNote && (
                            <div className="text-[11px] text-emerald-300/90 bg-emerald-500/10 px-3 py-1.5 rounded-lg">
                              {reply.activeThinkingNote}
                            </div>
                          )}

                          <div className="space-y-2.5 text-sm text-white/95 leading-relaxed">
                            {paras.map((p, i) => (
                              <p key={i}>{p}</p>
                            ))}
                          </div>

                          {Array.isArray(reply.groundedEvidence) &&
                            reply.groundedEvidence.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[11px] text-white/45">이 답변의 근거:</span>
                                {reply.groundedEvidence.map((ev: string, i: number) => (
                                  <span
                                    key={i}
                                    className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-[11px] text-amber-200"
                                  >
                                    {ev}
                                  </span>
                                ))}
                              </div>
                            )}

                          <details open className="bg-white/[0.03] rounded-xl border border-white/10 p-3.5">
                            <summary className="text-xs font-bold text-white/75 cursor-pointer">
                              함께 조언한 전문가({(reply.summonedAgents || []).length}명) · 핵심 정리 ·
                              주의점 &amp; 해볼 일
                            </summary>
                            <div className="mt-3 space-y-3 text-xs">
                              {Array.isArray(reply.summonedAgents) && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                  {reply.summonedAgents.map((ag: any, i: number) => (
                                    <div
                                      key={i}
                                      className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-1"
                                    >
                                      <strong className="text-amber-300 block">{ag.roleTitle}</strong>
                                      <p className="text-white/80 leading-relaxed">{ag.advice}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {reply.chairAdvice && (
                                <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-100 leading-relaxed">
                                  <strong className="text-amber-300 block mb-0.5">
                                    총괄 멘토의 핵심 한마디
                                  </strong>
                                  {reply.chairAdvice}
                                </div>
                              )}
                              {reply.redTeamCheck && (
                                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/25 text-rose-100 leading-relaxed">
                                  <strong className="text-rose-300">미리 챙겨볼 주의점: </strong>
                                  {reply.redTeamCheck}
                                </div>
                              )}
                              {Array.isArray(reply.actionItems) && reply.actionItems.length > 0 && (
                                <ul className="list-disc pl-5 space-y-1 text-emerald-100/90">
                                  {reply.actionItems.map((act: string, i: number) => (
                                    <li key={i}>{act}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </details>

                          {activeBrainMode &&
                            Array.isArray(reply.proactiveFollowUps) &&
                            reply.proactiveFollowUps.length > 0 && (
                              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-xs text-emerald-100/85 leading-relaxed">
                                <strong className="text-emerald-300">이어서 함께 생각해 볼 주제: </strong>
                                {reply.proactiveFollowUps.slice(0, 2).join(" · ")}
                              </div>
                            )}
                        </article>
                      );
                    })
                  )}
                  <div ref={chatBottomRef} />
                </div>

                {/* 단일 질문 입력창 */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendBrainMessage(brainInput);
                  }}
                  className="space-y-2"
                >
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={brainInput}
                    onChange={(e) => setBrainInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        if ((e.nativeEvent as any).isComposing) return;
                        e.preventDefault();
                        sendBrainMessage(brainInput);
                      }
                    }}
                    placeholder="분석 결과를 보면서 궁금한 점을 편하게 물어보세요. (Enter로 보내기 · Shift+Enter 줄바꿈)"
                    className="w-full p-4 rounded-2xl bg-black/40 border border-white/15 focus:border-emerald-400/60 focus:outline-none text-sm text-white placeholder:text-white/35 select-text"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-white/45">
                      {isBrainThinking
                        ? "살아 있는 AI 두뇌가 원장님 결과를 바탕으로 답변을 정리하고 있어요..."
                        : "Enter로 보내기 · Shift+Enter로 줄바꿈"}
                    </span>
                    <button
                      type="submit"
                      disabled={isBrainThinking || !brainInput.trim()}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-[#031C13] text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Send size={14} />
                      질문 보내기
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* ---------- TAB 4: 9명 전문가의 의견 보기 ---------- */}
            {activeTab === "roundtable" && (
              <div className="space-y-6">
                <section className="space-y-4">
                  <h3 className="text-lg font-black text-white">
                    9명의 전문가가 각자 바라본 나의 강점과 추천
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(report.agentAnalyses || []).map((ag: any) => (
                      <article
                        key={ag.agentId}
                        className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-black text-amber-300">{ag.roleTitle}</h4>
                              <p className="text-[11px] text-white/45 mt-0.5">{ag.perspectiveFocus}</p>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-white/80">
                              확신도 {ag.confidence}%
                            </span>
                          </div>
                          <p className="text-xs text-white/85 leading-relaxed">{ag.stanceSummary}</p>
                          <div className="space-y-1 text-[11px] text-white/75">
                            <strong className="text-emerald-300 block">이렇게 보았어요</strong>
                            <ul className="list-disc pl-4 space-y-1">
                              {(ag.keyFindings || []).map((f: string, i: number) => (
                                <li key={i}>{f}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-1 text-[11px] text-white/75">
                            <strong className="text-amber-300 block">추천하는 직업</strong>
                            <ul className="list-disc pl-4 space-y-1">
                              {(ag.topPicks || []).map((p: any, i: number) => (
                                <li key={i}>
                                  <strong className="text-white">{p.title}</strong> — {p.reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-1 text-[11px] text-rose-200/85">
                            <strong className="text-rose-300 block">함께 챙겨볼 점</strong>
                            <ul className="list-disc pl-4 space-y-1">
                              {(ag.cautions || []).map((c: string, i: number) => (
                                <li key={i}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                {/* 3단계 솔직한 의견 나눔 */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-black text-white">
                        9명 전문가의 3단계 솔직한 의견 나눔
                      </h3>
                      <p className="text-xs text-white/55">
                        단계별·전문가별로 골라 보실 수 있어요.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={roundFilter}
                        onChange={(e) => setRoundFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      >
                        <option value="all">전체 보기 (1~3단계)</option>
                        <option value="1">1단계: 수입과 즐거움의 균형</option>
                        <option value="2">2단계: AI 시대 대비와 분위기</option>
                        <option value="3">3단계: 현실 주의점과 안전장치</option>
                      </select>
                      <select
                        value={agentFilter}
                        onChange={(e) => setAgentFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                      >
                        <option value="all">전체 전문가 (9명)</option>
                        {(schema.agents || []).map((a: any) => (
                          <option key={a.agentId} value={a.agentId}>
                            {a.roleTitle}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {filteredDebate.map((entry: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 font-black">
                            {entry.round}단계
                          </span>
                          <strong className="text-white">{entry.speakerTitle}</strong>
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] text-emerald-200">
                            {CLAIM_TYPE_LABELS[entry.claimType] || entry.claimType}
                          </span>
                          <span className="text-[11px] text-white/45">{entry.roundTitle}</span>
                        </div>
                        <p className="text-xs text-white/85 leading-relaxed">{entry.content}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* ---------- TAB 5: 피하면 좋은 환경 & 실천 계획 ---------- */}
            {activeTab === "roadmap" && (
              <div className="space-y-6">
                <section className="space-y-4">
                  <h3 className="text-lg font-black text-white">
                    피하면 좋은 일과 분위기 (쉽게 지칠 수 있는 곳)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(verdict.avoidList || []).map((av: any, idx: number) => (
                      <article
                        key={idx}
                        className="p-5 rounded-2xl bg-rose-500/10 border border-rose-400/25 space-y-2.5 text-xs flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <h4 className="text-sm font-black text-rose-200">
                            {av.careerOrEnvironment}
                          </h4>
                          <p className="text-white/85 leading-relaxed">
                            <strong className="text-rose-300">왜 잘 안 맞을까요?: </strong>
                            {av.mismatchMechanism}
                          </p>
                          <p className="text-white/80 leading-relaxed">
                            <strong className="text-amber-300">특히 지치기 쉬운 순간: </strong>
                            {av.burnoutTrigger}
                          </p>
                          <p className="text-white/75 leading-relaxed">
                            <strong className="text-sky-300">미리 알아챌 수 있는 신호: </strong>
                            {av.warningSign}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                {/* 30일 / 90일 / 1년 실천 계획 */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-black text-white">차근차근 따라 해보는 실천 계획</h3>
                    {verdict.roadmap?.targetCareerTitle && (
                      <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-black">
                        기준 목표: {verdict.roadmap.targetCareerTitle}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { title: "1~30일 · 가볍게 시작하고 확인하기", items: verdict.roadmap?.day30 || [] },
                      { title: "31~90일 · 작은 결과물 만들고 시험하기", items: verdict.roadmap?.day90 || [] },
                      { title: "3~12개월 · 자리 잡고 안정적으로 키우기", items: verdict.roadmap?.year1 || [] },
                    ].map((col) => (
                      <div
                        key={col.title}
                        className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3"
                      >
                        <h4 className="text-sm font-black text-amber-300">{col.title}</h4>
                        <div className="space-y-3">
                          {col.items.map((st: any, idx: number) => (
                            <div
                              key={idx}
                              className="p-3.5 rounded-xl bg-black/30 border border-white/10 space-y-1.5 text-xs"
                            >
                              <strong className="block text-white leading-snug">{st.action}</strong>
                              {st.deliverable && (
                                <p className="text-white/70">
                                  <strong className="text-emerald-300">만들어볼 것: </strong>
                                  {st.deliverable}
                                </p>
                              )}
                              {st.checkpoint && (
                                <p className="text-white/65">
                                  <strong className="text-amber-300">확인해 볼 기준: </strong>
                                  {st.checkpoint}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 원장님 개인 보관함 모달 */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setShowHistoryModal(false);
            setClearConfirmPending(false);
          }}
        >
          <div
            className="max-w-2xl w-full max-h-[82vh] bg-[#052319] border border-white/15 rounded-3xl p-6 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black text-emerald-300 uppercase tracking-widest">
                  🔒 {directorInfo.directorName}님 전용 개인 보관함
                </p>
                <h3 className="text-lg font-black text-white mt-0.5">
                  지난 분석 기록 ({historyItems.length} / 50건)
                </h3>
                <p className="text-xs text-white/55 mt-0.5">
                  로그인 계정({directorInfo.ownerEmail}) 전용 비공개 클라우드에 보관되어 다른
                  원장님이나 직원은 볼 수 없어요.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportJson}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={13} />
                  백업 파일 불러오기(JSON)
                </button>
              </div>
              {historyItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllHistory}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    clearConfirmPending
                      ? "bg-rose-500 text-white"
                      : "bg-white/5 hover:bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {clearConfirmPending ? "한 번 더 누르면 전체 삭제" : "전체 삭제"}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {historyItems.length === 0 ? (
                <div className="py-12 text-center text-xs text-white/50">
                  아직 저장된 분석 기록이 없어요. 분석을 완료하면 원장님 개인 보관함에 자동으로
                  차곡차곡 쌓여요.
                </div>
              ) : (
                historyItems.map((item) => {
                  const chatCount = Array.isArray(item.brainMessages)
                    ? item.brainMessages.filter((m: any) => m.role === "user").length
                    : 0;
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-black/30 border border-white/10 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-sm font-extrabold text-white flex items-center gap-2 flex-wrap">
                          <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />
                          {item.editionNumber && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/35 text-amber-300 text-[10.5px] font-black">
                              {item.editionNumber}판
                            </span>
                          )}
                          <span>
                            {item.topCareerTitle} ({item.weightedTotal}점)
                          </span>
                          <span className="text-xs font-normal text-amber-300">
                            · {item.archetypeTitle}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/50">
                          {item.savedAt ? new Date(item.savedAt).toLocaleString("ko-KR") : ""} ·{" "}
                          {item.engineMode === "live" ? "실시간 AI" : "기본 무료 분석"}
                          {chatCount > 0 ? ` · AI 대화 ${chatCount}턴` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSavedEntry(item)}
                          className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#031C13] text-xs font-black cursor-pointer"
                        >
                          불러오기
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(item.id)}
                          className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-white/50 hover:text-rose-300 cursor-pointer"
                          title="삭제"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
