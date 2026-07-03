---
summary: "Incremental Go runtime migration notes for Clawdbot"
read_when:
  - Porting TypeScript runtime commands to Go
  - Deciding whether code belongs in the Go runtime or existing Node runtime
  - Reviewing Go CI, build, and repository-map behavior
---

# Go Rewrite

Clawdbot is being ported to Go incrementally. The current production CLI and gateway still run through the TypeScript runtime, while the Go runtime starts with a small command surface that can be built and tested independently.

## Current Go Boundary

The first Go slice lives at the repository root:

- `cmd/clawdbot` - Go entry point.
- `internal/clawdbot/cli` - command dispatch, status, health, gateway, skills, plugins, doctor, and repository inspection commands.
- `internal/clawdbot/config` - config path resolution, defaults, env overrides, onboarding writes, and redaction.
- `internal/clawdbot/extensions` - bundled extension manifest loading, filtering, and lookup.
- `internal/clawdbot/gateway` - HTTP health/control-plane server skeleton.
- `internal/clawdbot/repo` - deterministic repository scanning, repo map rendering, and search.
- `internal/clawdbot/skills` - bundled skill catalog loading, filtering, and lookup.
- `internal/clawdbot/version` - build metadata injected by `Makefile`.
- `go.mod` - root Go module.
- `Makefile` - Go build, test, format, and vet targets.

The currently ported commands are:

```bash
go run ./cmd/clawdbot version
go run ./cmd/clawdbot status
go run ./cmd/clawdbot health
go run ./cmd/clawdbot gateway status
go run ./cmd/clawdbot gateway run
go run ./cmd/clawdbot skills list
go run ./cmd/clawdbot skills show github
go run ./cmd/clawdbot skills categories
go run ./cmd/clawdbot plugins list
go run ./cmd/clawdbot plugins show telegram
go run ./cmd/clawdbot plugins kinds
go run ./cmd/clawdbot plugins channels
go run ./cmd/clawdbot plugins providers
go run ./cmd/clawdbot onboard --dry-run
go run ./cmd/clawdbot config path
go run ./cmd/clawdbot config show
go run ./cmd/clawdbot doctor
go run ./cmd/clawdbot repo-info
go run ./cmd/clawdbot repo-map
```

Commands such as `agent`, `message`, and `channels` remain owned by the TypeScript runtime until they are intentionally ported. The Go `plugins` command is discovery-only; loading and executing extension code still remains in the TypeScript runtime. The Go gateway is currently an HTTP health/control-plane skeleton, not yet the full WebSocket session gateway.

The Go gateway exposes:

- `/health`
- `/api/health`
- `/api/status`
- `/api/config`
- `/api/repo`
- `/api/skills`
- `/api/skills/{slug}`
- `/api/plugins`
- `/api/plugins/{id}`

The Go config path matches the current Clawdbot contract:

- default state directory: `~/.clawdbot`;
- default config file: `~/.clawdbot/clawdbot.json`;
- override state with `CLAWDBOT_STATE_DIR`;
- override config directly with `CLAWDBOT_CONFIG_PATH`.

## Source Influences

The Go runtime should keep the Clawdbot-specific structure from the existing Go runtime work:

- command names should stay aligned with `clawdbot`;
- config, gateway, agent, Solana, skills, and channel concepts should map to existing Clawdbot behavior;
- public command output should remain operator-focused and avoid exposing secrets or local-only paths.

The repository tooling borrows the more disciplined shape from Zero-style Go CLI work:

- small standard-library command boundaries;
- testable command runners that return exit codes instead of exiting from package code;
- deterministic repository maps for agent context;
- CI checks for `gofmt`, `go vet`, `go test`, and `go build`.

## Migration Rules

Port command by command. Do not replace a TypeScript command until the Go command can match its user-visible behavior, config semantics, and tests.

Prefer standard-library Go for the runtime spine. Add dependencies only when a feature clearly needs them.

Keep generated output out of source control. The Go build target writes `build/clawdbot-go`, and `build/` is ignored.

When adding Go code that mirrors existing TypeScript behavior, keep tests close to the new Go package and add cross-checks against the TypeScript contract where behavior is subtle.

## Verification

Use these checks for the Go slice:

```bash
make go-fmt-check
make go-vet
make go-test
make go-build
```

In restricted sandboxes, put Go caches under a writable temp directory:

```bash
GOCACHE=/tmp/clawdbot-go-cache GOMODCACHE=/tmp/clawdbot-go-modcache go test ./...
```

The GitHub Actions workflow runs the Go checks after the existing Node lint/build/test path.
