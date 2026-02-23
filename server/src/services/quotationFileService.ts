import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export interface StoredQuotationFile {
  object_path: string;
  file_url: string;
  file_name: string;
  file_size: number;
  file_type: string;
}

export class QuotationFileService {
  private getStoragePath(): string {
    const baseDir = process.env.RESOURCES_PATH || process.cwd();
    return path.join(baseDir, "data", "uploads", "quotation-files");
  }

  private getDateFolderPath(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private normalizeIncomingFileName(name: string): string {
    const trimmed = (name || "未命名文件").trim();
    const noPathChars = trimmed.replace(/[\\/:*?"<>|]/g, "_");
    const noControlChars = noPathChars
      .split("")
      .map((char) => (char.charCodeAt(0) < 32 ? "_" : char))
      .join("");
    return noControlChars.replace(/\s+/g, " ");
  }

  private normalizeSafeObjectPath(objectPath: string): string | null {
    const normalized = objectPath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!normalized || normalized.includes("..")) return null;
    if (path.isAbsolute(normalized)) return null;
    return normalized;
  }

  async storeUploadedFile(
    quotationId: string,
    file: Express.Multer.File,
  ): Promise<StoredQuotationFile> {
    if (!file) throw new Error("file is required");
    const storageRoot = this.getStoragePath();
    const datePath = this.getDateFolderPath(new Date());
    const folder = path.join(storageRoot, quotationId, datePath);
    await fs.mkdir(folder, { recursive: true });

    const originalName = this.normalizeIncomingFileName(file.originalname);
    const hash = crypto.randomUUID().slice(0, 8);
    const storedName = `${Date.now()}-${hash}-${originalName}`;
    const outputPath = path.join(folder, storedName);
    await fs.writeFile(outputPath, file.buffer);

    const objectPath = path.posix.join(quotationId, datePath, storedName);
    return {
      object_path: objectPath,
      file_url: `/api/v1/quotations/${quotationId}/attachments/files/${objectPath}`,
      file_name: storedName,
      file_size: file.size,
      file_type: file.mimetype || "application/octet-stream",
    };
  }

  async getStoredFile(
    objectName: string,
  ): Promise<{ buffer: Buffer; fileName: string } | null> {
    const safePath = this.normalizeSafeObjectPath(objectName);
    if (!safePath) return null;

    const storageRoot = this.getStoragePath();
    const filePath = path.resolve(path.join(storageRoot, safePath));
    if (!filePath.startsWith(path.resolve(storageRoot))) return null;

    try {
      const buffer = await fs.readFile(filePath);
      return { buffer, fileName: path.basename(filePath) };
    } catch {
      return null;
    }
  }

  async removeStoredFile(objectName: string): Promise<void> {
    const safePath = this.normalizeSafeObjectPath(objectName);
    if (!safePath) return;
    const storageRoot = this.getStoragePath();
    const filePath = path.resolve(path.join(storageRoot, safePath));
    if (!filePath.startsWith(path.resolve(storageRoot))) return;
    await fs.rm(filePath, { force: true });
  }
}
