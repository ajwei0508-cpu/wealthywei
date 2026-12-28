'use client';

import { cleanTextForSpeech } from "@/lib/partnerCharacterCatalog";
import type { PartnerVoiceEngine, PartnerVoicePresetId } from "@/types/aiPartner";

export interface SpeakPartnerOptions {
  text: string;
  voicePresetId: PartnerVoicePresetId;
  engine?: PartnerVoiceEngine;
  onStart?: () => void;
  onLevel?: (level: number) => void;
  onEnd?: () => void;
  onFallbackNotice?: (msg: string) => void;
}

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeAudioCtx: AudioContext | null = null;
let activeRafId: number | null = null;
let activeSimTimer: number | null = null;
let activeAbort: AbortController | null = null;
let activeRunToken = 0;

function clearTimersAndAudio() {
  if (activeRafId !== null && typeof window !== "undefined") {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (activeSimTimer !== null && typeof window !== "undefined") {
    window.clearInterval(activeSimTimer);
    activeSimTimer = null;
  }
  if (activeAbort) {
    try {
      activeAbort.abort();
    } catch {}
    activeAbort = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = "";
    } catch {}
    activeAudio = null;
  }
  if (activeObjectUrl && typeof URL !== "undefined") {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {}
    activeObjectUrl = null;
  }
  if (activeAudioCtx) {
    try {
      activeAudioCtx.close();
    } catch {}
    activeAudioCtx = null;
  }
}

export function stopPartnerSpeech() {
  activeRunToken += 1;
  clearTimersAndAudio();
}

export async function speakPartnerText(opts: SpeakPartnerOptions): Promise<void> {
  if (typeof window === "undefined") return;
  stopPartnerSpeech();
  const token = activeRunToken;

  const safeText = cleanTextForSpeech(opts.text, 420);
  if (!safeText) {
    opts.onLevel?.(0);
    opts.onEnd?.();
    return;
  }

  try {
    const controller = new AbortController();
    activeAbort = controller;
    const res = await fetch("/api/ai-partner/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: safeText,
        voicePresetId: opts.voicePresetId,
      }),
      signal: controller.signal,
    });

    if (token !== activeRunToken) return;

    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("audio/")) {
      let notice = "아지트 전용 목소리를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
      try {
        const json = await res.json();
        if (json?.error) notice = json.error;
      } catch {}
      opts.onFallbackNotice?.(notice);
      opts.onLevel?.(0);
      opts.onEnd?.();
      return;
    }

    const blob = await res.blob();
    if (token !== activeRunToken) return;

    const objectUrl = URL.createObjectURL(blob);
    activeObjectUrl = objectUrl;
    const audio = new Audio(objectUrl);
    audio.crossOrigin = "anonymous";
    activeAudio = audio;

    let analyser: AnalyserNode | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        activeAudioCtx = ctx;
        const src = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analyser.connect(ctx.destination);
      }
    } catch {
      analyser = null;
    }

    audio.onplay = () => {
      if (token !== activeRunToken) return;
      opts.onStart?.();
      if (analyser) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (token !== activeRunToken || !analyser) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length / 128;
          opts.onLevel?.(Math.min(1, Math.max(0.08, avg * 1.6)));
          activeRafId = window.requestAnimationFrame(tick);
        };
        activeRafId = window.requestAnimationFrame(tick);
      } else {
        let step = 0;
        activeSimTimer = window.setInterval(() => {
          if (token !== activeRunToken) return;
          step += 1;
          opts.onLevel?.(0.35 + Math.abs(Math.sin(step * 0.9)) * 0.55);
        }, 90);
      }
    };

    audio.onended = () => {
      if (token !== activeRunToken) return;
      clearTimersAndAudio();
      opts.onLevel?.(0);
      opts.onEnd?.();
    };

    audio.onerror = () => {
      if (token !== activeRunToken) return;
      clearTimersAndAudio();
      opts.onFallbackNotice?.("아지트 음성 재생 중 오류가 발생했습니다.");
      opts.onLevel?.(0);
      opts.onEnd?.();
    };

    await audio.play();
  } catch (err: any) {
    if (token !== activeRunToken) return;
    if (err?.name === "AbortError") return;
    opts.onFallbackNotice?.("아지트 전용 목소리 연결이 잠시 지연되었습니다.");
    opts.onLevel?.(0);
    opts.onEnd?.();
  }
}
