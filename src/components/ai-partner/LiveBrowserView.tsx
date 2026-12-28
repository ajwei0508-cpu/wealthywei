'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Globe,
  Hand,
  Loader2,
  Lock,
  Monitor,
  Play,
  Power,
  PowerOff,
  Send,
  Sparkles,
  Square,
} from 'lucide-react';
import { resolveClinicMenuPermissions } from '@/lib/menuPermissions';
import type { AiPartnerStoreData } from '@/types/aiPartner';

export interface LiveBrowserLaunchRequest {
  id: number;
  url: string;
  goal: string;
  autoRun?: boolean;
}

interface LiveBrowserViewProps {
  isDark: boolean;
  partnerName: string;
  onStoreUpdated: (nextStore: AiPartnerStoreData) => void;
  onJumpToMainChat: () => void;
  inChat?: boolean;
  launchRequest?: LiveBrowserLaunchRequest | null;
  onCollapse?: () => void;
  onRunningChange?: (running: boolean) => void;
}

interface StepLogEntry {
  step: number;
  action: string;
  thought: string;
  status: 'running' | 'done' | 'need_human' | 'error';
}

const QUICK_BOOKMARKS = [
  { label: '네이버', url: 'https://www.naver.com' },
  { label: '네이버 지도', url: 'https://map.naver.com' },
  { label: '사람인', url: 'https://www.saramin.co.kr' },
  { label: '구글', url: 'https://www.google.com' },
  { label: '바른한의원', url: 'https://www.bareunhaniwon.com' },
];

export default function LiveBrowserView({
  isDark,
  partnerName,
  onStoreUpdated,
  onJumpToMainChat,
  inChat = false,
  launchRequest = null,
  onCollapse,
  onRunningChange,
}: LiveBrowserViewProps) {
  const { data: session } = useSession();

  const perms = useMemo(
    () =>
      resolveClinicMenuPermissions({
        email: session?.user?.email,
        role: (session?.user as any)?.role,
        approvalStatus: (session?.user as any)?.approvalStatus,
        approvedCategories: (session?.user as any)?.approvedCategories,
        approvedCategory: (session?.user as any)?.approvedCategory,
        isBlocked: (session?.user as any)?.isBlocked,
      }),
    [session]
  );

  const [running, setRunning] = useState(false);
  const [booting, setBooting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [engine, setEngine] = useState<'vercel_sandbox' | 'local_edge' | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'live' | 'capture'>('live');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [addressInput, setAddressInput] = useState('https://www.naver.com');
  const [currentUrl, setCurrentUrl] = useState('https://www.naver.com');
  const [navigating, setNavigating] = useState(false);

  // Manual quick typing (useful in local capture mode or phone)
  const [manualText, setManualText] = useState('');
  const [manualBusy, setManualBusy] = useState(false);

  // AI autonomous task loop
  const [goalInput, setGoalInput] = useState('');
  const [agentRunning, setAgentRunning] = useState(false);
  const [stepLogs, setStepLogs] = useState<StepLogEntry[]>([]);
  const [needHumanReason, setNeedHumanReason] = useState<string | null>(null);
  const [finalSummary, setFinalSummary] = useState<string | null>(null);
  const [savingReport, setSavingReport] = useState(false);
  const stopFlagRef = useRef(false);
  const lastLaunchIdRef = useRef<number>(0);

  useEffect(() => {
    onRunningChange?.(running);
  }, [running, onRunningChange]);

  const cardBg = isDark
    ? 'bg-[#171A1F] border-white/10 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';
  const subCardBg = isDark
    ? 'bg-white/[0.03] border-white/10'
    : 'bg-slate-50 border-slate-200/80';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const inputCls = isDark
    ? 'bg-[#0F1115] border-white/15 text-white placeholder-slate-500 focus:border-[#0064E0]'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#0064E0]';

  if (!perms.isMaster) {
    return (
      <div className={`rounded-3xl border p-8 text-center space-y-3 ${cardBg}`}>
        <Lock size={28} className="mx-auto text-amber-500" />
        <h3 className="text-base font-black">마스터 전용 기능입니다</h3>
        <p className={`text-xs ${mutedText}`}>
          아지트 라이브 브라우저는 마스터 관리자만 실행할 수 있습니다.
        </p>
      </div>
    );
  }

  const callBrowserApi = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/ai-partner/browser', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '브라우저 요청 처리에 실패했습니다.');
    }
    return data;
  };

  const handleStartBrowser = async (targetUrl?: string): Promise<boolean> => {
    const urlToOpen = (targetUrl || addressInput || 'https://www.naver.com').trim();
    try {
      setBooting(true);
      const data = await callBrowserApi({ action: 'start', url: urlToOpen });
      setRunning(true);
      setEngine(data.engine || null);
      setViewerUrl(data.viewerUrl || null);
      if (data.viewerUrl) setViewMode('live');
      if (data.screenshotDataUrl) setScreenshotDataUrl(data.screenshotDataUrl);
      if (data.currentUrl) {
        setCurrentUrl(data.currentUrl);
        setAddressInput(data.currentUrl);
      }
      toast.success(data.message || '라이브 브라우저가 켜졌습니다!');
      return true;
    } catch (err: any) {
      toast.error(err?.message || '브라우저 시작 오류');
      return false;
    } finally {
      setBooting(false);
    }
  };

  const handleStopBrowser = async () => {
    stopFlagRef.current = true;
    setAgentRunning(false);
    try {
      setStopping(true);
      await callBrowserApi({ action: 'stop' });
      setRunning(false);
      setViewerUrl(null);
      setScreenshotDataUrl(null);
      setNeedHumanReason(null);
      toast.success('라이브 브라우저를 종료했습니다. (실행 요금 즉시 정지)');
    } catch (err: any) {
      toast.error(err?.message || '종료 오류');
    } finally {
      setStopping(false);
    }
  };

  const handleNavigate = async (targetUrl?: string) => {
    const urlToOpen = (targetUrl || addressInput).trim();
    if (!urlToOpen) return;
    setAddressInput(urlToOpen);
    if (!running) {
      await handleStartBrowser(urlToOpen);
      return;
    }
    try {
      setNavigating(true);
      const data = await callBrowserApi({ action: 'navigate', url: urlToOpen });
      if (data.currentUrl) {
        setCurrentUrl(data.currentUrl);
        setAddressInput(data.currentUrl);
      }
      if (data.screenshotDataUrl) setScreenshotDataUrl(data.screenshotDataUrl);
    } catch (err: any) {
      toast.error(err?.message || '페이지 이동 실패');
    } finally {
      setNavigating(false);
    }
  };

  const handleManualAction = async (payload: Record<string, unknown>) => {
    if (!running || manualBusy) return;
    try {
      setManualBusy(true);
      const data = await callBrowserApi({ action: 'manual', ...payload });
      if (data.screenshotDataUrl) setScreenshotDataUrl(data.screenshotDataUrl);
      if (data.currentUrl) {
        setCurrentUrl(data.currentUrl);
        setAddressInput(data.currentUrl);
      }
    } catch (err: any) {
      toast.error(err?.message || '화면 조작 실패');
    } finally {
      setManualBusy(false);
    }
  };

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!running || manualBusy || agentRunning) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    handleManualAction({ manualAction: 'click', x, y });
  };

  const runAgentLoop = async (
    resumeFromExisting = false,
    overrideGoal?: string,
    overrideUrl?: string
  ) => {
    const goal = (overrideGoal !== undefined ? overrideGoal : goalInput).trim();
    if (!goal) {
      toast.error('AI가 브라우저에서 수행할 지시를 입력해 주세요.');
      return;
    }

    const startUrl = (overrideUrl || addressInput || 'https://www.naver.com').trim();
    if (!running) {
      const ok = await handleStartBrowser(startUrl);
      if (!ok) return;
    } else if (overrideUrl && overrideUrl !== currentUrl) {
      await handleNavigate(overrideUrl);
    }

    stopFlagRef.current = false;
    setNeedHumanReason(null);
    if (!resumeFromExisting) {
      setStepLogs([]);
      setFinalSummary(null);
    }
    setAgentRunning(true);

    const history: string[] = resumeFromExisting
      ? stepLogs.map((l) => `${l.step}단계(${l.action}): ${l.thought}`)
      : [];
    let activeUrl = overrideUrl || currentUrl;
    const startStep = resumeFromExisting ? stepLogs.length + 1 : 1;
    const maxSteps = Math.min(10, startStep + 7);

    try {
      for (let step = startStep; step <= maxSteps; step++) {
        if (stopFlagRef.current) {
          toast('AI 브라우저 실행을 멈췄습니다.', { icon: '⏹️' });
          break;
        }

        const data = await callBrowserApi({
          action: 'step',
          goal,
          stepNumber: step,
          history,
          currentUrl: activeUrl,
        });

        if (data.screenshotDataUrl) setScreenshotDataUrl(data.screenshotDataUrl);
        if (data.currentUrl) {
          activeUrl = data.currentUrl;
          setCurrentUrl(data.currentUrl);
          setAddressInput(data.currentUrl);
        }

        const decision = data.decision;
        const entryStatus: StepLogEntry['status'] =
          decision.action === 'done'
            ? 'done'
            : decision.action === 'need_human'
            ? 'need_human'
            : 'running';

        setStepLogs((prev) => [
          ...prev,
          {
            step,
            action: decision.action,
            thought: decision.thought || '화면을 처리했습니다.',
            status: entryStatus,
          },
        ]);
        history.push(`${step}단계(${decision.action}): ${decision.thought}`);

        if (decision.action === 'need_human') {
          setNeedHumanReason(
            decision.humanReason ||
              '로그인 또는 본인 확인(보안문자) 화면이 나타났습니다. 직접 처리하신 뒤 이어서 실행해 주세요.'
          );
          toast('직접 조작이 필요한 화면에서 안전하게 멈췄습니다.', { icon: '✋' });
          break;
        }

        if (decision.action === 'done') {
          const doneText = decision.summary || decision.thought || '조사를 완료했습니다.';
          setFinalSummary(doneText);
          toast.success('AI 브라우저 작업이 완료되었습니다!');
          if (inChat) {
            try {
              const saved = await callBrowserApi({
                action: 'save_report',
                goal,
                summary: doneText,
              });
              if (saved.store) onStoreUpdated(saved.store);
            } catch {}
          }
          break;
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'AI 실행 중 오류가 발생했습니다.';
      setStepLogs((prev) => [
        ...prev,
        { step: prev.length + 1, action: 'error', thought: msg, status: 'error' },
      ]);
      toast.error(msg);
    } finally {
      setAgentRunning(false);
    }
  };

  // Auto-launch or run when triggered directly from the Azit chat screen
  useEffect(() => {
    if (!launchRequest || launchRequest.id === lastLaunchIdRef.current) return;
    lastLaunchIdRef.current = launchRequest.id;
    const reqUrl = launchRequest.url || 'https://www.naver.com';
    const reqGoal = launchRequest.goal || '';
    setAddressInput(reqUrl);
    if (reqGoal) setGoalInput(reqGoal);

    (async () => {
      if (launchRequest.autoRun && reqGoal) {
        await runAgentLoop(false, reqGoal, reqUrl);
      } else if (!running) {
        await handleStartBrowser(reqUrl);
      } else {
        await handleNavigate(reqUrl);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchRequest?.id]);

  const handleSaveReportToChat = async () => {
    if (!finalSummary) return;
    try {
      setSavingReport(true);
      const data = await callBrowserApi({
        action: 'save_report',
        goal: goalInput,
        summary: finalSummary,
      });
      if (data.store) onStoreUpdated(data.store);
      toast.success(`${partnerName} 대화창에 조사 보고를 올렸습니다!`);
      onJumpToMainChat();
    } catch (err: any) {
      toast.error(err?.message || '보고 저장 실패');
    } finally {
      setSavingReport(false);
    }
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Top Header + Browser Controls */}
      <div className={`rounded-3xl border p-4 sm:p-5 space-y-3.5 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-500 text-[10.5px] font-black">
              <Monitor size={11} /> 마스터 전용 · 아지트 앱 내 실시간 브라우저
            </div>
            <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
              라이브 브라우저
              {running && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {engine === 'vercel_sandbox' ? '클라우드 실행 중' : '로컬 실행 중'}
                </span>
              )}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!running ? (
              <button
                type="button"
                disabled={booting}
                onClick={() => handleStartBrowser()}
                className="px-4 py-2 rounded-2xl bg-[#0064E0] hover:bg-[#0055C2] disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm"
              >
                {booting ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
                {booting ? '가상 브라우저 켜는 중...' : '브라우저 켜기'}
              </button>
            ) : (
              <>
                {viewerUrl && (
                  <a
                    href={viewerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-3 py-2 rounded-2xl border text-xs font-bold inline-flex items-center gap-1 ${
                      isDark
                        ? 'border-white/15 text-slate-200 hover:bg-white/10'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ExternalLink size={12} /> 크게 보기
                  </a>
                )}
                <button
                  type="button"
                  disabled={stopping}
                  onClick={handleStopBrowser}
                  className="px-3.5 py-2 rounded-2xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5"
                >
                  {stopping ? <Loader2 size={13} className="animate-spin" /> : <PowerOff size={13} />}
                  종료 (요금 정지)
                </button>
              </>
            )}
            {inChat && onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                className={`px-3 py-2 rounded-2xl border text-xs font-bold inline-flex items-center gap-1 ${
                  isDark
                    ? 'border-white/15 text-slate-200 hover:bg-white/10'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title="브라우저는 켠 채로 대화창으로 접기"
              >
                <ChevronDown size={13} /> 접기
              </button>
            )}
          </div>
        </div>

        {/* Address Bar & Quick Bookmarks */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleNavigate();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Globe
              size={14}
              className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
            />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="https://www.naver.com"
              className={`w-full rounded-2xl border pl-9 pr-3 py-2 text-xs font-medium focus:outline-none ${inputCls}`}
            />
          </div>
          <button
            type="submit"
            disabled={navigating || booting}
            className="px-4 py-2 rounded-2xl bg-slate-900 dark:bg-white/15 hover:opacity-90 disabled:opacity-50 text-white text-xs font-black shrink-0"
          >
            {navigating ? '이동 중...' : '이동'}
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_BOOKMARKS.map((bm) => (
            <button
              key={bm.label}
              type="button"
              disabled={booting || navigating}
              onClick={() => handleNavigate(bm.url)}
              className={`px-2.5 py-1 rounded-full border text-[11px] font-bold shrink-0 transition-colors ${
                isDark
                  ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {bm.label}
            </button>
          ))}
        </div>

        {/* AI Autonomous Task Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAgentLoop(false);
          }}
          className={`rounded-2xl border p-3 space-y-2 ${subCardBg}`}
        >
          <p className="text-[11px] font-black flex items-center gap-1.5 text-[#0064E0]">
            <Sparkles size={12} /> {partnerName}에게 브라우저 작업 시키기 (실시간 화면 보고 직접 클릭·조사)
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="예: 네이버에서 대전 한의원 환자 후기 불만 사항을 검색해서 핵심 3줄로 정리해 줘"
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium focus:outline-none ${inputCls}`}
            />
            {agentRunning ? (
              <button
                type="button"
                onClick={() => {
                  stopFlagRef.current = true;
                }}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Square size={11} fill="currentColor" /> 지금 멈춤
              </button>
            ) : (
              <button
                type="submit"
                disabled={booting || !goalInput.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Play size={12} fill="currentColor" /> AI 실행
              </button>
            )}
          </div>
        </form>

        {/* Human Takeover Alert (Login / CAPTCHA) */}
        {needHumanReason && (
          <div className="rounded-2xl border border-amber-400/50 bg-amber-400/15 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 text-xs">
              <Hand size={16} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-amber-700 dark:text-amber-300">
                  원장님의 직접 확인이 필요합니다
                </p>
                <p className={`text-[11px] mt-0.5 ${isDark ? 'text-amber-100/80' : 'text-amber-900/80'}`}>
                  {needHumanReason}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => runAgentLoop(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shrink-0"
            >
              직접 처리 완료 · 이어서 실행
            </button>
          </div>
        )}
      </div>

      {/* Live Viewport Frame */}
      <div className={`rounded-3xl border overflow-hidden ${cardBg}`}>
        <div
          className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <span className={`font-bold truncate ${mutedText}`}>
            {running ? `현재 화면: ${currentUrl}` : '브라우저가 꺼져 있습니다 (켜져 있는 시간만 과금)'}
          </span>

          {running && (
            <div className="flex items-center gap-1.5">
              {viewerUrl && (
                <div className="inline-flex rounded-xl border border-slate-300/30 p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setViewMode('live')}
                    className={`px-2 py-0.5 rounded-lg ${
                      viewMode === 'live' ? 'bg-[#0064E0] text-white' : mutedText
                    }`}
                  >
                    실시간 화면
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('capture')}
                    className={`px-2 py-0.5 rounded-lg ${
                      viewMode === 'capture' ? 'bg-[#0064E0] text-white' : mutedText
                    }`}
                  >
                    AI 시점
                  </button>
                </div>
              )}
              <button
                type="button"
                disabled={manualBusy}
                onClick={() => handleManualAction({ manualAction: 'scroll', direction: 'up' })}
                className={`p-1.5 rounded-lg border ${
                  isDark ? 'border-white/10 hover:bg-white/10' : 'border-slate-200 hover:bg-slate-200'
                }`}
                title="위로 스크롤"
              >
                <ArrowUp size={12} />
              </button>
              <button
                type="button"
                disabled={manualBusy}
                onClick={() => handleManualAction({ manualAction: 'scroll', direction: 'down' })}
                className={`p-1.5 rounded-lg border ${
                  isDark ? 'border-white/10 hover:bg-white/10' : 'border-slate-200 hover:bg-slate-200'
                }`}
                title="아래로 스크롤"
              >
                <ArrowDown size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Screen Canvas */}
        <div className="relative w-full aspect-[16/10] bg-[#0B0E14] flex items-center justify-center">
          {!running ? (
            <div className="text-center p-6 space-y-3 max-w-md">
              <div className="w-14 h-14 rounded-2xl bg-[#0064E0]/15 text-[#0064E0] flex items-center justify-center mx-auto">
                <Monitor size={28} />
              </div>
              <p className="text-sm font-black text-white">아지트 라이브 브라우저 대기 중</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                위 <strong>「브라우저 켜기」</strong>를 누르거나 바로 <strong>「AI 실행」</strong>을 시키면
                아지트 앱 안에서 실시간 브라우저가 열리고 AI가 직접 움직이는 모습을 볼 수 있습니다.
              </p>
              <button
                type="button"
                disabled={booting}
                onClick={() => handleStartBrowser()}
                className="px-5 py-2.5 rounded-2xl bg-[#0064E0] hover:bg-[#0055C2] text-white text-xs font-black inline-flex items-center gap-1.5"
              >
                {booting ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
                지금 브라우저 켜기
              </button>
            </div>
          ) : viewerUrl && viewMode === 'live' ? (
            <iframe
              src={viewerUrl}
              title="아지트 클라우드 라이브 브라우저"
              className="w-full h-full border-0 bg-black"
              allow="clipboard-read; clipboard-write"
            />
          ) : screenshotDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={screenshotDataUrl}
              alt="라이브 브라우저 화면"
              onClick={handleImageClick}
              className="w-full h-full object-contain cursor-crosshair select-none"
              title="화면을 클릭하면 해당 위치를 직접 누릅니다"
            />
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 size={16} className="animate-spin text-[#0064E0]" />
              화면을 불러오는 중...
            </div>
          )}

          {agentRunning && (
            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md text-white text-[11px] font-black inline-flex items-center gap-1.5 border border-white/15">
              <Loader2 size={12} className="animate-spin text-emerald-400" />
              AI가 화면을 보고 조작하는 중...
            </div>
          )}
        </div>

        {/* Manual Quick Input Bar (handy for mobile or local capture mode) */}
        {running && (!viewerUrl || viewMode === 'capture') && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualText.trim()) return;
              handleManualAction({
                manualAction: 'type',
                text: manualText.trim(),
                pressEnter: true,
              });
              setManualText('');
            }}
            className={`px-3.5 py-2.5 border-t flex items-center gap-2 ${
              isDark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <input
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="화면 클릭 후 글자를 입력하고 엔터로 보낼 수 있어요..."
              className={`flex-1 rounded-xl border px-3 py-1.5 text-xs focus:outline-none ${inputCls}`}
            />
            <button
              type="submit"
              disabled={manualBusy || !manualText.trim()}
              className="px-3 py-1.5 rounded-xl bg-[#0064E0] text-white text-xs font-black disabled:opacity-45"
            >
              입력
            </button>
          </form>
        )}

        {running && viewerUrl && (
          <div
            className={`px-4 py-2 border-t text-[11px] flex items-center gap-1.5 ${
              isDark ? 'border-white/10 text-slate-400' : 'border-slate-200 text-slate-500'
            }`}
          >
            <AlertTriangle size={12} className="text-amber-500 shrink-0" />
            <span>
              화면 안을 직접 클릭해 로그인할 수 있습니다. 직접 조작한 뒤 뷰어 상단 <strong>Release control</strong>을 누르면 AI가 이어서 움직입니다.
            </span>
          </div>
        )}
      </div>

      {/* Live Step Log & Final Summary */}
      {(stepLogs.length > 0 || finalSummary) && (
        <div className={`rounded-3xl border p-4 sm:p-5 space-y-3.5 ${cardBg}`}>
          {finalSummary && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-black text-emerald-600 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> AI 조사 완료 보고서
                </p>
                <button
                  type="button"
                  disabled={savingReport}
                  onClick={handleSaveReportToChat}
                  className="px-3 py-1.5 rounded-xl bg-[#0064E0] hover:bg-[#0055C2] disabled:opacity-50 text-white text-[11px] font-black inline-flex items-center gap-1"
                >
                  {savingReport ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                  {partnerName} 대화창에 올리기
                </button>
              </div>
              <p className="text-xs leading-relaxed whitespace-pre-wrap">{finalSummary}</p>
            </div>
          )}

          {stepLogs.length > 0 && (
            <div className="space-y-1.5">
              <p className={`text-[11px] font-black ${mutedText}`}>실시간 행동 기록</p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                {stepLogs.map((log) => (
                  <div
                    key={log.step}
                    className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${subCardBg}`}
                  >
                    <span className="font-black text-[#0064E0] shrink-0">{log.step}단계</span>
                    <span className="flex-1 leading-relaxed">{log.thought}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
