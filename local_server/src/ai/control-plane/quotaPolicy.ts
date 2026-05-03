export class QuotaPolicy {
  assertWithinQuota() {
    return { allowed: true, reason: "Quota enforcement is reserved." };
  }
}
