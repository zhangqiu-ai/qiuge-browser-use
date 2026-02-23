import fs from "fs/promises";
import path from "path";
import type { ExtendedPrismaClient } from "../../../lib/prisma";
import type {
  MaintenanceTask,
  MaintenanceTaskResult,
} from "../maintenanceTaskScheduler";

export class QuotationFileOrphanCleanupTask implements MaintenanceTask {
  name = "quotation-file-orphan-cleanup";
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

    const files = await this.walkFiles(storagePath);
    if (files.length === 0) {
      return { summary: "no files found", scanned: 0, removed: 0 };
    }

    const referenced = await this.collectReferencedPaths();
    let removed = 0;
    let skippedTooNew = 0;
    const now = Date.now();

    for (const file of files) {
      const relativePath = path.relative(storagePath, file).replace(/\\/g, "/");
      if (referenced.has(relativePath)) continue;
      const stat = await fs.stat(file);
      if (now - stat.mtimeMs < this.minFileAgeMs) {
        skippedTooNew += 1;
        continue;
      }
      await fs.rm(file, { force: true });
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
    return path.join(baseDir, "data", "uploads", "quotation-files");
  }

  private async walkFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...(await this.walkFiles(fullPath)));
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
    return files;
  }

  private async collectReferencedPaths(): Promise<Set<string>> {
    const quotations = await this.prisma.quotation.findMany({
      select: { attributes: true },
    });
    const names = new Set<string>();
    for (const quotation of quotations) {
      const attrs = (quotation.attributes || {}) as any;
      const attachments = Array.isArray(attrs.attachments)
        ? attrs.attachments
        : [];
      for (const file of attachments) {
        if (file?.object_path)
          names.add(String(file.object_path).replace(/\\/g, "/"));
      }
    }
    return names;
  }
}
