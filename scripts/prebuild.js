#!/usr/bin/env node

/**
 * 打包前准备脚本
 * 1. 清理旧的构建文件
 * 2. 构建服务器代码
 * 3. 生成 Prisma Client
 * 4. 复制必要的文件
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, "..");

// 0. 临时重命名 prisma.config.ts 以避免干扰
const prismaConfigPath = path.join(rootDir, "prisma.config.ts");
const prismaConfigBakPath = path.join(rootDir, "prisma.config.ts.bak");
let prismaConfigRenamed = false;

if (fs.existsSync(prismaConfigPath)) {
  try {
    fs.renameSync(prismaConfigPath, prismaConfigBakPath);
    prismaConfigRenamed = true;
    console.log("✅ 临时禁用 prisma.config.ts");
  } catch (e) {
    console.warn("⚠️ 无法重命名 prisma.config.ts", e);
  }
}

function restorePrismaConfig() {
  if (prismaConfigRenamed && fs.existsSync(prismaConfigBakPath)) {
    try {
      fs.renameSync(prismaConfigBakPath, prismaConfigPath);
      console.log("✅ 恢复 prisma.config.ts");
      prismaConfigRenamed = false;
    } catch (e) {
      console.error("❌ 恢复 prisma.config.ts 失败", e);
    }
  }
}

// 注册退出钩子，确保异常退出也能恢复文件
// eslint-disable-next-line no-undef
process.on("exit", restorePrismaConfig);
// eslint-disable-next-line no-undef
process.on("SIGINT", () => process.exit(1));
// eslint-disable-next-line no-undef
process.on("SIGTERM", () => process.exit(1));
// eslint-disable-next-line no-undef
process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err);
  // eslint-disable-next-line no-undef
  process.exit(1);
});

// 设置数据库路径环境变量
const dbPath = path.join(rootDir, "server", "prisma", "qiuge_helper.db");
// eslint-disable-next-line no-undef
process.env.DATABASE_URL = `file:${dbPath}`;
// eslint-disable-next-line no-undef
console.log(`✅ 设置数据库路径: ${process.env.DATABASE_URL}`);

console.log("=".repeat(60));
console.log("🚀 开始打包前准备...");
console.log("=".repeat(60));

/**
 * 执行命令并打印输出
 */
function exec(command, options = {}) {
  try {
    console.log(`\n📦 执行: ${command}`);
    execSync(command, {
      cwd: rootDir,
      stdio: "inherit",
      ...options,
    });
    console.log("✅ 完成");
    return true;
  } catch (error) {
    console.error(`❌ 失败: ${error.message}`);
    return false;
  }
}

/**
 * 确保目录存在
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`✅ 创建目录: ${dir}`);
  }
}

/**
 * 复制文件
 */
function copyFile(src, dest) {
  try {
    const destDir = path.dirname(dest);
    ensureDir(destDir);
    fs.copyFileSync(src, dest);
    console.log(`✅ 复制文件: ${path.basename(src)} -> ${dest}`);
    return true;
  } catch (error) {
    console.error(`❌ 复制文件失败: ${error.message}`);
    return false;
  }
}

/**
 * 递归复制目录
 */
function copyDir(src, dest) {
  try {
    ensureDir(dest);
    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      if (entry.isDirectory()) {
        copyDir(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
    console.log(`✅ 复制目录: ${src} -> ${dest}`);
    return true;
  } catch (error) {
    console.error(`❌ 复制目录失败: ${error.message}`);
    return false;
  }
}

// 1. 清理旧的构建文件
console.log("\n🧹 清理旧的构建文件...");
const dirsToClean = [path.join(rootDir, "dist-electron")];

dirsToClean.forEach((dir) => {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`✅ 清理: ${dir}`);
  }
});

// 2. 确保必要的目录存在
console.log("\n📁 创建必要的目录...");
ensureDir(path.join(rootDir, "dist-electron"));
ensureDir(path.join(rootDir, "logs"));

// 3. 生成 Prisma Client
console.log("\n🗄️ 生成 Prisma Client...");
const prismaSchemaPath = path.join(
  rootDir,
  "server",
  "prisma",
  "schema.prisma",
);
const prismaCommand = `npx prisma generate --schema="${prismaSchemaPath}"`;
if (!exec(prismaCommand)) {
  console.error("❌ Prisma Client 生成失败");
  // eslint-disable-next-line no-undef
  process.exit(1);
}

// 4. 构建服务器代码
console.log("\n🔨 构建服务器代码...");
// const serverSrcDir = path.join(rootDir, "server", "src");
// const serverDistDir = path.join(rootDir, "dist-electron", "server");

// 使用 tsc 编译服务器代码
const tscCommand = `npx tsc --project tsconfig.server.json`;
if (!exec(tscCommand)) {
  console.error("❌ 服务器代码构建失败");
  // eslint-disable-next-line no-undef
  process.exit(1);
}

// 5. 创建服务器入口文件（CommonJS 格式）
console.log("\n📝 创建服务器入口文件...");
// 由于 tsconfig.server.json 包含了 server/src 和 config，输出目录结构会保留层级
// dist-electron/server/server/src/server.js
const serverEntryContent = `// 服务器入口文件 (CommonJS)
require('./server/server/src/server.js');
`;

fs.writeFileSync(
  path.join(rootDir, "dist-electron", "server.cjs"),
  serverEntryContent,
  "utf8",
);

// 5.1 创建 server 目录下的 package.json，强制声明为 commonjs
// 这样 nodejs 就会把该目录下的 .js 文件当作 CommonJS 处理，即使根目录 package.json 是 type: module
console.log("\n📝 创建 dist-electron/server/package.json...");
const serverPackageJson = {
  type: "commonjs",
};

const serverDir = path.join(rootDir, "dist-electron", "server");
ensureDir(serverDir);

fs.writeFileSync(
  path.join(serverDir, "package.json"),
  JSON.stringify(serverPackageJson, null, 2),
  "utf8",
);
console.log("✅ dist-electron/server/package.json 创建成功");
console.log("✅ 服务器入口文件创建成功: server.cjs");

// 6. 复制必要的配置文件
console.log("\n📋 复制配置文件...");
const filesToCopy = [
  {
    src: path.join(rootDir, ".env"),
    dest: path.join(rootDir, "dist-electron", ".env"),
  },
];

filesToCopy.forEach(({ src, dest }) => {
  if (fs.existsSync(src)) {
    copyFile(src, dest);
  }
});

// 7. 复制 Prisma schema
console.log("\n🗄️ 复制 Prisma 文件...");
const prismaSchemaDir = path.join(rootDir, "server", "prisma");
const prismaDestDir = path.join(rootDir, "dist-electron", "prisma");

if (fs.existsSync(prismaSchemaDir)) {
  copyDir(prismaSchemaDir, prismaDestDir);
}

// 7.1 清理开发数据库文件（防止泄露开发数据）
console.log("\n🧹 清理开发数据库文件...");
const dbFilesToCheck = [
  "qiuge_helper.db",
  "qiuge_helper.db-journal",
  "qiuge_helper.db-shm",
  "qiuge_helper.db-wal",
];
// 强制删除所有相关文件
dbFilesToCheck.forEach((file) => {
  const filePath = path.join(prismaDestDir, file);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
      console.log(`✅ 已移除开发数据: ${file}`);
    } catch (e) {
      console.warn(`⚠️ 无法移除文件 ${file}: ${e.message}`);
    }
  }
});

// 7.2 生成生产环境空数据库模板
console.log("\n🆕 生成生产环境空数据库模板...");
const prodDbPath = path.join(prismaDestDir, "qiuge_helper.db");
// 使用相对路径避免 Windows 绝对路径问题 (os error 161)
// Prisma 会相对于 schema.prisma 解析 file:./
const dbUrl = "file:./qiuge_helper.db";
const schemaPath = path.join(prismaDestDir, "schema.prisma");

// 确保在生成新数据库之前删除可能存在的旧文件
if (fs.existsSync(prodDbPath)) {
  try {
    fs.unlinkSync(prodDbPath);
    console.log(`✅ 已移除旧的生产数据库文件: ${prodDbPath}`);
  } catch (e) {
    console.warn(`⚠️ 无法移除旧数据库文件，尝试忽略: ${e.message}`);
  }
}

// 使用 prisma db push 生成新数据库结构
// 添加 journal_mode=DELETE 参数强制 SQLite 不使用 WAL 模式，确保所有数据写入主 .db 文件
// 这样我们只需要打包一个文件，避免丢失数据
const dbUrlWithMode = `${dbUrl}?connection_limit=1&journal_mode=DELETE`;

const initDbCommand = `npx prisma db push --schema="${schemaPath}" --skip-generate --accept-data-loss`;

try {
  console.log(`📦 执行: ${initDbCommand}`);
  console.log(`🔗 临时数据库 URL: ${dbUrlWithMode}`);
  execSync(initDbCommand, {
    cwd: rootDir,
    stdio: "inherit",
    env: {
      // eslint-disable-next-line no-undef
      ...process.env,
      DATABASE_URL: dbUrlWithMode,
    },
  });
  console.log("✅ 生产环境数据库模板生成成功");
} catch (e) {
  console.error("❌ 数据库模板生成失败", e);
  // eslint-disable-next-line no-undef
  process.exit(1);
} finally {
  restorePrismaConfig();
}

console.log("\n" + "=".repeat(60));
console.log("✅ 打包前准备完成！");
console.log("=".repeat(60));
