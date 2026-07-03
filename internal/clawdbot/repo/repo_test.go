package repo

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestScanSkipsGeneratedDirsByDefault(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "README.md", "# test\n")
	writeFile(t, root, "src/main.ts", "export const x = 1\n")
	writeFile(t, root, "dist/main.js", "generated\n")
	writeFile(t, root, ".github/workflows/ci.yml", "name: CI\n")

	snapshot, err := Scan(root, Options{})
	if err != nil {
		t.Fatalf("Scan: %v", err)
	}

	if snapshot.FileCount != 3 {
		t.Fatalf("FileCount=%d want 3", snapshot.FileCount)
	}
	for _, file := range snapshot.Files {
		if strings.HasPrefix(file.Path, "dist/") {
			t.Fatalf("generated file was not skipped: %s", file.Path)
		}
	}
	if got := LanguageForPath("src/main.ts"); got != "TypeScript" {
		t.Fatalf("LanguageForPath TypeScript=%q", got)
	}
}

func TestAnalyzeDetectsWorkspaceAndCI(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "go.mod", "module example.test/repo\n")
	writeFile(t, root, "package.json", "{}\n")
	writeFile(t, root, "pnpm-workspace.yaml", "packages: []\n")
	writeFile(t, root, "vitest.config.ts", "export default {}\n")
	writeFile(t, root, ".github/workflows/ci.yml", "name: CI\n")

	snapshot, err := Scan(root, Options{})
	if err != nil {
		t.Fatalf("Scan: %v", err)
	}
	info := Analyze(snapshot)
	if info.WorkspaceType != "pnpm" {
		t.Fatalf("WorkspaceType=%q want pnpm", info.WorkspaceType)
	}
	if !contains(info.CICD, "GitHub Actions") {
		t.Fatalf("expected GitHub Actions in %v", info.CICD)
	}
	if !contains(info.BuildTools, "go.mod") || !contains(info.BuildTools, "package.json") {
		t.Fatalf("missing build tools: %v", info.BuildTools)
	}
}

func TestRenderPromptClipsOnBudget(t *testing.T) {
	snapshot := Snapshot{
		Root:      "/tmp/clawdbot",
		FileCount: 1,
		Files:     []File{{Path: "src/very-long-file-name.ts", Language: "TypeScript"}},
	}
	got := RenderPrompt(snapshot, 32)
	if !strings.Contains(got, "[clipped]") {
		t.Fatalf("RenderPrompt did not clip: %q", got)
	}
}

func TestSearchMatchesPathAndLanguage(t *testing.T) {
	snapshot := Snapshot{Files: []File{
		{Path: "src/cli/program.ts", Language: "TypeScript"},
		{Path: "cmd/clawdbot/main.go", Language: "Go"},
	}}
	results := Search(snapshot, "go", 10)
	if len(results) == 0 || results[0].Path != "cmd/clawdbot/main.go" {
		t.Fatalf("Search results=%v", results)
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

func contains(values []string, want string) bool {
	for _, value := range values {
		if value == want {
			return true
		}
	}
	return false
}
