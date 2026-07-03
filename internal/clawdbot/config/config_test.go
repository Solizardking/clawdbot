package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestResolvePathsMatchesCurrentConfigContract(t *testing.T) {
	state := t.TempDir()
	paths, err := ResolvePaths(map[string]string{"CLAWDBOT_STATE_DIR": state})
	if err != nil {
		t.Fatalf("ResolvePaths: %v", err)
	}
	if paths.ConfigPath != filepath.Join(state, "clawdbot.json") {
		t.Fatalf("ConfigPath=%q", paths.ConfigPath)
	}
	if paths.WorkspaceDir != filepath.Join(state, "workspace") {
		t.Fatalf("WorkspaceDir=%q", paths.WorkspaceDir)
	}
}

func TestEnsureDefaultsCreatesConfigAndWorkspace(t *testing.T) {
	state := t.TempDir()
	paths, created, err := EnsureDefaults(SaveOptions{Env: map[string]string{"CLAWDBOT_STATE_DIR": state}})
	if err != nil {
		t.Fatalf("EnsureDefaults: %v", err)
	}
	if !created {
		t.Fatal("expected config to be created")
	}
	if _, err := os.Stat(paths.ConfigPath); err != nil {
		t.Fatalf("config was not written: %v", err)
	}
	if _, err := os.Stat(filepath.Join(paths.WorkspaceDir, "sessions")); err != nil {
		t.Fatalf("workspace sessions dir was not created: %v", err)
	}

	_, created, err = EnsureDefaults(SaveOptions{Env: map[string]string{"CLAWDBOT_STATE_DIR": state}})
	if err != nil {
		t.Fatalf("EnsureDefaults second run: %v", err)
	}
	if created {
		t.Fatal("second run should not overwrite existing config")
	}
}

func TestLoadAppliesEnvOverridesAndRedacts(t *testing.T) {
	state := t.TempDir()
	cfg, _, err := Load(LoadOptions{Env: map[string]string{
		"CLAWDBOT_STATE_DIR":    state,
		"CLAWDBOT_GATEWAY_PORT": "19999",
		"HELIUS_API_KEY":        "secret",
		"ZKROUTER_API_KEY":      "router-secret",
	}})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.Gateway.Port != 19999 {
		t.Fatalf("Gateway.Port=%d", cfg.Gateway.Port)
	}
	redacted := Redacted(cfg)
	if redacted.Solana.HeliusAPIKey != "[redacted]" {
		t.Fatalf("HeliusAPIKey was not redacted: %q", redacted.Solana.HeliusAPIKey)
	}
	if redacted.ModelList[0].APIKey != "[redacted]" {
		t.Fatalf("Model API key was not redacted: %q", redacted.ModelList[0].APIKey)
	}
}
