import { NextRequest } from "next/server";
import { privateJsonResponse, requireClinicAuth } from "@/lib/serverSecurity";
import {
  issueBarunDeskToken,
  readClinicHappyCallStore,
  revokeBarunDeskToken,
  toPublicBarunDeskStatus,
  writeClinicHappyCallStore,
} from "@/lib/happycallStore";
import {
  enqueueAzitAgentCommand,
  readAzitAgentChannel,
} from "@/lib/azitAgentChannel";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireClinicAuth({ allowStaff: true });
  if (!auth.ok) return auth.response;

  try {
    const clinicEmail = auth.clinicEmail;
    const isDirector = auth.role !== "staff";

    const [store, agentChannel] = await Promise.all([
      readClinicHappyCallStore(clinicEmail),
      readAzitAgentChannel(clinicEmail),
    ]);

    return privateJsonResponse({
      status: {
        ...toPublicBarunDeskStatus(store, isDirector),
        agentChannel,
      },
      canManageToken: isDirector,
    });
  } catch (err: any) {
    console.error("GET /api/happycall/sync error:", err);
    return privateJsonResponse(
      { error: err?.message || "동기화 상태 조회 오류" },
      500
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const clinicEmail = auth.clinicEmail;
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "issue").trim();

    if (action === "clear_reservations") {
      const store = await readClinicHappyCallStore(clinicEmail);
      store.reservations = { updatedAt: new Date().toISOString(), entries: [] };
      await writeClinicHappyCallStore(store);
      const agentChannel = await readAzitAgentChannel(clinicEmail);
      return privateJsonResponse({
        success: true,
        status: {
          ...toPublicBarunDeskStatus(store, true),
          agentChannel,
        },
      });
    }

    if (action === "enqueue_command") {
      const directorName = auth.realName || auth.session.user?.name || "원장님";
      const result = await enqueueAzitAgentCommand(
        clinicEmail,
        body?.commandType,
        body?.params,
        directorName
      );
      if (!result.ok) {
        return privateJsonResponse({ success: false, error: result.error }, 400);
      }
      const store = await readClinicHappyCallStore(clinicEmail);
      return privateJsonResponse({
        success: true,
        command: result.command,
        coalesced: result.coalesced,
        status: {
          ...toPublicBarunDeskStatus(store, true),
          agentChannel: result.channel,
        },
      });
    }

    const { rawToken, status } = await issueBarunDeskToken(clinicEmail);
    const agentChannel = await readAzitAgentChannel(clinicEmail);
    return privateJsonResponse({
      success: true,
      rawToken,
      status: {
        ...status,
        agentChannel,
      },
    });
  } catch (err: any) {
    console.error("POST /api/happycall/sync error:", err);
    return privateJsonResponse(
      { error: err?.message || "아지트 PC 연동 처리 오류" },
      500
    );
  }
}

export async function DELETE() {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  try {
    const clinicEmail = auth.clinicEmail;
    await revokeBarunDeskToken(clinicEmail);
    const [store, agentChannel] = await Promise.all([
      readClinicHappyCallStore(clinicEmail),
      readAzitAgentChannel(clinicEmail),
    ]);
    return privateJsonResponse({
      success: true,
      status: {
        ...toPublicBarunDeskStatus(store, true),
        agentChannel,
      },
    });
  } catch (err: any) {
    console.error("DELETE /api/happycall/sync error:", err);
    return privateJsonResponse(
      { error: err?.message || "토큰 폐기 오류" },
      500
    );
  }
}
