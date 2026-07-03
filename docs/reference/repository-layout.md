---
summary: "Repository layout, ownership notes, and top-level path guide"
read_when:
  - Organizing repository structure
  - Adding top-level directories or nested workspaces
  - Deciding where a new feature, extension, or helper belongs
---

# Repository Layout

Use this page as the quick map for the tracked Clawdbot repository. The root README keeps the public overview; this page keeps the operator-facing structure and ownership notes.

## Core Runtime

- `src/` - main TypeScript runtime: CLI, gateway, channels, routing, Solana services, media pipeline, browser control, and automation internals.
- `ui/` - web control UI and browser-facing frontend packages.
- `dist/` - compiled TypeScript output used by the package and runtime. Do not author source changes here.
- `docs/` - Mintlify docs, architecture notes, onboarding, channel guides, and operational references.
- `assets/` - shared static assets for packaging, branding, browser assets, and icons.
- `vendor/` - vendored upstream code, currently including A2UI.

## Extensions And Agent Surfaces

- `extensions/` - workspace packages for plugins, channels, crypto tools, auth bridges, diagnostics, and optional integrations.
- `skills/` - bundled skill packs available to the assistant runtime.
- `agents/` - agent catalog, prompts, templates, and agent-specific package material.
- `clawd-agent/` - Python-side agent runtime with Solana helpers, IDLs, token launch helpers, and mini-agent code.
- `clawd-operator/` - Python orchestration layer with adapters, prompts, logging, safety helpers, and nested agent pieces.
- `vibebot/` - separate Solana/VibeBot workspace with its own packages and service layer.

## Build, Test, And Release

- `.github/` - GitHub Actions, issue templates, and pull request templates.
- `scripts/` - build helpers, packaging scripts, changelog tooling, A2UI bundling, test helpers, auth utilities, and release support.
- `git-hooks/` - repo-managed Git hook scripts.
- `patches/` - patched dependency artifacts used by pnpm.
- `test/` - root test harnesses, fixtures, mocks, helper utilities, and integration/e2e cases.
- `vitest*.config.ts` - test suite entry points for default, unit, e2e, extension, gateway, and live-provider runs.
- `tsconfig.json` - root TypeScript compiler settings.
- `package.json` - root package manifest, scripts, runtime contract, dependency contract, and publish file list.
- `pnpm-workspace.yaml` - workspace boundaries and pnpm policy.
- `pnpm-lock.yaml` - exact dependency lockfile.
- `.npmrc` and `.nvmrc` - install behavior and Node runtime hints.

## Containers And Packaging

- `Dockerfile` - default container image for the main app/runtime.
- `Dockerfile.sandbox` - sandbox-oriented container variant.
- `Dockerfile.sandbox-browser` - browser-enabled sandbox image.
- `docker-compose.yml` - local multi-service orchestration.
- `docker-setup.sh` - Docker bootstrap helper.
- `appcast.xml` - desktop app update feed metadata.

## Policy And Docs

- `README.md` - main GitHub landing page and source-development overview.
- `CHANGELOG.md` - release history and user-facing change log.
- `CONTRIBUTING.md` - contribution workflow and expectations.
- `SECURITY.md` - vulnerability reporting and security posture guidance.
- `AGENTS.md` - repository instructions for coding agents working in this codebase.
- `CLAUDE.md` - symlink to `AGENTS.md` for Claude-compatible tooling.
- `docs.acp.md` - ACP-related notes and reference material.
- `LICENSE` - project license.

## Local, Secret, And Generated Paths

- `.env` - local secrets and environment overrides. Keep live values out of Git.
- `node_modules/`, `.clawdbot/`, `sessions/`, `.logs/`, `tmp/`, and coverage output - generated or local runtime state.
- `dark-ralph/` - local nested checkout. It has its own Git history and is ignored by the main repository unless it is intentionally promoted to a workspace or submodule.

## Standalone Helpers

- `cdp_solana_manager.py` - standalone Solana/CDP management helper.
- `create_solana_account.py` - standalone Solana account creation helper.
- `test-pumpfun-launch.mjs` - manual Pump.fun launch test script.
