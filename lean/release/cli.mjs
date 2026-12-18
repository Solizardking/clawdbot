#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.length === 1 && ["version", "--version", "-v"].includes(args[0])) {
  console.log("Clawdbot Lean preview 0.1.0");
} else if (args.length === 0 || (args.length === 1 && args[0] === "--help")) {
  console.log("Clawdbot Lean preview\nOffline branding preview. No agent, wallet, or network access.\nUsage: clawdbot-lean --version");
} else {
  console.error("This preview only supports --help and --version.");
  process.exitCode = 2;
}
