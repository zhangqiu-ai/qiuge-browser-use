// 统一的环境变量加载模块
// 该模块必须在应用的最开始被导入，以确保环境变量在任何其他模块使用前加载

import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// 兼容 ES module 和 CommonJS
let moduleDir: string;
try {
  // 尝试 ES module 方式
  // 使用 new Function 绕过 TypeScript 在 CommonJS 模式下的 import.meta 检查
  const importMetaUrl = new Function("return import.meta.url")();
  moduleDir = path.dirname(fileURLToPath(importMetaUrl));
} catch {
  // CommonJS 模式 - TypeScript 编译后会注入全局 __dirname
  moduleDir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
}

const currentDir = moduleDir;
const isProd = process.env.NODE_ENV === "production";

const writeBootstrapLog = (level: "INFO" | "WARN", message: string) => {
  const line = `[${new Date().toISOString()}] [${level}] ${message}`;
  if (level === "WARN") {
    console.warn(line);
  } else {
    console.log(line);
  }

  try {
    const logDir = process.env.LOG_DIR || path.join(process.cwd(), "logs");
    fs.mkdirSync(logDir, { recursive: true });
    fs.appendFileSync(path.join(logDir, "backend.log"), `${line}\n`, "utf8");
  } catch {
    // Bootstrap logging must not block env loading.
  }
};

// 确定 .env 路径
let envPath: string;

if (isProd) {
  // 生产环境：
  // 在打包后的 ASAR 中，目录结构通常是：
  // resources/app.asar/dist-electron/server.cjs (入口)
  // resources/app.asar/dist-electron/server/local_server/src/env.js (当前文件编译后)
  // .env 文件通常被复制到 resources/app.asar/dist-electron/.env
  //
  // 所以我们需要向上找几层。
  // currentDir (moduleDir) 大概是 .../dist-electron/server/local_server/src
  // 我们需要去 .../dist-electron/.env

  // 兼容不同打包结构，优先使用实际存在的 .env 路径
  // 1) app.asar/dist-electron/.env
  // 2) app.asar/.env
  const envCandidates = [
    path.resolve(currentDir, "../../../.env"),
    path.resolve(currentDir, "../../../../.env"),
  ];
  envPath =
    envCandidates.find((candidate) => fs.existsSync(candidate)) ||
    envCandidates[0];

  writeBootstrapLog(
    "INFO",
    `[EnvLoader] Production mode detected. Calculated envPath: ${envPath}`,
  );
} else {
  // 开发环境：更可靠的方式是使用 process.cwd()，因为 nodemon 通常在项目根目录运行
  const projectRoot = process.cwd();
  writeBootstrapLog(
    "INFO",
    `[EnvLoader] Development mode detected. Project root: ${projectRoot}`,
  );

  // 1. 尝试加载 local_server/.env (优先级较高，或者是用户指定的)
  const serverEnvPath = path.join(projectRoot, "local_server", ".env");
  const serverEnvResult = dotenv.config({ path: serverEnvPath });

  if (serverEnvResult.error) {
    writeBootstrapLog(
      "INFO",
      `[EnvLoader] local_server/.env not found or failed to load: ${serverEnvResult.error.message}`,
    );
  } else {
    writeBootstrapLog("INFO", `[EnvLoader] Loaded local_server/.env`);
  }

  // 2. 尝试加载 .env (根目录)
  const rootEnvPath = path.join(projectRoot, ".env");
  const rootEnvResult = dotenv.config({ path: rootEnvPath });

  if (rootEnvResult.error) {
    writeBootstrapLog(
      "INFO",
      `[EnvLoader] .env (root) not found or failed to load: ${rootEnvResult.error.message}`,
    );
  } else {
    writeBootstrapLog("INFO", `[EnvLoader] Loaded .env (root)`);
  }

  // 设置 envPath 用于最后的日志输出（虽然这里已经加载过了）
  envPath = serverEnvPath;
}

// 在开发环境中，上面已经加载了。在生产环境中，这里执行加载。
if (isProd) {
  writeBootstrapLog("INFO", `[EnvLoader] Loading env from: ${envPath}`);
  const result = dotenv.config({ path: envPath });

  if (result.error) {
    writeBootstrapLog(
      "WARN",
      `[EnvLoader] Failed to load .env from ${envPath}`,
    );
  } else {
    writeBootstrapLog(
      "INFO",
      `[EnvLoader] Environment loaded successfully. DATABASE_URL is ${process.env.DATABASE_URL ? "set" : "not set"}`,
    );
  }
} else {
  // Dev 环境最后的检查
  writeBootstrapLog(
    "INFO",
    `[EnvLoader] Dev Environment check. DATABASE_URL is ${process.env.DATABASE_URL ? "set" : "not set"}`,
  );
}
