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
	"github.com/clawdbot/clawdbot/internal/clawdbot/repo"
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
	Health     Health         `json:"health"`
	Gateway    GatewayStatus  `json:"gateway"`
	ConfigPath string         `json:"configPath"`
	StateDir   string         `json:"stateDir"`
	Workspace  string         `json:"workspace"`
	Runtime    RuntimeStatus  `json:"runtime"`
	Channels   ChannelStatus  `json:"channels"`
	Repository *repo.Info     `json:"repository,omitempty"`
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
