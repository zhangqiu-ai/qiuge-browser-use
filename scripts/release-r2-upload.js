#!/usr/bin/env node
/* eslint-env node */

import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, "..");

const packageJsonPath = path.join(rootDir, "package.json");
const distElectronDir = path.join(rootDir, "dist_electron");

const bucketName =
  process.env.QIUGE_R2_RELEASE_BUCKET || "qiuge-helper-releases";
const objectPrefix = (
  process.env.QIUGE_R2_RELEASE_PREFIX || "qiuge-helper"
).replace(/^\/+|\/+$/g, "");
const publicBaseUrl =
  process.env.QIUGE_RELEASE_BASE_URL ||
  "https://download.qiugeapp.zhangqiu.pro/qiuge-helper/";
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const wranglerPackage = process.env.QIUGE_WRANGLER_PACKAGE || "wrangler@4";

const dryRun = process.argv.includes("--dry-run");

function readPackageJson() {
  return JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
}

function ensureFile(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} not found: ${filePath}`);
  }

  const stats = fs.statSync(filePath);
  if (!stats.isFile() || stats.size === 0) {
    throw new Error(`${label} must be a non-empty file: ${filePath}`);
  }
}

function joinUrl(base, fileName) {
  return new URL(fileName, base.endsWith("/") ? base : `${base}/`).toString();
}

function objectPath(fileName) {
  return objectPrefix
    ? `${bucketName}/${objectPrefix}/${fileName}`
    : `${bucketName}/${fileName}`;
}

function quoteWindowsArg(value) {
  const text = String(value);
  return /\s/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function runWranglerUpload({
  localPath,
  remoteName,
  contentType,
  cacheControl,
}) {
  const args = [
    "exec",
    "--yes",
    "--package",
    wranglerPackage,
    "--",
    "wrangler",
    "r2",
    "object",
    "put",
    objectPath(remoteName),
    "--file",
    localPath,
    "--remote",
    "--content-type",
    contentType,
    "--cache-control",
    cacheControl,
    "--force",
  ];

  if (dryRun) {
    console.log(`DRY RUN: ${npmCommand} ${args.join(" ")}`);
    return;
  }

  if (process.platform === "win32") {
    const command = [npmCommand, ...args.map(quoteWindowsArg)].join(" ");
    execFileSync("cmd.exe", ["/d", "/s", "/c", command], {
      cwd: rootDir,
      stdio: "inherit",
    });
    return;
  }

  execFileSync(npmCommand, args, {
    cwd: rootDir,
    stdio: "inherit",
  });
}

function main() {
  const version = readPackageJson().version;
  const installerName = `QiuGe-Helper-Setup-${version}.exe`;
  const blockmapName = `${installerName}.blockmap`;
  const latestName = "latest.yml";

  const installerPath = path.join(distElectronDir, installerName);
  const blockmapPath = path.join(distElectronDir, blockmapName);
  const latestPath = path.join(distElectronDir, latestName);

  ensureFile(installerPath, "Windows installer");
  ensureFile(blockmapPath, "Windows installer blockmap");
  ensureFile(latestPath, "Windows latest.yml");

  const latestContents = fs.readFileSync(latestPath, "utf8");
  if (!latestContents.includes(installerName)) {
    throw new Error(
      `latest.yml does not reference ${installerName}. Rebuild with npm run electron:build:win before uploading.`,
    );
  }

  const uploads = [
    {
      localPath: installerPath,
      remoteName: installerName,
      contentType: "application/vnd.microsoft.portable-executable",
      cacheControl: "public, max-age=31536000, immutable",
    },
    {
      localPath: blockmapPath,
      remoteName: blockmapName,
      contentType: "application/octet-stream",
      cacheControl: "public, max-age=31536000, immutable",
    },
    {
      localPath: latestPath,
      remoteName: latestName,
      contentType: "text/yaml; charset=utf-8",
      cacheControl: "no-cache, no-store, must-revalidate",
    },
  ];

  console.log(`Uploading Windows release artifacts for v${version}`);
  console.log(`- bucket: ${bucketName}`);
  console.log(`- prefix: ${objectPrefix || "(root)"}`);
  console.log(`- public URL: ${publicBaseUrl}`);
  console.log(`- wrangler: ${wranglerPackage}`);

  uploads.forEach(runWranglerUpload);

  console.log("");
  console.log("R2 upload complete.");
  console.log(`- latest.yml: ${joinUrl(publicBaseUrl, latestName)}`);
  console.log(`- installer: ${joinUrl(publicBaseUrl, installerName)}`);
  console.log(`- blockmap: ${joinUrl(publicBaseUrl, blockmapName)}`);
}

try {
  main();
} catch (error) {
  console.error("");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
