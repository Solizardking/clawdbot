package main

import (
	"os"

	"github.com/clawdbot/clawdbot/internal/clawdbot/cli"
)

func main() {
	os.Exit(cli.Run(os.Args[1:], os.Stdout, os.Stderr))
}
