import {
  cloudAuthApi,
  type CloudQuotaSnapshot,
} from "../../api/slice/cloud-auth";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import {
  getDailyQuotaWindow,
  type DailyQuotaBucketKey,
} from "../../../shared/ai/quota";

const MANAGED_AI_SOFT_OVERAGE_LIMIT = 1;

interface ManagedQuotaBucketState {
  snapshot?: CloudQuotaSnapshot;
  pending: number;
  softOverageUsed: number;
}

interface ManagedQuotaActiveRequest {
  streamId: string;
  accountId: string;
  quotaKey: DailyQuotaBucketKey;
  stateKey: string;
  amount: number;
  softOverage: boolean;
}

export interface ManagedQuotaGateResult {
  allowed: boolean;
  quota?: CloudQuotaSnapshot;
  reason?: "quota-disabled" | "quota-exceeded";
  softOverage?: boolean;
}

const bucketStates = new Map<string, ManagedQuotaBucketState>();
const activeRequests = new Map<string, ManagedQuotaActiveRequest>();

export const getManagedQuotaAccountId = (
  userInfo?: { account_id?: string | null; id?: string | null } | null,
) => userInfo?.account_id || userInfo?.id || "cloud";

const quotaStateKey = (
  accountId: string,
  quotaKey: DailyQuotaBucketKey,
  date: string,
) => `${accountId}:${quotaKey}:${date}`;

const currentQuotaDate = () => getDailyQuotaWindow().date;

const findCachedSnapshot = (
  accountId: string,
  quotaKey: DailyQuotaBucketKey,
): CloudQuotaSnapshot | undefined => {
  const today = currentQuotaDate();
  return bucketStates.get(quotaStateKey(accountId, quotaKey, today))?.snapshot;
};

const getBucketState = (
  accountId: string,
  quotaKey: DailyQuotaBucketKey,
  snapshot?: CloudQuotaSnapshot,
) => {
  const date = snapshot?.date || currentQuotaDate();
  const stateKey = quotaStateKey(accountId, quotaKey, date);
  const state = bucketStates.get(stateKey) || {
    pending: 0,
    softOverageUsed: 0,
  };
  if (snapshot) {
    state.snapshot = snapshot;
  }
  bucketStates.set(stateKey, state);
  return { state, stateKey };
};

const decrementPending = (state?: ManagedQuotaBucketState, amount = 1) => {
  if (!state) return;
  state.pending = Math.max(0, state.pending - amount);
};

const consumeLocalQuota = (state?: ManagedQuotaBucketState, amount = 1) => {
  if (!state?.snapshot) return;
  const used = state.snapshot.used + amount;
  state.snapshot = {
    ...state.snapshot,
    used,
    remaining: Math.max(0, state.snapshot.limit - used),
  };
};

export const setManagedQuotaSnapshots = (
  accountId: string,
  snapshots: CloudQuotaSnapshot[],
) => {
  snapshots.forEach((snapshot) => {
    const { state } = getBucketState(accountId, snapshot.key, snapshot);
    state.snapshot = snapshot;
  });
};

export const beginManagedQuotaRequest = ({
  streamId,
  accountId,
  quotaKey,
}: {
  streamId: string;
  accountId: string;
  quotaKey: DailyQuotaBucketKey;
}): ManagedQuotaGateResult => {
  const existing = activeRequests.get(streamId);
  if (existing) {
    return { allowed: true, softOverage: existing.softOverage };
  }

  const snapshot = findCachedSnapshot(accountId, quotaKey);
  const { state, stateKey } = getBucketState(accountId, quotaKey, snapshot);
  const quota = state.snapshot;
  if (quota && quota.limit <= 0) {
    return { allowed: false, quota, reason: "quota-disabled" };
  }

  let softOverage = false;
  if (quota) {
    const effectiveRemaining = quota.limit - quota.used - state.pending;
    if (effectiveRemaining <= 0) {
      if (state.softOverageUsed >= MANAGED_AI_SOFT_OVERAGE_LIMIT) {
        return { allowed: false, quota, reason: "quota-exceeded" };
      }
      softOverage = true;
      state.softOverageUsed += 1;
    }
  }

  state.pending += 1;
  activeRequests.set(streamId, {
    streamId,
    accountId,
    quotaKey,
    stateKey,
    amount: 1,
    softOverage,
  });
  return { allowed: true, quota, softOverage };
};

export const releaseManagedQuotaRequest = (streamId: string) => {
  const active = activeRequests.get(streamId);
  if (!active) return;
  activeRequests.delete(streamId);

  const state = bucketStates.get(active.stateKey);
  decrementPending(state, active.amount);
  if (active.softOverage && state) {
    state.softOverageUsed = Math.max(0, state.softOverageUsed - 1);
  }
};

const syncCompletedManagedQuota = async (active: ManagedQuotaActiveRequest) => {
  const cloudToken = useAuthStore.getState().cloudToken;
  if (!cloudToken) return;

  try {
    const response = await cloudAuthApi.reserveQuota(cloudToken, {
      quotaKey: active.quotaKey,
      amount: active.amount,
      sourceEventId: active.streamId,
      allowOverage: true,
    });
    setManagedQuotaSnapshots(active.accountId, [response.quota]);
  } catch (error) {
    console.warn("[AI] Failed to silently sync managed quota usage", error);
  }
};

export const completeManagedQuotaRequest = (streamId: string) => {
  const active = activeRequests.get(streamId);
  if (!active) return;
  activeRequests.delete(streamId);

  const state = bucketStates.get(active.stateKey);
  decrementPending(state, active.amount);
  consumeLocalQuota(state, active.amount);
  void syncCompletedManagedQuota(active);
};
