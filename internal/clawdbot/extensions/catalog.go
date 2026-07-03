package extensions

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type Diagnostic struct {
	Kind         string `json:"kind"`
	Message      string `json:"message"`
	ExtensionID  string `json:"extensionId,omitempty"`
	Dir          string `json:"dir,omitempty"`
	ManifestPath string `json:"manifestPath,omitempty"`
}

type Extension struct {
	ID           string          `json:"id"`
	Name         string          `json:"name"`
	Description  string          `json:"description,omitempty"`
	Version      string          `json:"version,omitempty"`
	Kind         string          `json:"kind"`
	Enabled      bool            `json:"enabled"`
	Channels     []string        `json:"channels,omitempty"`
	Providers    []string        `json:"providers,omitempty"`
	SkillPaths   []string        `json:"skillPaths,omitempty"`
	PackageName  string          `json:"packageName,omitempty"`
	Entrypoint   string          `json:"entrypoint,omitempty"`
	Author       string          `json:"author,omitempty"`
	ConfigSchema json.RawMessage `json:"configSchema,omitempty"`
	UIHints      json.RawMessage `json:"uiHints,omitempty"`
	Dir          string          `json:"dir"`
	ManifestPath string          `json:"manifestPath"`
	PackagePath  string          `json:"packagePath,omitempty"`
	Source       string          `json:"source"`
}

type Catalog struct {
	Root           string       `json:"root"`
	ExtensionsDir  string       `json:"extensionsDir"`
	ExtensionCount int          `json:"extensionCount"`
	Kinds          []string     `json:"kinds"`
	Channels       []string     `json:"channels"`
	Providers      []string     `json:"providers"`
	Extensions     []Extension  `json:"extensions"`
	Diagnostics    []Diagnostic `json:"diagnostics,omitempty"`
}

type LoadOptions struct {
	Root          string
	ExtensionsDir string
}

type manifestFile struct {
	ID           string          `json:"id"`
	Name         string          `json:"name"`
	Description  string          `json:"description"`
	Version      string          `json:"version"`
	Kind         string          `json:"kind"`
	Enabled      *bool           `json:"enabled"`
	Channels     []string        `json:"channels"`
	Providers    []string        `json:"providers"`
	Skills       []string        `json:"skills"`
	Author       json.RawMessage `json:"author"`
	ConfigSchema json.RawMessage `json:"configSchema"`
	UIHints      json.RawMessage `json:"uiHints"`
}

type packageFile struct {
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Version     string   `json:"version"`
	Main        string   `json:"main"`
	Author      any      `json:"author"`
	Keywords    []string `json:"keywords"`
}

func Load(options LoadOptions) (Catalog, error) {
	extensionsDir, err := resolveExtensionsDir(options)
	if err != nil {
		return Catalog{}, err
	}
	root := options.Root
	if strings.TrimSpace(root) == "" {
		root = filepath.Dir(extensionsDir)
	}
	absRoot, _ := filepath.Abs(root)
	catalog := Catalog{
		Root:          absRoot,
		ExtensionsDir: extensionsDir,
	}

	entries, err := os.ReadDir(extensionsDir)
	if err != nil {
		if os.IsNotExist(err) {
			return catalog, nil
		}
		return Catalog{}, fmt.Errorf("read extensions dir: %w", err)
	}

	seen := map[string]string{}
	kindSet := map[string]bool{}
	channelSet := map[string]bool{}
	providerSet := map[string]bool{}

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		dir := filepath.Join(extensionsDir, entry.Name())
		manifestPath := filepath.Join(dir, "clawdbot.plugin.json")
		data, err := os.ReadFile(manifestPath)
		if err != nil {
			if os.IsNotExist(err) {
				continue
			}
			catalog.Diagnostics = append(catalog.Diagnostics, Diagnostic{
				Kind:         "io",
				Message:      err.Error(),
				Dir:          dir,
				ManifestPath: manifestPath,
			})
			continue
		}
		extension, diagnostics, ok := parseExtension(data, dir, manifestPath)
		catalog.Diagnostics = append(catalog.Diagnostics, diagnostics...)
		if !ok {
			continue
		}
		if firstDir, duplicate := seen[strings.ToLower(extension.ID)]; duplicate {
			catalog.Diagnostics = append(catalog.Diagnostics, Diagnostic{
				Kind:         "duplicate",
				Message:      fmt.Sprintf("duplicate extension id %q already loaded from %s", extension.ID, firstDir),
				ExtensionID:  extension.ID,
				Dir:          dir,
				ManifestPath: manifestPath,
			})
			continue
		}
		seen[strings.ToLower(extension.ID)] = dir
		if extension.Kind != "" {
			kindSet[extension.Kind] = true
		}
		for _, channel := range extension.Channels {
			channelSet[channel] = true
		}
		for _, provider := range extension.Providers {
			providerSet[provider] = true
		}
		catalog.Extensions = append(catalog.Extensions, extension)
	}

	sort.Slice(catalog.Extensions, func(i, j int) bool {
		if catalog.Extensions[i].Kind == catalog.Extensions[j].Kind {
			return catalog.Extensions[i].ID < catalog.Extensions[j].ID
		}
		return catalog.Extensions[i].Kind < catalog.Extensions[j].Kind
	})
	catalog.ExtensionCount = len(catalog.Extensions)
	catalog.Kinds = sortedSet(kindSet)
	catalog.Channels = sortedSet(channelSet)
	catalog.Providers = sortedSet(providerSet)
	return catalog, nil
}

func Find(catalog Catalog, key string) (Extension, bool) {
	key = strings.ToLower(strings.TrimSpace(key))
	for _, extension := range catalog.Extensions {
		if strings.ToLower(extension.ID) == key || strings.ToLower(extension.Name) == key || strings.ToLower(extension.PackageName) == key {
			return extension, true
		}
	}
	return Extension{}, false
}

func Filter(catalog Catalog, query string, kind string, channel string, provider string) []Extension {
	query = strings.ToLower(strings.TrimSpace(query))
	kind = strings.ToLower(strings.TrimSpace(kind))
	channel = strings.ToLower(strings.TrimSpace(channel))
	provider = strings.ToLower(strings.TrimSpace(provider))
	var out []Extension
	for _, extension := range catalog.Extensions {
		if kind != "" && strings.ToLower(extension.Kind) != kind {
			continue
		}
		if channel != "" && !containsFold(extension.Channels, channel) {
			continue
		}
		if provider != "" && !containsFold(extension.Providers, provider) {
			continue
		}
		if query != "" && !matches(extension, query) {
			continue
		}
		out = append(out, extension)
	}
	return out
}

func parseExtension(data []byte, dir string, manifestPath string) (Extension, []Diagnostic, bool) {
	var raw manifestFile
	if err := json.Unmarshal(data, &raw); err != nil {
		return Extension{}, []Diagnostic{{
			Kind:         "json",
			Message:      err.Error(),
			Dir:          dir,
			ManifestPath: manifestPath,
		}}, false
	}
	id := strings.TrimSpace(raw.ID)
	if id == "" {
		return Extension{}, []Diagnostic{{
			Kind:         "schema",
			Message:      "missing required extension id",
			Dir:          dir,
			ManifestPath: manifestPath,
		}}, false
	}
	pkg, packagePath, packageDiagnostics := loadPackageMetadata(dir)
	enabled := true
	if raw.Enabled != nil {
		enabled = *raw.Enabled
	}
	kind := firstNonEmpty(raw.Kind, inferKind(raw))
	entrypoint := ""
	if strings.TrimSpace(pkg.Main) != "" {
		entrypoint = filepath.Join(dir, strings.TrimSpace(pkg.Main))
	}
	return Extension{
		ID:           id,
		Name:         firstNonEmpty(raw.Name, displayNameFromPackage(pkg.Name), id),
		Description:  firstNonEmpty(raw.Description, pkg.Description),
		Version:      firstNonEmpty(raw.Version, pkg.Version),
		Kind:         kind,
		Enabled:      enabled,
		Channels:     cleanStringSlice(raw.Channels),
		Providers:    cleanStringSlice(raw.Providers),
		SkillPaths:   resolveRelativePaths(dir, raw.Skills),
		PackageName:  strings.TrimSpace(pkg.Name),
		Entrypoint:   entrypoint,
		Author:       firstNonEmpty(authorString(raw.Author), packageAuthorString(pkg.Author)),
		ConfigSchema: raw.ConfigSchema,
		UIHints:      raw.UIHints,
		Dir:          dir,
		ManifestPath: manifestPath,
		PackagePath:  packagePath,
		Source:       "bundled",
	}, packageDiagnostics, true
}

func resolveExtensionsDir(options LoadOptions) (string, error) {
	if strings.TrimSpace(options.ExtensionsDir) != "" {
		return filepath.Abs(options.ExtensionsDir)
	}
	root := options.Root
	if strings.TrimSpace(root) == "" {
		var err error
		root, err = os.Getwd()
		if err != nil {
			return "", err
		}
	}
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", err
	}
	return filepath.Join(absRoot, "extensions"), nil
}

func loadPackageMetadata(dir string) (packageFile, string, []Diagnostic) {
	path := filepath.Join(dir, "package.json")
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return packageFile{}, "", nil
		}
		return packageFile{}, "", []Diagnostic{{
			Kind:    "io",
			Message: err.Error(),
			Dir:     dir,
		}}
	}
	var pkg packageFile
	if err := json.Unmarshal(data, &pkg); err != nil {
		return packageFile{}, path, []Diagnostic{{
			Kind:    "json",
			Message: "parse package.json: " + err.Error(),
			Dir:     dir,
		}}
	}
	return pkg, path, nil
}

func inferKind(raw manifestFile) string {
	if len(raw.Channels) > 0 {
		return "channel"
	}
	if len(raw.Providers) > 0 {
		return "provider"
	}
	if len(raw.Skills) > 0 {
		return "skill-pack"
	}
	return "plugin"
}

func displayNameFromPackage(name string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return ""
	}
	if slash := strings.LastIndex(name, "/"); slash >= 0 && slash < len(name)-1 {
		name = name[slash+1:]
	}
	name = strings.TrimPrefix(name, "clawdbot-")
	name = strings.ReplaceAll(name, "-", " ")
	words := strings.Fields(name)
	for i, word := range words {
		if word == "" {
			continue
		}
		words[i] = strings.ToUpper(word[:1]) + word[1:]
	}
	return strings.Join(words, " ")
}

func cleanStringSlice(values []string) []string {
	out := make([]string, 0, len(values))
	seen := map[string]bool{}
	for _, value := range values {
		value = strings.TrimSpace(value)
		if value == "" {
			continue
		}
		key := strings.ToLower(value)
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, value)
	}
	sort.Strings(out)
	return out
}

func resolveRelativePaths(root string, values []string) []string {
	out := make([]string, 0, len(values))
	for _, value := range cleanStringSlice(values) {
		if filepath.IsAbs(value) {
			out = append(out, filepath.Clean(value))
			continue
		}
		out = append(out, filepath.Clean(filepath.Join(root, value)))
	}
	return out
}

func authorString(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var text string
	if err := json.Unmarshal(raw, &text); err == nil {
		return strings.TrimSpace(text)
	}
	var object struct {
		Name string `json:"name"`
	}
	if err := json.Unmarshal(raw, &object); err == nil {
		return strings.TrimSpace(object.Name)
	}
	return ""
}

func packageAuthorString(raw any) string {
	switch value := raw.(type) {
	case string:
		return strings.TrimSpace(value)
	case map[string]any:
		if name, ok := value["name"].(string); ok {
			return strings.TrimSpace(name)
		}
	}
	return ""
}

func matches(extension Extension, query string) bool {
	haystack := strings.ToLower(strings.Join([]string{
		extension.ID,
		extension.Name,
		extension.Description,
		extension.Kind,
		extension.PackageName,
		strings.Join(extension.Channels, " "),
		strings.Join(extension.Providers, " "),
	}, "\n"))
	return strings.Contains(haystack, query)
}

func containsFold(values []string, needle string) bool {
	for _, value := range values {
		if strings.ToLower(value) == needle {
			return true
		}
	}
	return false
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if strings.TrimSpace(value) != "" {
			return strings.TrimSpace(value)
		}
	}
	return ""
}

func sortedSet(values map[string]bool) []string {
	out := make([]string, 0, len(values))
	for value := range values {
		out = append(out, value)
	}
	sort.Strings(out)
	return out
}
