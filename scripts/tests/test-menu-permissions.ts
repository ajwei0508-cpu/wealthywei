import assert from "node:assert/strict";
import {
  checkDirectorRouteAccess,
  resolveClinicMenuPermissions,
} from "@/lib/menuPermissions";

const pendingDir = resolveClinicMenuPermissions({
  email: "pending@clinic.kr",
  role: "director",
  approvalStatus: "pending",
  approvedCategories: ["바른컨설팅"],
});
assert.equal(pendingDir.canUseAiPartner, false);
assert.equal(pendingDir.canUseConsulting, false);
assert.equal(pendingDir.canUseMasterTools, false);

const blockedDir = resolveClinicMenuPermissions({
  email: "blocked@clinic.kr",
  role: "director",
  approvalStatus: "approved",
  isBlocked: true,
  approvedCategories: ["바른컨설팅"],
});
assert.equal(blockedDir.canUseAiPartner, false);
assert.equal(blockedDir.canUseConsulting, false);

const liftingOnly = resolveClinicMenuPermissions({
  email: "lifting@clinic.kr",
  role: "director",
  approvalStatus: "approved",
  approvedCategories: ["바른리프팅"],
});
assert.equal(liftingOnly.canUseAiPartner, true);
assert.equal(liftingOnly.canUseLifting, true);
assert.equal(liftingOnly.canUseConsulting, false);
assert.equal(liftingOnly.canUseHappycall, false);
assert.equal(liftingOnly.canUseMasterTools, false);

const consultingDir = resolveClinicMenuPermissions({
  email: "consult@clinic.kr",
  role: "director",
  approvalStatus: "approved",
  approvedCategories: ["바른컨설팅"],
});
assert.equal(consultingDir.canUseConsulting, true);
assert.equal(consultingDir.canUseHappycall, true);
assert.equal(consultingDir.canUseMasterTools, false);

const staffUser = resolveClinicMenuPermissions({
  email: "staff@clinic.kr",
  role: "staff",
  approvalStatus: "approved",
  approvedCategories: ["바른컨설팅"],
});
assert.equal(staffUser.isStaff, true);
assert.equal(staffUser.canUseAiPartner, false);
assert.equal(staffUser.canUseCareerFinder, false);
assert.equal(staffUser.canUseMasterTools, false);

const masterUser = resolveClinicMenuPermissions(
  {
    email: "wei0508@naver.com",
    role: "director",
    approvalStatus: "approved",
  },
  "wei0508@naver.com"
);
assert.equal(masterUser.isMaster, true);
assert.equal(masterUser.canUseMasterTools, true);

assert.equal(checkDirectorRouteAccess("/lifting", liftingOnly).allowed, true);
assert.equal(checkDirectorRouteAccess("/treatment", liftingOnly).allowed, false);
assert.equal(checkDirectorRouteAccess("/happycall", liftingOnly).allowed, false);
assert.equal(checkDirectorRouteAccess("/master", consultingDir).allowed, false);
assert.equal(checkDirectorRouteAccess("/master", masterUser).allowed, true);

console.log("PASS: test-menu-permissions (all strict menu + route approval scenarios verified)");
