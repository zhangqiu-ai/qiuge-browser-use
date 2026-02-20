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
    const storagePath = this.getStoragePath();
    await fs.mkdir(storagePath, { recursive: true });

    const entries = await fs.readdir(storagePath, { withFileTypes: true });
    const files = entries
      .filter((item) => item.isFile())
      .map((item) => item.name);
    if (files.length === 0) {
      return { summary: "no files found", scanned: 0, removed: 0 };
    }

    const referencedFileNames = await this.collectReferencedFileNames();
    const now = Date.now();
    let removed = 0;
    let skippedTooNew = 0;

    for (const fileName of files) {
      if (referencedFileNames.has(fileName)) {
        continue;
      }

      const fullPath = path.join(storagePath, fileName);
      const stat = await fs.stat(fullPath);
      if (now - stat.mtimeMs < this.minFileAgeMs) {
        skippedTooNew += 1;
        continue;
      }

      await fs.unlink(fullPath);
      removed += 1;
    }

    return {
      summary: `scanned=${files.length}, removed=${removed}, skippedTooNew=${skippedTooNew}`,
      scanned: files.length,
      removed,
      skippedTooNew,
    };
  }

  private getStoragePath(): string {
    const baseDir = process.env.RESOURCES_PATH || process.cwd();
    return path.join(baseDir, "data", "uploads", "chat-files");
  }

  private async collectReferencedFileNames(): Promise<Set<string>> {
    const messages = await this.prisma.chat_message.findMany({
      where: {
        is_deleted: false,
        file_url: { not: null },
      },
      select: { file_url: true },
    });

    const names = new Set<string>();
    for (const item of messages) {
      const fileName = this.extractFileName(item.file_url);
      if (fileName) {
        names.add(fileName);
      }
    }
    return names;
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
