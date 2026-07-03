package repo

import (
	"fmt"
	"strings"
	"unicode/utf8"
)

const clippedMarker = "\n...[clipped]"

func RenderMap(snapshot Snapshot, maxFiles int) string {
	if maxFiles <= 0 {
		maxFiles = 40
	}
	var builder strings.Builder
	fmt.Fprintf(&builder, "Repo: %s\n", repoName(snapshot.Root))
	fmt.Fprintf(&builder, "Counts: files=%d dirs=%d maxDepth=%d\n", snapshot.FileCount, snapshot.DirectoryCount, snapshot.MaxDepth)
	if snapshot.Truncated {
		builder.WriteString("Truncated: true\n")
	}
	fmt.Fprintf(&builder, "Important files: %s\n", formatStringList(snapshot.ImportantFiles))
	fmt.Fprintf(&builder, "Languages: %s\n", formatCounts(snapshot.Languages))
	fmt.Fprintf(&builder, "Extensions: %s\n\n", formatCounts(snapshot.Extensions))
	builder.WriteString("Files:")
	for index, file := range snapshot.Files {
		if index >= maxFiles {
			fmt.Fprintf(&builder, "\n  ... %d more", len(snapshot.Files)-maxFiles)
			break
		}
		fmt.Fprintf(&builder, "\n  %s", file.Path)
	}
	builder.WriteByte('\n')
	return builder.String()
}

func RenderPrompt(snapshot Snapshot, budget int) string {
	if budget <= 0 {
		return ""
	}
	return clampBudget(RenderMap(snapshot, len(snapshot.Files)), budget)
}

func FormatInfo(info Info) string {
	var builder strings.Builder
	fmt.Fprintf(&builder, "Files:        %d\n", info.FileCount)
	fmt.Fprintf(&builder, "Directories:  %d (max depth %d)\n", info.DirectoryCount, info.MaxDepth)
	if info.PrimaryLanguage != "" {
		fmt.Fprintf(&builder, "Primary lang: %s\n", info.PrimaryLanguage)
	}
	fmt.Fprintf(&builder, "Languages:    %d\n", info.LanguageCount)
	fmt.Fprintf(&builder, "Workspace:    %s", info.WorkspaceType)
	if info.WorkspacePackageCount > 0 {
		fmt.Fprintf(&builder, " (%d packages)", info.WorkspacePackageCount)
	}
	builder.WriteByte('\n')
	writeList(&builder, "Build tools", info.BuildTools)
	writeList(&builder, "Test tools", info.TestTools)
	writeList(&builder, "CI/CD", info.CICD)
	return builder.String()
}

func repoName(root string) string {
	root = strings.TrimSpace(root)
	if root == "" {
		return "repo"
	}
	parts := strings.FieldsFunc(root, func(r rune) bool { return r == '/' || r == '\\' })
	if len(parts) == 0 {
		return "repo"
	}
	return parts[len(parts)-1]
}

func formatStringList(values []string) string {
	if len(values) == 0 {
		return "none"
	}
	return strings.Join(values, ", ")
}

func formatCounts(counts []Count) string {
	if len(counts) == 0 {
		return "none"
	}
	parts := make([]string, 0, len(counts))
	for _, count := range counts {
		parts = append(parts, fmt.Sprintf("%s=%d", count.Name, count.Count))
	}
	return strings.Join(parts, ", ")
}

func writeList(builder *strings.Builder, label string, values []string) {
	if len(values) == 0 {
		return
	}
	fmt.Fprintf(builder, "%-13s %s\n", label+":", strings.Join(values, ", "))
}

func clampBudget(text string, budget int) string {
	if len(text) <= budget {
		return text
	}
	if budget < len(clippedMarker) {
		return ""
	}
	prefixBudget := budget - len(clippedMarker)
	prefix := trimValidUTF8(text, prefixBudget)
	prefix = strings.TrimRight(prefix, "\n")
	if prefix == "" {
		return strings.TrimSpace(clippedMarker)
	}
	return prefix + clippedMarker
}

func trimValidUTF8(text string, budget int) string {
	if budget <= 0 {
		return ""
	}
	if len(text) <= budget {
		return text
	}
	for budget > 0 && !utf8.ValidString(text[:budget]) {
		budget--
	}
	return text[:budget]
}
