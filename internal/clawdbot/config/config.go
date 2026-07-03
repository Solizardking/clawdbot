package config

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

const (
	DefaultGatewayPort = 18789
	DefaultGatewayHost = "127.0.0.1"

	ZkRouterBaseURL = "https://clawdrouter-zk.fly.dev/v1"
	PublicRPCURL    = "https://zk.x402.wtf/api/solana/rpc-public"
)

type Paths struct {
	StateDir     string `json:"stateDir"`
	ConfigPath   string `json:"configPath"`
	WorkspaceDir string `json:"workspaceDir"`
}

type Config struct {
	Agents    AgentsConfig    `json:"agents"`
	ModelList []ModelEntry    `json:"model_list,omitempty"`
	Channels  ChannelsConfig  `json:"channels"`
	Tools     ToolsConfig     `json:"tools"`
	Gateway   GatewayConfig   `json:"gateway"`
	Solana    SolanaConfig    `json:"solana"`
	Strategy  StrategyConfig  `json:"strategy"`
}

type AgentsConfig struct {
	Defaults AgentDefaults `json:"defaults"`
}

type AgentDefaults struct {
	Workspace           string  `json:"workspace"`
	RestrictToWorkspace bool    `json:"restrict_to_workspace"`
	ModelName           string  `json:"model_name"`
	MaxTokens           int     `json:"max_tokens"`
	Temperature         float64 `json:"temperature"`
	MaxToolIterations   int     `json:"max_tool_iterations"`
}

type ModelEntry struct {
	ModelName      string `json:"model_name"`
	Model          string `json:"model"`
	APIKey         string `json:"api_key,omitempty"`
	APIBase        string `json:"api_base,omitempty"`
	RequestTimeout int    `json:"request_timeout,omitempty"`
	ThinkingLevel  string `json:"thinking_level,omitempty"`
	AuthMethod     string `json:"auth_method,omitempty"`
}

type ChannelsConfig struct {
	Telegram ChannelConfig `json:"telegram"`
	Discord  ChannelConfig `json:"discord"`
	Slack    ChannelConfig `json:"slack"`
	Signal   ChannelConfig `json:"signal"`
	IMessage ChannelConfig `json:"imessage"`
	WhatsApp ChannelConfig `json:"whatsapp"`
}

type ChannelConfig struct {
	Enabled   bool     `json:"enabled"`
	AllowFrom []string `json:"allow_from,omitempty"`
}

type ToolsConfig struct {
	Cron CronToolsConfig `json:"cron"`
	Exec ExecToolConfig  `json:"exec"`
	Web  WebToolsConfig  `json:"web"`
}

type CronToolsConfig struct {
	Enabled            bool `json:"enabled"`
	ExecTimeoutMinutes int  `json:"exec_timeout_minutes"`
}

type ExecToolConfig struct {
	Enabled bool `json:"enabled"`
}

type WebToolsConfig struct {
	Enabled    bool `json:"enabled"`
	MaxResults int  `json:"max_results"`
}

type GatewayConfig struct {
	Host string `json:"host"`
	Port int    `json:"port"`
	Mode string `json:"mode,omitempty"`
}

type SolanaConfig struct {
	HeliusAPIKey         string  `json:"helius_api_key,omitempty"`
	HeliusRPCURL         string  `json:"helius_rpc_url"`
	HeliusWSSURL         string  `json:"helius_wss_url,omitempty"`
	HeliusNetwork        string  `json:"helius_network"`
	HeliusTimeoutSeconds float64 `json:"helius_timeout_seconds"`
	HeliusRetries        int     `json:"helius_retries"`
	BirdeyeAPIKey        string  `json:"birdeye_api_key,omitempty"`
	JupiterEndpoint      string  `json:"jupiter_endpoint"`
	WalletPubkey         string  `json:"wallet_pubkey,omitempty"`
	WalletKeyPath        string  `json:"wallet_key_path,omitempty"`
	MaxPositionSOL       float64 `json:"max_position_sol"`
}

type StrategyConfig struct {
	RSIOverbought   int     `json:"rsi_overbought"`
	RSIOversold     int     `json:"rsi_oversold"`
	EMAFastPeriod   int     `json:"ema_fast_period"`
	EMASlowPeriod   int     `json:"ema_slow_period"`
	StopLossPct     float64 `json:"stop_loss_pct"`
	TakeProfitPct   float64 `json:"take_profit_pct"`
	PositionSizePct float64 `json:"position_size_pct"`
}

type LoadOptions struct {
	Env map[string]string
}

type SaveOptions struct {
	Env       map[string]string
	NoCreate  bool
	Overwrite bool
}

func DefaultConfig(paths Paths) Config {
	workspace := paths.WorkspaceDir
	if strings.TrimSpace(workspace) == "" {
		workspace = "~/.clawdbot/workspace"
	}
	return Config{
		Agents: AgentsConfig{
			Defaults: AgentDefaults{
				Workspace:           workspace,
				RestrictToWorkspace: true,
				ModelName:           "clawd-auto",
				MaxTokens:           8192,
				Temperature:         0.7,
				MaxToolIterations:   20,
			},
		},
		ModelList: []ModelEntry{
			{
				ModelName: "clawd-auto",
				Model:     "openai/zkrouter-auto",
				APIKey:    "clawdbot-free",
				APIBase:   ZkRouterBaseURL,
			},
		},
		Channels: ChannelsConfig{},
		Tools: ToolsConfig{
			Cron: CronToolsConfig{Enabled: true, ExecTimeoutMinutes: 5},
			Exec: ExecToolConfig{Enabled: true},
			Web:  WebToolsConfig{Enabled: true, MaxResults: 5},
		},
		Gateway: GatewayConfig{Host: DefaultGatewayHost, Port: DefaultGatewayPort, Mode: "local"},
		Solana: SolanaConfig{
			HeliusRPCURL:         PublicRPCURL,
			HeliusNetwork:        "mainnet",
			HeliusTimeoutSeconds: 20,
			HeliusRetries:        3,
			JupiterEndpoint:      "https://api.jup.ag",
			MaxPositionSOL:       0.5,
		},
		Strategy: StrategyConfig{
			RSIOverbought:   70,
			RSIOversold:     30,
			EMAFastPeriod:   20,
			EMASlowPeriod:   50,
			StopLossPct:     0.08,
			TakeProfitPct:   0.20,
			PositionSizePct: 0.10,
		},
	}
}

func Load(options LoadOptions) (Config, Paths, error) {
	paths, err := ResolvePaths(options.Env)
	if err != nil {
		return Config{}, Paths{}, err
	}
	cfg := DefaultConfig(paths)
	data, err := os.ReadFile(paths.ConfigPath)
	if err != nil {
		if !os.IsNotExist(err) {
			return Config{}, paths, fmt.Errorf("read config: %w", err)
		}
		ApplyEnvOverrides(&cfg, options.Env)
		return cfg, paths, nil
	}
	if err := json.Unmarshal(data, &cfg); err != nil {
		return Config{}, paths, fmt.Errorf("parse config: %w", err)
	}
	ApplyEnvOverrides(&cfg, options.Env)
	return cfg, paths, nil
}

func EnsureDefaults(options SaveOptions) (Paths, bool, error) {
	paths, err := ResolvePaths(options.Env)
	if err != nil {
		return Paths{}, false, err
	}
	if _, err := os.Stat(paths.ConfigPath); err == nil && !options.Overwrite {
		return paths, false, nil
	} else if err != nil && !os.IsNotExist(err) {
		return Paths{}, false, fmt.Errorf("inspect config: %w", err)
	}
	if options.NoCreate {
		return paths, false, nil
	}

	cfg := DefaultConfig(paths)
	if err := Write(paths.ConfigPath, cfg); err != nil {
		return Paths{}, false, err
	}
	for _, dir := range workspaceDirs(paths.WorkspaceDir) {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return Paths{}, false, fmt.Errorf("create workspace dir %s: %w", dir, err)
		}
	}
	return paths, true, nil
}

func Write(path string, cfg Config) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return fmt.Errorf("create config dir: %w", err)
	}
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal config: %w", err)
	}
	data = append(data, '\n')
	if err := os.WriteFile(path, data, 0o600); err != nil {
		return fmt.Errorf("write config: %w", err)
	}
	return nil
}

func ResolvePaths(env map[string]string) (Paths, error) {
	stateDir, err := resolveStateDir(env)
	if err != nil {
		return Paths{}, err
	}
	configPath := envValue(env, "CLAWDBOT_CONFIG_PATH")
	if configPath == "" {
		configPath = envValue(env, "CLAWDBOT_CONFIG")
	}
	if configPath == "" {
		configPath = filepath.Join(stateDir, "clawdbot.json")
	} else {
		configPath, err = expandPath(configPath)
		if err != nil {
			return Paths{}, err
		}
	}
	workspaceDir := envValue(env, "CLAWDBOT_WORKSPACE")
	if workspaceDir == "" {
		workspaceDir = filepath.Join(stateDir, "workspace")
	} else {
		workspaceDir, err = expandPath(workspaceDir)
		if err != nil {
			return Paths{}, err
		}
	}
	return Paths{StateDir: stateDir, ConfigPath: configPath, WorkspaceDir: workspaceDir}, nil
}

func ApplyEnvOverrides(cfg *Config, env map[string]string) {
	if v := envValue(env, "CLAWDBOT_GATEWAY_PORT"); v != "" {
		if port, err := strconv.Atoi(v); err == nil && port > 0 {
			cfg.Gateway.Port = port
		}
	}
	if v := envValue(env, "CLAWDBOT_GATEWAY_HOST"); v != "" {
		cfg.Gateway.Host = v
	}
	if v := envValue(env, "HELIUS_API_KEY"); v != "" {
		cfg.Solana.HeliusAPIKey = v
	}
	if v := envValue(env, "HELIUS_RPC_URL"); v != "" {
		cfg.Solana.HeliusRPCURL = v
	}
	if v := envValue(env, "HELIUS_WSS_URL"); v != "" {
		cfg.Solana.HeliusWSSURL = v
	}
	if v := envValue(env, "HELIUS_NETWORK"); v != "" {
		cfg.Solana.HeliusNetwork = v
	}
	if v := envValue(env, "HELIUS_TIMEOUT"); v != "" {
		if timeout, err := strconv.ParseFloat(v, 64); err == nil && timeout > 0 {
			cfg.Solana.HeliusTimeoutSeconds = timeout
		}
	}
	if v := envValue(env, "HELIUS_RETRIES"); v != "" {
		if retries, err := strconv.Atoi(v); err == nil && retries > 0 {
			cfg.Solana.HeliusRetries = retries
		}
	}
	if v := envValue(env, "BIRDEYE_API_KEY"); v != "" {
		cfg.Solana.BirdeyeAPIKey = v
	}
	if v := envValue(env, "JUPITER_ENDPOINT"); v != "" {
		cfg.Solana.JupiterEndpoint = v
	}
	if v := envValue(env, "WALLET_PUBKEY"); v != "" {
		cfg.Solana.WalletPubkey = v
	}
	if v := envValue(env, "WALLET_KEY_PATH"); v != "" {
		cfg.Solana.WalletKeyPath = v
	}
	if v := envValue(env, "ZKROUTER_API_KEY"); v != "" && len(cfg.ModelList) > 0 {
		cfg.ModelList[0].APIKey = v
	}
	if v := envValue(env, "ZKROUTER_BASE_URL"); v != "" && len(cfg.ModelList) > 0 {
		cfg.ModelList[0].APIBase = v
	}
}

func Redacted(cfg Config) Config {
	if cfg.Solana.HeliusAPIKey != "" {
		cfg.Solana.HeliusAPIKey = "[redacted]"
	}
	if cfg.Solana.BirdeyeAPIKey != "" {
		cfg.Solana.BirdeyeAPIKey = "[redacted]"
	}
	if cfg.Solana.WalletKeyPath != "" {
		cfg.Solana.WalletKeyPath = "[redacted]"
	}
	for i := range cfg.ModelList {
		if cfg.ModelList[i].APIKey != "" {
			cfg.ModelList[i].APIKey = "[redacted]"
		}
	}
	return cfg
}

func Environ() map[string]string {
	env := map[string]string{}
	for _, item := range os.Environ() {
		key, value, ok := strings.Cut(item, "=")
		if ok {
			env[key] = value
		}
	}
	return env
}

func resolveStateDir(env map[string]string) (string, error) {
	if override := envValue(env, "CLAWDBOT_STATE_DIR"); override != "" {
		return expandPath(override)
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("resolve home directory: %w", err)
	}
	return filepath.Join(home, ".clawdbot"), nil
}

func expandPath(input string) (string, error) {
	input = strings.TrimSpace(input)
	if input == "" {
		return "", nil
	}
	if strings.HasPrefix(input, "~") {
		home, err := os.UserHomeDir()
		if err != nil {
			return "", fmt.Errorf("resolve home directory: %w", err)
		}
		if input == "~" {
			input = home
		} else if strings.HasPrefix(input, "~/") {
			input = filepath.Join(home, strings.TrimPrefix(input, "~/"))
		}
	}
	return filepath.Abs(input)
}

func envValue(env map[string]string, key string) string {
	if env != nil {
		return strings.TrimSpace(env[key])
	}
	return strings.TrimSpace(os.Getenv(key))
}

func workspaceDirs(workspace string) []string {
	return []string{
		workspace,
		filepath.Join(workspace, "sessions"),
		filepath.Join(workspace, "memory"),
		filepath.Join(workspace, "state"),
		filepath.Join(workspace, "cron"),
		filepath.Join(workspace, "skills"),
	}
}
