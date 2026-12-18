# Clawdbot Lean port: banner policy

The first port replaces the banner decision with a compact, pure Lean model and an offline executable. The TypeScript runtime still owns the live CLI. This does not verify wallet operations, deployment, the agent, or TypeScript-to-Lean equivalence for all inputs.

```sh
lake build
lake env leanchecker Clawdbot.Banner
node parity.mjs
```

Seven named theorems cover duplicate suppression, non-interactive output, blocked arguments, and interactive behavior. The parity harness runs the actual TypeScript guards and compares the executable output on 64 input combinations. No wallet, provider, or network is required.
