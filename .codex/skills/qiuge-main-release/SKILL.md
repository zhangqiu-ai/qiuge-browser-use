---
name: qiuge-main-release
description: Publish QiuGe Helper releases from the main branch only. Use when the user says 发布新版, 发布新版本, 发版, cut a release, publish a version, or asks to create a QiuGe Helper desktop release with GitHub Release, Windows Actions packaging, Cloudflare R2 upload, old R2 artifact pruning, and qiuge-helper-site verification.
---

# QiuGe Main Release

## Rule

Release from `main` only.

Never create a release tag from `qiuge_new`, a feature branch, a PR branch, or a local detached commit. If code exists only on another branch, it is not part of the release until it is merged into `main`.

Do not silently merge unrelated branches. If the user wants a non-main change included, first get that change into `main` through the repo's normal merge process, then release from `main`.

If a local or remote branch contains commits newer than `main` and those changes should ship, create a GitHub PR from that branch to `main`, wait for required checks, merge the PR, update local `main` to `origin/main`, and only then prepare the release. Do not publish from an unreviewed local merge commit.

Treat open remote GitHub PRs with `base=main` as a release gate. Before every release, inspect them explicitly. If any such PR should be part of the release, merge it into `main` first. Do not publish while relevant remote PRs remain open unless the user explicitly says they must stay out of this release.

## Preflight

Run these before preparing a version:

```bash
git fetch --all --tags --prune
git status --short
git branch --show-current
git status -sb
git log --oneline --decorate -8
git tag --sort=-v:refname | sed -n '1,12p'
```

If the working tree is dirty, stop unless the dirty files are clearly release-only edits made in the current release flow.

Switch to and update `main`:

```bash
git switch main
git pull --ff-only origin main
```

Verify the local release source:

```bash
test "$(git branch --show-current)" = "main"
git status --short
git rev-parse HEAD
git rev-parse origin/main
```

`HEAD` must equal `origin/main` before version preparation. If it does not, resolve the mismatch before releasing.

## Check Unmerged Work

Look for work that may be expected but not merged:

```bash
git branch --no-merged main
gh pr list --state open --repo zhangqiu-ai/qiuge-helper
```

Pay special attention to remote open PRs that already target `main`. They are not just informational; they must be consciously resolved before release.

For each branch that should ship:

1. Push it to a remote branch if needed.
2. Create a PR with `--base main`.
3. Wait for checks to pass.
4. Merge the PR on GitHub.
5. Fetch and fast-forward local `main`.

Do not include these branches by guessing. Mention them only when relevant and ask whether they should be merged before release.

If the user has established the rule that remote PRs must merge before release, do not ask whether to ignore them. Merge the relevant PRs first, then continue the release flow.

## Prepare Release

Use the repository release scripts:

```bash
npm run release:patch
```

Use `npm run release:minor`, `npm run release:major`, or `npm run release:prepare -- <version>` only when the user asks for that bump or exact version.

Edit:

- `docs/app-changes/<version>.md`: Chinese, user-visible changes only.
- `docs/releases/<version>.md`: internal release details and verification.

The website reads the root `package.json` version, so each release also updates `qiuge-helper-site` automatically through the version bump. If site content or changelog pages need version-specific copy, update them before tagging.

`qiuge-helper-site` production deployments should track `main`. If Cloudflare Pages is still deploying another production branch, update the Pages project to use `main` before treating the site verification as complete.

## Validate

Run:

```bash
npm run ts:check
npm run lint
npm run ui:check
npm run db:check-drift
npm run site:build
```

Do not run Windows Electron packaging on macOS. Windows packaging belongs to GitHub Actions.

Update `docs/releases/<version>.md` checkboxes for completed local validation.

## Commit And Publish

Commit release files on `main`:

```bash
git add package.json package-lock.json docs/app-changes/<version>.md docs/releases/<version>.md
git commit -m "release: v<version>"
```

Publish:

```bash
npm run release:publish
```

This must push `main`, create and push `v<version>`, and create the GitHub Release from `docs/app-changes/<version>.md`.

## Wait For Windows And R2

Find the tag-triggered workflow:

```bash
gh run list --repo zhangqiu-ai/qiuge-helper --workflow "Windows Installer" --limit 8 \
  --json databaseId,displayTitle,event,headBranch,headSha,status,conclusion,createdAt,url
```

Wait for the workflow to complete. The expected workflow builds on `windows-latest`, uploads the Windows installer artifact on a best-effort basis, uploads to Cloudflare R2, prunes old installer/blockmap objects, and attaches the installer artifacts to the GitHub Release Assets. If the Actions artifact upload fails because repository artifact storage quota is full, update or use the workflow so that R2 and GitHub Release Assets still run; the Actions artifact is not the authoritative release output.

## Final Verification

Verify all of these:

```bash
gh release view v<version> --repo zhangqiu-ai/qiuge-helper --json tagName,url,name,targetCommitish,publishedAt
gh release view v<version> --repo zhangqiu-ai/qiuge-helper --json assets
gh run view <run_id> --repo zhangqiu-ai/qiuge-helper --json status,conclusion,url,headSha
curl -fsSL https://download.qiugeapp.zhangqiu.pro/latest.yml
curl -fsSI https://download.qiugeapp.zhangqiu.pro/QiuGe-Helper-Setup-<version>.exe
curl -fsSI https://download.qiugeapp.zhangqiu.pro/QiuGe-Helper-Setup-<version>.exe.blockmap
curl -sSI https://download.qiugeapp.zhangqiu.pro/QiuGe-Helper-Setup-<previous-version>.exe
```

Expected:

- `latest.yml` contains the new version.
- New `.exe` returns `200`.
- New `.exe.blockmap` returns `200`.
- Previous installer returns `404` when R2 pruning keeps only the latest version.
- GitHub Release Assets include `QiuGe-Helper-Setup-<version>.exe`, its `.blockmap`, and `latest.yml`.
- `https://qiugeapp.zhangqiu.pro` and `/download` contain the new version and installer name.

After remote verification, mark the remote checkboxes in `docs/releases/<version>.md`, commit that documentation update on `main`, push it, and switch the local checkout back to `qiuge_new`.

## Final Response

Report:

- Version and GitHub Release URL.
- Windows Installer Actions URL and conclusion.
- R2 `latest.yml`, installer, blockmap, and old-version cleanup results.
- GitHub Release Assets result.
- Site verification result.
- Local validation commands.
- Confirm no local macOS Windows packaging was run.
- Confirm the local branch was switched back to `qiuge_new` after publishing.
