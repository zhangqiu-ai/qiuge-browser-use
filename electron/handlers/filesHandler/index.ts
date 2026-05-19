import {
  mkdir,
  rename,
  readFile,
  writeFile,
  access,
  readdir,
  rm,
  stat,
} from "fs/promises";
import { spawn } from "child_process";
import { createHash } from "crypto";
import path from "path";
import { BrowserWindow, dialog, shell } from "electron";
import * as XLSX from "xlsx";
import { getStorageRootConfigSnapshot } from "../../common/storageConfig";

type PreviewDirectoryEntry = {
  name: string;
  path: string;
  kind: "file" | "directory";
  size: number;
  modifiedAt?: string;
};

const TEXT_PREVIEW_LIMIT = 4 * 1024 * 1024;
const JSON_PREVIEW_LIMIT = 2 * 1024 * 1024;
const DOCUMENT_PREVIEW_LIMIT = 24 * 1024 * 1024;
const DIRECTORY_PREVIEW_LIMIT = 200;
const SHEET_PREVIEW_LIMIT = 5;
const SHEET_ROW_LIMIT = 160;
const SHEET_COLUMN_LIMIT = 32;
const BINARY_PREVIEW_LIMIT = 64 * 1024;
const EDITABLE_TEXT_LIMIT = 12 * 1024 * 1024;

const imagePreviewExtensions = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "svg",
  "bmp",
  "ico",
  "avif",
  "tif",
  "tiff",
]);

const audioPreviewExtensions = new Set(["mp3", "wav", "ogg", "m4a"]);
const videoPreviewExtensions = new Set(["mp4", "webm", "mov", "mkv"]);
const spreadsheetPreviewExtensions = new Set([
  "xls",
  "xlsx",
  "csv",
  "tsv",
  "ods",
]);
const documentPreviewExtensions = new Set(["docx", "docm"]);
const fallbackSystemOpenExtensions = new Set(["doc", "ppt", "pptx"]);
const textPreviewExtensions = new Set([
  "txt",
  "md",
  "json",
  "jsonc",
  "xml",
  "html",
  "htm",
  "css",
  "js",
  "mjs",
  "jsx",
  "ts",
  "tsx",
  "yaml",
  "yml",
  "log",
  "ini",
  "env",
  "sql",
  "py",
  "java",
  "c",
  "cc",
  "cpp",
  "h",
  "hpp",
  "cs",
  "go",
  "rs",
  "sh",
  "bat",
  "ps1",
  "vue",
  "svelte",
  "rtf",
  "dxf",
]);

const codePreviewExtensions = new Set([
  "js",
  "mjs",
  "jsx",
  "ts",
  "tsx",
  "css",
  "scss",
  "less",
  "html",
  "htm",
  "xml",
  "sql",
  "py",
  "java",
  "c",
  "cc",
  "cpp",
  "h",
  "hpp",
  "cs",
  "go",
  "rs",
  "sh",
  "bat",
  "ps1",
  "vue",
  "svelte",
  "yaml",
  "yml",
]);

const previewMimeTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  bmp: "image/bmp",
  ico: "image/x-icon",
  avif: "image/avif",
  tif: "image/tiff",
  tiff: "image/tiff",
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  json: "application/json",
  jsonc: "application/json",
  xml: "application/xml",
  html: "text/html",
  htm: "text/html",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  jsx: "text/javascript",
  ts: "text/plain",
  tsx: "text/plain",
  yaml: "text/yaml",
  yml: "text/yaml",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  docm: "application/vnd.ms-word.document.macroEnabled.12",
};

const dwgVersionMap: Record<string, string> = {
  AC1012: "AutoCAD R13",
  AC1014: "AutoCAD R14",
  AC1015: "AutoCAD 2000",
  AC1018: "AutoCAD 2004",
  AC1021: "AutoCAD 2007",
  AC1024: "AutoCAD 2010",
  AC1027: "AutoCAD 2013",
  AC1032: "AutoCAD 2018+",
};

const getPreviewExtension = (filePath: string) =>
  path.extname(filePath).replace(/^\./, "").toLowerCase();

const getPreviewMimeType = (filePath: string) => {
  const extension = getPreviewExtension(filePath);
  return previewMimeTypes[extension] || "application/octet-stream";
};

const toLocalMediaUrl = (filePath: string) =>
  `local-media://file/${encodeURIComponent(filePath)}`;

const formatPreviewDate = (value?: Date) => value?.toISOString();

const createFileRevision = async (
  filePath: string,
): Promise<import("../../../frontend/types").FileSourceRevision> => {
  const info = await stat(filePath);
  if (!info.isFile()) {
    return {
      size: info.size,
      modifiedAt: formatPreviewDate(info.mtime),
    };
  }
  if (info.size > 64 * 1024 * 1024) {
    return {
      size: info.size,
      modifiedAt: formatPreviewDate(info.mtime),
    };
  }
  const buffer = await readFile(filePath);
  return {
    size: info.size,
    modifiedAt: formatPreviewDate(info.mtime),
    sha1: createHash("sha1").update(buffer).digest("hex"),
  };
};

const sortPreviewEntries = (entries: PreviewDirectoryEntry[]) =>
  [...entries].sort((left, right) => {
    if (left.kind === right.kind) {
      return left.name.localeCompare(right.name, "zh-CN");
    }
    return left.kind === "directory" ? -1 : 1;
  });

const decodeUtf16Be = (buffer: Buffer) => {
  const normalized = Buffer.from(buffer);
  for (let index = 0; index < normalized.length - 1; index += 2) {
    const current = normalized[index];
    normalized[index] = normalized[index + 1];
    normalized[index + 1] = current;
  }
  return normalized.toString("utf16le");
};

const decodeTextBuffer = (buffer: Buffer) => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xef &&
    buffer[1] === 0xbb &&
    buffer[2] === 0xbf
  ) {
    return buffer.subarray(3).toString("utf8");
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le");
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return decodeUtf16Be(buffer.subarray(2));
  }

  const utf8Text = buffer.toString("utf8");
  const replacementCount = (utf8Text.match(/\uFFFD/g) || []).length;
  if (
    replacementCount > 0 &&
    replacementCount / Math.max(utf8Text.length, 1) > 0.02
  ) {
    const looksUtf16Le =
      buffer.length > 4 &&
      buffer.subarray(1, Math.min(buffer.length, 80)).includes(0x00);
    if (looksUtf16Le) {
      return buffer.toString("utf16le").split("\u0000").join("");
    }
  }

  return utf8Text;
};

const detectTextEncoding = (
  buffer: Buffer,
): import("../../../frontend/types").FileWorkbenchEditableContent["encoding"] => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xef &&
    buffer[1] === 0xbb &&
    buffer[2] === 0xbf
  ) {
    return "utf8";
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return "utf16le";
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return "utf16be";
  }
  return "utf8";
};

const normalizeTextPreview = (filePath: string, text: string) => {
  const extension = getPreviewExtension(filePath);
  if (extension === "json" || extension === "jsonc") {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }
  return text;
};

const getTextLanguage = (filePath: string) => {
  const extension = getPreviewExtension(filePath);
  if (!extension) return undefined;
  if (extension === "json" || extension === "jsonc") return "json";
  if (extension === "md") return "markdown";
  if (extension === "yml" || extension === "yaml") return "yaml";
  if (extension === "xml") return "xml";
  if (extension === "html" || extension === "htm") return "html";
  if (extension === "css") return "css";
  if (["js", "mjs", "jsx"].includes(extension)) return "javascript";
  if (["ts", "tsx"].includes(extension)) return "typescript";
  if (extension === "sql") return "sql";
  return extension;
};

const getPreviewViewerType = (
  filePath: string,
  mimeType: string,
): import("../../../frontend/types").FilePreviewDescriptor["viewerType"] => {
  const extension = getPreviewExtension(filePath);

  if (imagePreviewExtensions.has(extension) || mimeType.startsWith("image/")) {
    return "image";
  }
  if (extension === "pdf" || mimeType === "application/pdf") {
    return "pdf";
  }
  if (audioPreviewExtensions.has(extension) || mimeType.startsWith("audio/")) {
    return "audio";
  }
  if (videoPreviewExtensions.has(extension) || mimeType.startsWith("video/")) {
    return "video";
  }
  if (spreadsheetPreviewExtensions.has(extension)) {
    return "spreadsheet";
  }
  if (documentPreviewExtensions.has(extension)) {
    return "document";
  }
  if (extension === "json" || extension === "jsonc") {
    return "json";
  }
  if (
    textPreviewExtensions.has(extension) ||
    mimeType.startsWith("text/") ||
    mimeType === "application/json" ||
    mimeType === "application/xml"
  ) {
    return codePreviewExtensions.has(extension) ? "code" : "text";
  }
  if (fallbackSystemOpenExtensions.has(extension)) {
    return "fallback";
  }
  return "binary";
};

const getWorkbenchEditorType = (
  viewerType: import("../../../frontend/types").FilePreviewViewerType,
  extension: string,
): import("../../../frontend/types").FileWorkbenchEditorType => {
  if (extension === "md") return "markdown";
  if (extension === "json" || extension === "jsonc") return "json";
  if (viewerType === "audio" || viewerType === "video") return "media";
  return viewerType;
};

const canEditInWorkbench = (
  viewerType: import("../../../frontend/types").FilePreviewViewerType,
  extension: string,
  size: number,
) => {
  if (
    (viewerType === "text" || viewerType === "code" || viewerType === "json") &&
    size <= EDITABLE_TEXT_LIMIT
  ) {
    return true;
  }

  if (
    viewerType === "image" &&
    ["png", "jpg", "jpeg", "webp", "bmp"].includes(extension)
  ) {
    return true;
  }

  if (viewerType === "audio" || viewerType === "video") {
    return true;
  }

  return false;
};

const canDirectSaveInWorkbench = (
  viewerType: import("../../../frontend/types").FilePreviewViewerType,
  extension: string,
  size: number,
) =>
  canEditInWorkbench(viewerType, extension, size) &&
  (viewerType === "text" || viewerType === "code" || viewerType === "json");

const loadSpreadsheetPreview = (buffer: Buffer) => {
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    raw: false,
  });

  return workbook.SheetNames.slice(0, SHEET_PREVIEW_LIMIT).map((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const sheetRange = XLSX.utils.decode_range(sheet["!ref"] || "A1:A1");
    const rowCount = sheetRange.e.r - sheetRange.s.r + 1;
    const columnCount = sheetRange.e.c - sheetRange.s.c + 1;
    const truncatedRows = rowCount > SHEET_ROW_LIMIT;
    const truncatedColumns = columnCount > SHEET_COLUMN_LIMIT;
    const previewRange = XLSX.utils.encode_range({
      s: sheetRange.s,
      e: {
        r: Math.min(sheetRange.e.r, sheetRange.s.r + SHEET_ROW_LIMIT - 1),
        c: Math.min(sheetRange.e.c, sheetRange.s.c + SHEET_COLUMN_LIMIT - 1),
      },
    });
    const previewSheet = {
      ...sheet,
      "!ref": previewRange,
    };
    const html = XLSX.utils.sheet_to_html(previewSheet, {
      id: `tools-preview-${sheetName}`,
    });

    return {
      name: sheetName,
      html,
      rowCount,
      columnCount,
      truncated: truncatedRows || truncatedColumns,
      truncatedRows,
      truncatedColumns,
    };
  });
};

const loadDirectoryPreview = async (dirPath: string) => {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const rows = await Promise.all(
    entries.slice(0, DIRECTORY_PREVIEW_LIMIT).map(async (entry) => {
      const targetPath = path.join(dirPath, entry.name);
      const info = await stat(targetPath);
      return {
        name: entry.name,
        path: targetPath,
        kind: entry.isDirectory() ? "directory" : "file",
        size: entry.isDirectory() ? 0 : info.size,
        modifiedAt: formatPreviewDate(info.mtime),
      } satisfies PreviewDirectoryEntry;
    }),
  );

  return {
    entries: sortPreviewEntries(rows),
    totalCount: entries.length,
    truncated: entries.length > DIRECTORY_PREVIEW_LIMIT,
  };
};

const extractAsciiPreview = (buffer: Buffer) => {
  const asciiText = buffer
    .toString("latin1")
    .replace(/[^\x20-\x7e]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return asciiText.slice(0, 400);
};

const toHexPreview = (buffer: Buffer) => {
  const target = buffer.subarray(0, Math.min(buffer.length, 256));
  const lines: string[] = [];
  for (let index = 0; index < target.length; index += 16) {
    const chunk = target.subarray(index, index + 16);
    const hex = Array.from(chunk)
      .map((value) => value.toString(16).padStart(2, "0"))
      .join(" ");
    const ascii = Array.from(chunk)
      .map((value) =>
        value >= 32 && value <= 126 ? String.fromCharCode(value) : ".",
      )
      .join("");
    lines.push(
      `${index.toString(16).padStart(4, "0")}  ${hex.padEnd(47, " ")}  ${ascii}`,
    );
  }
  return lines.join("\n");
};

const detectBinaryLabel = (filePath: string, buffer: Buffer) => {
  const extension = getPreviewExtension(filePath);
  if (extension === "dwg") {
    const signature = buffer.subarray(0, 6).toString("ascii");
    return dwgVersionMap[signature]
      ? `DWG 图纸 (${dwgVersionMap[signature]})`
      : "DWG 图纸";
  }
  if (extension === "doc") return "Word 文档 (.doc)";
  if (extension === "ppt" || extension === "pptx") {
    return "PowerPoint 演示文稿";
  }
  if (extension === "zip" || extension === "7z" || extension === "rar") {
    return "压缩文件";
  }
  return undefined;
};

const buildBinarySummary = (filePath: string, buffer: Buffer) => {
  const extension = getPreviewExtension(filePath);
  if (extension === "dwg") {
    const signature = buffer.subarray(0, 6).toString("ascii");
    return dwgVersionMap[signature]
      ? `检测到 DWG 文件头 ${signature}，对应 ${dwgVersionMap[signature]}。`
      : "检测到 DWG 二进制文件，当前以内置摘要方式展示。";
  }
  if (extension === "doc") {
    return "检测到旧版 Word 文档，当前以内置二进制摘要方式展示。";
  }
  return "当前文件格式暂不支持完整内嵌预览，以下展示文件头摘要与可提取文本片段。";
};

const sanitizeFileName = (name: string): string => {
  const cleaned = (name || "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");
  return cleaned || "未命名文件";
};

const toBinaryBuffer = (content: unknown): Buffer => {
  if (Buffer.isBuffer(content)) return content;
  if (typeof content === "string") return Buffer.from(content, "base64");
  if (content instanceof ArrayBuffer) return Buffer.from(content);
  if (ArrayBuffer.isView(content)) {
    return Buffer.from(content.buffer, content.byteOffset, content.byteLength);
  }
  if (Array.isArray(content)) return Buffer.from(content);
  if (
    content &&
    typeof content === "object" &&
    Array.isArray((content as { data?: unknown }).data)
  ) {
    return Buffer.from((content as { data: number[] }).data);
  }
  throw new Error("Unsupported binary file content");
};

const resolveUniquePath = async (
  rootDir: string,
  fileName: string,
): Promise<string> => {
  const ext = path.extname(fileName);
  const base = ext ? path.basename(fileName, ext) : fileName;
  let index = 0;
  while (index < 10000) {
    const candidate = index === 0 ? `${base}${ext}` : `${base}(${index})${ext}`;
    const candidatePath = path.join(rootDir, candidate);
    try {
      await access(candidatePath);
      index += 1;
    } catch {
      return candidatePath;
    }
  }
  throw new Error("unable to resolve unique file path");
};

const writeDataUrl = async (targetPath: string, dataUrl: string) => {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid image payload");
  }
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || "";
  const buffer = isBase64
    ? Buffer.from(payload, "base64")
    : Buffer.from(decodeURIComponent(payload), "utf8");
  await writeFile(targetPath, buffer);
};

const runFfmpeg = async (args: string[]) =>
  await new Promise<{ ok: true } | { ok: false; message: string }>(
    (resolve) => {
      const processRef = spawn("ffmpeg", args, {
        windowsHide: true,
      });
      const errorChunks: Buffer[] = [];

      processRef.stderr.on("data", (chunk: Buffer) => {
        errorChunks.push(chunk);
      });

      processRef.on("error", (error) => {
        resolve({
          ok: false,
          message:
            error.message.includes("ENOENT") || error.message.includes("spawn")
              ? "未找到 FFmpeg，请先安装或配置可执行文件。"
              : error.message,
        });
      });

      processRef.on("close", (code) => {
        if (code === 0) {
          resolve({ ok: true });
          return;
        }
        resolve({
          ok: false,
          message:
            Buffer.concat(errorChunks).toString("utf8").trim() ||
            `FFmpeg exited with code ${code}`,
        });
      });
    },
  );

export const filesHandler = {
  // 保存到本地json文件
  saveToLocalFileJson: async (data: any, filename: string) => {
    try {
      const jsonData = JSON.stringify(data, null, 2);
      await writeFile(filename, jsonData, "utf8");
      return true;
    } catch (error) {
      console.error("Failed to save file:", error);
      return false;
    }
  },

  // 读取本地json文件数据
  readLocalFileJson: async (filePath: string) => {
    try {
      console.log("json path", filePath);

      const json = await readFile(filePath, "utf-8");
      return JSON.parse(json);
    } catch (error) {
      console.error("Failed to read file:", error);
      return null;
    }
  },

  getDefaultChatReceiveRootPath: async () => {
    const snapshot = await getStorageRootConfigSnapshot();
    await mkdir(snapshot.layout.chatReceived, { recursive: true });
    return snapshot.layout.chatReceived;
  },

  saveBinaryFile: async (
    rootDir: string,
    preferredName: string,
    binaryContent: unknown,
  ) => {
    try {
      const fallbackRoot = await filesHandler.getDefaultChatReceiveRootPath();
      const targetRoot = path.resolve(rootDir || fallbackRoot);
      await mkdir(targetRoot, { recursive: true });

      const normalizedName = sanitizeFileName(preferredName);
      const targetPath = await resolveUniquePath(targetRoot, normalizedName);
      const buffer = toBinaryBuffer(binaryContent);
      await writeFile(targetPath, buffer);
      return {
        ok: true,
        path: targetPath,
        fileName: path.basename(targetPath),
      };
    } catch (error) {
      console.error("Failed to save binary file:", error);
      return {
        ok: false,
        error: error instanceof Error ? error.message : "保存文件失败",
      };
    }
  },

  // 打开文件所在目录并选中文件
  openFileDirectory: async (filePath: string) => {
    try {
      // 使用 showItemInFolder 打开文件所在目录并选中文件
      shell.showItemInFolder(filePath);
      return true;
    } catch (error) {
      console.error("Failed to open file directory:", error);
      return false;
    }
  },

  openFile: async (filePath: string) => {
    try {
      const openResult = await shell.openPath(filePath);
      return openResult === "";
    } catch (error) {
      console.error("Failed to open file:", error);
      return false;
    }
  },

  previewLocalFile: async (
    mainWindow: BrowserWindow,
    filePath: string,
    displayName?: string,
  ) => {
    try {
      if (process.platform !== "darwin") {
        return {
          ok: false as const,
          mode: "unsupported" as const,
        };
      }

      if (!mainWindow || mainWindow.isDestroyed()) {
        return {
          ok: false as const,
          mode: "error" as const,
          message: "Main window is not available",
        };
      }

      mainWindow.previewFile(filePath, displayName);
      return {
        ok: true as const,
        mode: "native" as const,
      };
    } catch (error) {
      console.error("Failed to preview local file:", error);
      return {
        ok: false as const,
        mode: "error" as const,
        message: error instanceof Error ? error.message : "Preview failed",
      };
    }
  },

  closeFilePreview: async (mainWindow: BrowserWindow) => {
    try {
      if (!mainWindow || mainWindow.isDestroyed()) {
        return { ok: true };
      }
      mainWindow.closeFilePreview();
      return { ok: true };
    } catch (error) {
      console.error("Failed to close file preview:", error);
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : "Close preview failed",
      };
    }
  },

  resolvePreviewDescriptor: async (filePath: string, displayName?: string) => {
    try {
      const targetPath = path.resolve(filePath);
      const info = await stat(targetPath);
      const nextDisplayName = displayName || path.basename(targetPath);

      if (info.isDirectory()) {
        return {
          ok: true as const,
          descriptor: {
            viewerType: "directory" as const,
            displayName: nextDisplayName,
            localPath: targetPath,
            fileSize: 0,
            supportsSystemOpen: true,
            openMode: "view" as const,
            editorType: "directory" as const,
            canEdit: false,
            canSave: false,
            canSaveAs: false,
            workingCopyPath: targetPath,
          },
        };
      }

      const mimeType = getPreviewMimeType(targetPath);
      const extension = getPreviewExtension(targetPath);
      const viewerType = getPreviewViewerType(targetPath, mimeType);
      const sourceRevision = await createFileRevision(targetPath);
      const canEdit = canEditInWorkbench(viewerType, extension, info.size);
      const canSave = canDirectSaveInWorkbench(
        viewerType,
        extension,
        info.size,
      );
      const canSaveAs = canEdit || viewerType !== "directory";
      const editorType = getWorkbenchEditorType(viewerType, extension);

      if (viewerType === "fallback") {
        return {
          ok: true as const,
          descriptor: {
            viewerType,
            displayName: nextDisplayName,
            localPath: targetPath,
            mimeType,
            fileSize: info.size,
            extension,
            supportsSystemOpen: true,
            fallbackReason:
              "当前格式暂不提供应用内生产级预览，请使用系统默认程序打开。",
            openMode: "view" as const,
            editorType,
            canEdit: false,
            canSave: false,
            canSaveAs: false,
            sourceRevision,
            workingCopyPath: targetPath,
          },
        };
      }

      return {
        ok: true as const,
        descriptor: {
          viewerType,
          displayName: nextDisplayName,
          localPath: targetPath,
          previewUrl:
            viewerType === "image" ||
            viewerType === "audio" ||
            viewerType === "video" ||
            viewerType === "pdf" ||
            viewerType === "document"
              ? toLocalMediaUrl(targetPath)
              : undefined,
          mimeType,
          fileSize: info.size,
          extension,
          supportsSystemOpen: true,
          openMode: canEdit ? ("edit" as const) : ("view" as const),
          editorType,
          canEdit,
          canSave,
          canSaveAs,
          sourceRevision,
          workingCopyPath: targetPath,
          isTruncated:
            viewerType === "document"
              ? info.size > DOCUMENT_PREVIEW_LIMIT
              : viewerType === "text" || viewerType === "code"
                ? info.size > TEXT_PREVIEW_LIMIT
                : viewerType === "json"
                  ? info.size > JSON_PREVIEW_LIMIT
                  : false,
        },
      };
    } catch (error) {
      console.error("Failed to resolve preview descriptor:", error);
      return {
        ok: false as const,
        message:
          error instanceof Error ? error.message : "Resolve preview failed",
      };
    }
  },

  loadEditableContent: async (filePath: string) => {
    try {
      const targetPath = path.resolve(filePath);
      const info = await stat(targetPath);
      if (!info.isFile()) {
        return {
          ok: false as const,
          message: "Only files can be edited",
        };
      }
      if (info.size > EDITABLE_TEXT_LIMIT) {
        return {
          ok: false as const,
          message: "File is too large for in-app editing",
        };
      }

      const buffer = await readFile(targetPath);
      const text = normalizeTextPreview(targetPath, decodeTextBuffer(buffer));
      return {
        ok: true as const,
        content: {
          text,
          language: getTextLanguage(targetPath),
          encoding: detectTextEncoding(buffer),
          isTruncated: false,
          sourceRevision: await createFileRevision(targetPath),
        },
      };
    } catch (error) {
      return {
        ok: false as const,
        message:
          error instanceof Error
            ? error.message
            : "Load editable content failed",
      };
    }
  },

  saveWorkbenchFile: async (filePath: string, text: string) => {
    try {
      const targetPath = path.resolve(filePath);
      await writeFile(targetPath, text, "utf8");
      const descriptor =
        await filesHandler.resolvePreviewDescriptor(targetPath);
      return {
        ok: true as const,
        path: targetPath,
        descriptor: descriptor.ok ? descriptor.descriptor : undefined,
        sourceRevision: await createFileRevision(targetPath),
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Save failed",
      };
    }
  },

  saveWorkbenchFileAs: async (
    sourcePath: string,
    text: string,
    suggestedName?: string,
  ) => {
    try {
      const result = await dialog.showSaveDialog({
        defaultPath: suggestedName || path.basename(sourcePath),
      });
      if (result.canceled || !result.filePath) {
        return {
          ok: false as const,
          message: "cancelled",
        };
      }
      await writeFile(result.filePath, text, "utf8");
      const descriptor = await filesHandler.resolvePreviewDescriptor(
        result.filePath,
      );
      return {
        ok: true as const,
        path: result.filePath,
        descriptor: descriptor.ok ? descriptor.descriptor : undefined,
        sourceRevision: await createFileRevision(result.filePath),
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Save as failed",
      };
    }
  },

  saveWorkbenchDataUrl: async (
    sourcePath: string,
    dataUrl: string,
    saveAs = false,
  ) => {
    try {
      let targetPath = path.resolve(sourcePath);
      if (saveAs) {
        const result = await dialog.showSaveDialog({
          defaultPath: path.basename(sourcePath),
        });
        if (result.canceled || !result.filePath) {
          return {
            ok: false as const,
            message: "cancelled",
          };
        }
        targetPath = result.filePath;
      }
      await writeDataUrl(targetPath, dataUrl);
      const descriptor =
        await filesHandler.resolvePreviewDescriptor(targetPath);
      return {
        ok: true as const,
        path: targetPath,
        descriptor: descriptor.ok ? descriptor.descriptor : undefined,
        sourceRevision: await createFileRevision(targetPath),
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Save image failed",
      };
    }
  },

  exportMediaEdit: async (
    input: import("../../../frontend/types").FileWorkbenchMediaExportInput,
  ) => {
    try {
      const sourcePath = path.resolve(input.sourcePath);
      const result = await dialog.showSaveDialog({
        defaultPath: input.targetPath || path.basename(sourcePath),
      });
      if (result.canceled || !result.filePath) {
        return {
          ok: false as const,
          message: "cancelled",
        };
      }

      const args = ["-y"];
      if (typeof input.startSeconds === "number" && input.startSeconds > 0) {
        args.push("-ss", String(input.startSeconds));
      }
      args.push("-i", sourcePath);
      if (
        typeof input.endSeconds === "number" &&
        typeof input.startSeconds === "number" &&
        input.endSeconds > input.startSeconds
      ) {
        args.push("-t", String(input.endSeconds - input.startSeconds));
      }
      if (input.mute) {
        args.push("-an");
      }
      if (input.rotate) {
        const filter =
          input.rotate === 90
            ? "transpose=1"
            : input.rotate === 180
              ? "transpose=2,transpose=2"
              : "transpose=2";
        args.push("-vf", filter);
      }
      if (!input.mute && !input.rotate) {
        args.push("-c", "copy");
      }
      args.push(result.filePath);

      const exportResult = await runFfmpeg(args);
      if (!exportResult.ok) {
        return exportResult;
      }
      const descriptor = await filesHandler.resolvePreviewDescriptor(
        result.filePath,
      );
      return {
        ok: true as const,
        path: result.filePath,
        descriptor: descriptor.ok ? descriptor.descriptor : undefined,
        sourceRevision: await createFileRevision(result.filePath),
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Export failed",
      };
    }
  },

  loadPreviewPayload: async (filePath: string) => {
    try {
      const targetPath = path.resolve(filePath);
      const info = await stat(targetPath);

      if (info.isDirectory()) {
        const payload = await loadDirectoryPreview(targetPath);
        return {
          ok: true as const,
          payload: {
            kind: "directory" as const,
            ...payload,
          },
        };
      }

      const extension = getPreviewExtension(targetPath);
      const mimeType = getPreviewMimeType(targetPath);

      if (spreadsheetPreviewExtensions.has(extension)) {
        const buffer = await readFile(targetPath);
        return {
          ok: true as const,
          payload: {
            kind: "spreadsheet" as const,
            sheets: loadSpreadsheetPreview(buffer),
          },
        };
      }

      if (extension === "json" || extension === "jsonc") {
        const buffer = await readFile(targetPath);
        const slicedBuffer =
          buffer.length > JSON_PREVIEW_LIMIT
            ? buffer.subarray(0, JSON_PREVIEW_LIMIT)
            : buffer;
        const normalizedText = normalizeTextPreview(
          targetPath,
          decodeTextBuffer(slicedBuffer),
        );
        let parsed: unknown | null = null;
        if (buffer.length <= JSON_PREVIEW_LIMIT) {
          try {
            parsed = JSON.parse(normalizedText);
          } catch {
            parsed = null;
          }
        }
        return {
          ok: true as const,
          payload: {
            kind: "json" as const,
            text: normalizedText,
            parsed,
            isTruncated: buffer.length > JSON_PREVIEW_LIMIT,
          },
        };
      }

      if (
        textPreviewExtensions.has(extension) ||
        mimeType.startsWith("text/") ||
        mimeType === "application/xml"
      ) {
        const buffer = await readFile(targetPath);
        const slicedBuffer =
          buffer.length > TEXT_PREVIEW_LIMIT
            ? buffer.subarray(0, TEXT_PREVIEW_LIMIT)
            : buffer;
        return {
          ok: true as const,
          payload: {
            kind: "text" as const,
            text: normalizeTextPreview(
              targetPath,
              decodeTextBuffer(slicedBuffer),
            ),
            language: getTextLanguage(targetPath),
            isTruncated: buffer.length > TEXT_PREVIEW_LIMIT,
          },
        };
      }

      const buffer = await readFile(targetPath);
      const previewBuffer =
        buffer.length > BINARY_PREVIEW_LIMIT
          ? buffer.subarray(0, BINARY_PREVIEW_LIMIT)
          : buffer;
      return {
        ok: true as const,
        payload: {
          kind: "binary" as const,
          data: {
            summary: buildBinarySummary(targetPath, previewBuffer),
            detectedLabel: detectBinaryLabel(targetPath, previewBuffer),
            extractedText: extractAsciiPreview(previewBuffer),
            hexPreview: toHexPreview(previewBuffer),
          },
        },
      };
    } catch (error) {
      console.error("Failed to load preview payload:", error);
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Load preview failed",
      };
    }
  },

  cleanupPreviewTemp: async (tempPath: string) => {
    try {
      if (!tempPath) {
        return { ok: true };
      }
      await rm(tempPath, { recursive: true, force: true });
      return { ok: true };
    } catch (error) {
      console.error("Failed to cleanup preview temp:", error);
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : "Cleanup preview failed",
      };
    }
  },

  fileExists: async (filePath: string) => {
    try {
      await access(filePath);
      return true;
    } catch {
      return false;
    }
  },

  getDirList: async (dirPath: string) => {
    try {
      const resolvedPath = path.resolve(dirPath);
      const entries = await readdir(resolvedPath, { withFileTypes: true });
      const rows = await Promise.all(
        entries.map(async (entry) => {
          const targetPath = path.join(resolvedPath, entry.name);
          const info = await stat(targetPath);
          return {
            name: entry.name,
            path: targetPath,
            isDirectory: entry.isDirectory(),
            size: entry.isDirectory() ? 0 : info.size,
            modifiedAt: info.mtime.toISOString(),
          };
        }),
      );

      return rows.sort((left, right) => {
        if (left.isDirectory === right.isDirectory) {
          return left.name.localeCompare(right.name, "zh-CN");
        }
        return left.isDirectory ? -1 : 1;
      });
    } catch (error) {
      console.error("Failed to list directory:", error);
      return [];
    }
  },

  // 打开聊天文件所在目录并选中文件（relativePath: YYYY/MM/DD/file.ext）
  openChatFileDirectory: async (relativePath: string) => {
    try {
      const normalizedRelative = path
        .normalize((relativePath || "").replace(/\\/g, "/"))
        .replace(/^(\.\.(\/|\\|$))+/, "")
        .replace(/^[/\\]+/, "");
      if (!normalizedRelative || path.isAbsolute(normalizedRelative)) {
        return false;
      }

      const snapshot = await getStorageRootConfigSnapshot();
      const storageRoot = path.resolve(snapshot.layout.chatFiles);
      const absolutePath = path.resolve(
        path.join(storageRoot, normalizedRelative),
      );

      if (!absolutePath.startsWith(storageRoot)) {
        return false;
      }

      shell.showItemInFolder(absolutePath);
      return true;
    } catch (error) {
      console.error("Failed to open chat file directory:", error);
      return false;
    }
  },

  // 打开聊天文件（使用系统默认程序）
  openChatFile: async (relativePath: string) => {
    try {
      const normalizedRelative = path
        .normalize((relativePath || "").replace(/\\/g, "/"))
        .replace(/^(\.\.(\/|\\|$))+/, "")
        .replace(/^[/\\]+/, "");
      if (!normalizedRelative || path.isAbsolute(normalizedRelative)) {
        return false;
      }

      const snapshot = await getStorageRootConfigSnapshot();
      const storageRoot = path.resolve(snapshot.layout.chatFiles);
      const absolutePath = path.resolve(
        path.join(storageRoot, normalizedRelative),
      );
      if (!absolutePath.startsWith(storageRoot)) {
        return false;
      }

      const openResult = await shell.openPath(absolutePath);
      return openResult === "";
    } catch (error) {
      console.error("Failed to open chat file:", error);
      return false;
    }
  },

  // 移动目录，将一个文件夹移动到另一个文件夹
  moveDir: async (sourceDir: string, targetDir: string) => {
    try {
      console.log("sourceDir", sourceDir);
      console.log("targetDir", targetDir);

      await rename(sourceDir, targetDir);

      return true;
    } catch (error) {
      console.error("Failed to move video directory:", error);
      return false;
    }
  },
};
