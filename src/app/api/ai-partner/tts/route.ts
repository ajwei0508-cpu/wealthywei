import { NextRequest, NextResponse } from "next/server";
import { PRIVATE_NO_STORE_HEADERS, redactPiiForLlm, requireClinicAuth } from "@/lib/serverSecurity";
import { getServerGeminiApiKey } from "@/lib/gemini";
import {
  cleanTextForSpeech,
  extractAudioBase64FromInteraction,
  getVoicePreset,
} from "@/lib/partnerCharacterCatalog";

export const dynamic = "force-dynamic";

const rateLimitMap = new Map<string, { count: number; timestamp: number }>();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_TTS_PER_MIN = 25;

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

    const resp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": apiKey,
          "Content-Type": "application/json",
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
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [{ voice: preset.geminiVoice }],
          },
        }),
      }
    );

    if (!resp.ok) {
      console.warn("[tts] Gemini TTS non-OK status:", resp.status);
      return NextResponse.json(
        {
          ok: false,
          error:
            resp.status === 429 || resp.status === 402
              ? "현재 아지트 AI 음성 한도에 도달했습니다. 잠시 후 다시 시도해 주세요."
              : "아지트 전용 목소리 연결이 잠시 지연되었습니다. 잠시 후 다시 시도해 주세요.",
        },
        { status: resp.status === 429 || resp.status === 402 ? 429 : 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const json = await resp.json();
    const audioB64 = extractAudioBase64FromInteraction(json);
    if (!audioB64) {
      return NextResponse.json(
        {
          ok: false,
          error: "아지트 음성 데이터를 받지 못했습니다. 잠시 후 다시 시도해 주세요.",
        },
        { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const audioBuffer = Buffer.from(audioB64, "base64");
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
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
