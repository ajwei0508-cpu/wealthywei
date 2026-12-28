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
          fallbackToBrowser: true,
          error: "음성 요청이 잠시 많습니다. 브라우저 무료 음성으로 들려드릴게요.",
        },
        { status: 200 }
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
        { status: 400 }
      );
    }

    const preset = getVoicePreset(body?.voicePresetId);
    const apiKey = getServerGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToBrowser: true,
          error: "서버 AI 음성 키가 없어 브라우저 무료 목소리로 들려드립니다.",
        },
        { status: 200 }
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
      // No retry loops on 401/402/403/429 or any error — immediately signal clean browser fallback
      return NextResponse.json(
        {
          ok: false,
          fallbackToBrowser: true,
          error:
            resp.status === 429 || resp.status === 402
              ? "AI 음성 한도에 도달해 무료 브라우저 목소리로 전환합니다."
              : "AI 음성 연결이 잠시 지연되어 무료 브라우저 목소리로 들려드립니다.",
        },
        { status: 200 }
      );
    }

    const json = await resp.json();
    const audioB64 = extractAudioBase64FromInteraction(json);
    if (!audioB64) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToBrowser: true,
          error: "음성 데이터를 받지 못해 브라우저 무료 목소리로 들려드립니다.",
        },
        { status: 200 }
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
    console.warn("POST /api/ai-partner/tts fallback:", err);
    return NextResponse.json(
      {
        ok: false,
        fallbackToBrowser: true,
        error: "브라우저 무료 목소리로 전환해 들려드립니다.",
      },
      { status: 200 }
    );
  }
}
