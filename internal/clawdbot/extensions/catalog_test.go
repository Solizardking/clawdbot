package extensions

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadExtensionsCatalog(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "extensions/telegram/clawdbot.plugin.json", `{
  "id": "telegram",
  "channels": ["telegram"],
  "configSchema": {"type": "object"}
}`)
	writeFile(t, root, "extensions/telegram/package.json", `{
  "name": "@clawdbot/telegram",
  "version": "2026.1.22",
  "description": "Telegram channel",
  "main": "index.ts"
}`)
	writeFile(t, root, "extensions/open-prose/clawdbot.plugin.json", `{
  "id": "open-prose",
  "name": "OpenProse",
  "description": "Skill pack",
  "skills": ["./skills"],
  "configSchema": {"type": "object"}
}`)

	catalog, err := Load(LoadOptions{Root: root})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if catalog.ExtensionCount != 2 {
		t.Fatalf("ExtensionCount=%d", catalog.ExtensionCount)
	}
	telegram, ok := Find(catalog, "telegram")
	if !ok {
		t.Fatal("telegram missing")
	}
	if telegram.Kind != "channel" || telegram.Name != "Telegram" || telegram.Version != "2026.1.22" {
		t.Fatalf("telegram=%+v", telegram)
	}
	openProse, ok := Find(catalog, "OpenProse")
	if !ok {
		t.Fatal("open-prose missing")
	}
	if openProse.Kind != "skill-pack" || len(openProse.SkillPaths) != 1 {
		t.Fatalf("openProse=%+v", openProse)
	}
}

func TestFilterExtensions(t *testing.T) {
	catalog := Catalog{Extensions: []Extension{
		{ID: "telegram", Name: "Telegram", Description: "Chat", Kind: "channel", Channels: []string{"telegram"}},
		{ID: "copilot-proxy", Name: "Copilot Proxy", Kind: "provider", Providers: []string{"copilot"}},
		{ID: "memory-core", Name: "Memory Core", Kind: "memory"},
	}}
	results := Filter(catalog, "", "channel", "", "")
	if len(results) != 1 || results[0].ID != "telegram" {
		t.Fatalf("kind results=%v", results)
	}
	results = Filter(catalog, "", "", "", "copilot")
	if len(results) != 1 || results[0].ID != "copilot-proxy" {
		t.Fatalf("provider results=%v", results)
	}
	results = Filter(catalog, "memory", "", "", "")
	if len(results) != 1 || results[0].ID != "memory-core" {
		t.Fatalf("query results=%v", results)
	}
}

func TestDuplicateExtensionIDsAreDiagnostics(t *testing.T) {
	root := t.TempDir()
	writeFile(t, root, "extensions/alpha/clawdbot.plugin.json", `{"id":"same","name":"Alpha"}`)
	writeFile(t, root, "extensions/beta/clawdbot.plugin.json", `{"id":"same","name":"Beta"}`)

	catalog, err := Load(LoadOptions{Root: root})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if catalog.ExtensionCount != 1 {
		t.Fatalf("ExtensionCount=%d", catalog.ExtensionCount)
	}
	if len(catalog.Diagnostics) != 1 || catalog.Diagnostics[0].Kind != "duplicate" {
		t.Fatalf("diagnostics=%+v", catalog.Diagnostics)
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
