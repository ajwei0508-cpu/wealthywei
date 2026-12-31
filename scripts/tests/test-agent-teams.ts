import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveClinicMenuPermissions } from "@/lib/menuPermissions";
import {
  AGENT_TEAM_CATALOG,
  canDirectorHireTeam,
  ensureAgentTeamsState,
} from "@/lib/agentTeamCatalog";

const ROOT = process.cwd();

// 1. Exact 13 teams (4 base including patent_ip + 5 consulting + 4 course)
assert.equal(AGENT_TEAM_CATALOG.length, 13);
assert.equal(AGENT_TEAM_CATALOG.filter((t) => t.group === "base").length, 4);
assert.equal(AGENT_TEAM_CATALOG.filter((t) => t.group === "consulting").length, 5);
assert.equal(AGENT_TEAM_CATALOG.filter((t) => t.group === "course").length, 4);
assert.ok(AGENT_TEAM_CATALOG.some((t) => t.id === "patent_ip"));

// 2. Non-master director (EVEN with full 바른컨설팅 approval!) -> 0 accessible
const consultingDirectorPerms = resolveClinicMenuPermissions({
  email: "director@clinic.kr",
  role: "director",
  approvalStatus: "approved",
  approvedCategories: ["바른컨설팅", "바른리프팅", "바른진료법"],
});
assert.equal(
  AGENT_TEAM_CATALOG.filter((t) => canDirectorHireTeam(t.id, consultingDirectorPerms)).length,
  0
);

const sanitizedNonMaster = ensureAgentTeamsState(
  {
    patent_ip: { hired: true },
    barun_consulting: { hired: true },
    barun_lifting: { hired: true },
    cards_finance: { hired: true },
  },
  consultingDirectorPerms
);
assert.equal(Object.values(sanitizedNonMaster).filter((r) => r.hired).length, 0);

// 3. Staff -> 0 accessible
const staffPerms = resolveClinicMenuPermissions({
  email: "staff@clinic.kr",
  role: "staff",
  approvalStatus: "approved",
  approvedCategories: ["바른컨설팅"],
});
assert.equal(
  AGENT_TEAM_CATALOG.filter((t) => canDirectorHireTeam(t.id, staffPerms)).length,
  0
);

// 4. Master -> all 13 teams auto-hired on first init, explicit pause preserved, patent_ip seeded
const masterPerms = resolveClinicMenuPermissions(
  {
    email: "wei0508@naver.com",
    role: "director",
    approvalStatus: "approved",
  },
  "wei0508@naver.com"
);
assert.equal(
  AGENT_TEAM_CATALOG.filter((t) => canDirectorHireTeam(t.id, masterPerms)).length,
  13
);
const masterInit = ensureAgentTeamsState(undefined, masterPerms);
assert.equal(Object.values(masterInit).filter((r) => r.hired).length, 13);
assert.ok(masterInit.patent_ip.lastBriefing?.headline.includes("아지트"));
assert.ok(masterInit.patent_ip.proposals.length >= 2);

const masterWithOnePaused = ensureAgentTeamsState(
  { barun_lifting: { hired: false } },
  masterPerms
);
assert.equal(masterWithOnePaused.barun_lifting.hired, false);
assert.equal(masterWithOnePaused.barun_consulting.hired, true);

// 5. Server API enforces strict Master-only check
const apiSrc = fs.readFileSync(
  path.join(ROOT, "src/app/api/ai-partner/teams/route.ts"),
  "utf8"
);
assert.ok(apiSrc.includes("if (!auth.isMaster)"));
assert.ok(apiSrc.includes("requireClinicAuth({ allowStaff: false })"));

console.log("PASS: test-agent-teams (Master-only 13 teams incl. patent_ip verified)");
