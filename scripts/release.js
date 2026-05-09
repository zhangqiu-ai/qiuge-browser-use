#!/usr/bin/env node
/* eslint-env node */

import fs from "fs";
import path from "path";
import { execFileSync, execSync } from "child_process";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, "..");

const packageJsonPath = path.join(rootDir, "package.json");
const engineeringReleaseNotesDir = path.join(rootDir, "docs", "releases");
const userFacingChangeLogDir = path.join(rootDir, "docs", "app-changes");
const ghFallbackPath = "/opt/homebrew/bin/gh";

const RELEASE_VERSION_REGEX = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const HELP_TEXT = `Usage:
  npm run release:patch
  npm run release:minor
  npm run release:major
  npm run release:prepare -- <version>
  npm run release:publish
  npm run release:publish -- --dry-run
`;

function run(command, options = {}) {
  return execSync(command, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: "pipe",
    ...options,
  });
}

function runInherit(command) {
  execSync(command, {
    cwd: rootDir,
    stdio: "inherit",
  });
}

function readPackageJson() {
  return JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
}

function getCurrentVersion() {
  return readPackageJson().version;
}

function getEngineeringReleaseNotesPath(version) {
  return path.join(engineeringReleaseNotesDir, `${version}.md`);
}

function getUserFacingChangeLogPath(version) {
  return path.join(userFacingChangeLogDir, `${version}.md`);
}

function ensureCleanWorktree() {
  const status = run("git status --short").trim();
  if (status) {
    throw new Error(
      "Working tree is not clean. Commit or stash current changes before preparing or publishing a release.",
    );
  }
}

function ensureReleaseVersion(version) {
  if (!RELEASE_VERSION_REGEX.test(version)) {
    throw new Error(
      `Invalid version "${version}". Expected a semver value like 0.2.16.`,
    );
  }
}

function getLatestTag() {
  try {
    return run("git describe --tags --abbrev=0").trim();
  } catch {
    return "";
  }
}

function getRepoSlug() {
  const remoteUrl = run("git remote get-url origin").trim();
  const sshMatch = remoteUrl.match(/^git@github\.com:(.+?)(?:\.git)?$/);
  const httpsMatch = remoteUrl.match(
    /^https:\/\/github\.com\/(.+?)(?:\.git)?$/,
  );

  if (sshMatch?.[1]) {
    return sshMatch[1];
  }

  if (httpsMatch?.[1]) {
    return httpsMatch[1];
  }

  throw new Error(`Unsupported origin remote URL: ${remoteUrl}`);
}

function getCommitsSince(tag) {
  const range = tag ? `${tag}..HEAD` : "HEAD";
  const output = run(
    `git log ${range} --reverse --pretty=format:%h%x09%s`,
  ).trim();

  if (!output) {
    return [];
  }

  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, subject] = line.split("\t");
      return { hash, subject };
    });
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function buildEngineeringReleaseNotes(version) {
  const previousTag = getLatestTag();
  const commits = getCommitsSince(previousTag);
  const repoSlug = getRepoSlug();
  const today = new Date().toISOString().slice(0, 10);
  const compareUrl = previousTag
    ? `https://github.com/${repoSlug}/compare/${previousTag}...v${version}`
    : `https://github.com/${repoSlug}/releases/tag/v${version}`;

  const lines = [
    `# v${version}`,
    "",
    `Release date: ${today}`,
    previousTag ? `Previous tag: ${previousTag}` : "Previous tag: none",
    "",
    "## Highlights",
    "- TODO",
    "",
    "## Verification",
    "- [ ] npm run ts:check",
    "- [ ] npm run lint",
    "- [ ] npm run electron:build",
    "",
    previousTag
      ? `## Commits since ${previousTag}`
      : "## Commits included in this release",
  ];

  if (commits.length > 0) {
    commits.forEach(({ hash, subject }) => {
      lines.push(`- ${subject} (${hash})`);
    });
  } else {
    lines.push("- Initial release");
  }

  lines.push("", `Compare: ${compareUrl}`, "");

  return lines.join("\n");
}

function buildUserFacingChangeLog(version) {
  const today = new Date().toISOString().slice(0, 10);

  return [
    `# v${version}`,
    "",
    `发布日期：${today}`,
    "",
    "## 新功能",
    "- 待补充",
    "",
    "## 功能优化",
    "- 待补充",
    "",
    "## 问题修复",
    "- 待补充",
    "",
    "## 使用说明",
    "- 仅记录用户可见的应用功能变化，不记录开发流程、构建流程或内部工程调整。",
    "",
  ].join("\n");
}

function ensureReleaseDocuments(version) {
  ensureDir(engineeringReleaseNotesDir);
  ensureDir(userFacingChangeLogDir);

  const engineeringPath = getEngineeringReleaseNotesPath(version);
  const userFacingPath = getUserFacingChangeLogPath(version);

  const result = {
    engineering: {
      created: false,
      path: engineeringPath,
    },
    userFacing: {
      created: false,
      path: userFacingPath,
    },
  };

  if (!fs.existsSync(engineeringPath)) {
    fs.writeFileSync(
      engineeringPath,
      buildEngineeringReleaseNotes(version),
      "utf8",
    );
    result.engineering.created = true;
  }

  if (!fs.existsSync(userFacingPath)) {
    fs.writeFileSync(userFacingPath, buildUserFacingChangeLog(version), "utf8");
    result.userFacing.created = true;
  }

  return result;
}

function bumpVersion(target) {
  runInherit(`npm version ${target} --no-git-tag-version`);
  return getCurrentVersion();
}

function prepareRelease(target) {
  ensureCleanWorktree();

  const currentVersion = getCurrentVersion();
  let nextVersion = currentVersion;

  if (target === "patch" || target === "minor" || target === "major") {
    nextVersion = bumpVersion(target);
  } else {
    ensureReleaseVersion(target);
    if (target !== currentVersion) {
      nextVersion = bumpVersion(target);
    }
  }

  const documents = ensureReleaseDocuments(nextVersion);
  console.log(`Prepared release files for v${nextVersion}`);
  console.log(`- package.json version: ${nextVersion}`);

  if (fs.existsSync(path.join(rootDir, "package-lock.json"))) {
    console.log(`- package-lock.json version: ${nextVersion}`);
  }

  console.log(
    documents.engineering.created
      ? `- engineering release notes created: ${documents.engineering.path}`
      : `- engineering release notes already exist: ${documents.engineering.path}`,
  );
  console.log(
    documents.userFacing.created
      ? `- user-facing changelog created: ${documents.userFacing.path}`
      : `- user-facing changelog already exist: ${documents.userFacing.path}`,
  );
  console.log("");
  console.log("Next steps:");
  console.log(
    `1. Update ${path.relative(rootDir, documents.userFacing.path)} in Chinese with user-visible app changes only.`,
  );
  console.log(
    `2. Update ${path.relative(rootDir, documents.engineering.path)} with internal release details and verification.`,
  );
  console.log(
    `3. git add package.json package-lock.json ${path.relative(rootDir, documents.userFacing.path)} ${path.relative(rootDir, documents.engineering.path)}`,
  );
  console.log(`4. git commit -m "release: v${nextVersion}"`);
  console.log("5. npm run release:publish");
}

function resolveGhBinary() {
  try {
    const ghPath = run("command -v gh").trim();
    if (ghPath) {
      return ghPath;
    }
  } catch {
    // Fall through to Homebrew fallback.
  }

  if (fs.existsSync(ghFallbackPath)) {
    return ghFallbackPath;
  }

  throw new Error("GitHub CLI is not installed. Install gh before publishing.");
}

function runGh(args, options = {}) {
  const ghBinary = resolveGhBinary();
  return execFileSync(ghBinary, args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: "pipe",
    ...options,
  });
}

function ensureGitHubAuth() {
  try {
    runGh(["auth", "status"]);
  } catch {
    throw new Error(
      "GitHub CLI is not authenticated. Run `gh auth login` first.",
    );
  }
}

function getCurrentBranch() {
  const branch = run("git rev-parse --abbrev-ref HEAD").trim();
  if (!branch || branch === "HEAD") {
    throw new Error("Release publish requires a named branch.");
  }

  return branch;
}

function ensureTagDoesNotExist(tagName) {
  try {
    const localTag = run(`git rev-parse --verify refs/tags/${tagName}`).trim();
    if (localTag) {
      throw new Error(`Tag ${tagName} already exists locally.`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Tag ")) {
      throw error;
    }
  }

  const remoteTag = run(
    `git ls-remote --tags origin refs/tags/${tagName}`,
  ).trim();
  if (remoteTag) {
    throw new Error(`Tag ${tagName} already exists on origin.`);
  }
}

function ensureReleaseDoesNotExist(tagName, repoSlug) {
  try {
    const output = runGh([
      "release",
      "view",
      tagName,
      "--repo",
      repoSlug,
    ]).trim();
    if (output) {
      throw new Error(`GitHub Release ${tagName} already exists.`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("GitHub Release ")) {
      throw error;
    }

    const stderr =
      error && typeof error === "object" && "stderr" in error
        ? String(error.stderr)
        : "";

    if (!stderr.includes("release not found")) {
      throw error;
    }
  }
}

function publishRelease({ dryRun }) {
  ensureCleanWorktree();
  ensureGitHubAuth();

  const version = getCurrentVersion();
  ensureReleaseVersion(version);

  const repoSlug = getRepoSlug();
  const branch = getCurrentBranch();
  const tagName = `v${version}`;
  const engineeringNotesPath = getEngineeringReleaseNotesPath(version);
  const userFacingChangeLogPath = getUserFacingChangeLogPath(version);

  if (!fs.existsSync(engineeringNotesPath)) {
    throw new Error(
      `Engineering release notes not found: ${engineeringNotesPath}. Run \`npm run release:prepare -- ${version}\` or create the file manually.`,
    );
  }

  if (!fs.existsSync(userFacingChangeLogPath)) {
    throw new Error(
      `User-facing changelog not found: ${userFacingChangeLogPath}. Run \`npm run release:prepare -- ${version}\` or create the file manually.`,
    );
  }

  ensureTagDoesNotExist(tagName);
  ensureReleaseDoesNotExist(tagName, repoSlug);

  if (dryRun) {
    console.log("Dry run passed.");
    console.log(`- branch: ${branch}`);
    console.log(`- tag: ${tagName}`);
    console.log(`- repo: ${repoSlug}`);
    console.log(`- engineering notes: ${engineeringNotesPath}`);
    console.log(`- user-facing changelog: ${userFacingChangeLogPath}`);
    console.log(`- push command: git push origin HEAD:${branch}`);
    console.log(`- tag command: git push origin ${tagName}`);
    console.log(
      `- release command: ${resolveGhBinary()} release create ${tagName} --repo ${repoSlug} --verify-tag --title ${tagName} --notes-file ${userFacingChangeLogPath}`,
    );
    return;
  }

  runInherit(`git tag -a ${tagName} -m "${tagName}"`);
  runInherit(`git push origin HEAD:${branch}`);
  runInherit(`git push origin ${tagName}`);

  execFileSync(
    resolveGhBinary(),
    [
      "release",
      "create",
      tagName,
      "--repo",
      repoSlug,
      "--verify-tag",
      "--title",
      tagName,
      "--notes-file",
      userFacingChangeLogPath,
    ],
    {
      cwd: rootDir,
      stdio: "inherit",
    },
  );

  console.log("");
  console.log(`Release published successfully: ${tagName}`);
}

function main() {
  const [, , command, ...restArgs] = process.argv;
  const dryRun = restArgs.includes("--dry-run");
  const args = restArgs.filter((arg) => arg !== "--dry-run");

  if (
    !command ||
    command === "--help" ||
    command === "-h" ||
    command === "help"
  ) {
    console.log(HELP_TEXT);
    return;
  }

  if (command === "patch" || command === "minor" || command === "major") {
    prepareRelease(command);
    return;
  }

  if (command === "prepare") {
    const exactVersion = args[0];
    if (!exactVersion) {
      throw new Error(
        "Missing version. Example: npm run release:prepare -- 0.2.16",
      );
    }

    prepareRelease(exactVersion);
    return;
  }

  if (command === "publish") {
    publishRelease({ dryRun });
    return;
  }

  throw new Error(`Unknown release command: ${command}\n\n${HELP_TEXT}`);
}

try {
  main();
} catch (error) {
  console.error("");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
