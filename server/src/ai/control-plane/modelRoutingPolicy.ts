export class ModelRoutingPolicy {
  resolveModel(preferredModel?: string | null): string | null {
    return preferredModel || null;
  }
}
