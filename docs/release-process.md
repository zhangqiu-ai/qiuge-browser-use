# Release Process

This project uses `package.json` as the single source of truth for the app version.
Electron runtime APIs and the installer artifact name both read from that version.

## Commands

```bash
npm run release:patch
npm run release:minor
npm run release:major
npm run release:prepare -- 0.2.16
npm run release:r2:upload
npm run release:r2:upload -- --dry-run
npm run release:publish
```

## Recommended flow

1. Start from a clean worktree.
2. Switch to `main`, fast-forward from `origin/main`, and verify `HEAD` equals `origin/main`.
3. Check open PRs and branches that are not merged into `main`. Treat remote open PRs with `base=main` as a release gate: if they belong in the release, merge them into `main` first. If a branch contains newer code that should ship but has no PR yet, create a PR to `main`, wait for checks, merge it, and fast-forward local `main` before preparing the version.
4. Prepare the next version.
5. Review and edit `docs/app-changes/<version>.md` in Chinese for user-visible app changes only.
6. Review and edit `docs/releases/<version>.md` for internal release details and verification.
7. Run validation commands such as `npm run ts:check` and `npm run lint`.
8. Commit the release files with a message like `release: v0.2.16`.
9. Run `npm run release:publish`.
10. Let the `Windows Installer` GitHub Actions workflow build the Windows installer on `windows-latest`, upload the updater artifacts to R2, and attach the installer artifacts to the GitHub Release Assets from the pushed `v<version>` tag.
11. After release verification and documentation commits are pushed to `main`, merge the updated `main` back into `feature/dev`, push `feature/dev`, then resume normal development from `feature/dev`.

Remote open PR policy: if the team rule is "远程的 PR 需要先合并到 `main` 再发版", do not cut a release while relevant open PRs targeting `main` still exist. Resolve those PRs first, then continue from the updated `main`.

## What `release:prepare` does

- Bumps `package.json` and `package-lock.json` without creating a git tag
- Creates `docs/releases/<version>.md` for internal release tracking if it does not exist yet
- Creates `docs/app-changes/<version>.md` for user-facing feature changes if it does not exist yet
- Seeds the internal release notes with commits since the latest git tag

If the target version already matches `package.json`, `release:prepare` only creates the release notes file.

## What `release:publish` does

- Requires a clean worktree
- Requires GitHub CLI (`gh`) to be installed and authenticated
- Creates an annotated git tag named `v<version>`
- Pushes the current branch and the tag to `origin`
- Creates a GitHub Release from `docs/app-changes/<version>.md`

## What `release:r2:upload` does

- Uploads Windows NSIS release artifacts only; macOS and Linux artifacts are not part of this release channel
- Reads the current version from `package.json`
- Requires `dist_electron/QiuGe-Helper-Setup-<version>.exe`, `dist_electron/QiuGe-Helper-Setup-<version>.exe.blockmap`, and `dist_electron/latest.yml`
- Uploads the installer and blockmap first, then uploads `latest.yml` last so clients only see a complete release
- Uses the R2 bucket `qiuge-helper-releases` and uploads objects to the bucket root by default
- Supports `QIUGE_R2_RELEASE_BUCKET`, `QIUGE_R2_RELEASE_PREFIX`, and `QIUGE_RELEASE_BASE_URL` environment overrides
- After a successful upload, deletes obsolete installer and blockmap objects from the same R2 prefix, keeping only the most recent release versions configured by `QIUGE_R2_RELEASE_KEEP_VERSIONS`
- Invokes `wrangler@4` through `npm exec --yes --package wrangler@4 -- wrangler` by default, so GitHub Actions does not require a preinstalled global Wrangler CLI
- Supports `QIUGE_WRANGLER_PACKAGE` when a specific Wrangler package version is required
- Purges Cloudflare cache for the uploaded `latest.yml`, installer, and blockmap URLs after upload
- Supports `QIUGE_RELEASE_PURGE_ZONE_ID` for overriding the default `zhangqiu.pro` zone used by the download domain
- Supports `QIUGE_RELEASE_PURGE_REQUIRED=true` when cache purge failures should fail the release job
- Supports `QIUGE_R2_RELEASE_PRUNE_OLD=false` to disable post-upload cleanup and `QIUGE_R2_RELEASE_KEEP_VERSIONS` to keep more than one release version

## GitHub Actions Windows packaging

The `.github/workflows/windows-installer.yml` workflow is the preferred Windows release path.
It runs on `windows-latest`, executes `npm run electron:build:win -- --publish never`,
verifies that the git tag matches `package.json`, stores the installer files as a GitHub
Actions artifact, runs `npm run release:r2:upload`, and attaches the installer, blockmap,
and `latest.yml` files to the matching GitHub Release Assets.
The GitHub Actions artifact upload is best-effort because repository artifact storage can
hit quota limits; R2 upload and GitHub Release Assets are the authoritative release outputs.
By default the workflow sets `QIUGE_R2_RELEASE_KEEP_VERSIONS=1`, so once the new
installer, blockmap, and `latest.yml` are uploaded successfully, older installer
and blockmap files in the same R2 prefix are deleted to control bucket growth.

The workflow runs automatically for pushed tags matching `v*`. It can also be started
manually from GitHub Actions with `workflow_dispatch`; manual runs may disable the R2
upload for build-only verification. Manual runs can build the current package version,
upload it to R2, and attach it to the matching GitHub Release Assets. They can also set
`source_run_id` to reuse the `windows-installer-<version>` artifact from an earlier run,
which is useful when the installer already built successfully and only the R2 upload needs
to be retried.

Required repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

The Cloudflare API token must allow R2 object writes and zone cache purge for
`download.qiugeapp.zhangqiu.pro`; otherwise uploaded objects may exist in R2 while
the public download domain continues serving stale cached metadata. Purge failures are
logged as warnings by default so a successful R2 upload does not become a failed release
only because the token lacks zone cache permissions.

Local Windows packaging remains a fallback for debugging packaging issues, but release
builds should not be produced on macOS because this app targets Windows users and includes
Windows-specific native packaging assumptions.

## Development branch after release

Release preparation and release documentation commits happen on `main`, but normal follow-up
work should resume from `feature/dev`. After the GitHub Release, Windows workflow, R2 URLs,
GitHub Release Assets, and site deployment have all been verified and the verification docs
have been pushed to `main`, merge `main` into `feature/dev` and push the updated development
branch:

```bash
git fetch origin
git switch feature/dev
git pull --ff-only origin feature/dev
git merge origin/main
git push origin feature/dev
```

Use a normal merge for `feature/dev` because it is the shared development baseline. Do not
rewrite or force-push `feature/dev` during the post-release sync unless the release owner
explicitly approves that history rewrite.

## Marketing site deployment

`qiuge-helper-site` production deployments should track the `main` branch. The site reads
the root `package.json` version and release metadata during `npm run site:build`, so release
verification must check both `https://qiugeapp.zhangqiu.pro` and
`https://qiugeapp.zhangqiu.pro/download` for the new version and installer filename after
the Pages production deployment completes.

## Auto-update artifacts

When publishing a desktop build that should be available through in-app updates,
upload the Windows Electron Builder output to the R2 generic update directory
configured in `package.json > build.publish.url`:
`https://download.qiugeapp.zhangqiu.pro/`.

For Windows NSIS builds, publish the installer, `latest.yml`, and the generated
blockmap file together. The upload script intentionally uploads `latest.yml`
last because clients rely on that metadata to discover and verify the update.
The installer and blockmap are uploaded with long-lived immutable cache headers;
`latest.yml` is uploaded with no-cache headers. Cloudflare cache rules for
`download.qiugeapp.zhangqiu.pro/latest.yml` should preserve that short-cache
behavior, while installer and blockmap URLs may use long edge TTLs. After the
new version is published, the upload step can automatically delete old installer
and blockmap files from the same R2 prefix. The same three files should also be
present in the GitHub Release Assets so users can download the Windows installer
directly from the release page.

## Notes

- Internal release notes live in [docs/releases/README.md](./releases/README.md).
- User-facing change logs live in [docs/app-changes/README.md](./app-changes/README.md).
- User-facing change logs must be written in Chinese and should only describe user-visible application changes.
- The script derives the GitHub repository from `origin`, so it works with `git@github.com:zhangqiu-ai/qiuge-helper.git`.
