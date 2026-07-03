package repo

import (
	"sort"
	"strings"
)

type SearchResult struct {
	Path     string `json:"path"`
	Score    int    `json:"score"`
	Language string `json:"language,omitempty"`
}

func Search(snapshot Snapshot, query string, limit int) []SearchResult {
	query = strings.ToLower(strings.TrimSpace(query))
	if query == "" {
		return nil
	}
	if limit <= 0 {
		limit = 20
	}

	var results []SearchResult
	for _, file := range snapshot.Files {
		pathLower := strings.ToLower(file.Path)
		langLower := strings.ToLower(file.Language)
		score := 0
		switch {
		case pathLower == query:
			score += 100
		case strings.Contains(pathLower, query):
			score += 50
		}
		if langLower == query {
			score += 30
		}
		if strings.HasSuffix(pathLower, query) {
			score += 10
		}
		if score > 0 {
			results = append(results, SearchResult{Path: file.Path, Score: score, Language: file.Language})
		}
	}
	sort.Slice(results, func(i, j int) bool {
		if results[i].Score == results[j].Score {
			return results[i].Path < results[j].Path
		}
		return results[i].Score > results[j].Score
	})
	if len(results) > limit {
		results = results[:limit]
	}
	return results
}
