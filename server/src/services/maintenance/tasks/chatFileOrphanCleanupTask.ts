import fs from "fs/promises";
import path from "path";
import type { ExtendedPrismaClient } from "../../../lib/prisma";
import type {
  MaintenanceTask,
  MaintenanceTaskResult,
} from "../maintenanceTaskScheduler";

export class ChatFileOrphanCleanupTask implements MaintenanceTask {
  name = "chat-file-orphan-cleanup";
  intervalMs: number;
  private prisma: ExtendedPrismaClient;
  private minFileAgeMs: number;

  constructor(params: {
    prisma: ExtendedPrismaClient;
    intervalMs?: number;
    minFileAgeMs?: number;
  }) {
    this.prisma = params.prisma;
    this.intervalMs = params.intervalMs ?? 6 * 60 * 60 * 1000;
    this.minFileAgeMs = params.minFileAgeMs ?? 24 * 60 * 60 * 1000;
  }

  async run(): Promise<MaintenanceTaskResult> {
    const relayStoragePath = this.getRelayStoragePath();
    await fs.mkdir(relayStoragePath, { recursive: true });

    const expiredBlobs = await this.prisma.chat_blob.findMany({
      where: {
        storage_status: { in: ["available", "pending", "expired"] },
        cleanup_after: { lte: new Date() },
      },
    });

    let removed = 0;
    let expiredDeliveries = 0;
    for (const blob of expiredBlobs) {
      const attachmentRefs = await this.prisma.chat_attachment_ref.findMany({
        where: { blob_hash_sha256: blob.hash_sha256 },
      });
      const messageIds = attachmentRefs.map((item) => item.message_id);
      if (messageIds.length) {
        const outstandingDeliveries = await this.prisma.chat_delivery.findMany({
          where: {
            message_id: { in: messageIds },
            status: { in: ["pending", "failed", "in_progress"] },
          },
        });
        if (outstandingDeliveries.length) {
          expiredDeliveries += outstandingDeliveries.length;
          await this.prisma.chat_delivery.updateMany({
            where: { id: { in: outstandingDeliveries.map((item) => item.id) } },
            data: {
              status: "expired",
              failure_reason: "文件已过期",
              updated_at: new Date(),
            },
          });
        }
      }

      try {
        const absolutePath = path.resolve(
          path.join(relayStoragePath, blob.storage_path),
        );
        if (absolutePath.startsWith(path.resolve(relayStoragePath))) {
          await fs.unlink(absolutePath);
          removed += 1;
        }
      } catch {
        // ignore missing files
      }

      await this.prisma.chat_blob.update({
        where: { hash_sha256: blob.hash_sha256 },
        data: {
          storage_status: "deleted",
          available_until: new Date(),
        },
      });
    }

    const legacyRemoved = await this.cleanupLegacyChatFiles();
    return {
      summary: `relayRemoved=${removed}, expiredDeliveries=${expiredDeliveries}, legacyRemoved=${legacyRemoved}`,
      scanned: expiredBlobs.length,
      removed: removed + legacyRemoved,
      expiredDeliveries,
      legacyRemoved,
    };
  }

  private getRelayStoragePath(): string {
    const baseDir = process.env.RESOURCES_PATH || process.cwd();
    return path.join(baseDir, "data", "chat-relay-blobs");
  }

  private async cleanupLegacyChatFiles(): Promise<number> {
    const storagePath = this.getLegacyStoragePath();
    await fs.mkdir(storagePath, { recursive: true });
    const files = await this.walkFiles(storagePath);
    if (!files.length) return 0;

    const messages = await this.prisma.chat_message.findMany({
      where: {
        is_deleted: false,
        file_url: { not: null },
      },
      select: { file_url: true },
    });
    const referencedNames = new Set<string>();
    for (const item of messages) {
      const fileName = this.extractFileName(item.file_url);
      if (fileName) {
        referencedNames.add(fileName);
      }
    }

    const now = Date.now();
    let removed = 0;
    for (const filePath of files) {
      const fileName = path.basename(filePath);
      if (referencedNames.has(fileName)) continue;
      try {
        const stat = await fs.stat(filePath);
        if (now - stat.mtimeMs < this.minFileAgeMs) {
          continue;
        }
        await fs.unlink(filePath);
        removed += 1;
      } catch {
        // ignore
      }
    }
    return removed;
  }

  private getLegacyStoragePath(): string {
    const baseDir = process.env.RESOURCES_PATH || process.cwd();
    return path.join(baseDir, "data", "uploads", "chat-files");
  }

  private async walkFiles(rootPath: string): Promise<string[]> {
    const entries = await fs.readdir(rootPath, { withFileTypes: true });
    const results: string[] = [];
    for (const entry of entries) {
      const absolutePath = path.join(rootPath, entry.name);
      if (entry.isDirectory()) {
        results.push(...(await this.walkFiles(absolutePath)));
      } else if (entry.isFile()) {
        results.push(absolutePath);
      }
    }
    return results;
  }

  private extractFileName(fileUrl: string | null): string | null {
    if (!fileUrl || fileUrl.startsWith("data:")) {
      return null;
    }

    const raw = fileUrl.split("?")[0];
    if (!raw) return null;

    if (!raw.includes("/")) {
      return path.basename(raw);
    }

    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      try {
        const parsed = new URL(raw);
        return path.basename(parsed.pathname);
      } catch {
        return path.basename(raw);
      }
    }

    return path.basename(raw);
  }
}
