export class CloudToolPermissionGuard {
  assertAllowed() {
    return { allowed: false, reason: "Cloud AI tools are hidden in v1." };
  }
}
