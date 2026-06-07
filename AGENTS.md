# Repository Guidelines

## Project Structure & Module Organization

- UI code resides in `frontend/`, grouped by feature folders such as `pages/`, `components/`, `stores/`, and `hooks/`; shared assets live in `frontend/assets`, styles in `frontend/styles`, and cross-cutting config in `frontend/config`.
- Electron process logic sits in `electron/`: `main.ts` boots the desktop shell, preload bridges are stored in `electron/preload/`, and IPC handlers in `electron/handlers/`.
- Global runtime settings are defined in `config/index.ts`. Renderer output is written to `dist/`, compiled Electron/server output to `dist-electron/`, and Electron installer artifacts to `dist_electron/`. Infrastructure assets and sample env files stay in `local_server/`, which supports deployment automation but does not bundle with the desktop app.

## Build, Test, and Development Commands

- `npm install` installs dependencies; run it after editing `package.json` or regenerating `package-lock.json`.
- `npm run dev` serves the renderer and local server; `npm run react:dev` runs the web-only Vite renderer; `npm run electron:dev` uses the Electron Vite mode; prefer `npm run electron:start` when testing the compiled main process.
- `npm run build` emits the production renderer to `dist/`; pair with `npm run electron:build` to create distributables. Use `npm run electron:build:win` for the Windows NSIS installer, `npm run electron:build:mac` for macOS, and `npm run electron:watch` while debugging the desktop shell.
- `npm run prebuild` prepares Electron packaging prerequisites, including the Prisma database template and native dependency aliases; the Electron build scripts run it automatically, but it can be run directly when debugging packaging issues.
- Local server commands: `npm run server:dev`, `npm run server:build`, and `npm run server:start`; `npm run local_server:dev`, `npm run local_server:build`, and `npm run local_server:start` are aliases. `npm run server:clean` runs the Windows PowerShell port cleanup script, but verify the target port before using it because the script currently targets port `3000` while the local backend defaults to `8008`.
- Invitation-code helper: `npm run invitation:generate` incrementally appends generated `free`, `plus`, and `pro` codes to `local_server/src/config/generatedInvitationCodes.ts`; do not edit that generated file by hand.
- Database helpers: `npm run db:generate`, `npm run db:migrate -- --name <migration-name>`, `npm run db:check-drift`, and `npm run db:studio`.
- Cloud Worker commands: `npm run cloud_server:typecheck`, `npm run cloud_server:test`, `npm run cloud_server:build`, `npm run cloud_server:dev`, and `npm run cloud_server:deploy`.
- Marketing site commands: `npm run site:dev`, `npm run site:build`, and `npm run site:serve`.
- Quality checks: `npm test` runs the TypeScript Node test suite under `tests/**/*.test.ts`, `npm run ts:check` executes `tsc --noEmit`, `npm run lint` enforces ESLint, `npm run ui:check` runs i18n/text/theme checks, `npm run preview` previews the renderer build, and `npm run clean` clears `node_modules/.vite`, `dist/`, and Electron caches.

## Branch Safety

- Do not write code or make implementation edits while on `main`. Before any code-editing task, check the current Git branch.
- If the current branch is `main`, automatically switch to `feature/dev` before editing. If `feature/dev` does not exist locally, create it from the current `main` HEAD and continue there.
- If switching branches is blocked by uncommitted work, preserve the existing changes and pause to report the blocker instead of forcing checkout, stashing, resetting, or discarding files.
- Release-only operations that explicitly require `main` are the exception, but do not mix normal feature implementation changes into `main`.

## Release Workflow

- Treat requests like `发布版本`, `发版`, `cut a release`, or `publish a version` as an AI-executed workflow, not as a reminder to the user to run commands manually.
- For this repository, use the release entry points in `package.json`: `npm run release:patch`, `npm run release:minor`, `npm run release:major`, `npm run release:prepare -- <version>`, `npm run release:publish`, `npm run release:r2:upload`, and `npm run release:r2:upload -- --dry-run`.
- The AI should perform the full flow when the user asks to release: inspect git status, determine the intended bump, run the appropriate release script, update `docs/app-changes/<version>.md` in Chinese for user-visible app changes, update `docs/releases/<version>.md` for internal release details, run validation, commit release files, push the branch and tag, publish the GitHub Release, and let the pushed `v<version>` tag trigger the `Windows Installer` GitHub Actions workflow to build and upload the Windows NSIS updater artifacts to R2.
- The `.github/workflows/windows-installer.yml` workflow is the preferred Windows release path. Use local `npm run electron:build:win` or `npm run release:r2:upload` mainly for Windows packaging/debugging, and use the workflow's `source_run_id` input when retrying an R2 upload from an existing `windows-installer-<version>` artifact.
- Release verification should include the marketing site when the desktop version or user-facing changelog changes: keep `qiuge-helper-site` update content aligned with `docs/app-changes/<version>.md`, preserve the English mirror when adding update posts, and run `npm run site:build` for site, download, SEO, or discovery changes.
- After a release is successfully published and `main` has the final release commit/tag state, merge the updated `main` back into `feature/dev` and push `feature/dev` so normal development resumes from the released codebase. Prefer a merge commit for this shared branch; do not force-push `feature/dev` unless the user explicitly approves it.
- Pause only when the release scope is ambiguous or risky, especially if the worktree is dirty and it is unclear whether local changes belong in the release.

## Documentation Workflow

- Before making any code edit, always read the relevant documentation under `docs/` first. Do not start editing code until the applicable docs have been reviewed.
- When the code change affects product behavior, user flows, interaction rules, release behavior, build behavior, data structures, or implementation constraints, treat `docs/` review as mandatory rather than optional.
- After every code change, explicitly check whether any file under `docs/` needs to be updated. If a doc is affected, update it in the same task and do not leave the documentation stale.
- Documentation updates are required whenever behavior, scope, constraints, flows, setup steps, release output, or user-visible functionality have changed, even if the code change is small.
- At minimum, consider these targets after each code change:
- `docs/prd/` for product scope, implemented features, pending features, and acceptance rules
- `docs/app-changes/` for user-visible release notes written in Chinese
- `docs/releases/` for internal engineering release records
- `docs/release-process.md` for release workflow changes
- `docs/electron-prisma-build-guide.md` and other setup/design docs for build, packaging, schema, or architecture changes
- Do not append normal post-release feature or fix notes to an already published `docs/app-changes/<version>.md` or `docs/releases/<version>.md`. Once a version has been published, treat those files as historical records. Put later user-visible changes in the next unreleased version file instead, creating `docs/app-changes/<next-version>.md` when needed.
- If no documentation update is needed, make that decision only after checking the relevant `docs/` files against the change you made.

## Coding Style & Naming Conventions

- Write new modules in TypeScript. Avoid `any` unless isolating legacy data; centralize shared types under `frontend/types/`.
- Follow `.eslintrc.cjs` defaults, rely on editor-integrated Prettier with two-space indentation, PascalCase React components, camelCase utilities and hooks, kebab-case style classes.
- Tailwind is enabled through Stylelint (`.stylelintrc.js`); prefer utility classes before custom CSS, and group design tokens in `frontend/styles/tokens.css` if needed.

## Frontend Design Content

- Design-related rules live in [DESIGN.md](DESIGN.md). Read that file before any UI, interaction, or motion change.
- Theme-system rules live in [docs/theme-system.md](docs/theme-system.md). For theme-related work, use semantic tokens and the root theme contract instead of page-local color branching or hardcoded theme colors.
- When AI-authored code touches a file or component area that still uses Ant Design components, replace those Ant Design components with HeroUI/shared `frontend/components/ui` primitives in the same change while preserving behavior. Do not add or leave Ant Design component usage in code that is actively being edited.
- AI-related component motion may use the `border-beam` package directly for traveling edge highlights, soft glow layers, decorative non-interactive effect surfaces, and reduced-motion fallbacks. Keep the detailed motion rules in [DESIGN.md](DESIGN.md) and route surrounding colors/layout through project tokens.
- Animated UI icons may use Its Hover (`https://www.itshover.com/icons`) when the icon motion clarifies hover, press, loading, status, or mode changes. Prefer its shadcn registry install path (`npx shadcn@latest add https://itshover.com/r/<icon-name>.json`) when adopting an icon, keep colors routed through project tokens, and preserve reduced-motion fallbacks.

## AI Agent & Business Edit Workflow

- Before AI Runtime, Agent tool, workflow, memory, or business-edit work, review `docs/ai-architecture.md`, `docs/ai-execution-modes.md`, `docs/ai-tools-and-permissions.md`, and the Agent full-system edit PRD under `docs/prd/`.
- Agent business writes must go through the registered action/draft pipeline: generate or preview a business edit draft first, require user confirmation before `applyBusinessEditDraft`, and keep module permission, role permission, audit, idempotency, conflict, and service-layer validation intact. Do not let renderer code, prompt output, or workflow automation write formal business records directly.
- Quotation AI edits have an extra boundary: quotation template create/update uses `quotationTemplate` business-edit drafts, while template fields, custom fees, formulas, details, and totals stay as suggestions until the user applies them through the quotation workspace.

## Windows-First Delivery

- This repository serves a predominantly Windows user base. For filesystem, preview, packaging, protocol, shortcut, and shell-integration work, Windows behavior is the primary acceptance target.
- Do not treat macOS-only behavior such as Quick Look as the default product baseline. If a feature behaves differently by platform, the Windows path must still provide a production-grade first-party experience or an explicit fallback.
- When adding dependencies, build hooks, viewers, or native integrations, verify that `npm run build`, `npm run electron:build`, and runtime packaging assumptions remain valid for Windows before considering the task complete.

## Database Migrations

- **NEVER use `prisma db push`** — This command bypasses migration history, directly modifies the database schema, and causes data chain loss
- Use `npm run db:migrate -- --name <migration-name>` for all root Prisma schema changes in development so `scripts/sync-json-fields.js` runs after migration
- Use `prisma migrate deploy` for all schema changes in production
- Every schema change must be tracked as a migration file; no exceptions
- For Cloudflare D1 schema changes in `cloud_server/`, add SQL migrations under `cloud_server/migrations/`; apply with `npm --prefix cloud_server run db:migrate:local` for local D1 and `npm --prefix cloud_server run db:migrate:remote` only when deploying remote Worker database changes.

## Testing Guidelines

- Automated tests run with `npm test`, which uses Node's test runner through `tsx` for `tests/**/*.test.ts`. Document manual verification for each PR and attach screenshots or screen recordings for UI-facing changes.
- When adding automated coverage, prefer `tests/**/*.test.ts` for the current Node test runner; if a feature-local test layout is introduced, update `npm test` in the same change so CI can discover it. Mock IPC bridges for renderer-facing tests.
- Cloud production backend smoke tests must reuse the fixed test account `codex-smoke@qiuge.local`. Never create timestamped or ad hoc production accounts such as `codex-test-<timestamp>@...`, `codex-smoke-<timestamp>@...`, or `acc_debug_<timestamp>@...`.
- The fixed test account password must come from a secure local environment variable or the user; do not write it into the repository, logs, docs, or final responses. If the credential is unavailable, skip production login/register smoke tests and report that the fixed credential is required.
- Do not test production registration by creating real Cloud accounts. Registration-flow testing belongs in local D1/Worker dev environments unless the user explicitly approves a production account creation.

## Commit & Pull Request Guidelines

- Use `<type>: <subject>` commit messages with lowercase subjects and the type list from `README.md` (`feat`, `fix`, `docs`, `chore`, etc.); keep optional bodies under 100 characters per line.
- Squash related renderer and Electron changes together so type and lint checks stay green on every commit.
- PRs should explain behavioural changes, link the tracking issue or task ID, showcase UI updates via screenshots, and call out configuration flips like `appConfig.requireAuth`.
