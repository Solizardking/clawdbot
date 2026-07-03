package gateway

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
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
}

func TestAddressDefaults(t *testing.T) {
	if got := Address("", 0); got != "127.0.0.1:18789" {
		t.Fatalf("Address default=%q", got)
	}
}

func newTestServer(t *testing.T) *Server {
	t.Helper()
	root := t.TempDir()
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
