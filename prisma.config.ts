import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { defineConfig } from "prisma/config";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const schemaDir = path.join(projectRoot, "local_server", "prisma");
const defaultDbPath = path.join(schemaDir, "qiuge_helper.db");

function toSqliteFileUrl(filePath: string, suffix = ""): string {
  return `file:${filePath.replace(/\\/g, "/")}${suffix}`;
}

function splitSqliteFileUrl(databaseUrl: string): {
  filePath: string;
  suffix: string;
} | null {
  if (!databaseUrl.startsWith("file:")) {
    return null;
  }

  const urlBody = databaseUrl.slice(5);
  const suffixIndex = urlBody.search(/[?#]/);

  if (suffixIndex < 0) {
    return {
      filePath: urlBody,
      suffix: "",
    };
  }

  return {
    filePath: urlBody.slice(0, suffixIndex),
    suffix: urlBody.slice(suffixIndex),
  };
}

function isAbsoluteSqlitePath(filePath: string): boolean {
  return path.isAbsolute(filePath) || /^[A-Za-z]:[\\/]/.test(filePath);
}

function normalizeDatabaseUrl(rawDatabaseUrl?: string): string {
  const trimmed = rawDatabaseUrl?.trim();
  if (!trimmed) {
    return toSqliteFileUrl(defaultDbPath);
  }

  const parts = splitSqliteFileUrl(trimmed);
  if (!parts) {
    return trimmed;
  }

  const { filePath, suffix } = parts;
  if (!filePath || filePath === ":memory:") {
    return trimmed;
  }

  let resolvedPath: string;
  if (isAbsoluteSqlitePath(filePath)) {
    resolvedPath = filePath;
  } else if (
    filePath.startsWith("./local_server/prisma/") ||
    filePath.startsWith("local_server/prisma/")
  ) {
    resolvedPath = path.resolve(projectRoot, filePath.replace(/^\.\//, ""));
  } else {
    resolvedPath = path.resolve(schemaDir, filePath);
  }

  return toSqliteFileUrl(resolvedPath, suffix);
}

function ensureSqliteDatabaseFile(databaseUrl: string): void {
  const parts = splitSqliteFileUrl(databaseUrl);
  if (!parts || !parts.filePath || parts.filePath === ":memory:") {
    return;
  }

  if (!isAbsoluteSqlitePath(parts.filePath)) {
    return;
  }

  fs.mkdirSync(path.dirname(parts.filePath), { recursive: true });
  if (!fs.existsSync(parts.filePath)) {
    fs.closeSync(fs.openSync(parts.filePath, "a"));
  }
}

const databaseUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
process.env.DATABASE_URL = databaseUrl;
ensureSqliteDatabaseFile(databaseUrl);

export default defineConfig({
  schema: "local_server/prisma/schema.prisma",
  migrations: {
    path: "local_server/prisma/migrations",
  },
  engine: "classic",
  datasource: {
    url: databaseUrl,
  },
});
