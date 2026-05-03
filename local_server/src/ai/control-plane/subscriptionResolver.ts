export class SubscriptionResolver {
  getManagedCloudEntitlement() {
    return {
      enabled: false,
      reason: "Managed cloud subscription is reserved.",
    };
  }
}
