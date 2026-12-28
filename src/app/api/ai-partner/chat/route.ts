import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { privateJsonResponse, redactPiiForLlm, requireClinicAuth } from "@/lib/serverSecurity";
import {
  buildClinicLiveSnapshot,
  generatePartnerChatReply,
  readAiPartnerStore,
  writeAiPartnerStore,
} from "@/lib/aiPartnerEngine";

export const dynamic = "force-dynamic";

const rateLimitMap = new Map<string, { count: number; timestamp: number }>();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQ_PER_MIN = 15;

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  const clinicEmail = auth.clinicEmail;
  const now = Date.now();
  const prev = rateLimitMap.get(clinicEmail);
  if (prev && now - prev.timestamp < RATE_WINDOW_MS) {
    if (prev.count >= MAX_REQ_PER_MIN) {
      return NextResponse.json(
        { ok: false, error: "잠시 후 다시 말씀해 주세요. (1분당 최대 15회)" },
        { status: 429 }
      );
    }
    prev.count += 1;
  } else {
    rateLimitMap.set(clinicEmail, { count: 1, timestamp: now });
  }

  try {
    const body = await req.json();
    const rawMessage = String(body?.message || "").trim();
    if (!rawMessage) {
      return NextResponse.json(
        { ok: false, error: "전달할 내용을 입력해 주세요." },
        { status: 400 }
      );
    }
    const mode: "fast" | "deep" = body?.mode === "deep" ? "deep" : "fast";
    const sideChatId = typeof body?.sideChatId === "string" ? body.sideChatId.trim() : "";
    const safeUserText = redactPiiForLlm(rawMessage).slice(0, 1500);
    const directorName = auth.realName || auth.session.user?.name || "원장";
    const clinicName = auth.clinicName || "바른 회원 한의원";

    const [store, snapshot] = await Promise.all([
      readAiPartnerStore(clinicEmail),
      buildClinicLiveSnapshot(clinicEmail, clinicName, directorName),
    ]);

    const userMsg = {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      role: "user" as const,
      content: safeUserText,
      createdAt: new Date().toISOString(),
    };

    const sideChat = sideChatId
      ? (store.sideChats || []).find((sc) => sc.id === sideChatId)
      : undefined;

    if (sideChat) {
      sideChat.messages.push(userMsg);
      if (sideChat.title === "새 사이드 채팅") {
        sideChat.title = safeUserText.replace(/\s+/g, " ").trim().slice(0, 22) || "사이드 채팅";
      }
      sideChat.updatedAt = userMsg.createdAt;
    } else {
      store.messages.push(userMsg);
    }

    const assistantReply = await generatePartnerChatReply(
      store,
      snapshot,
      safeUserText,
      mode,
      directorName,
      clinicName,
      sideChat ? sideChat.messages : undefined
    );

    if (sideChat) {
      sideChat.messages.push(assistantReply);
      sideChat.updatedAt = assistantReply.createdAt;
    } else {
      store.messages.push(assistantReply);
    }
    store.lastSnapshot = snapshot;
    await writeAiPartnerStore(store);

    return privateJsonResponse({
      ok: true,
      reply: assistantReply,
      store,
      snapshot,
    });
  } catch (err: any) {
    console.error("POST /api/ai-partner/chat error:", err);
    return privateJsonResponse(
      { ok: false, error: err?.message || "대화 처리 중 오류가 발생했습니다." },
      500
    );
  }
}
