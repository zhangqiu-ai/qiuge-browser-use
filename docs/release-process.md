# Release Process

This project uses `package.json` as the single source of truth for the app version.
Electron runtime APIs and the installer artifact name both read from that version.

## Commands

```bash
npm run release:patch
npm run release:minor
npm run release:major
npm run release:prepare -- 0.2.16
npm run release:publish
```

## Recommended flow

1. Start from a clean worktree.
2. Prepare the next version.
3. Review and edit `docs/app-changes/<version>.md` in Chinese for user-visible app changes only.
4. Review and edit `docs/releases/<version>.md` for internal release details and verification.
5. Run validation commands such as `npm run ts:check`, `npm run lint`, and `npm run electron:build`.
6. Commit the release files with a message like `release: v0.2.16`.
7. Run `npm run release:publish`.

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

## Auto-update artifacts

When publishing a desktop build that should be available through in-app updates,
copy the Electron Builder output for the target platform to the generic update
directory configured in `package.json > build.publish.url`. For Windows NSIS
builds, publish the installer, `latest.yml`, and any generated blockmap files
together; clients rely on that metadata to discover and verify the update.

## Notes

- Internal release notes live in [docs/releases/README.md](./releases/README.md).
- User-facing change logs live in [docs/app-changes/README.md](./app-changes/README.md).
- User-facing change logs must be written in Chinese and should only describe user-visible application changes.
- The script derives the GitHub repository from `origin`, so it works with `git@github.com:zhangqiu-ai/qiuge-helper.git`.
