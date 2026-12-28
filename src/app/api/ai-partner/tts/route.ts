import { NextRequest, NextResponse } from "next/server";
import { PRIVATE_NO_STORE_HEADERS, redactPiiForLlm, requireClinicAuth } from "@/lib/serverSecurity";
import { getServerGeminiApiKey } from "@/lib/gemini";
import {
  cleanTextForSpeech,
  getVoicePreset,
} from "@/lib/partnerCharacterCatalog";

export const dynamic = "force-dynamic";

const rateLimitMap = new Map<string, { count: number; timestamp: number }>();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_TTS_PER_MIN = 35;

// Short-lived in-memory LRU cache (raw 24kHz 16-bit PCM) so repeated/pre-warmed lines play in ~5ms
const pcmCache = new Map<string, { bytes: Uint8Array; createdAt: number }>();
const MAX_CACHE_ITEMS = 24;
const CACHE_TTL_MS = 15 * 60 * 1000;

function getCachedPcm(key: string): Uint8Array | null {
  const entry = pcmCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > CACHE_TTL_MS) {
    pcmCache.delete(key);
    return null;
  }
  // Refresh LRU order
  pcmCache.delete(key);
  pcmCache.set(key, entry);
  return entry.bytes;
}

function setCachedPcm(key: string, bytes: Uint8Array) {
  if (bytes.byteLength === 0 || bytes.byteLength > 3 * 1024 * 1024) return;
  if (pcmCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = pcmCache.keys().next().value;
    if (oldestKey) pcmCache.delete(oldestKey);
  }
  pcmCache.set(key, { bytes, createdAt: Date.now() });
}

function extractStreamingDeltaAudioBase64(evt: any): string | null {
  if (!evt || typeof evt !== "object") return null;
  if (
    evt?.delta?.type === "audio" &&
    typeof evt?.delta?.data === "string" &&
    evt.delta.data
  ) {
    return evt.delta.data;
  }
  return null;
}

function extractFinalUnaryAudioBase64(evt: any): string | null {
  if (!evt || typeof evt !== "object") return null;
  if (evt?.output_audio?.data && typeof evt.output_audio.data === "string") {
    return evt.output_audio.data;
  }
  const steps = Array.isArray(evt?.steps) ? evt.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const contents = Array.isArray(steps[i]?.content) ? steps[i].content : [];
    for (let j = contents.length - 1; j >= 0; j--) {
      const part = contents[j];
      if (part?.type === "audio" && typeof part?.data === "string" && part.data) {
        return part.data;
      }
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  const clinicEmail = auth.clinicEmail;
  const now = Date.now();
  const prev = rateLimitMap.get(clinicEmail);
  if (prev && now - prev.timestamp < RATE_WINDOW_MS) {
    if (prev.count >= MAX_TTS_PER_MIN) {
      return NextResponse.json(
        {
          ok: false,
          error: "음성 요청이 잠시 많습니다. 잠시 후 다시 시도해 주세요.",
        },
        { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    prev.count += 1;
  } else {
    rateLimitMap.set(clinicEmail, { count: 1, timestamp: now });
  }

  try {
    const body = await req.json();
    const rawText = String(body?.text || "");
    const safeText = cleanTextForSpeech(redactPiiForLlm(rawText), 420);
    if (!safeText) {
      return NextResponse.json(
        { ok: false, error: "읽을 문장이 비어 있습니다." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const preset = getVoicePreset(body?.voicePresetId);
    const cacheKey = `${preset.id}::${preset.geminiVoice}::${safeText}`;
    const cached = getCachedPcm(cacheKey);
    if (cached) {
      return new NextResponse(Buffer.from(cached), {
        status: 200,
        headers: {
          "Content-Type": "audio/l16; rate=24000; channels=1",
          "X-Azit-Audio-Rate": "24000",
          "X-Azit-Audio-Cache": "HIT",
          ...PRIVATE_NO_STORE_HEADERS,
        },
      });
    }

    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "아지트 전용 목소리 재생을 위해 서버 AI 키 설정이 필요합니다.",
        },
        { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          model: "gemini-3.8-flash-lite-tts",
          input: [
            {
              type: "user_input",
              content: [
                {
                  type: "text",
                  text: safeText,
                  annotations: [
                    {
                      type: "speech_metadata",
                      style: preset.geminiStyle,
                    },
                  ],
                },
              ],
            },
          ],
          response_format: {
            type: "audio",
            mime_type: "audio/l16",
            sample_rate: 24000,
          },
          generation_config: {
            speech_config: [{ voice: preset.geminiVoice }],
          },
          stream: true,
        }),
      }
    );

    if (!upstream.ok || !upstream.body) {
      console.warn("[tts] Gemini streaming TTS non-OK status:", upstream.status);
      return NextResponse.json(
        {
          ok: false,
          error:
            upstream.status === 429 || upstream.status === 402
              ? "현재 아지트 AI 음성 한도에 도달했습니다. 잠시 후 다시 시도해 주세요."
              : "아지트 전용 목소리 연결이 잠시 지연되었습니다. 잠시 후 다시 시도해 주세요.",
        },
        {
          status: upstream.status === 429 || upstream.status === 402 ? 429 : 502,
          headers: PRIVATE_NO_STORE_HEADERS,
        }
      );
    }

    const upstreamCt = upstream.headers.get("content-type") || "";

    // If upstream ever returns non-SSE JSON despite stream=true, handle gracefully
    if (upstreamCt.includes("application/json")) {
      const json = await upstream.json();
      const b64 =
        extractStreamingDeltaAudioBase64(json) || extractFinalUnaryAudioBase64(json);
      if (!b64) {
        return NextResponse.json(
          { ok: false, error: "아지트 음성 데이터를 받지 못했습니다." },
          { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      const bytes = new Uint8Array(Buffer.from(b64, "base64"));
      setCachedPcm(cacheKey, bytes);
      return new NextResponse(Buffer.from(bytes), {
        status: 200,
        headers: {
          "Content-Type": "audio/l16; rate=24000; channels=1",
          "X-Azit-Audio-Rate": "24000",
          ...PRIVATE_NO_STORE_HEADERS,
        },
      });
    }

    // Real-time SSE -> raw 24kHz Linear PCM stream (plays first chunk as soon as synthesized!)
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder("utf-8");
    const collectedChunks: Uint8Array[] = [];
    let collectedBytes = 0;

    const pcmStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let sseBuffer = "";
        let streamedAnyDelta = false;
        let fallbackFinalB64: string | null = null;

        const handleSseLine = (rawLine: string) => {
          const trimmed = rawLine.trim();
          if (!trimmed.startsWith("data:")) return;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") return;
          try {
            const evt = JSON.parse(payload);
            const deltaB64 = extractStreamingDeltaAudioBase64(evt);
            if (deltaB64) {
              const chunk = new Uint8Array(Buffer.from(deltaB64, "base64"));
              if (chunk.byteLength > 0) {
                streamedAnyDelta = true;
                controller.enqueue(chunk);
                if (collectedBytes + chunk.byteLength <= 3 * 1024 * 1024) {
                  collectedChunks.push(chunk);
                  collectedBytes += chunk.byteLength;
                }
              }
            } else if (!streamedAnyDelta) {
              const finalB64 = extractFinalUnaryAudioBase64(evt);
              if (finalB64) fallbackFinalB64 = finalB64;
            }
          } catch {
            // Ignore partial/non-JSON SSE metadata lines
          }
        };

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });

            // Process complete SSE lines immediately
            const lines = sseBuffer.split(/\r?\n/);
            sseBuffer = lines.pop() || "";

            for (const line of lines) {
              handleSseLine(line);
            }
          }

          if (sseBuffer.trim()) {
            handleSseLine(sseBuffer);
          }

          // Only flush final complete payload if no delta chunks were emitted during stream
          if (!streamedAnyDelta && fallbackFinalB64) {
            const chunk = new Uint8Array(Buffer.from(fallbackFinalB64, "base64"));
            if (chunk.byteLength > 0) {
              controller.enqueue(chunk);
              if (chunk.byteLength <= 3 * 1024 * 1024) {
                collectedChunks.push(chunk);
                collectedBytes += chunk.byteLength;
              }
            }
          }

          if (collectedBytes > 0) {
            const full = new Uint8Array(collectedBytes);
            let offset = 0;
            for (const c of collectedChunks) {
              full.set(c, offset);
              offset += c.byteLength;
            }
            setCachedPcm(cacheKey, full);
          }

          controller.close();
        } catch (err) {
          controller.error(err);
        } finally {
          try {
            reader.releaseLock();
          } catch {}
        }
      },
      cancel() {
        try {
          reader.cancel();
        } catch {}
      },
    });

    return new NextResponse(pcmStream, {
      status: 200,
      headers: {
        "Content-Type": "audio/l16; rate=24000; channels=1",
        "X-Azit-Audio-Rate": "24000",
        "X-Azit-Audio-Cache": "MISS",
        ...PRIVATE_NO_STORE_HEADERS,
      },
    });
  } catch (err) {
    console.warn("POST /api/ai-partner/tts error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "아지트 전용 목소리 연결 중 오류가 발생했습니다.",
      },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
