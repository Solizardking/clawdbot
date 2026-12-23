# Offline Crust arithmetic fixture

The bounded increment returns the lower of the successor and ceiling without exceeding the ceiling. `cases.json` records 256 small-domain expected values plus one u64 maximum boundary value. These are generated expected values, not compiler or solver test results. No bot integration is present.

The [Crust language documentation](https://github.com/Solizardking/Crust/blob/7cade47276e943fb672727f20284526325dda20c/docs/language.md) specifies the function syntax and checked arithmetic. A future isolated, human-operated comparison should verify the source against those expected values, record compiler and output hashes, and preserve every mismatch. The code is not executed by the bot. No agents, keys, external services, deployment or funds are involved.

This is an initial deterministic fixture, not a runtime port, proof or benchmark claim.

## Synthetic fee calculation

`fee.crust` computes an integer percentage in basis points. `fee-cases.json` contains 48 expected values from the arbitrary-precision reference, including the maximum u64 input. All 48 host formula comparisons agreed and the fee did not exceed the amount. Crust compilation, refusal behavior and emitted bytes remain untested. No live trading or runtime execution is introduced.
