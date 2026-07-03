package repo

import (
	"errors"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
)

const (
	DefaultMaxFiles = 5000
	DefaultMaxDepth = 8
)

type Options struct {
	MaxFiles         int
	MaxDepth         int
	IncludeGenerated bool
}

type Count struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}

type File struct {
	Path      string `json:"path"`
	Size      int64  `json:"size"`
	Extension string `json:"extension,omitempty"`
	Language  string `json:"language,omitempty"`
	Depth     int    `json:"depth"`
	Generated bool   `json:"generated,omitempty"`
}

type Snapshot struct {
	Root           string   `json:"root"`
	FileCount      int      `json:"fileCount"`
	DirectoryCount int      `json:"directoryCount"`
	MaxDepth       int      `json:"maxDepth"`
	Truncated      bool     `json:"truncated,omitempty"`
	Languages      []Count  `json:"languages"`
	Extensions     []Count  `json:"extensions"`
	ImportantFiles []string `json:"importantFiles,omitempty"`
	Files          []File   `json:"files"`
}

type Info struct {
	FileCount             int      `json:"fileCount"`
	DirectoryCount        int      `json:"directoryCount"`
	MaxDepth              int      `json:"maxDepth"`
	PrimaryLanguage       string   `json:"primaryLanguage,omitempty"`
	LanguageCount         int      `json:"languageCount"`
	WorkspaceType         string   `json:"workspaceType"`
	WorkspacePackageCount int      `json:"workspacePackageCount,omitempty"`
	BuildTools            []string `json:"buildTools,omitempty"`
	TestTools             []string `json:"testTools,omitempty"`
	CICD                  []string `json:"cicd,omitempty"`
}

var generatedDirs = map[string]bool{
	".cache":       true,
	".clawdbot":    true,
	".next":        true,
	".pnpm-store":  true,
	".turbo":       true,
	".venv":        true,
	"build":        true,
	"coverage":     true,
	"DerivedData":  true,
	"dist":         true,
	"node_modules": true,
	"out":          true,
	"sessions":     true,
	"tmp":          true,
	"vendor":       false,
}

var ignoredDirs = map[string]bool{
	".git": true,
}

var importantFileSet = map[string]bool{
	".github/PULL_REQUEST_TEMPLATE.md":    true,
	".github/workflows/ci.yml":            true,
	".gitignore":                          true,
	"AGENTS.md":                           true,
	"CHANGELOG.md":                        true,
	"CONTRIBUTING.md":                     true,
	"Dockerfile":                          true,
	"LICENSE":                             true,
	"Makefile":                            true,
	"README.md":                           true,
	"SECURITY.md":                         true,
	"docs/reference/repository-layout.md": true,
	"go.mod":                              true,
	"package.json":                        true,
	"pnpm-workspace.yaml":                 true,
}

var buildToolFiles = map[string]bool{
	"Cargo.toml":       true,
	"CMakeLists.txt":   true,
	"Dockerfile":       true,
	"Gemfile":          true,
	"Makefile":         true,
	"build.gradle":     true,
	"build.gradle.kts": true,
	"composer.json":    true,
	"go.mod":           true,
	"package.json":     true,
	"pom.xml":          true,
	"pyproject.toml":   true,
	"setup.py":         true,
}

var testToolFiles = map[string]bool{
	"jest.config.js":              true,
	"jest.config.mjs":             true,
	"jest.config.ts":              true,
	"playwright.config.js":        true,
	"playwright.config.ts":        true,
	"pytest.ini":                  true,
	"tox.ini":                     true,
	"vitest.config.js":            true,
	"vitest.config.ts":            true,
	"vitest.e2e.config.ts":        true,
	"vitest.extensions.config.ts": true,
	"vitest.gateway.config.ts":    true,
	"vitest.live.config.ts":       true,
	"vitest.unit.config.ts":       true,
}

var workspaceMarkers = map[string]string{
	"go.work":             "go-work",
	"lerna.json":          "lerna",
	"nx.json":             "nx",
	"pnpm-workspace.yaml": "pnpm",
}

var languageByExt = map[string]string{
	".bash":  "Shell",
	".c":     "C",
	".cc":    "C++",
	".cpp":   "C++",
	".css":   "CSS",
	".go":    "Go",
	".h":     "C",
	".hpp":   "C++",
	".html":  "HTML",
	".java":  "Java",
	".js":    "JavaScript",
	".json":  "JSON",
	".jsx":   "JavaScript",
	".kt":    "Kotlin",
	".kts":   "Kotlin",
	".mjs":   "JavaScript",
	".md":    "Markdown",
	".mdx":   "Markdown",
	".mod":   "Go",
	".py":    "Python",
	".rs":    "Rust",
	".scss":  "SCSS",
	".sh":    "Shell",
	".sql":   "SQL",
	".swift": "Swift",
	".ts":    "TypeScript",
	".tsx":   "TypeScript",
	".yaml":  "YAML",
	".yml":   "YAML",
	".zsh":   "Shell",
}

func Scan(root string, options Options) (Snapshot, error) {
	if strings.TrimSpace(root) == "" {
		var err error
		root, err = os.Getwd()
		if err != nil {
			return Snapshot{}, err
		}
	}
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return Snapshot{}, err
	}
	info, err := os.Stat(absRoot)
	if err != nil {
		return Snapshot{}, err
	}
	if !info.IsDir() {
		return Snapshot{}, errors.New("repository root is not a directory")
	}
	if options.MaxFiles <= 0 {
		options.MaxFiles = DefaultMaxFiles
	}
	if options.MaxDepth <= 0 {
		options.MaxDepth = DefaultMaxDepth
	}

	snapshot := Snapshot{Root: absRoot}
	languages := map[string]int{}
	extensions := map[string]int{}

	err = filepath.WalkDir(absRoot, func(current string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if current == absRoot {
			return nil
		}
		rel, err := filepath.Rel(absRoot, current)
		if err != nil {
			return err
		}
		rel = filepath.ToSlash(rel)
		depth := fileDepth(rel)
		name := entry.Name()

		if entry.IsDir() {
			if ignoredDirs[name] || (!options.IncludeGenerated && generatedDirs[name]) {
				return filepath.SkipDir
			}
			if depth > options.MaxDepth {
				return filepath.SkipDir
			}
			snapshot.DirectoryCount++
			if depth > snapshot.MaxDepth {
				snapshot.MaxDepth = depth
			}
			return nil
		}

		if depth > options.MaxDepth {
			return nil
		}
		if len(snapshot.Files) >= options.MaxFiles {
			snapshot.Truncated = true
			return nil
		}
		if ignoredFile(name) {
			return nil
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		ext := strings.ToLower(path.Ext(rel))
		lang := LanguageForPath(rel)
		generated := generatedPath(rel)
		file := File{
			Path:      rel,
			Size:      info.Size(),
			Extension: ext,
			Language:  lang,
			Depth:     depth,
			Generated: generated,
		}
		snapshot.Files = append(snapshot.Files, file)
		snapshot.FileCount++
		if ext != "" {
			extensions[ext]++
		}
		if lang != "" {
			languages[lang]++
		}
		if importantFileSet[rel] {
			snapshot.ImportantFiles = append(snapshot.ImportantFiles, rel)
		}
		return nil
	})
	if err != nil {
		return Snapshot{}, err
	}

	sort.Slice(snapshot.Files, func(i, j int) bool { return snapshot.Files[i].Path < snapshot.Files[j].Path })
	sort.Strings(snapshot.ImportantFiles)
	snapshot.Languages = sortedCounts(languages)
	snapshot.Extensions = sortedCounts(extensions)
	return snapshot, nil
}

func Analyze(snapshot Snapshot) Info {
	buildTools := map[string]bool{}
	testTools := map[string]bool{}
	cicd := map[string]bool{}
	workspaceType := "plain"
	workspacePackageCount := 0

	for _, file := range snapshot.Files {
		base := path.Base(file.Path)
		if buildToolFiles[base] {
			buildTools[base] = true
		}
		if testToolFiles[base] {
			testTools[base] = true
		}
		if marker, ok := workspaceMarkers[base]; ok {
			workspaceType = marker
		}
		if strings.HasPrefix(file.Path, ".github/workflows/") {
			cicd["GitHub Actions"] = true
		}
		if base == "package.json" {
			workspacePackageCount++
		}
	}

	primary := primarySourceLanguage(snapshot.Languages)

	return Info{
		FileCount:             snapshot.FileCount,
		DirectoryCount:        snapshot.DirectoryCount,
		MaxDepth:              snapshot.MaxDepth,
		PrimaryLanguage:       primary,
		LanguageCount:         len(snapshot.Languages),
		WorkspaceType:         workspaceType,
		WorkspacePackageCount: workspacePackageCount,
		BuildTools:            sortedSet(buildTools),
		TestTools:             sortedSet(testTools),
		CICD:                  sortedSet(cicd),
	}
}

func LanguageForPath(filePath string) string {
	ext := strings.ToLower(path.Ext(filePath))
	if lang, ok := languageByExt[ext]; ok {
		return lang
	}
	switch path.Base(filePath) {
	case "Dockerfile", "Makefile":
		return "Makefile"
	}
	return ""
}

func fileDepth(rel string) int {
	rel = strings.Trim(rel, "/")
	if rel == "" {
		return 0
	}
	return strings.Count(rel, "/") + 1
}

func generatedPath(rel string) bool {
	parts := strings.Split(rel, "/")
	for _, part := range parts {
		if generatedDirs[part] {
			return true
		}
	}
	return false
}

func ignoredFile(name string) bool {
	if name == ".DS_Store" || name == "Thumbs.db" {
		return true
	}
	if name == ".env" || strings.HasPrefix(name, ".env.") {
		switch name {
		case ".env.example", ".env.sample", ".env.template":
			return false
		default:
			return true
		}
	}
	lower := strings.ToLower(name)
	return strings.HasSuffix(lower, ".pyc") ||
		strings.HasSuffix(lower, ".pyo") ||
		strings.HasSuffix(lower, ".sqlite") ||
		strings.HasSuffix(lower, ".sqlite-shm") ||
		strings.HasSuffix(lower, ".sqlite-wal") ||
		strings.HasSuffix(lower, ".tsbuildinfo")
}

func primarySourceLanguage(counts []Count) string {
	for _, count := range counts {
		switch count.Name {
		case "JSON", "Markdown", "YAML":
			continue
		default:
			return count.Name
		}
	}
	if len(counts) == 0 {
		return ""
	}
	return counts[0].Name
}

func sortedCounts(values map[string]int) []Count {
	out := make([]Count, 0, len(values))
	for name, count := range values {
		out = append(out, Count{Name: name, Count: count})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Count == out[j].Count {
			return out[i].Name < out[j].Name
		}
		return out[i].Count > out[j].Count
	})
	return out
}

func sortedSet(values map[string]bool) []string {
	out := make([]string, 0, len(values))
	for value := range values {
		out = append(out, value)
	}
	sort.Strings(out)
	return out
}
