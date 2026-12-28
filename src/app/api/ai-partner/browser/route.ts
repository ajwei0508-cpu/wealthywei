import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { privateJsonResponse, requireClinicAuth } from "@/lib/serverSecurity";
import { readAiPartnerStore, writeAiPartnerStore } from "@/lib/aiPartnerEngine";
import {
  navigateLiveBrowser,
  runManualLiveBrowserAction,
  runOneLiveBrowserAgentStep,
  startLiveBrowserSession,
  stopLiveBrowserSession,
} from "@/lib/liveBrowserEngine";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  // 마스터 전용 기능: 일반 원장님 및 직원은 서버 단에서 100% 차단
  if (!auth.isMaster) {
    return privateJsonResponse(
      { ok: false, error: "아지트 라이브 브라우저는 마스터 전용 기능입니다." },
      403
    );
  }

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "start") {
      const url = typeof body?.url === "string" ? body.url : "https://www.naver.com";
      const status = await startLiveBrowserSession(url);
      return privateJsonResponse({ ok: true, ...status });
    }

    if (action === "navigate") {
      const url = String(body?.url || "");
      const status = await navigateLiveBrowser(url);
      return privateJsonResponse({ ok: true, ...status });
    }

    if (action === "manual") {
      const manualAction = String(body?.manualAction || "");
      const allowedManual = new Set(["click", "type", "key", "scroll", "wait"]);
      if (!allowedManual.has(manualAction)) {
        return privateJsonResponse({ ok: false, error: "허용되지 않은 조작입니다." }, 400);
      }
      const status = await runManualLiveBrowserAction({
        action: manualAction as any,
        x: typeof body?.x === "number" ? body.x : undefined,
        y: typeof body?.y === "number" ? body.y : undefined,
        text: typeof body?.text === "string" ? body.text : undefined,
        pressEnter: Boolean(body?.pressEnter),
        key: typeof body?.key === "string" ? body.key : undefined,
        direction: body?.direction === "up" ? "up" : "down",
      });
      return privateJsonResponse({ ok: true, ...status });
    }

    if (action === "step") {
      const goal = String(body?.goal || "").trim();
      if (!goal) {
        return privateJsonResponse({ ok: false, error: "브라우저에 시킬 지시를 입력해 주세요." }, 400);
      }
      const stepNumber = Math.max(1, Math.min(10, Number(body?.stepNumber) || 1));
      const history = Array.isArray(body?.history)
        ? body.history.filter((h: unknown) => typeof h === "string").slice(-10)
        : [];
      const currentUrl = typeof body?.currentUrl === "string" ? body.currentUrl : "";

      const result = await runOneLiveBrowserAgentStep({
        goal,
        stepNumber,
        history,
        currentUrl,
      });
      return privateJsonResponse({ ok: true, ...result });
    }

    if (action === "save_report") {
      const goal = String(body?.goal || "").trim().slice(0, 240);
      const summary = String(body?.summary || "").trim().slice(0, 2000);
      if (!summary) {
        return privateJsonResponse({ ok: false, error: "저장할 보고 내용이 비어 있습니다." }, 400);
      }
      const store = await readAiPartnerStore(auth.clinicEmail);
      const nowIso = new Date().toISOString();
      store.messages = [
        ...(store.messages || []),
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "user" as const,
          content: `[라이브 브라우저 조사] ${goal || "웹 조사 결과"}`,
          createdAt: nowIso,
        },
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "assistant" as const,
          content: `### 🌐 아지트 라이브 브라우저 조사 보고\n\n${summary}`,
          createdAt: nowIso,
          modelUsed: "deep" as const,
        },
      ].slice(-60);
      store.updatedAt = nowIso;
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store });
    }

    if (action === "stop") {
      const res = await stopLiveBrowserSession();
      return privateJsonResponse(res);
    }

    return privateJsonResponse({ ok: false, error: "지원하지 않는 요청입니다." }, 400);
  } catch (err: any) {
    console.error("POST /api/ai-partner/browser error:", err?.message || err);
    return privateJsonResponse(
      { ok: false, error: err?.message || "라이브 브라우저 실행 중 오류가 발생했습니다." },
      500
    );
  }
}
