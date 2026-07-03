package gateway

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"runtime"
	"strings"
	"time"

	cfgpkg "github.com/clawdbot/clawdbot/internal/clawdbot/config"
	extensionspkg "github.com/clawdbot/clawdbot/internal/clawdbot/extensions"
	"github.com/clawdbot/clawdbot/internal/clawdbot/repo"
	skillspkg "github.com/clawdbot/clawdbot/internal/clawdbot/skills"
)

type Options struct {
	Config  cfgpkg.Config
	Paths   cfgpkg.Paths
	Root    string
	Version string
	Now     func() time.Time
}

type Server struct {
	options Options
	started time.Time
	handler http.Handler
}

type Health struct {
	Status        string `json:"status"`
	Agent         string `json:"agent"`
	Version       string `json:"version"`
	UptimeSeconds int64  `json:"uptimeSeconds"`
}

type Status struct {
	Health     Health        `json:"health"`
	Gateway    GatewayStatus `json:"gateway"`
	ConfigPath string        `json:"configPath"`
	StateDir   string        `json:"stateDir"`
	Workspace  string        `json:"workspace"`
	Runtime    RuntimeStatus `json:"runtime"`
	Channels   ChannelStatus `json:"channels"`
	Skills     SkillsStatus  `json:"skills"`
	Plugins    PluginsStatus `json:"plugins"`
	Repository *repo.Info    `json:"repository,omitempty"`
}

type GatewayStatus struct {
	Host string `json:"host"`
	Port int    `json:"port"`
	Mode string `json:"mode,omitempty"`
}

type RuntimeStatus struct {
	GoVersion  string `json:"goVersion"`
	GOOS       string `json:"goos"`
	GOARCH     string `json:"goarch"`
	NumCPU     int    `json:"numCpu"`
	Goroutines int    `json:"goroutines"`
}

type ChannelStatus struct {
	Telegram bool `json:"telegram"`
	Discord  bool `json:"discord"`
	Slack    bool `json:"slack"`
	Signal   bool `json:"signal"`
	IMessage bool `json:"imessage"`
	WhatsApp bool `json:"whatsapp"`
}

type SkillsStatus struct {
	Count      int      `json:"count"`
	Categories []string `json:"categories,omitempty"`
}

type PluginsStatus struct {
	Count     int      `json:"count"`
	Kinds     []string `json:"kinds,omitempty"`
	Channels  []string `json:"channels,omitempty"`
	Providers []string `json:"providers,omitempty"`
}

func New(options Options) *Server {
	now := options.Now
	if now == nil {
		now = time.Now
	}
	server := &Server{options: options, started: now()}
	server.handler = server.routes()
	return server
}

func (s *Server) Handler() http.Handler {
	return s.handler
}

func (s *Server) Serve(ctx context.Context, addr string) error {
	httpServer := &http.Server{
		Addr:              addr,
		Handler:           s.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
	}
	errCh := make(chan error, 1)
	go func() {
		err := httpServer.ListenAndServe()
		if err == http.ErrServerClosed {
			err = nil
		}
		errCh <- err
	}()
	select {
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := httpServer.Shutdown(shutdownCtx); err != nil {
			return err
		}
		return <-errCh
	case err := <-errCh:
		return err
	}
}

func Address(host string, port int) string {
	host = strings.TrimSpace(host)
	if host == "" {
		host = cfgpkg.DefaultGatewayHost
	}
	if port <= 0 {
		port = cfgpkg.DefaultGatewayPort
	}
	return net.JoinHostPort(host, fmt.Sprintf("%d", port))
}

func (s *Server) Status(includeRepo bool) Status {
	cfg := s.options.Config
	status := Status{
		Health:     s.Health(),
		ConfigPath: s.options.Paths.ConfigPath,
		StateDir:   s.options.Paths.StateDir,
		Workspace:  cfg.Agents.Defaults.Workspace,
		Gateway: GatewayStatus{
			Host: cfg.Gateway.Host,
			Port: cfg.Gateway.Port,
			Mode: cfg.Gateway.Mode,
		},
		Runtime: RuntimeStatus{
			GoVersion:  runtime.Version(),
			GOOS:       runtime.GOOS,
			GOARCH:     runtime.GOARCH,
			NumCPU:     runtime.NumCPU(),
			Goroutines: runtime.NumGoroutine(),
		},
		Channels: ChannelStatus{
			Telegram: cfg.Channels.Telegram.Enabled,
			Discord:  cfg.Channels.Discord.Enabled,
			Slack:    cfg.Channels.Slack.Enabled,
			Signal:   cfg.Channels.Signal.Enabled,
			IMessage: cfg.Channels.IMessage.Enabled,
			WhatsApp: cfg.Channels.WhatsApp.Enabled,
		},
	}
	if includeRepo && strings.TrimSpace(s.options.Root) != "" {
		if snapshot, err := repo.Scan(s.options.Root, repo.Options{MaxFiles: 2000}); err == nil {
			info := repo.Analyze(snapshot)
			status.Repository = &info
		}
	}
	if strings.TrimSpace(s.options.Root) != "" {
		if catalog, err := skillspkg.Load(skillspkg.LoadOptions{Root: s.options.Root}); err == nil {
			status.Skills = SkillsStatus{Count: catalog.SkillCount, Categories: catalog.Categories}
		}
		if catalog, err := extensionspkg.Load(extensionspkg.LoadOptions{Root: s.options.Root}); err == nil {
			status.Plugins = PluginsStatus{
				Count:     catalog.ExtensionCount,
				Kinds:     catalog.Kinds,
				Channels:  catalog.Channels,
				Providers: catalog.Providers,
			}
		}
	}
	return status
}

func (s *Server) Health() Health {
	return Health{
		Status:        "ok",
		Agent:         "clawdbot-go",
		Version:       s.options.Version,
		UptimeSeconds: int64(time.Since(s.started).Seconds()),
	}
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", s.handleHealth)
	mux.HandleFunc("/api/health", s.handleHealth)
	mux.HandleFunc("/api/status", s.handleStatus)
	mux.HandleFunc("/api/config", s.handleConfig)
	mux.HandleFunc("/api/repo", s.handleRepo)
	mux.HandleFunc("/api/skills", s.handleSkills)
	mux.HandleFunc("/api/skills/", s.handleSkill)
	mux.HandleFunc("/api/plugins", s.handlePlugins)
	mux.HandleFunc("/api/plugins/", s.handlePlugin)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		writeJSON(w, map[string]string{
			"agent":  "clawdbot-go",
			"status": "running",
		})
	})
	return mux
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	writeJSON(w, s.Health())
}

func (s *Server) handleStatus(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	writeJSON(w, s.Status(true))
}

func (s *Server) handleConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	writeJSON(w, cfgpkg.Redacted(s.options.Config))
}

func (s *Server) handleRepo(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	if strings.TrimSpace(s.options.Root) == "" {
		writeJSON(w, map[string]string{"error": "repository root not configured"})
		return
	}
	snapshot, err := repo.Scan(s.options.Root, repo.Options{MaxFiles: 2000})
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, repo.Analyze(snapshot))
}

func (s *Server) handleSkills(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	catalog, err := s.loadSkills()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	query := r.URL.Query().Get("query")
	category := r.URL.Query().Get("category")
	if query != "" || category != "" {
		writeJSON(w, skillspkg.Filter(catalog, query, category))
		return
	}
	writeJSON(w, catalog)
}

func (s *Server) handleSkill(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	key := strings.TrimPrefix(r.URL.Path, "/api/skills/")
	if strings.TrimSpace(key) == "" {
		http.NotFound(w, r)
		return
	}
	catalog, err := s.loadSkills()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	skill, ok := skillspkg.Find(catalog, key)
	if !ok {
		http.NotFound(w, r)
		return
	}
	writeJSON(w, skill)
}

func (s *Server) handlePlugins(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	catalog, err := s.loadExtensions()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	query := r.URL.Query().Get("query")
	kind := r.URL.Query().Get("kind")
	channel := r.URL.Query().Get("channel")
	provider := r.URL.Query().Get("provider")
	if query != "" || kind != "" || channel != "" || provider != "" {
		writeJSON(w, extensionspkg.Filter(catalog, query, kind, channel, provider))
		return
	}
	writeJSON(w, catalog)
}

func (s *Server) handlePlugin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	key := strings.TrimPrefix(r.URL.Path, "/api/plugins/")
	if strings.TrimSpace(key) == "" {
		http.NotFound(w, r)
		return
	}
	catalog, err := s.loadExtensions()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	extension, ok := extensionspkg.Find(catalog, key)
	if !ok {
		http.NotFound(w, r)
		return
	}
	writeJSON(w, extension)
}

func (s *Server) loadSkills() (skillspkg.Catalog, error) {
	if strings.TrimSpace(s.options.Root) == "" {
		return skillspkg.Catalog{}, fmt.Errorf("repository root not configured")
	}
	return skillspkg.Load(skillspkg.LoadOptions{Root: s.options.Root})
}

func (s *Server) loadExtensions() (extensionspkg.Catalog, error) {
	if strings.TrimSpace(s.options.Root) == "" {
		return extensionspkg.Catalog{}, fmt.Errorf("repository root not configured")
	}
	return extensionspkg.Load(extensionspkg.LoadOptions{Root: s.options.Root})
}

func writeJSON(w http.ResponseWriter, value any) {
	w.Header().Set("Content-Type", "application/json")
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	if err := encoder.Encode(value); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}

func methodNotAllowed(w http.ResponseWriter) {
	w.Header().Set("Allow", http.MethodGet)
	http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
}
