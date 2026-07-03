package cli

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRunVersion(t *testing.T) {
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	code := Run([]string{"version"}, &stdout, &stderr)
	if code != exitOK {
		t.Fatalf("code=%d stderr=%q", code, stderr.String())
	}
	if !strings.Contains(stdout.String(), "clawdbot-go") {
		t.Fatalf("stdout=%q", stdout.String())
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
