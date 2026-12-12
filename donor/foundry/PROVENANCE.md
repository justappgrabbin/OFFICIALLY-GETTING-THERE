# Foundry overseer — provenance

`server/foundry/overseer.ts` is an unchanged port of `foundry-overseer/src/index.ts`, found inside
`FOUNDRY/foundry-complete-system_tar.gz` in `justappgrabbin/foundrygrid` (commit in `FOUNDRYGRID_COMMIT.txt`).
The original file is kept here as `foundry-overseer.original.ts`.

Its philosophy, from the source: "Let the system work. Only flag anomalies. NOT a gatekeeper. NOT a blocker."
It records lineage (original, parent, depth, who made each change) and warns on unusual changes.
Only errors stop a release.

Not used: the alignment score in `Foundry-2/foundry-v2-corrected.html` adds `Math.random()` to its score,
so it cannot serve as a real release check.

Added next to it (new, `server/delivery/codeSafety.ts`): fixed code-safety checks on the producer's
files. These stop a release for remote scripts, remote frames or imports, browser data sent to an
outside address, and password forms posting outside. Runtime `eval`, frame escapes and outside
network contact are recorded as warnings.
