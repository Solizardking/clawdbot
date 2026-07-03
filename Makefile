VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
COMMIT ?= $(shell git rev-parse --short HEAD 2>/dev/null || echo none)
DATE    ?= $(shell date -u +%Y-%m-%dT%H:%M:%SZ)

GO       ?= go
GO_PKG   := github.com/clawdbot/clawdbot/internal/clawdbot/version
GO_LDFLAGS := -s -w -X $(GO_PKG).Version=$(VERSION) -X $(GO_PKG).Commit=$(COMMIT) -X $(GO_PKG).Date=$(DATE)

.DEFAULT_GOAL := go-build
.PHONY: go-build go-test go-fmt go-fmt-check go-vet go-lint go-clean

go-build:
	$(GO) build -trimpath -ldflags "$(GO_LDFLAGS)" -o build/clawdbot-go ./cmd/clawdbot

go-test:
	$(GO) test ./...

go-fmt:
	gofmt -w cmd internal

go-fmt-check:
	@test -z "$$(gofmt -l cmd internal)" || (echo "gofmt needed:"; gofmt -l cmd internal; exit 1)

go-vet:
	$(GO) vet ./...

go-lint: go-fmt-check go-vet

go-clean:
	rm -f build/clawdbot-go
