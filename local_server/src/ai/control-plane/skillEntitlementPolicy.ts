export class SkillEntitlementPolicy {
  canUseSkill() {
    return { allowed: false, reason: "AI skill execution is hidden in v1." };
  }
}
