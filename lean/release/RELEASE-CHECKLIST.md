# CLI release preflight

The merged banner change is in Solizardking/clawdbot. An existing ~/.local/bin/clawdbot Go executable can shadow the globally installed Node package. Use `type -a clawdbot` to distinguish them. The old Go CLI uses `clawdbot version`; it is not updated by installing the Node package.

The isolated Clawdbot Lean CLI preview uses the separate command `clawdbot-lean`. It has no runtime dependencies or lifecycle scripts and does not start the full agent. Pack it from this directory and run the local SHA-256-checked installer with a disposable prefix before publishing. Do not rename or replace the user's existing binary as part of the preview.

## Publishing gates

- Confirm ownership of the intended npm package or scope. Do not overwrite the existing public `clawdbot` package as a shortcut or publish the private repository wholesale.
- Leave the preview manifest private until publication is approved for the exact audited artifact. Upload only the intended files. Confirm the registry serves the exact version and test a fresh install before updating clawdbot.party.
- For the full CLI, upgrade Baileys from the affected 7.0.0-rc.9 to a compatible patched release, regenerate the lockfile, and run WhatsApp and clean macOS installation checks before publishing. See [upstream advisory](https://github.com/WhiskeySockets/Baileys/security/advisories/GHSA-qvv5-jq5g-4cgg). Do not globally relax npm lifecycle-script rules to get this old build running.
