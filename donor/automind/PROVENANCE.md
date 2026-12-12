# Automind- infrastructure integration — provenance

Primary computer: `justappgrabbin/OFFICIALLY-GETTING-THERE` (this repo), branch `integrate/automind-donor-infra`.
Donor computer: `justappgrabbin/Automind-` at the commit in `DONOR_COMMIT.txt`. Neither original repository was modified on GitHub; this work is on a separate branch.

`original/` holds byte-for-byte copies of every donor file that was used, untouched, for comparison.

## What came from where

| # | Capability | Donor source | Where it lives in the primary | Change from donor |
|---|---|---|---|---|
| 1 | External MCP connections (remote HTTP, local HTTP, local stdio) | `server/mcpClientManager.ts` | `server/donor-automind/mcpClientManager.ts` | import path of types only |
| 2 | Hardware emulation (BIOS, Linux kernel, VM state) | `src/components/HardwareVmTab.tsx`, `public/v86/` | `src/components/donor/HardwareVmTab.tsx`, `public/v86/`; shown as **Settings → Hardware VM** | none to the component; its clone-QEMU button calls the integrated `/api/linuxvm/exec` |
| 3 | Stdio bridge | `server/mcpServer.ts` → `buildStdioBridgeScript` only | `server/donor-automind/stdioBridge.ts` | points at the primary's authenticated `/api/mcp`; env `AUTOMIND_MCP_URL/TOKEN` (donor `LINUXVM_*` names still accepted); never embeds a token. The rest of the donor MCP server was **not** imported (it would create a second, shared-token MCP authority) |
| 4 | Portable workspace import/export | `server/vmEngine.ts` | `server/donor-automind/vmEngine.ts` | git-clone argument parsing fixed (below) |
| 5 | GitHub synchronization | `server/githubSync.ts` | `server/donor-automind/githubSync.ts` | import path only |
| 6 | GitHub app importing + file management | `server/osAppsEngine.ts` | `server/donor-automind/osAppsEngine.ts` | `installGitHubApp` fixed (below) |
| 7 | External AI provider routing | `server/aiRouter.ts` | `server/donor-automind/aiRouter.ts` | import path only |
| — | dependencies of the above | `server/browserEngine.ts`, `src/types/linuxvm.ts` | `server/donor-automind/browserEngine.ts`, `src/types/linuxvm.ts` | type additions for preview classification |

Routes: `server/integrations/automindDonorRoutes.ts`, handler bodies following the donor `server.ts`, registered in `server.ts` right after the Autoassembler routes. All paths are namespaced so nothing collides with the primary's routes:
`/api/linuxvm/*`, `/api/mcp-clients/*`, `/api/mcp-bridge/stdio*`, `/api/ai-router/*`, `/api/github-sync/*`, `/api/os-apps/*`, and `/serve/*` (sandboxed web root for VM apps).

Nothing from the primary was replaced: interface, Generative Address System, Autoassembler, Mission Planner, resonance gating, persistent workspaces and the existing `/api/mcp` server are unchanged. The donor's VM keeps its own storage (`.linuxvm_root/`, `.linuxvm_state/`), separate from `runtime-store/`. The AI router lives outside `server/symbolic/`, so the primary's zero-LLM host check still covers the symbolic host. AI calls only happen when a caller supplies a provider key.

## Security model (replaces the donor's single shared session token)

* Each route requires either an **individual agent credential with a scope** (the primary's Autoassembler agent store: read / write / execute / admin) or the **signed-in owner** (verified Firebase ID token).
* Read routes need `read`; changes need `write`; running commands, calling external MCP tools and calling AI need `execute`.
* Connecting external MCP servers needs `admin`, because `local_stdio` starts processes on the host.
* No route returns or embeds the administrator token. The stdio bridge script carries no credential; the user supplies their own agent token.

## Donor defects corrected

1. **Destructive re-import.** The donor deleted the existing clone (`rmSync`) before cloning again, so local edits were lost and a failed clone left nothing. Now the importer clones into `.incoming/` first. A failed clone leaves the existing install untouched. A successful re-import moves the earlier clone to `.previous/<slug>-<time>` (kept, recorded as `previousRepoDir`).
2. **Cross-owner collision.** The slug ignored the owner (`owner1/app` and `owner2/app` overwrote each other). The slug is now `gh-<owner>-<repo>`.
3. **Branch selection.** The donor computed a branch but never passed it to git, and its command runner dropped all clone flags. It also read the value of `--depth 1` as the repository URL, so the donor importer could not clone at all. The runner now parses `--branch/-b` (validated) and `--depth`. The importer passes the requested branch. When no branch is given and GitHub metadata is unavailable, it clones the remote default and records the branch actually checked out (no guessed `main`).
4. **Preview pages counted as apps.** A repository with no web entry gets a generated preview page. It is now `entryType: 'github_repo_preview'`, `functional: false`, not mounted on home, and named "(repository preview)". Only repos with a real `index.html` web bundle count as functioning installed apps.

## Verification

`verify-integration.mjs` runs against a live server and creates real scoped agents (`read` only, and `read+write+execute`). Receipt: `receipt-integration.json` (40/40).

Checked individually:
- **Auth:** 401/403 boundaries, plus the admin token never appearing in responses.
- **Workspace:** write, export, delete, import, restore, and `/serve`.
- **MCP clients:** a local stdio starter server connected, one of its tools called by the execute agent, and the primary's own `/api/mcp` connected over local HTTP (40 tools).
- **Stdio bridge:** the generated script was run as a real process with the read agent token; `initialize` and `tools/list` succeeded against the primary.
- **GitHub import** (`octocat/Hello-World`):
  - default branch recorded as `master`
  - classified as a preview
  - an explicit `test` branch checked out on disk
  - a re-import kept the earlier clone, including a local edit
  - a bad branch failed and left the install unchanged
  - repo file listing works
- **GitHub sync:** read real commit data from a public repo; push without a token is refused; a read-only agent is denied.
- **AI routing:** with no key it fails cleanly with 502; a read-only agent is denied.
- **The rest of the primary:** health, assembled apps, Autoassembler and host settings all still answer.
- **Hardware VM:** the v86 wasm and BIOS are served. In a browser, Settings → Hardware VM booted the Linux 6.8 kernel to a root shell.

Not verified here:
- GitHub push / commit-back (needs your personal access token).
- Calls to real AI providers (need provider keys).
- Remote-HTTP MCP to a third-party server.
- The GitHub unauthenticated API is rate-limited from a shared sandbox address, so the sync check can intermittently get GitHub's refusal instead of data.
