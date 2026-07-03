package skills

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type CatalogEntry struct {
	Slug        string `json:"slug"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Category    string `json:"category,omitempty"`
}

type Skill struct {
	Slug        string `json:"slug"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Category    string `json:"category,omitempty"`
	FilePath    string `json:"filePath"`
	Dir         string `json:"dir"`
	Source      string `json:"source"`
}

type Catalog struct {
	Root       string   `json:"root"`
	SkillsDir  string   `json:"skillsDir"`
	SkillCount int      `json:"skillCount"`
	Categories []string `json:"categories"`
	Skills     []Skill  `json:"skills"`
}

type LoadOptions struct {
	Root      string
	SkillsDir string
}

func Load(options LoadOptions) (Catalog, error) {
	skillsDir, err := resolveSkillsDir(options)
	if err != nil {
		return Catalog{}, err
	}
	catalogEntries, err := loadCatalogEntries(filepath.Join(skillsDir, "catalog.json"))
	if err != nil {
		return Catalog{}, err
	}
	bySlug := map[string]CatalogEntry{}
	for _, entry := range catalogEntries {
		if entry.Slug != "" {
			bySlug[entry.Slug] = entry
		}
	}

	dirEntries, err := os.ReadDir(skillsDir)
	if err != nil {
		return Catalog{}, fmt.Errorf("read skills dir: %w", err)
	}
	var list []Skill
	categories := map[string]bool{}
	for _, entry := range dirEntries {
		if !entry.IsDir() {
			continue
		}
		slug := entry.Name()
		filePath := filepath.Join(skillsDir, slug, "SKILL.md")
		info, err := os.Stat(filePath)
		if err != nil {
			if os.IsNotExist(err) {
				continue
			}
			return Catalog{}, fmt.Errorf("inspect skill %s: %w", slug, err)
		}
		if info.IsDir() {
			continue
		}
		skill, err := readSkill(filePath, slug, bySlug[slug])
		if err != nil {
			return Catalog{}, err
		}
		if skill.Category != "" {
			categories[skill.Category] = true
		}
		list = append(list, skill)
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].Category == list[j].Category {
			return list[i].Slug < list[j].Slug
		}
		return list[i].Category < list[j].Category
	})
	root := options.Root
	if strings.TrimSpace(root) == "" {
		root = filepath.Dir(skillsDir)
	}
	absRoot, _ := filepath.Abs(root)
	return Catalog{
		Root:       absRoot,
		SkillsDir:  skillsDir,
		SkillCount: len(list),
		Categories: sortedSet(categories),
		Skills:     list,
	}, nil
}

func Find(catalog Catalog, key string) (Skill, bool) {
	key = strings.ToLower(strings.TrimSpace(key))
	for _, skill := range catalog.Skills {
		if strings.ToLower(skill.Slug) == key || strings.ToLower(skill.Name) == key {
			return skill, true
		}
	}
	return Skill{}, false
}

func Filter(catalog Catalog, query string, category string) []Skill {
	query = strings.ToLower(strings.TrimSpace(query))
	category = strings.ToLower(strings.TrimSpace(category))
	var out []Skill
	for _, skill := range catalog.Skills {
		if category != "" && strings.ToLower(skill.Category) != category {
			continue
		}
		if query != "" && !skillMatches(skill, query) {
			continue
		}
		out = append(out, skill)
	}
	return out
}

func resolveSkillsDir(options LoadOptions) (string, error) {
	if strings.TrimSpace(options.SkillsDir) != "" {
		return filepath.Abs(options.SkillsDir)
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
	return filepath.Join(absRoot, "skills"), nil
}

func loadCatalogEntries(path string) ([]CatalogEntry, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, fmt.Errorf("read skills catalog: %w", err)
	}
	var entries []CatalogEntry
	if err := json.Unmarshal(data, &entries); err != nil {
		return nil, fmt.Errorf("parse skills catalog: %w", err)
	}
	return entries, nil
}

func readSkill(filePath string, slug string, catalog CatalogEntry) (Skill, error) {
	data, err := os.ReadFile(filePath)
	if err != nil {
		return Skill{}, fmt.Errorf("read skill %s: %w", slug, err)
	}
	meta := parseFrontMatter(string(data))
	name := firstNonEmpty(catalog.Name, meta["name"], slug)
	description := firstNonEmpty(catalog.Description, meta["description"], firstHeadingDescription(string(data)))
	category := firstNonEmpty(catalog.Category, meta["category"])
	dir := filepath.Dir(filePath)
	return Skill{
		Slug:        slug,
		Name:        name,
		Description: description,
		Category:    category,
		FilePath:    filePath,
		Dir:         dir,
		Source:      "bundled",
	}, nil
}

func parseFrontMatter(content string) map[string]string {
	out := map[string]string{}
	lines := strings.Split(content, "\n")
	if len(lines) < 3 || strings.TrimSpace(lines[0]) != "---" {
		return out
	}
	for _, line := range lines[1:] {
		line = strings.TrimSpace(line)
		if line == "---" {
			break
		}
		key, value, ok := strings.Cut(line, ":")
		if !ok {
			continue
		}
		key = strings.ToLower(strings.TrimSpace(key))
		value = strings.Trim(strings.TrimSpace(value), `"'`)
		if key != "" && value != "" {
			out[key] = value
		}
	}
	return out
}

func firstHeadingDescription(content string) string {
	for _, line := range strings.Split(content, "\n") {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "# ") {
			return strings.TrimSpace(strings.TrimPrefix(line, "# "))
		}
	}
	return ""
}

func skillMatches(skill Skill, query string) bool {
	haystack := strings.ToLower(strings.Join([]string{
		skill.Slug,
		skill.Name,
		skill.Description,
		skill.Category,
	}, "\n"))
	return strings.Contains(haystack, query)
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
