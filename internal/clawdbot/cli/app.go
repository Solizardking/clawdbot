package cli

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"path/filepath"
	"strings"

	cfgpkg "github.com/clawdbot/clawdbot/internal/clawdbot/config"
	gatewaypkg "github.com/clawdbot/clawdbot/internal/clawdbot/gateway"
	"github.com/clawdbot/clawdbot/internal/clawdbot/repo"
	"github.com/clawdbot/clawdbot/internal/clawdbot/version"
)

const (
	exitOK    = 0
	exitUsage = 2
	exitError = 1
)

var expectedLayout = []string{
	".github",
	"agents",
	"assets",
	"docs",
	"extensions",
	"git-hooks",
	"patches",
	"scripts",
	"skills",
	"src",
	"test",
	"ui",
	"vendor",
	"AGENTS.md",
	"CHANGELOG.md",
	"CONTRIBUTING.md",
	"Dockerfile",
	"LICENSE",
	"README.md",
	"SECURITY.md",
	"package.json",
	"pnpm-lock.yaml",
	"pnpm-workspace.yaml",
	"tsconfig.json",
	"vitest.config.ts",
}

type statusReport struct {
	Version        string    `json:"version"`
	Root           string    `json:"root"`
	Module         string    `json:"module"`
	StateDir       string    `json:"stateDir"`
	ConfigPath     string    `json:"configPath"`
	Gateway        string    `json:"gateway"`
	PortedCommands []string  `json:"portedCommands"`
	Repository     repo.Info `json:"repository"`
}

type doctorReport struct {
	Root    string   `json:"root"`
	Present []string `json:"present"`
	Missing []string `json:"missing"`
}

func Run(args []string, stdout io.Writer, stderr io.Writer) int {
	if len(args) == 0 {
		return runHelp(stdout)
	}

	switch args[0] {
	case "-h", "--help", "help":
		return runHelp(stdout)
	case "version", "--version", "-v":
		fmt.Fprintf(stdout, "clawdbot-go %s\n", version.String())
		return exitOK
	case "status":
		return runStatus(args[1:], stdout, stderr)
	case "health":
		return runHealth(args[1:], stdout, stderr)
	case "gateway":
		return runGateway(args[1:], stdout, stderr)
	case "onboard":
		return runOnboard(args[1:], stdout, stderr)
	case "config":
		return runConfig(args[1:], stdout, stderr)
	case "doctor":
		return runDoctor(args[1:], stdout, stderr)
	case "repo-info":
		return runRepoInfo(args[1:], stdout, stderr)
	case "repo-map":
		return runRepoMap(args[1:], stdout, stderr)
	case "agent", "message", "channels", "plugins", "skills":
		fmt.Fprintf(stderr, "%s is still owned by the TypeScript runtime in this repo.\n", args[0])
		fmt.Fprintln(stderr, "Use the existing pnpm/npm clawdbot command until this command is ported.")
		return exitUsage
	default:
		fmt.Fprintf(stderr, "unknown command %q\n\n", args[0])
		return runHelp(stderr)
	}
}

func runHelp(stdout io.Writer) int {
	fmt.Fprint(stdout, `clawdbot-go - incremental Go runtime for Clawdbot

Usage:
  clawdbot <command> [flags]

Commands:
  version       Print Go runtime version metadata
  status        Summarize the repository and Go port status
  health        Print local Go runtime health
  gateway       Start or inspect the Go HTTP gateway
  onboard       Create the default Clawdbot config/workspace
  config        Print config paths, defaults, or redacted active config
  doctor        Check expected Clawdbot repository paths
  repo-info     Characterize this repository
  repo-map      Render or search a deterministic repository map

The production CLI/gateway is still the TypeScript runtime while this Go port
is filled in command by command.
`)
	return exitOK
}

func runStatus(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("status", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	root := fs.String("root", "", "repository root")
	stateDir := fs.String("state-dir", "", "override CLAWDBOT_STATE_DIR")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	snapshot, err := scanFromRoot(*root)
	if err != nil {
		return writeError(stderr, err)
	}
	cfg, paths, err := cfgpkg.Load(cfgpkg.LoadOptions{Env: commandEnv(*stateDir)})
	if err != nil {
		return writeError(stderr, err)
	}
	report := statusReport{
		Version:        version.String(),
		Root:           snapshot.Root,
		Module:         "github.com/clawdbot/clawdbot",
		StateDir:       paths.StateDir,
		ConfigPath:     paths.ConfigPath,
		Gateway:        fmt.Sprintf("%s:%d", cfg.Gateway.Host, cfg.Gateway.Port),
		PortedCommands: []string{"version", "status", "health", "gateway", "onboard", "config", "doctor", "repo-info", "repo-map"},
		Repository:     repo.Analyze(snapshot),
	}
	if *jsonOut {
		return writeJSON(stdout, report)
	}
	fmt.Fprintf(stdout, "Clawdbot Go runtime: %s\n", report.Version)
	fmt.Fprintf(stdout, "Root: %s\n", report.Root)
	fmt.Fprintf(stdout, "Module: %s\n", report.Module)
	fmt.Fprintf(stdout, "State dir: %s\n", report.StateDir)
	fmt.Fprintf(stdout, "Config: %s\n", report.ConfigPath)
	fmt.Fprintf(stdout, "Gateway: %s\n", report.Gateway)
	fmt.Fprintf(stdout, "Ported commands: %s\n\n", strings.Join(report.PortedCommands, ", "))
	fmt.Fprint(stdout, repo.FormatInfo(report.Repository))
	return exitOK
}

func runHealth(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("health", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	stateDir := fs.String("state-dir", "", "override CLAWDBOT_STATE_DIR")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	cfg, paths, err := cfgpkg.Load(cfgpkg.LoadOptions{Env: commandEnv(*stateDir)})
	if err != nil {
		return writeError(stderr, err)
	}
	server := gatewaypkg.New(gatewaypkg.Options{
		Config:  cfg,
		Paths:   paths,
		Version: version.String(),
	})
	if *jsonOut {
		return writeJSON(stdout, server.Status(false))
	}
	health := server.Health()
	fmt.Fprintf(stdout, "Status: %s\n", health.Status)
	fmt.Fprintf(stdout, "Agent: %s\n", health.Agent)
	fmt.Fprintf(stdout, "Gateway: %s\n", gatewaypkg.Address(cfg.Gateway.Host, cfg.Gateway.Port))
	fmt.Fprintf(stdout, "Config: %s\n", paths.ConfigPath)
	return exitOK
}

func runGateway(args []string, stdout io.Writer, stderr io.Writer) int {
	mode := "run"
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		mode = args[0]
		args = args[1:]
	}
	switch mode {
	case "run", "serve":
		return runGatewayServe(args, stdout, stderr)
	case "status":
		return runGatewayStatus(args, stdout, stderr)
	case "help", "-h", "--help":
		fmt.Fprint(stdout, `clawdbot gateway - Go HTTP gateway

Usage:
  clawdbot gateway [run] [--host <host>] [--port <port>]
  clawdbot gateway status [--json]

The Go gateway currently exposes HTTP health/control-plane endpoints:
  /health
  /api/health
  /api/status
  /api/config
  /api/repo
`)
		return exitOK
	default:
		fmt.Fprintf(stderr, "unknown gateway subcommand %q\n", mode)
		return exitUsage
	}
}

func runGatewayStatus(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("gateway status", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	stateDir := fs.String("state-dir", "", "override CLAWDBOT_STATE_DIR")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	cfg, paths, err := cfgpkg.Load(cfgpkg.LoadOptions{Env: commandEnv(*stateDir)})
	if err != nil {
		return writeError(stderr, err)
	}
	server := gatewaypkg.New(gatewaypkg.Options{
		Config:  cfg,
		Paths:   paths,
		Version: version.String(),
	})
	if *jsonOut {
		return writeJSON(stdout, server.Status(false))
	}
	fmt.Fprintf(stdout, "Gateway: %s\n", gatewaypkg.Address(cfg.Gateway.Host, cfg.Gateway.Port))
	fmt.Fprintf(stdout, "Mode: %s\n", cfg.Gateway.Mode)
	fmt.Fprintf(stdout, "Config: %s\n", paths.ConfigPath)
	fmt.Fprintln(stdout, "Endpoints: /health, /api/status, /api/config, /api/repo")
	return exitOK
}

func runGatewayServe(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("gateway run", stderr)
	host := fs.String("host", "", "host/IP to bind")
	bind := fs.String("bind", "", "bind preset: loopback or lan")
	port := fs.Int("port", 0, "port to bind")
	stateDir := fs.String("state-dir", "", "override CLAWDBOT_STATE_DIR")
	root := fs.String("root", "", "repository root for /api/repo")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	cfg, paths, err := cfgpkg.Load(cfgpkg.LoadOptions{Env: commandEnv(*stateDir)})
	if err != nil {
		return writeError(stderr, err)
	}
	if *port > 0 {
		cfg.Gateway.Port = *port
	}
	if resolvedHost := resolveGatewayHost(*host, *bind, cfg.Gateway.Host); resolvedHost != "" {
		cfg.Gateway.Host = resolvedHost
	}
	resolvedRoot, err := resolveRoot(*root)
	if err != nil {
		return writeError(stderr, err)
	}
	server := gatewaypkg.New(gatewaypkg.Options{
		Config:  cfg,
		Paths:   paths,
		Root:    resolvedRoot,
		Version: version.String(),
	})
	addr := gatewaypkg.Address(cfg.Gateway.Host, cfg.Gateway.Port)
	fmt.Fprintf(stdout, "Starting Clawdbot Go gateway on http://%s\n", addr)
	fmt.Fprintf(stdout, "Config: %s\n", paths.ConfigPath)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := server.Serve(ctx, addr); err != nil {
		return writeError(stderr, err)
	}
	return exitOK
}

func runOnboard(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("onboard", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	dryRun := fs.Bool("dry-run", false, "print target paths without writing")
	overwrite := fs.Bool("overwrite", false, "overwrite an existing config")
	stateDir := fs.String("state-dir", "", "override CLAWDBOT_STATE_DIR")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	env := commandEnv(*stateDir)
	if *dryRun {
		paths, err := cfgpkg.ResolvePaths(env)
		if err != nil {
			return writeError(stderr, err)
		}
		if *jsonOut {
			return writeJSON(stdout, paths)
		}
		fmt.Fprintf(stdout, "State dir: %s\n", paths.StateDir)
		fmt.Fprintf(stdout, "Config: %s\n", paths.ConfigPath)
		fmt.Fprintf(stdout, "Workspace: %s\n", paths.WorkspaceDir)
		return exitOK
	}

	paths, created, err := cfgpkg.EnsureDefaults(cfgpkg.SaveOptions{Env: env, Overwrite: *overwrite})
	if err != nil {
		return writeError(stderr, err)
	}
	if *jsonOut {
		return writeJSON(stdout, struct {
			cfgpkg.Paths
			Created bool `json:"created"`
		}{Paths: paths, Created: created})
	}
	if created {
		fmt.Fprintln(stdout, "Created Clawdbot Go config and workspace.")
	} else {
		fmt.Fprintln(stdout, "Clawdbot config already exists; left it unchanged.")
	}
	fmt.Fprintf(stdout, "Config: %s\n", paths.ConfigPath)
	fmt.Fprintf(stdout, "Workspace: %s\n", paths.WorkspaceDir)
	return exitOK
}

func runConfig(args []string, stdout io.Writer, stderr io.Writer) int {
	if len(args) == 0 {
		args = []string{"path"}
	}
	subcommand := args[0]
	fs := newFlagSet("config "+subcommand, stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	stateDir := fs.String("state-dir", "", "override CLAWDBOT_STATE_DIR")
	if err := fs.Parse(args[1:]); err != nil {
		return exitUsage
	}
	env := commandEnv(*stateDir)
	switch subcommand {
	case "path", "paths":
		paths, err := cfgpkg.ResolvePaths(env)
		if err != nil {
			return writeError(stderr, err)
		}
		if *jsonOut || subcommand == "paths" {
			return writeJSON(stdout, paths)
		}
		fmt.Fprintln(stdout, paths.ConfigPath)
		return exitOK
	case "default":
		paths, err := cfgpkg.ResolvePaths(env)
		if err != nil {
			return writeError(stderr, err)
		}
		cfg := cfgpkg.Redacted(cfgpkg.DefaultConfig(paths))
		if *jsonOut {
			return writeJSON(stdout, cfg)
		}
		fmt.Fprintf(stdout, "Gateway: %s:%d\n", cfg.Gateway.Host, cfg.Gateway.Port)
		fmt.Fprintf(stdout, "Workspace: %s\n", cfg.Agents.Defaults.Workspace)
		fmt.Fprintf(stdout, "Model: %s\n", cfg.Agents.Defaults.ModelName)
		return exitOK
	case "show":
		cfg, paths, err := cfgpkg.Load(cfgpkg.LoadOptions{Env: env})
		if err != nil {
			return writeError(stderr, err)
		}
		cfg = cfgpkg.Redacted(cfg)
		if *jsonOut {
			return writeJSON(stdout, struct {
				Config cfgpkg.Config `json:"config"`
				Paths  cfgpkg.Paths  `json:"paths"`
			}{Config: cfg, Paths: paths})
		}
		fmt.Fprintf(stdout, "Config: %s\n", paths.ConfigPath)
		fmt.Fprintf(stdout, "Gateway: %s:%d\n", cfg.Gateway.Host, cfg.Gateway.Port)
		fmt.Fprintf(stdout, "Workspace: %s\n", cfg.Agents.Defaults.Workspace)
		fmt.Fprintf(stdout, "Model: %s\n", cfg.Agents.Defaults.ModelName)
		return exitOK
	default:
		fmt.Fprintf(stderr, "unknown config subcommand %q\n", subcommand)
		return exitUsage
	}
}

func runDoctor(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("doctor", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	root := fs.String("root", "", "repository root")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	resolvedRoot, err := resolveRoot(*root)
	if err != nil {
		return writeError(stderr, err)
	}
	report := doctorReport{Root: resolvedRoot}
	for _, rel := range expectedLayout {
		if _, err := os.Stat(filepath.Join(resolvedRoot, rel)); err == nil {
			report.Present = append(report.Present, rel)
		} else if errors.Is(err, os.ErrNotExist) {
			report.Missing = append(report.Missing, rel)
		} else if err != nil {
			return writeError(stderr, err)
		}
	}
	if *jsonOut {
		return writeJSON(stdout, report)
	}
	fmt.Fprintf(stdout, "Root: %s\n", report.Root)
	fmt.Fprintf(stdout, "Present: %d\n", len(report.Present))
	if len(report.Missing) == 0 {
		fmt.Fprintln(stdout, "Missing: none")
		return exitOK
	}
	fmt.Fprintf(stdout, "Missing: %d\n", len(report.Missing))
	for _, rel := range report.Missing {
		fmt.Fprintf(stdout, "  - %s\n", rel)
	}
	return exitError
}

func runRepoInfo(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("repo-info", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	root := fs.String("root", "", "repository root")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	snapshot, err := scanFromRoot(*root)
	if err != nil {
		return writeError(stderr, err)
	}
	info := repo.Analyze(snapshot)
	if *jsonOut {
		return writeJSON(stdout, info)
	}
	fmt.Fprint(stdout, repo.FormatInfo(info))
	return exitOK
}

func runRepoMap(args []string, stdout io.Writer, stderr io.Writer) int {
	fs := newFlagSet("repo-map", stderr)
	jsonOut := fs.Bool("json", false, "emit JSON")
	root := fs.String("root", "", "repository root")
	query := fs.String("query", "", "search query")
	maxFiles := fs.Int("max-files", 40, "maximum files to print")
	scanMaxFiles := fs.Int("scan-max-files", repo.DefaultMaxFiles, "maximum files to scan")
	maxDepth := fs.Int("max-depth", repo.DefaultMaxDepth, "maximum depth to scan")
	includeGenerated := fs.Bool("include-generated", false, "include generated/cache directories")
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	resolvedRoot, err := resolveRoot(*root)
	if err != nil {
		return writeError(stderr, err)
	}
	snapshot, err := repo.Scan(resolvedRoot, repo.Options{
		MaxFiles:         *scanMaxFiles,
		MaxDepth:         *maxDepth,
		IncludeGenerated: *includeGenerated,
	})
	if err != nil {
		return writeError(stderr, err)
	}
	if *query != "" {
		results := repo.Search(snapshot, *query, *maxFiles)
		if *jsonOut {
			return writeJSON(stdout, results)
		}
		for _, result := range results {
			if result.Language != "" {
				fmt.Fprintf(stdout, "%s  %s\n", result.Path, result.Language)
			} else {
				fmt.Fprintln(stdout, result.Path)
			}
		}
		return exitOK
	}
	if *jsonOut {
		return writeJSON(stdout, snapshot)
	}
	fmt.Fprint(stdout, repo.RenderMap(snapshot, *maxFiles))
	return exitOK
}

func newFlagSet(name string, stderr io.Writer) *flag.FlagSet {
	fs := flag.NewFlagSet(name, flag.ContinueOnError)
	fs.SetOutput(stderr)
	return fs
}

func scanFromRoot(root string) (repo.Snapshot, error) {
	resolvedRoot, err := resolveRoot(root)
	if err != nil {
		return repo.Snapshot{}, err
	}
	return repo.Scan(resolvedRoot, repo.Options{})
}

func resolveRoot(root string) (string, error) {
	if strings.TrimSpace(root) == "" {
		return os.Getwd()
	}
	return filepath.Abs(root)
}

func writeJSON(stdout io.Writer, value any) int {
	encoder := json.NewEncoder(stdout)
	encoder.SetIndent("", "  ")
	if err := encoder.Encode(value); err != nil {
		return exitError
	}
	return exitOK
}

func writeError(stderr io.Writer, err error) int {
	fmt.Fprintln(stderr, err.Error())
	return exitError
}

func resolveGatewayHost(host string, bind string, fallback string) string {
	host = strings.TrimSpace(host)
	if host != "" {
		return host
	}
	switch strings.TrimSpace(strings.ToLower(bind)) {
	case "loopback":
		return "127.0.0.1"
	case "lan":
		return "0.0.0.0"
	case "":
		return strings.TrimSpace(fallback)
	default:
		return bind
	}
}

func commandEnv(stateDir string) map[string]string {
	env := cfgpkg.Environ()
	if strings.TrimSpace(stateDir) != "" {
		env["CLAWDBOT_STATE_DIR"] = stateDir
	}
	return env
}
