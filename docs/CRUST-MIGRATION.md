# Clawdbot with a Crust verifiable core

Proposal only. No live trading, tool execution, wallet access or autonomous agent changes are introduced.

## Objective

Explore how much of the existing Clawdbot product can be expressed in Crust, progressively replacing suitable deterministic calculations and specifications. The existing Node/TypeScript host remains the user interface and messaging runtime. A complete native replacement is not yet supported: Crust's current program-language subset is not a general operating system, network stack or asynchronous messaging runtime.

## Workstreams

| Component | Initial research deliverable | Boundary |
| --- | --- | --- |
| Crust harness | Offline synthetic fixtures, identical inputs, deterministic outcomes and explicit evidence labels | No live tools or agent execution |
| Trading math | Integer quote, fee and balance calculations on synthetic inputs, compared with a pinned reference | No market orders, signing or broadcast |
| User experience | Read-only evidence report showing assumptions, results and missing checks | Existing messaging host remains separate |
| Crust proof layer | Scoped rules for supported arithmetic and program behavior; distinguish Lean model proofs from Z3 artifact checks | A rule proof is not a release decision |
| Anton review | Human-reviewed proof and assumption summary | Advisory only; no automatic submission |
| PQAI research | Catalog published signature-profile conformance evidence and custody limitations | No keys, custody or production integration |

## First milestone

Choose a harmless, pure integer fixture such as a bounded counter or synthetic fee calculation. Establish its mathematical specification, compare Crust's output against an independent reference, and report passing cases, failures and unsupported conditions. No API credentials, network service, wallet or remote agent is required. The experiment does not change Clawdbot behavior.

## Evidence quality

Pin the source revision, toolchain and input fixture. Report exact numerical equality, allowed rounding and refusal conditions. Keep failed and unknown checks visible. If a theorem concerns the model only, label it as such. Review any future public integration and authorization boundaries separately; no agent-generated report can approve a release or change control policy.

References: [Crust language preview](https://github.com/Solizardking/Crust/pull/200), [Crust Research Lab](https://github.com/Solizardking/Crust/pull/201), [Crust Swarm concept](https://github.com/Solizardking/Crust/pull/206).