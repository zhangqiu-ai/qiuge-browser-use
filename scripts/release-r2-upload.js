#!/usr/bin/env node
/* eslint-env node */

import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import semver from "semver";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, "..");

const packageJsonPath = path.join(rootDir, "package.json");
const distElectronDir = path.join(rootDir, "dist_electron");

const bucketName =
  process.env.QIUGE_R2_RELEASE_BUCKET || "qiuge-helper-releases";
const objectPrefix = (process.env.QIUGE_R2_RELEASE_PREFIX || "").replace(
  /^\/+|\/+$/g,
  "",
);
const publicBaseUrl =
  process.env.QIUGE_RELEASE_BASE_URL ||
  "https://download.qiugeapp.zhangqiu.pro/";
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const wranglerPackage = process.env.QIUGE_WRANGLER_PACKAGE || "wrangler@4";
const cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID || "";
const cloudflareApiToken = process.env.CLOUDFLARE_API_TOKEN || "";
const purgeZoneId =
  process.env.QIUGE_RELEASE_PURGE_ZONE_ID || "f8ea0101bc15e201a26290ddb248a608";
const purgeRequired = process.env.QIUGE_RELEASE_PURGE_REQUIRED === "true";
const pruneOldVersions = process.env.QIUGE_R2_RELEASE_PRUNE_OLD !== "false";
const keepVersionsRaw = process.env.QIUGE_R2_RELEASE_KEEP_VERSIONS || "1";
const keepVersionCount = Number.parseInt(keepVersionsRaw, 10);

const dryRun = process.argv.includes("--dry-run");

if (!Number.isInteger(keepVersionCount) || keepVersionCount < 1) {
  throw new Error(
    `QIUGE_R2_RELEASE_KEEP_VERSIONS must be an integer greater than 0. Received: ${keepVersionsRaw}`,
  );
}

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

async function purgeCloudflareCache(files) {
  if (!cloudflareApiToken || !purgeZoneId) {
    console.log("");
    console.log("Skipping Cloudflare cache purge.");
    console.log(
      "- CLOUDFLARE_API_TOKEN and QIUGE_RELEASE_PURGE_ZONE_ID are required.",
    );
    return;
  }

  if (dryRun) {
    console.log("");
    console.log(`DRY RUN: purge Cloudflare cache for ${files.join(", ")}`);
    return;
  }

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/zones/${purgeZoneId}/purge_cache`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cloudflareApiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ files }),
    },
  );

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const message = `Cloudflare cache purge failed: ${JSON.stringify(payload)}`;
    if (purgeRequired) {
      throw new Error(message);
    }
    console.warn(`Warning: ${message}`);
    console.warn(
      "Uploaded R2 objects are available, but the public download domain may serve stale cached content until Cloudflare cache expires or is purged manually.",
    );
    return;
  }

  console.log("");
  console.log("Cloudflare cache purge complete.");
}

function stripManagedPrefix(key) {
  if (objectPrefix) {
    const prefixWithSlash = `${objectPrefix}/`;
    if (!key.startsWith(prefixWithSlash)) {
      return null;
    }
    return key.slice(prefixWithSlash.length);
  }
  return key;
}

function parseReleaseArtifactVersion(relativeKey) {
  const installerMatch = relativeKey.match(
    /^QiuGe-Helper-Setup-([0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?)\.exe$/,
  );
  if (installerMatch) {
    return { version: installerMatch[1], kind: "installer" };
  }

  const blockmapMatch = relativeKey.match(
    /^QiuGe-Helper-Setup-([0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?)\.exe\.blockmap$/,
  );
  if (blockmapMatch) {
    return { version: blockmapMatch[1], kind: "blockmap" };
  }

  return null;
}

async function cloudflareR2Request({ method, pathName, query, body }) {
  if (!cloudflareAccountId || !cloudflareApiToken) {
    throw new Error(
      "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required for R2 cleanup.",
    );
  }

  const url = new URL(
    `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}${pathName}`,
  );

  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") {
        return;
      }
      url.searchParams.set(key, String(value));
    });
  }

  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${cloudflareApiToken}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    throw new Error(
      `Cloudflare R2 API request failed for ${method} ${url.pathname}: ${JSON.stringify(payload)}`,
    );
  }

  return payload;
}

async function listManagedReleaseObjects() {
  const objects = [];
  let cursor = undefined;

  do {
    const payload = await cloudflareR2Request({
      method: "GET",
      pathName: `/r2/buckets/${bucketName}/objects`,
      query: {
        per_page: 1000,
        prefix: objectPrefix || undefined,
        cursor,
      },
    });

    objects.push(...(payload.result || []));
    cursor = payload.result_info?.is_truncated
      ? payload.result_info?.cursor
      : undefined;
  } while (cursor);

  return objects;
}

function collectObsoleteReleaseKeys(objects, currentVersion) {
  const versionEntries = new Map();

  for (const object of objects) {
    const relativeKey = stripManagedPrefix(object.key);
    if (!relativeKey || relativeKey.includes("/")) {
      continue;
    }

    const parsed = parseReleaseArtifactVersion(relativeKey);
    if (!parsed) {
      continue;
    }

    if (!semver.valid(parsed.version)) {
      continue;
    }

    const existing = versionEntries.get(parsed.version) || {
      version: parsed.version,
      keys: [],
      lastModified: "",
    };

    existing.keys.push(object.key);
    if (object.last_modified && object.last_modified > existing.lastModified) {
      existing.lastModified = object.last_modified;
    }
    versionEntries.set(parsed.version, existing);
  }

  const versionsToKeep = Array.from(versionEntries.values())
    .sort((left, right) => {
      const versionCompare = semver.rcompare(left.version, right.version);
      if (versionCompare !== 0) {
        return versionCompare;
      }
      return right.lastModified.localeCompare(left.lastModified);
    })
    .slice(0, keepVersionCount)
    .map((entry) => entry.version);

  if (!versionsToKeep.includes(currentVersion)) {
    versionsToKeep.push(currentVersion);
  }

  const keepSet = new Set(versionsToKeep);
  const deleteKeys = Array.from(versionEntries.values())
    .filter((entry) => !keepSet.has(entry.version))
    .flatMap((entry) => entry.keys)
    .sort();

  return {
    keptVersions: Array.from(keepSet).sort(semver.rcompare),
    deleteKeys,
  };
}

function chunkKeys(keys, size) {
  const chunks = [];
  for (let index = 0; index < keys.length; index += size) {
    chunks.push(keys.slice(index, index + size));
  }
  return chunks;
}

async function deleteObsoleteReleaseObjects(currentVersion) {
  if (!pruneOldVersions) {
    console.log("");
    console.log("Skipping old release cleanup.");
    console.log("- QIUGE_R2_RELEASE_PRUNE_OLD=false");
    return [];
  }

  if (!cloudflareAccountId || !cloudflareApiToken) {
    console.log("");
    console.log("Skipping old release cleanup.");
    console.log(
      "- CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required to list and delete obsolete R2 objects.",
    );
    return [];
  }

  const objects = await listManagedReleaseObjects();
  const { keptVersions, deleteKeys } = collectObsoleteReleaseKeys(
    objects,
    currentVersion,
  );

  console.log("");
  console.log("Evaluating old R2 release artifacts.");
  console.log(`- keep versions: ${keptVersions.join(", ")}`);

  if (deleteKeys.length === 0) {
    console.log("- nothing to delete");
    return [];
  }

  deleteKeys.forEach((key) => console.log(`- delete: ${key}`));

  if (dryRun) {
    console.log("DRY RUN: skipping remote deletion");
    return deleteKeys;
  }

  const keyChunks = chunkKeys(deleteKeys, 1000);
  for (const [index, keyChunk] of keyChunks.entries()) {
    await cloudflareR2Request({
      method: "DELETE",
      pathName: `/r2/buckets/${bucketName}/objects`,
      body: keyChunk,
    });
    console.log(
      `Deleted cleanup batch ${index + 1}/${keyChunks.length} (${keyChunk.length} object(s)).`,
    );
  }

  console.log(`Deleted ${deleteKeys.length} obsolete R2 object(s).`);
  return deleteKeys;
}

async function main() {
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
      cacheControl: "public,max-age=31536000,immutable",
    },
    {
      localPath: blockmapPath,
      remoteName: blockmapName,
      contentType: "application/octet-stream",
      cacheControl: "public,max-age=31536000,immutable",
    },
    {
      localPath: latestPath,
      remoteName: latestName,
      contentType: "text/yaml;charset=utf-8",
      cacheControl: "no-cache,no-store,must-revalidate",
    },
  ];

  console.log(`Uploading Windows release artifacts for v${version}`);
  console.log(`- bucket: ${bucketName}`);
  console.log(`- prefix: ${objectPrefix || "(root)"}`);
  console.log(`- public URL: ${publicBaseUrl}`);
  console.log(`- wrangler: ${wranglerPackage}`);
  console.log(`- keep versions: ${keepVersionCount}`);

  uploads.forEach(runWranglerUpload);

  const deletedKeys = await deleteObsoleteReleaseObjects(version);

  await purgeCloudflareCache([
    ...uploads.map(({ remoteName }) => joinUrl(publicBaseUrl, remoteName)),
    ...deletedKeys.map((key) =>
      joinUrl(publicBaseUrl, stripManagedPrefix(key) || key),
    ),
  ]);

  console.log("");
  console.log("R2 upload complete.");
  console.log(`- latest.yml: ${joinUrl(publicBaseUrl, latestName)}`);
  console.log(`- installer: ${joinUrl(publicBaseUrl, installerName)}`);
  console.log(`- blockmap: ${joinUrl(publicBaseUrl, blockmapName)}`);
}

try {
  await main();
} catch (error) {
  console.error("");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
