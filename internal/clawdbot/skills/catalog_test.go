package skills

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadMergesCatalogAndSkillFiles(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "skills/catalog.json", `[
  {"slug":"demo","name":"Demo Skill","description":"from catalog","category":"Testing"}
]`)
	writeFile(t, root, "skills/demo/SKILL.md", "---\ndescription: from file\n---\n# Demo\n")
	writeFile(t, root, "skills/local/SKILL.md", "---\nname: Local Skill\ndescription: Local desc\ncategory: Local\n---\n# Local\n")

	catalog, err := Load(LoadOptions{Root: root})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if catalog.SkillCount != 2 {
		t.Fatalf("SkillCount=%d", catalog.SkillCount)
	}
	demo, ok := Find(catalog, "demo")
	if !ok {
		t.Fatal("demo skill missing")
	}
	if demo.Name != "Demo Skill" || demo.Description != "from catalog" || demo.Category != "Testing" {
		t.Fatalf("demo=%+v", demo)
	}
	local, ok := Find(catalog, "Local Skill")
	if !ok || local.Slug != "local" {
		t.Fatalf("local find=%+v ok=%v", local, ok)
	}
}

func TestFilter(t *testing.T) {
	catalog := Catalog{Skills: []Skill{
		{Slug: "github", Name: "github", Description: "Interact with GitHub", Category: "Dev"},
		{Slug: "weather", Name: "weather", Description: "Forecast", Category: "Local"},
	}}
	results := Filter(catalog, "git", "")
	if len(results) != 1 || results[0].Slug != "github" {
		t.Fatalf("query results=%v", results)
	}
	results = Filter(catalog, "", "local")
	if len(results) != 1 || results[0].Slug != "weather" {
		t.Fatalf("category results=%v", results)
	}
}

func TestParseFrontMatter(t *testing.T) {
	meta := parseFrontMatter("---\nname: demo\ndescription: \"quoted\"\n---\n# Body\n")
	if meta["name"] != "demo" || meta["description"] != "quoted" {
		t.Fatalf("meta=%v", meta)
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
