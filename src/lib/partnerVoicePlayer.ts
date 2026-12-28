'use client';

import {
  cleanTextForSpeech,
  getVoicePreset,
} from "@/lib/partnerCharacterCatalog";
import type { PartnerVoiceEngine, PartnerVoicePresetId } from "@/types/aiPartner";

export interface SpeakPartnerOptions {
  text: string;
  voicePresetId: PartnerVoicePresetId;
  engine: PartnerVoiceEngine;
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
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

export function stopPartnerSpeech() {
  activeRunToken += 1;
  clearTimersAndAudio();
}

function pickKoreanBrowserVoice(gender: "female" | "male"): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const koVoices = voices.filter((v) => v.lang?.toLowerCase().includes("ko"));
  if (koVoices.length === 0) return null;

  if (gender === "male") {
    const maleHint = koVoices.find((v) =>
      /(male|man|hyun|min|injoon|bong|jinho|nam|철수|민수|인준|성호)/i.test(v.name)
    );
    if (maleHint) return maleHint;
  } else {
    const femaleHint = koVoices.find((v) =>
      /(female|woman|heami|sunhi|yuna|sora|jihye|seo|선희|유나|혜미|지혜|서연)/i.test(v.name)
    );
    if (femaleHint) return femaleHint;
  }
  return koVoices[0];
}

function speakViaBrowserFree(
  safeText: string,
  presetId: PartnerVoicePresetId,
  token: number,
  opts: SpeakPartnerOptions
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    opts.onLevel?.(0);
    opts.onEnd?.();
    return;
  }
  const preset = getVoicePreset(presetId);
  const utter = new SpeechSynthesisUtterance(safeText);
  utter.lang = "ko-KR";
  utter.pitch = preset.browserPitch;
  utter.rate = preset.browserRate;
  const chosen = pickKoreanBrowserVoice(preset.browserGender);
  if (chosen) utter.voice = chosen;

  let step = 0;
  utter.onstart = () => {
    if (token !== activeRunToken) return;
    opts.onStart?.();
    activeSimTimer = window.setInterval(() => {
      if (token !== activeRunToken) return;
      step += 1;
      const wave = 0.35 + Math.abs(Math.sin(step * 0.85)) * 0.55;
      opts.onLevel?.(Math.min(1, wave));
    }, 90);
  };

  utter.onend = () => {
    if (token !== activeRunToken) return;
    clearTimersAndAudio();
    opts.onLevel?.(0);
    opts.onEnd?.();
  };

  utter.onerror = () => {
    if (token !== activeRunToken) return;
    clearTimersAndAudio();
    opts.onLevel?.(0);
    opts.onEnd?.();
  };

  try {
    window.speechSynthesis.speak(utter);
  } catch {
    clearTimersAndAudio();
    opts.onLevel?.(0);
    opts.onEnd?.();
  }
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

  if (opts.engine === "browser_free") {
    speakViaBrowserFree(safeText, opts.voicePresetId, token, opts);
    return;
  }

  // Try Gemini 3.8 Flash-Lite TTS server proxy first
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
      let notice = "AI 음성 연결이 잠시 어려워 무료 브라우저 목소리로 들려드립니다.";
      try {
        const json = await res.json();
        if (json?.error) notice = json.error;
      } catch {}
      opts.onFallbackNotice?.(notice);
      speakViaBrowserFree(safeText, opts.voicePresetId, token, opts);
      return;
    }

    const blob = await res.blob();
    if (token !== activeRunToken) return;

    const objectUrl = URL.createObjectURL(blob);
    activeObjectUrl = objectUrl;
    const audio = new Audio(objectUrl);
    audio.crossOrigin = "anonymous";
    activeAudio = audio;

    // Attach Web Audio Analyser for real-time lip-sync level (0..1)
    let analyser: AnalyserNode | null = null;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      opts.onFallbackNotice?.("브라우저 무료 목소리로 전환해 들려드립니다.");
      speakViaBrowserFree(safeText, opts.voicePresetId, token, opts);
    };

    await audio.play();
  } catch (err: any) {
    if (token !== activeRunToken) return;
    if (err?.name === "AbortError") return;
    speakViaBrowserFree(safeText, opts.voicePresetId, token, opts);
  }
}
