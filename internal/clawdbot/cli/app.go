package cli

import (
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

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
	case "doctor":
		return runDoctor(args[1:], stdout, stderr)
	case "repo-info":
		return runRepoInfo(args[1:], stdout, stderr)
	case "repo-map":
		return runRepoMap(args[1:], stdout, stderr)
	case "agent", "gateway", "onboard", "message", "channels", "plugins", "skills":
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
	if err := fs.Parse(args); err != nil {
		return exitUsage
	}
	snapshot, err := scanFromRoot(*root)
	if err != nil {
		return writeError(stderr, err)
	}
	report := statusReport{
		Version:        version.String(),
		Root:           snapshot.Root,
		Module:         "github.com/clawdbot/clawdbot",
		PortedCommands: []string{"version", "status", "doctor", "repo-info", "repo-map"},
		Repository:     repo.Analyze(snapshot),
	}
	if *jsonOut {
		return writeJSON(stdout, report)
	}
	fmt.Fprintf(stdout, "Clawdbot Go runtime: %s\n", report.Version)
	fmt.Fprintf(stdout, "Root: %s\n", report.Root)
	fmt.Fprintf(stdout, "Module: %s\n", report.Module)
	fmt.Fprintf(stdout, "Ported commands: %s\n\n", strings.Join(report.PortedCommands, ", "))
	fmt.Fprint(stdout, repo.FormatInfo(report.Repository))
	return exitOK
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
