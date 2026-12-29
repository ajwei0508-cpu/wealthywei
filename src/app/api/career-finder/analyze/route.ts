import { NextRequest, NextResponse } from "next/server";
import { analyzeWithHybridEngine } from "@/lib/career-finder/engine/hybridPipeline.js";
import { buildDirectorManualV2 } from "@/lib/career-finder/engine/directorManualEngine";
import { collectDirectorRealitySignals } from "@/lib/career-finder/collectRealitySignals";
import { redactPiiForLlm } from "@/lib/serverSecurity";
import {
  verifyCareerFinderAccess,
  readDirectorPrivateStore,
  upsertDirectorHistory,
  getServerAiKeyBundle,
  privateJsonHeaders,
} from "@/lib/career-finder/serverAuthStore";

export const maxDuration = 60;

function sanitizeKnowMePii(profile: any) {
  if (!profile?.knowMeMaterials) return profile;
  const km = profile.knowMeMaterials;
  return {
    ...profile,
    knowMeMaterials: {
      ...km,
      personalNotes:
        typeof km.personalNotes === "string" ? redactPiiForLlm(km.personalNotes) : "",
      interviewAnswers: Array.isArray(km.interviewAnswers)
        ? km.interviewAnswers.map((a: any) => ({
            ...a,
            answer: typeof a?.answer === "string" ? redactPiiForLlm(a.answer) : "",
          }))
        : [],
    },
  };
}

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
    const [existingStore, realitySignals] = await Promise.all([
      readDirectorPrivateStore(auth.ownerEmail),
      collectDirectorRealitySignals(auth.ownerEmail, auth.clinicName, auth.directorName),
    ]);

    let effectiveBody = body;

    if (body && typeof body === "object" && !Array.isArray(body)) {
      const scrubbedProfile = sanitizeKnowMePii(body.profile);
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
        effectiveBody = { ...body, profile: scrubbedProfile, aiConfig: rawAi };
      } else if (body.aiConfig === undefined && defaultServerProvider) {
        effectiveBody = {
          ...body,
          profile: scrubbedProfile,
          aiConfig: {
            mode: "auto",
            provider: defaultServerProvider,
            apiKey: resolvedKeys[defaultServerProvider],
          },
        };
      } else {
        effectiveBody = { ...body, profile: scrubbedProfile };
      }
    }

    const report: any = await analyzeWithHybridEngine(effectiveBody);
    const previousEdition = existingStore.history?.[0] || null;
    const editionNumber = previousEdition
      ? (Number(previousEdition.editionNumber) || existingStore.history.length || 1) + 1
      : 1;

    // Attach Career-Finder 2.0 Director Manual (4 Pillars + 7 Lenses + 20 Fixes + 3/5yr + Staff Card + Diff)
    report.directorManual = buildDirectorManualV2({
      profile: effectiveBody?.profile || {},
      profilingSummary: report?.profilingSummary || {},
      chairVerdict: report?.chairVerdict || {},
      realitySignals,
      previousEdition,
      editionNumber,
    });

    const savedReportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // 로그인한 원장님 본인의 암호화 비공개 저장소에만 저장 (타인 공유 불가)
    try {
      await upsertDirectorHistory(auth.ownerEmail, {
        id: savedReportId,
        savedAt: report?.meta?.analyzedAt || new Date().toISOString(),
        editionNumber,
        profile: effectiveBody?.profile || null,
        report,
        realitySnapshot: realitySignals,
        brainMessages: [],
        brainMemory: [],
      });
    } catch (storeErr: any) {
      console.warn("[CareerFinder] 개인 저장소 자동 저장 경고:", storeErr?.message || "");
    }

    return NextResponse.json(report, {
      status: 200,
      headers: privateJsonHeaders({ "X-Saved-Report-Id": savedReportId }),
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: {
          code: err?.code || "INTERNAL_ERROR",
          message: err?.message || "분석 처리 중 문제가 생겼어요.",
          details: err?.details,
        },
      },
      { status: err?.status || 400, headers: privateJsonHeaders() }
    );
  }
}
