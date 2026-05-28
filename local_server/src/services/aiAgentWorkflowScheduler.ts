import type { AiService } from "./aiService";
import logger from "../utils/logger";

export interface AiAgentWorkflowSchedulerConfig {
  checkIntervalMs: number;
  batchSize: number;
  enabled: boolean;
}

const DEFAULT_CONFIG: AiAgentWorkflowSchedulerConfig = {
  checkIntervalMs: 60 * 1000,
  batchSize: 20,
  enabled: true,
};

export class AiAgentWorkflowScheduler {
  private config: AiAgentWorkflowSchedulerConfig;
  private intervalId: NodeJS.Timeout | null = null;
  private running = false;
  private checking = false;

  constructor(
    private aiService: AiService,
    config: Partial<AiAgentWorkflowSchedulerConfig> = {},
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  start() {
    if (!this.config.enabled) {
      logger.info("[AiAgentWorkflowScheduler] Disabled");
      return;
    }
    if (this.running) {
      logger.info("[AiAgentWorkflowScheduler] Already running");
      return;
    }
    this.running = true;
    logger.info(
      `[AiAgentWorkflowScheduler] Started with interval: ${this.config.checkIntervalMs}ms`,
    );
    void this.runScheduledCheck();
    this.intervalId = setInterval(() => {
      void this.runScheduledCheck();
    }, this.config.checkIntervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.running = false;
    logger.info("[AiAgentWorkflowScheduler] Stopped");
  }

  private async runScheduledCheck() {
    if (this.checking) return;
    this.checking = true;
    try {
      const result = await this.aiService.createDueAgentWorkflowRuns(
        this.config.batchSize,
      );
      if (result.count > 0) {
        logger.info(
          `[AiAgentWorkflowScheduler] Queued ${result.count} due workflow runs`,
        );
      }
    } catch (error) {
      logger.error("[AiAgentWorkflowScheduler] Scheduled check failed", error);
    } finally {
      this.checking = false;
    }
  }
}
