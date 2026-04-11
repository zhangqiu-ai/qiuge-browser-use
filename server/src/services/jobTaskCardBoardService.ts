import type { ExtendedPrismaClient } from "../lib/prisma";

export interface JobTaskCardBoardBuckets {
  today: string[];
  tomorrow: string[];
  dayAfterTomorrow: string[];
  pool: string[];
}

export interface JobTaskCardBoardState {
  version: 1;
  referenceDate?: string;
  buckets: JobTaskCardBoardBuckets;
}

const createEmptyBuckets = (): JobTaskCardBoardBuckets => ({
  today: [],
  tomorrow: [],
  dayAfterTomorrow: [],
  pool: [],
});

const normalizeReferenceDate = (value: unknown): string | undefined => {
  const rawValue = String(value || "").trim();
  if (!rawValue) {
    return undefined;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawValue)) {
    return undefined;
  }

  return rawValue;
};

const sanitizeBucketIds = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();

  return value
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
};

export const normalizeJobTaskCardBoardState = (
  value: unknown,
): JobTaskCardBoardState | null => {
  if (typeof value === "string") {
    try {
      return normalizeJobTaskCardBoardState(JSON.parse(value));
    } catch {
      return null;
    }
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const buckets = (value as { buckets?: Record<string, unknown> }).buckets;
  if (!buckets || typeof buckets !== "object") {
    return null;
  }

  const referenceDate = normalizeReferenceDate(
    (value as { referenceDate?: unknown }).referenceDate,
  );

  return {
    version: 1,
    referenceDate,
    buckets: {
      today: sanitizeBucketIds(buckets.today),
      tomorrow: sanitizeBucketIds(buckets.tomorrow),
      dayAfterTomorrow: sanitizeBucketIds(buckets.dayAfterTomorrow),
      pool: sanitizeBucketIds(buckets.pool),
    },
  };
};

export class JobTaskCardBoardService {
  private prisma: ExtendedPrismaClient;

  constructor(prisma: ExtendedPrismaClient) {
    this.prisma = prisma;
  }

  async getByUser(userId: string): Promise<JobTaskCardBoardState | null> {
    const board = await this.prisma.job_task_card_board.findUnique({
      where: { user_id: userId },
      select: {
        board_state: true,
      },
    });

    if (!board) {
      return null;
    }

    return normalizeJobTaskCardBoardState(board.board_state);
  }

  async updateByUser(
    userId: string,
    state: unknown,
  ): Promise<JobTaskCardBoardState> {
    const normalizedState = normalizeJobTaskCardBoardState(state);

    if (!normalizedState) {
      throw new Error("invalid board state");
    }

    const savedBoard = await this.prisma.job_task_card_board.upsert({
      where: { user_id: userId },
      update: {
        board_state: JSON.stringify(normalizedState),
        updated_at: new Date(),
      },
      create: {
        user_id: userId,
        board_state: JSON.stringify(normalizedState),
        created_at: new Date(),
        updated_at: new Date(),
      },
      select: {
        board_state: true,
      },
    });

    return (
      normalizeJobTaskCardBoardState(savedBoard.board_state) || {
        version: 1,
        buckets: createEmptyBuckets(),
      }
    );
  }
}
