# clawdbot.party release preparation

The npm tarball is a local CLI branding preview, not the agent and not a compiled Lean binary. The verified executable is built separately with Lake from the parent directory. The preview package is deliberately private and uses a different command name, so it does not overwrite an existing clawdbot install.

Checks before publishing: confirm the npm namespace is owned and approved, keep upstream MIT attribution for any reused code, inspect the exact tarball, publish its SHA-256 alongside it on a public read-only release route, and verify the live download before adding the command to clawdbot.party. The current production /install.sh is not a verified public distribution route. Do not link to the private repository or use clawdbot@latest as a substitute.

Local rehearsal: run npm pack in this directory, verify the digest and run install.sh with the absolute local tarball path and the reviewed digest. The script does not fetch remote content or run lifecycle scripts.
