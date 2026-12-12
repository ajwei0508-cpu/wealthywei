import { NextRequest, NextResponse } from "next/server";
import { runLivingBrainTurn } from "@/lib/career-finder/engine/livingBrain.js";
import {
  verifyCareerFinderAccess,
  getServerAiKeyBundle,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const auth = await verifyCareerFinderAccess();
  if (!auth.ok) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: auth.error } },
      { status: auth.status, headers: privateJsonHeaders() }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "요청 형식이 올바르지 않아요." } },
      { status: 400, headers: privateJsonHeaders() }
    );
  }

  try {
    const { resolvedKeys, defaultServerProvider } = getServerAiKeyBundle();
    let effectiveBody = body;

    if (body && typeof body === "object" && !Array.isArray(body)) {
      const rawAi =
        body.aiConfig && typeof body.aiConfig === "object" && !Array.isArray(body.aiConfig)
          ? { ...body.aiConfig }
          : null;

      if (rawAi) {
        const isEmptyKey =
          rawAi.apiKey === undefined ||
          rawAi.apiKey === null ||
          (typeof rawAi.apiKey === "string" && !rawAi.apiKey.trim());
        if (rawAi.mode !== "local" && isEmptyKey && rawAi.useServerKey !== false) {
          const targetProvider = rawAi.provider || defaultServerProvider || "gemini";
          if (resolvedKeys[targetProvider]) {
            rawAi.provider = targetProvider;
            rawAi.apiKey = resolvedKeys[targetProvider];
          }
        }
        effectiveBody = { ...body, aiConfig: rawAi };
      } else if (body.aiConfig === undefined && defaultServerProvider) {
        effectiveBody = {
          ...body,
          aiConfig: {
            mode: "auto",
            provider: defaultServerProvider,
            apiKey: resolvedKeys[defaultServerProvider],
          },
        };
      }
    }

    const result = await runLivingBrainTurn(effectiveBody);
    return NextResponse.json(result, { status: 200, headers: privateJsonHeaders() });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: {
          code: err?.code || "INTERNAL_ERROR",
          message: err?.message || "AI 멘토 답변을 만드는 중 문제가 생겼어요.",
          details: err?.details,
        },
      },
      { status: err?.status || 400, headers: privateJsonHeaders() }
    );
  }
}
