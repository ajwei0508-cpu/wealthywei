import crypto from "node:crypto";
import { NextRequest } from "next/server";
import {
  MASTER_EMAIL,
  privateJsonResponse,
  requireClinicAuth,
  supabaseAdmin,
} from "@/lib/serverSecurity";
import {
  buildClinicLiveSnapshot,
  readAiPartnerStore,
  writeAiPartnerStore,
} from "@/lib/aiPartnerEngine";
import {
  resolveClinicMenuPermissions,
  type ClinicMenuPermissions,
} from "@/lib/menuPermissions";
import {
  AGENT_TEAM_CATALOG,
  AGENT_TEAM_MAP,
  canDirectorHireTeam,
  ensureAgentTeamsState,
} from "@/lib/agentTeamCatalog";
import {
  conveneExecutiveCouncil,
  consultDirectAgentTeam,
  evolveAgentTeam,
  generateAzitConsolidatedReport,
} from "@/lib/agentTeamEngine";
import type { AgentTeamId, ClinicMission } from "@/types/aiPartner";

export const dynamic = "force-dynamic";

async function resolveDirectorPermissionsFromDb(
  clinicEmail: string,
  sessionUser: any
): Promise<ClinicMenuPermissions> {
  const email = clinicEmail.toLowerCase().trim();
  if (email === MASTER_EMAIL) {
    return resolveClinicMenuPermissions(
      {
        email,
        role: "director",
        approvalStatus: "approved",
      },
      MASTER_EMAIL
    );
  }

  const { data: perm } = await supabaseAdmin
    .from("user_permissions")
    .select("approval_status, approved_categories, approved_category, is_blocked")
    .eq("user_email", email)
    .maybeSingle();

  return resolveClinicMenuPermissions(
    {
      email,
      role: "director",
      approvalStatus: perm?.approval_status || sessionUser?.approvalStatus || "pending",
      approvedCategories: Array.isArray(perm?.approved_categories)
        ? perm.approved_categories
        : sessionUser?.approvedCategories || [],
      approvedCategory: perm?.approved_category || sessionUser?.approvedCategory || "",
      isBlocked: Boolean(perm?.is_blocked ?? sessionUser?.isBlocked),
    },
    MASTER_EMAIL
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireClinicAuth({ allowStaff: false });
  if (!auth.ok) return auth.response;

  // 마스터 전용 기능: 일반 원장님 및 직원은 서버 단에서 100% 차단
  if (!auth.isMaster) {
    return privateJsonResponse(
      { ok: false, error: "아지트 발전 전담 AI 팀은 마스터 전용 기능입니다." },
      403
    );
  }

  const clinicEmail = auth.clinicEmail;
  const clinicName = auth.clinicName || "우리 한의원";
  const directorName = auth.realName || "원장";

  try {
    const body = await req.json();
    const action = String(body?.action || "");

    const [perms, store] = await Promise.all([
      resolveDirectorPermissionsFromDb(clinicEmail, auth.session?.user),
      readAiPartnerStore(clinicEmail),
    ]);

    store.agentTeams = ensureAgentTeamsState(store.agentTeams, perms);

    if (action === "hire_all_approved") {
      const hired = body?.hired !== false;
      const nowIso = new Date().toISOString();
      let changedCount = 0;
      for (const def of AGENT_TEAM_CATALOG) {
        if (!canDirectorHireTeam(def.id, perms)) {
          store.agentTeams[def.id] = {
            ...store.agentTeams[def.id],
            hired: false,
          };
          continue;
        }
        store.agentTeams[def.id] = {
          ...store.agentTeams[def.id],
          hired,
          hiredAt: hired ? store.agentTeams[def.id].hiredAt || nowIso : store.agentTeams[def.id].hiredAt,
        };
        changedCount += 1;
      }
      store.updatedAt = nowIso;
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, changedCount, hired });
    }

    if (action === "toggle_hire") {
      const teamId = String(body?.teamId || "") as AgentTeamId;
      const hired = Boolean(body?.hired);
      const def = AGENT_TEAM_MAP[teamId];
      if (!def) {
        return privateJsonResponse({ ok: false, error: "존재하지 않는 팀입니다." }, 400);
      }
      if (hired && !canDirectorHireTeam(teamId, perms)) {
        return privateJsonResponse(
          {
            ok: false,
            error: `「${def.name}」은 ${def.requiredApprovalLabel} 권한이 있는 원장님만 채용할 수 있습니다.`,
          },
          403
        );
      }
      store.agentTeams[teamId] = {
        ...store.agentTeams[teamId],
        hired,
        hiredAt: hired
          ? store.agentTeams[teamId].hiredAt || new Date().toISOString()
          : store.agentTeams[teamId].hiredAt,
      };
      store.updatedAt = new Date().toISOString();
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, team: store.agentTeams[teamId] });
    }

    if (action === "save_rules") {
      const teamId = String(body?.teamId || "") as AgentTeamId;
      const def = AGENT_TEAM_MAP[teamId];
      if (!def) {
        return privateJsonResponse({ ok: false, error: "존재하지 않는 팀입니다." }, 400);
      }
      if (!canDirectorHireTeam(teamId, perms)) {
        return privateJsonResponse(
          {
            ok: false,
            error: `「${def.name}」은 ${def.requiredApprovalLabel} 권한이 필요합니다.`,
          },
          403
        );
      }
      const customRules = String(body?.customRules || "").trim().slice(0, 800);
      store.agentTeams[teamId] = {
        ...store.agentTeams[teamId],
        customRules,
      };
      store.updatedAt = new Date().toISOString();
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, team: store.agentTeams[teamId] });
    }

    if (action === "evolve_team") {
      const teamId = String(body?.teamId || "") as AgentTeamId;
      const focusTopic = String(body?.focusTopic || "").trim().slice(0, 140);
      const def = AGENT_TEAM_MAP[teamId];
      if (!def) {
        return privateJsonResponse({ ok: false, error: "존재하지 않는 팀입니다." }, 400);
      }
      if (!canDirectorHireTeam(teamId, perms)) {
        return privateJsonResponse(
          {
            ok: false,
            error: `「${def.name}」은 ${def.requiredApprovalLabel} 권한이 필요합니다.`,
          },
          403
        );
      }
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      const evolved = await evolveAgentTeam({
        teamId,
        store,
        snapshot,
        perms,
        clinicName,
        directorName,
        focusTopic: focusTopic || undefined,
      });
      await writeAiPartnerStore(store);
      return privateJsonResponse({
        ok: true,
        store,
        snapshot,
        team: evolved.team,
        knowledge: evolved.knowledge,
        newProposals: evolved.newProposals,
      });
    }

    if (action === "adopt_proposal") {
      const teamId = String(body?.teamId || "") as AgentTeamId;
      const proposalId = String(body?.proposalId || "").trim();
      const def = AGENT_TEAM_MAP[teamId];
      if (!def || !proposalId) {
        return privateJsonResponse({ ok: false, error: "제안 정보가 올바르지 않습니다." }, 400);
      }
      if (!canDirectorHireTeam(teamId, perms)) {
        return privateJsonResponse({ ok: false, error: "접근 권한이 없습니다." }, 403);
      }
      const team = store.agentTeams[teamId];
      const pIdx = team.proposals.findIndex((p) => p.id === proposalId);
      if (pIdx === -1) {
        return privateJsonResponse({ ok: false, error: "해당 제안을 찾을 수 없습니다." }, 404);
      }
      const prop = team.proposals[pIdx];
      const nowIso = new Date().toISOString();
      const missionId = `ms_${crypto.randomUUID().slice(0, 8)}`;
      const newMission: ClinicMission = {
        id: missionId,
        target: def.missionTarget,
        title: `[${def.shortName}] ${prop.title}`.slice(0, 80),
        description: `${prop.proposedDesign} (불편 원인: ${prop.userFriction})`.slice(0, 320),
        expectedImpact: prop.expectedImpact.slice(0, 180),
        status: "pending",
        dueLabel: "이번 주",
        createdAt: nowIso,
      };
      store.missions = [newMission, ...(store.missions || [])].slice(0, 30);
      team.proposals[pIdx] = {
        ...prop,
        status: "adopted",
        adoptedMissionId: missionId,
      };
      store.updatedAt = nowIso;
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, mission: newMission });
    }

    if (action === "dismiss_proposal") {
      const teamId = String(body?.teamId || "") as AgentTeamId;
      const proposalId = String(body?.proposalId || "").trim();
      if (!AGENT_TEAM_MAP[teamId] || !proposalId) {
        return privateJsonResponse({ ok: false, error: "잘못된 요청입니다." }, 400);
      }
      const team = store.agentTeams[teamId];
      team.proposals = team.proposals.map((p) =>
        p.id === proposalId ? { ...p, status: "dismissed" } : p
      );
      store.updatedAt = new Date().toISOString();
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store });
    }

    if (action === "consolidated_report") {
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      const { reportText, hiredTeamIds } = await generateAzitConsolidatedReport({
        store,
        snapshot,
        perms,
        clinicName,
        directorName,
      });
      const nowIso = new Date().toISOString();
      store.messages = [
        ...(store.messages || []),
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "user" as const,
          content: "채용된 전체 AI 팀 종합 보고서 올려줘",
          createdAt: nowIso,
        },
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "assistant" as const,
          content: reportText,
          createdAt: nowIso,
          modelUsed: "deep" as const,
        },
      ].slice(-60);
      store.updatedAt = nowIso;
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, snapshot, reportText, hiredTeamIds });
    }

    if (action === "executive_council") {
      const topic = String(body?.topic || "").trim();
      const requestedTeamIds = Array.isArray(body?.teamIds)
        ? (body.teamIds.filter((id: unknown) => typeof id === "string") as AgentTeamId[])
        : undefined;
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      const council = await conveneExecutiveCouncil({
        topic,
        requestedTeamIds,
        store,
        snapshot,
        perms,
        clinicName,
        directorName,
      });
      const botName = store.character?.name || "아지트";
      const transcript = [
        `### 🏛️ 임원회의 결과 — ${council.topic}`,
        ...council.statements.map(
          (s) => `**${s.teamName}** (${s.roleTitle})\n- ${s.opinion}\n- 👉 추천 실행: ${s.keyAction}`
        ),
        `### ✨ ${botName} 총괄 최종 결론\n${council.azitConclusion}`,
      ].join("\n\n");

      const nowIso = new Date().toISOString();
      store.messages = [
        ...(store.messages || []),
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "user" as const,
          content: `[임원회의 소집] ${council.topic}`,
          createdAt: nowIso,
        },
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "assistant" as const,
          content: transcript,
          createdAt: nowIso,
          modelUsed: "deep" as const,
        },
      ].slice(-60);
      store.updatedAt = nowIso;
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, snapshot, council });
    }

    if (action === "ask_team") {
      const teamId = String(body?.teamId || "") as AgentTeamId;
      const message = String(body?.message || "").trim();
      const forceDeep = body?.mode === "deep";
      const def = AGENT_TEAM_MAP[teamId];
      if (!def) {
        return privateJsonResponse({ ok: false, error: "존재하지 않는 팀입니다." }, 400);
      }
      if (!canDirectorHireTeam(teamId, perms)) {
        return privateJsonResponse(
          {
            ok: false,
            error: `「${def.name}」은 ${def.requiredApprovalLabel} 권한이 필요합니다.`,
          },
          403
        );
      }
      const snapshot = await buildClinicLiveSnapshot(clinicEmail, clinicName, directorName);
      const result = await consultDirectAgentTeam({
        teamId,
        message,
        store,
        snapshot,
        perms,
        clinicName,
        directorName,
        forceDeep,
      });
      const nowIso = new Date().toISOString();
      store.messages = [
        ...(store.messages || []),
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "user" as const,
          content: `@${def.name} ${message}`,
          createdAt: nowIso,
        },
        {
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          role: "assistant" as const,
          content: result.replyText,
          createdAt: nowIso,
          modelUsed: result.modelUsed,
        },
      ].slice(-60);
      store.updatedAt = nowIso;
      await writeAiPartnerStore(store);
      return privateJsonResponse({ ok: true, store, snapshot, reply: result });
    }

    return privateJsonResponse({ ok: false, error: "지원하지 않는 팀 요청입니다." }, 400);
  } catch (err: any) {
    console.error("POST /api/ai-partner/teams error:", err);
    return privateJsonResponse(
      { ok: false, error: err?.message || "AI 팀 처리 중 오류가 발생했습니다." },
      500
    );
  }
}
