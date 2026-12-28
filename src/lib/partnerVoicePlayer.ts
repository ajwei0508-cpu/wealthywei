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

const DEFAULT_SAMPLE_RATE = 24000;
const MAX_CLIENT_CACHE = 20;

// In-memory browser PCM cache so pre-warmed / repeated audio starts in 0ms
const clientPcmCache = new Map<string, Uint8Array>();
const inFlightPrefetches = new Map<string, Promise<Uint8Array | null>>();

let sharedAudioCtx: AudioContext | null = null;
let activeSources: AudioBufferSourceNode[] = [];
let activeAnalyser: AnalyserNode | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeRafId: number | null = null;
let activeAbort: AbortController | null = null;
let activeRunToken = 0;

function getCacheKey(voicePresetId: string, safeText: string): string {
  return `${voicePresetId}::${safeText}`;
}

function putClientCache(key: string, bytes: Uint8Array) {
  if (bytes.byteLength === 0) return;
  if (clientPcmCache.has(key)) clientPcmCache.delete(key);
  if (clientPcmCache.size >= MAX_CLIENT_CACHE) {
    const oldest = clientPcmCache.keys().next().value;
    if (oldest) clientPcmCache.delete(oldest);
  }
  clientPcmCache.set(key, bytes);
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    try {
      sharedAudioCtx = new AudioCtx({ sampleRate: DEFAULT_SAMPLE_RATE });
    } catch {
      sharedAudioCtx = new AudioCtx();
    }
  }
  return sharedAudioCtx;
}

function pcm16ToFloat32(pcmBytes: Uint8Array): Float32Array {
  const sampleCount = Math.floor(pcmBytes.byteLength / 2);
  const floats = new Float32Array(sampleCount);
  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

function clearPlaybackState() {
  if (activeRafId !== null && typeof window !== "undefined") {
    window.cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (activeAbort) {
    try {
      activeAbort.abort();
    } catch {}
    activeAbort = null;
  }
  for (const src of activeSources) {
    try {
      src.onended = null;
      src.stop();
      src.disconnect();
    } catch {}
  }
  activeSources = [];
  if (activeAnalyser) {
    try {
      activeAnalyser.disconnect();
    } catch {}
    activeAnalyser = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = "";
    } catch {}
    activeAudioEl = null;
  }
  if (activeObjectUrl && typeof URL !== "undefined") {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {}
    activeObjectUrl = null;
  }
}

export function stopPartnerSpeech() {
  activeRunToken += 1;
  clearPlaybackState();
}

/**
 * 미리듣기·최근 답변 등을 백그라운드에서 조용히 캐시해 클릭 시 0초 즉시 재생
 */
export async function prefetchPartnerVoice(
  text: string,
  voicePresetId: PartnerVoicePresetId = "azit_signature"
): Promise<void> {
  if (typeof window === "undefined") return;
  const safeText = cleanTextForSpeech(text, 420);
  if (!safeText) return;
  const key = getCacheKey(voicePresetId, safeText);
  if (clientPcmCache.has(key) || inFlightPrefetches.has(key)) return;

  const task = (async (): Promise<Uint8Array | null> => {
    try {
      const res = await fetch("/api/ai-partner/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: safeText, voicePresetId }),
      });
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.includes("audio/l16")) return null;
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength > 0) {
        putClientCache(key, buf);
        return buf;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightPrefetches.delete(key);
    }
  })();

  inFlightPrefetches.set(key, task);
  await task;
}

function startLevelLoop(
  analyser: AnalyserNode,
  token: number,
  onLevel?: (level: number) => void
) {
  if (!onLevel || typeof window === "undefined") return;
  const data = new Uint8Array(analyser.frequencyBinCount);
  const tick = () => {
    if (token !== activeRunToken) return;
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    const avg = sum / data.length / 110;
    onLevel(Math.min(1, Math.max(0.08, avg * 1.55)));
    activeRafId = window.requestAnimationFrame(tick);
  };
  activeRafId = window.requestAnimationFrame(tick);
}

function playCachedPcmBuffer(
  pcmBytes: Uint8Array,
  token: number,
  opts: SpeakPartnerOptions
): boolean {
  const ctx = getOrCreateAudioContext();
  if (!ctx || pcmBytes.byteLength < 4) return false;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  const floats = pcm16ToFloat32(pcmBytes);
  if (floats.length === 0) return false;

  const buffer = ctx.createBuffer(1, floats.length, DEFAULT_SAMPLE_RATE);
  buffer.getChannelData(0).set(floats);

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.connect(ctx.destination);
  activeAnalyser = analyser;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(analyser);
  activeSources.push(source);

  source.onended = () => {
    if (token !== activeRunToken) return;
    clearPlaybackState();
    opts.onLevel?.(0);
    opts.onEnd?.();
  };

  opts.onStart?.();
  startLevelLoop(analyser, token, opts.onLevel);
  source.start(ctx.currentTime + 0.01);
  return true;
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

  // Unlock AudioContext immediately during user gesture for zero-delay start
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  const cacheKey = getCacheKey(opts.voicePresetId, safeText);

  // 1. Instant 0ms playback if already cached in browser
  const cached = clientPcmCache.get(cacheKey);
  if (cached && playCachedPcmBuffer(cached, token, opts)) {
    return;
  }

  // 2. If prefetch is currently almost done, await it instead of issuing a duplicate call
  const pendingPrefetch = inFlightPrefetches.get(cacheKey);
  if (pendingPrefetch) {
    const prefetched = await pendingPrefetch;
    if (token !== activeRunToken) return;
    if (prefetched && playCachedPcmBuffer(prefetched, token, opts)) {
      return;
    }
  }

  // 3. Real-time streaming PCM playback: plays first audio chunk immediately as synthesized!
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

    // Stream raw 24kHz Linear PCM chunks directly into Web Audio API
    if (ct.includes("audio/l16") && res.body && ctx) {
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
      const sampleRate =
        Number(res.headers.get("x-azit-audio-rate")) || DEFAULT_SAMPLE_RATE;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(ctx.destination);
      activeAnalyser = analyser;

      const reader = res.body.getReader();
      let nextStartTime = 0;
      let started = false;
      let leftoverByte: number | null = null;
      let scheduledCount = 0;
      let finishedCount = 0;
      let streamDone = false;
      const cacheParts: Uint8Array[] = [];
      let cacheTotal = 0;

      const checkAllFinished = () => {
        if (token !== activeRunToken) return;
        if (streamDone && finishedCount >= scheduledCount) {
          clearPlaybackState();
          opts.onLevel?.(0);
          opts.onEnd?.();
        }
      };

      const schedulePcmChunk = (rawChunk: Uint8Array) => {
        if (token !== activeRunToken || rawChunk.byteLength === 0) return;

        let combined = rawChunk;
        if (leftoverByte !== null) {
          combined = new Uint8Array(rawChunk.byteLength + 1);
          combined[0] = leftoverByte;
          combined.set(rawChunk, 1);
          leftoverByte = null;
        }
        if (combined.byteLength % 2 === 1) {
          leftoverByte = combined[combined.byteLength - 1];
          combined = combined.subarray(0, combined.byteLength - 1);
        }
        if (combined.byteLength < 2) return;

        cacheParts.push(new Uint8Array(combined));
        cacheTotal += combined.byteLength;

        const floats = pcm16ToFloat32(combined);
        if (floats.length === 0) return;

        const audioBuf = ctx.createBuffer(1, floats.length, sampleRate);
        audioBuf.getChannelData(0).set(floats);

        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(analyser);
        activeSources.push(src);
        scheduledCount += 1;

        src.onended = () => {
          finishedCount += 1;
          checkAllFinished();
        };

        const nowTime = ctx.currentTime;
        if (!started) {
          started = true;
          nextStartTime = nowTime + 0.025;
          opts.onStart?.();
          startLevelLoop(analyser, token, opts.onLevel);
        } else if (nextStartTime < nowTime + 0.005) {
          nextStartTime = nowTime + 0.01;
        }

        src.start(nextStartTime);
        nextStartTime += audioBuf.duration;
      };

      while (true) {
        const { value, done } = await reader.read();
        if (token !== activeRunToken) {
          try {
            reader.cancel();
          } catch {}
          return;
        }
        if (done) break;
        if (value && value.byteLength > 0) {
          schedulePcmChunk(value);
        }
      }

      streamDone = true;

      if (cacheTotal > 0) {
        const full = new Uint8Array(cacheTotal);
        let offset = 0;
        for (const p of cacheParts) {
          full.set(p, offset);
          offset += p.byteLength;
        }
        putClientCache(cacheKey, full);
      }

      if (scheduledCount === 0) {
        clearPlaybackState();
        opts.onFallbackNotice?.("아지트 음성 데이터를 받지 못했습니다. 잠시 후 다시 시도해 주세요.");
        opts.onLevel?.(0);
        opts.onEnd?.();
        return;
      }

      checkAllFinished();
      return;
    }

    // Fallback path if audio/wav is ever returned
    const blob = await res.blob();
    if (token !== activeRunToken) return;
    const objectUrl = URL.createObjectURL(blob);
    activeObjectUrl = objectUrl;
    const audio = new Audio(objectUrl);
    activeAudioEl = audio;
    audio.onplay = () => {
      if (token !== activeRunToken) return;
      opts.onStart?.();
    };
    audio.onended = () => {
      if (token !== activeRunToken) return;
      clearPlaybackState();
      opts.onLevel?.(0);
      opts.onEnd?.();
    };
    audio.onerror = () => {
      if (token !== activeRunToken) return;
      clearPlaybackState();
      opts.onFallbackNotice?.("아지트 음성 재생 중 오류가 발생했습니다.");
      opts.onLevel?.(0);
      opts.onEnd?.();
    };
    await audio.play();
  } catch (err: any) {
    if (token !== activeRunToken) return;
    if (err?.name === "AbortError") return;
    clearPlaybackState();
    opts.onFallbackNotice?.("아지트 전용 목소리 연결이 잠시 지연되었습니다.");
    opts.onLevel?.(0);
    opts.onEnd?.();
  }
}
