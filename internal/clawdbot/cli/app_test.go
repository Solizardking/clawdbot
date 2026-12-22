package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRunVersion(t *testing.T) {
<<<<<<< HEAD
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"version"}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "clawdbot-go") {
		t.Fatalf("stdout=%q", stdout.String())
=======
	var want string
	for _, arg := range []string{"version", "--version", "-v"} {
		var stdout, stderr bytes.Buffer
		code := Run([]string{arg}, &stdout, &stderr)
		got := stdout.String()
		if code != exitOK || stderr.Len() != 0 || !strings.HasPrefix(got, "Clawdbot ") ||
			!strings.HasSuffix(got, " (Go preview)\n") || strings.Contains(strings.ToLower(got), "mawd") {
			t.Fatalf("%s: code=%d stdout=%q stderr=%q", arg, code, got, stderr.String())
		}
		if want != "" && got != want {
			t.Fatalf("%s: stdout=%q want=%q", arg, got, want)
		}
		want = got
	}
}

func TestHelpUsesClawdbotBrand(t *testing.T) {
	var stdout, stderr bytes.Buffer
	if code := Run([]string{"--help"}, &stdout, &stderr); code != exitOK ||
		stderr.Len() != 0 || !strings.HasPrefix(stdout.String(), "CLAWDBOT - Sovereign Solana Intelligence\n") ||
		strings.Contains(strings.ToLower(stdout.String()), "mawd") {
		t.Fatalf("code=%d stdout=%q stderr=%q", code, stdout.String(), stderr.String())
>>>>>>> e33bf0962cbf8e9aca595cf6ee85878df06cae95
	}
}

func TestRunRepoInfo(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "go.mod", "module example.test/repo\n")
	writeFile(t, root, "src/main.ts", "export const x = 1\n")
	writeFile(t, root, ".github/workflows/ci.yml", "name: CI\n")

	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"repo-info", "--root", root}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	out := stdout.String()
	for _, want := range []string{"Files:", "Workspace:", "CI/CD"} {
		if !strings.Contains(out, want) {
			t.Fatalf("repo-info output missing %q: %s", want, out)
		}
	}
}

func TestRunDoctorReportsMissing(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "README.md", "# test\n")

	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"doctor", "--root", root}, &stdout, &stderr)
	if code != exitError {
		t.Fatalf("code=%d stderr=%q stdout=%q", code, stderr.String(), stdout.String())
	}
	if !strings.Contains(stdout.String(), "Missing:") {
		t.Fatalf("doctor output=%q", stdout.String())
	}
}

func TestRunOnboardDryRun(t *testing.T) {
	state := t.TempDir()
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"onboard", "--dry-run", "--state-dir", state}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	out := stdout.String()
	if !strings.Contains(out, filepath.Join(state, "clawdbot.json")) {
		t.Fatalf("onboard dry-run output=%q", out)
	}
}

func TestRunHealth(t *testing.T) {
	state := t.TempDir()
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"health", "--state-dir", state}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	out := stdout.String()
	for _, want := range []string{"Status: ok", "Agent: clawdbot-go", "Gateway: 127.0.0.1:18789"} {
		if !strings.Contains(out, want) {
			t.Fatalf("health output missing %q: %s", want, out)
		}
	}
}

func TestRunGatewayStatus(t *testing.T) {
	state := t.TempDir()
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"gateway", "status", "--state-dir", state}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	out := stdout.String()
	for _, want := range []string{"Gateway: 127.0.0.1:18789", "Endpoints:"} {
		if !strings.Contains(out, want) {
			t.Fatalf("gateway status output missing %q: %s", want, out)
		}
	}
}

func TestRunSkillsListAndShow(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "skills/catalog.json", `[
  {"slug":"demo","name":"Demo Skill","description":"Demo description","category":"Testing"}
]`)
	writeFile(t, root, "skills/demo/SKILL.md", "---\ndescription: fallback\n---\n# Demo\n")

	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"skills", "list", "--root", root, "--query", "demo"}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("list code=%d stderr=%q", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "demo") || !strings.Contains(stdout.String(), "Testing") {
		t.Fatalf("list output=%q", stdout.String())
	}

	stdout.Reset()
	stderr.Reset()
	code = Run([]string{"skills", "show", "--root", root, "demo"}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("show code=%d stderr=%q", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "Demo Skill") {
		t.Fatalf("show output=%q", stdout.String())
	}
}

func TestRunSkillsCategories(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "skills/demo/SKILL.md", "---\ncategory: Testing\ndescription: Demo\n---\n# Demo\n")

	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"skills", "categories", "--root", root}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	if strings.TrimSpace(stdout.String()) != "Testing" {
		t.Fatalf("categories output=%q", stdout.String())
	}
}

func TestRunPluginsListAndShow(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "extensions/telegram/clawdbot.plugin.json", `{
  "id": "telegram",
  "channels": ["telegram"],
  "configSchema": {"type": "object"}
}`)
	writeFile(t, root, "extensions/telegram/package.json", `{
  "name": "@clawdbot/telegram",
  "version": "2026.1.22",
  "description": "Telegram channel"
}`)

	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"plugins", "list", "--root", root, "--channel", "telegram"}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("list code=%d stderr=%q", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "telegram") || !strings.Contains(stdout.String(), "channel") {
		t.Fatalf("list output=%q", stdout.String())
	}

	stdout.Reset()
	stderr.Reset()
	code = Run([]string{"plugins", "show", "--root", root, "telegram"}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("show code=%d stderr=%q", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "Telegram") || !strings.Contains(stdout.String(), "Channels: telegram") {
		t.Fatalf("show output=%q", stdout.String())
	}
}

func TestRunPluginsChannels(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "extensions/slack/clawdbot.plugin.json", `{"id":"slack","channels":["slack"]}`)

	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"plugins", "channels", "--root", root}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	if strings.TrimSpace(stdout.String()) != "slack" {
		t.Fatalf("channels output=%q", stdout.String())
	}
}

func TestRunOnboardCreatesConfig(t *testing.T) {
	state := t.TempDir()
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"onboard", "--state-dir", state}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	if _, err := os.Stat(filepath.Join(state, "clawdbot.json")); err != nil {
		t.Fatalf("config not created: %v", err)
	}
}

func TestRunConfigPath(t *testing.T) {
	state := t.TempDir()
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"config", "path", "--state-dir", state}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	if got := strings.TrimSpace(stdout.String()); got != filepath.Join(state, "clawdbot.json") {
		t.Fatalf("path=%q", got)
	}
}

func writeFile(t *testing.T, root string, rel string, content string) {
	t.Helper()
	path := filepath.Join(root, rel)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatalf("MkdirAll: %v", err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatalf("WriteFile: %v", err)
	}
}
