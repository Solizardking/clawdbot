package gateway

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	cfgpkg "github.com/clawdbot/clawdbot/internal/clawdbot/config"
)

func TestHealthEndpoint(t *testing.T) {
	server := newTestServer(t)
	response := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/health", nil)

	server.Handler().ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
	var health Health
	if err := json.Unmarshal(response.Body.Bytes(), &health); err != nil {
		t.Fatalf("decode health: %v", err)
	}
	if health.Status != "ok" || health.Agent != "clawdbot-go" {
		t.Fatalf("health=%+v", health)
	}
}

func TestStatusEndpointRedactsRuntimeShape(t *testing.T) {
	server := newTestServer(t)
	response := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/api/status", nil)

	server.Handler().ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
	var status Status
	if err := json.Unmarshal(response.Body.Bytes(), &status); err != nil {
		t.Fatalf("decode status: %v", err)
	}
	if status.Gateway.Port != cfgpkg.DefaultGatewayPort {
		t.Fatalf("gateway port=%d", status.Gateway.Port)
	}
	if status.Runtime.GoVersion == "" {
		t.Fatal("missing runtime Go version")
	}
	if status.Skills.Count != 1 {
		t.Fatalf("skills count=%d", status.Skills.Count)
	}
	if status.Plugins.Count != 1 {
		t.Fatalf("plugins count=%d", status.Plugins.Count)
	}
}

func TestSkillsEndpoints(t *testing.T) {
	server := newTestServer(t)
	response := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/api/skills?query=demo", nil)

	server.Handler().ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
	var list []map[string]any
	if err := json.Unmarshal(response.Body.Bytes(), &list); err != nil {
		t.Fatalf("decode list: %v", err)
	}
	if len(list) != 1 || list[0]["slug"] != "demo" {
		t.Fatalf("skills list=%v", list)
	}

	response = httptest.NewRecorder()
	request = httptest.NewRequest(http.MethodGet, "/api/skills/demo", nil)
	server.Handler().ServeHTTP(response, request)
	if response.Code != http.StatusOK {
		t.Fatalf("show status=%d body=%s", response.Code, response.Body.String())
	}
}

func TestPluginsEndpoints(t *testing.T) {
	server := newTestServer(t)
	response := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodGet, "/api/plugins?channel=telegram", nil)

	server.Handler().ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", response.Code, response.Body.String())
	}
	var list []map[string]any
	if err := json.Unmarshal(response.Body.Bytes(), &list); err != nil {
		t.Fatalf("decode list: %v", err)
	}
	if len(list) != 1 || list[0]["id"] != "telegram" {
		t.Fatalf("plugins list=%v", list)
	}

	response = httptest.NewRecorder()
	request = httptest.NewRequest(http.MethodGet, "/api/plugins/telegram", nil)
	server.Handler().ServeHTTP(response, request)
	if response.Code != http.StatusOK {
		t.Fatalf("show status=%d body=%s", response.Code, response.Body.String())
	}
}

func TestAddressDefaults(t *testing.T) {
	if got := Address("", 0); got != "127.0.0.1:18789" {
		t.Fatalf("Address default=%q", got)
	}
}

func newTestServer(t *testing.T) *Server {
	t.Helper()
	root := t.TempDir()
	writeFile(t, root, "skills/catalog.json", `[
  {"slug":"demo","name":"Demo","description":"Demo skill","category":"Testing"}
]`)
	writeFile(t, root, "skills/demo/SKILL.md", "---\ndescription: fallback\n---\n# Demo\n")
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
	paths := cfgpkg.Paths{
		StateDir:     filepath.Join(root, "state"),
		ConfigPath:   filepath.Join(root, "state", "clawdbot.json"),
		WorkspaceDir: filepath.Join(root, "state", "workspace"),
	}
	cfg := cfgpkg.DefaultConfig(paths)
	return New(Options{
		Config:  cfg,
		Paths:   paths,
		Root:    root,
		Version: "test",
		Now: func() time.Time {
			return time.Unix(100, 0)
		},
	})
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
