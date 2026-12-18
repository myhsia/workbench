---
name: opencode-hpc-update
description: Check OpenCode V2 (docs, releases, breaking changes) and Westlake University HPC (online model list, endpoints) for upstream updates, then sync the local OpenCode configuration safely.
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  scope: machine-global config
---

# OpenCode / Westlake HPC update check

Use when asked to check for OpenCode or Westlake HPC updates, refresh the Westlake model list, or
reconcile the local OpenCode configuration with upstream.

## Where the local config lives

- `~/.config/opencode/opencode.json` — global provider + models (native V2 shape).
- `~/.config/opencode/cli.json` — terminal-client settings.
- `~/.config/opencode/service.json` — background-service password and `env`, which holds
  `WESTLAKE_API_KEY` (mode 600).  The cluster's own credential is *not* here: `oathpass` reads
  `~/.config/oathpass/config.json` (host, login ports, user, OTP seed; mode 600), and since the
  cluster asks for the OATH code alone, that seed *is* the account credential.
- `<project>/opencode.json` — per-project permissions and `compaction`.

The provider key is **only** referenced as `"apiKey": "{env:WESTLAKE_API_KEY}"`; never write the
secret inline. It lives only in `service.json`'s `env` and travels with the OpenCode backup.  The
cluster seed is kept outside `service.json`, in `~/.config/oathpass/config.json`: it holds the
cluster's only factor by design, so it never leaves this machine and is never copied into
`opencode.json` or a tracked guide.

This configuration is the repository `myhsia/workbench`, so a second machine can start from the
same guides, plugins and scripts.  `scripts/config-sync.sh` runs once a calendar day from the
`upkeep` plugin and reports `config: synced N commit(s) from origin/main` when it fast-forwards a
strictly-behind branch with a clean tree; a dirty or diverged tree is reported and never merged,
and an unreachable origin is exit 2, silence, retried tomorrow.  A fast-forward replaces
`plugins/`, `scripts/` and `AGENTS.md` before the next start, which is the point — but it also
means remote code runs automatically, so the guard is that it merges only when nothing local can
be lost.

## Check upstream

OpenCode (international — try direct first, fall back to the proxy from the `network-access` skill,
`~/.config/opencode/proxy`):

- `opencode --version` (CLI) and `opencode api get /api/info` (the running service) — they can differ
  after an upgrade; the service must be restarted by the user (`opencode service restart`) to pick up
  a new build, and that restart ends any running session, so never do it yourself.
- **The campus bottle mirror cannot serve Homebrew 7 at all.**  `~/.zprofile` keeps
  `HOMEBREW_API_DOMAIN` on `mirrors.cernet.edu.cn/homebrew-bottles/api` (that endpoint answers the
  right shape), but **`HOMEBREW_BOTTLE_DOMAIN` must stay unset**.  The mirror serves bottle tarballs
  only: its OCI manifest path `.../homebrew/core/<name>/manifests/sha256:…` redirects to
  `chinanet.mirrors.ustc.edu.cn` and answers **404** (measured 2026-11-25), and brew 7.0.16 aborts at
  that 404 instead of falling back to GHCR, reporting the misleading
  `rb_file_s_rename … .incomplete → .json`.  (The tarball path is worse: `403` without a browser UA,
  and an 875-byte HTML page with one.)  Bottles and manifests therefore come from GHCR through the
  proxy: `~/.zshrc` defines a `brew()` wrapper that **strips `HOMEBREW_BOTTLE_DOMAIN` per call** —
  long-lived parents such as the OpenCode service still export it — and sets `https_proxy`/`http_proxy`
  with the mirror hosts in `no_proxy`.  Keep using that wrapper; a bare `brew` inherits the stale
  variable and fails again.  Verified after the change: `zstd 1.5.7_1 -> 1.6.0`, `ffmpeg 9.0.2_1 ->
  9.1`, `brew outdated` empty.
- Docs <https://opencode.ai/v2/docs/> and migration guide <https://opencode.ai/v2/docs/migrate-v1>
  (note the three V2 breaking changes: plugins, server API, `cli.json`).
- Release notes: `https://api.github.com/repos/anomalyco/opencode/releases?per_page=5` (the old
  `sst/opencode` name redirects; the canonical repository is `anomalyco/opencode`). Read the
  **Breaking changes** section before syncing anything. The anonymous API is rate-limited from the
  campus address (`API rate limit exceeded for …` with no headers), so use `gh api` — authenticated —
  or fall back to the proxy.

Measured on 2026-11-24: v2.4.0 and v2.4.1 (both 2026-11-23) are the newest.  The CLI was upgraded to
**2.4.0** that morning with `brew upgrade opencode`; the **service still runs 2.3.2** until the user
runs `opencode service restart`, because that restart ends the session.
Measured again on 2026-11-25: the service had been restarted by then and ran **2.4.0**, and the CLI was
upgraded to **2.4.1** (`brew update` first — the formula still said 2.4.0, so `brew upgrade` alone
answered "already installed"; then the documented mirror bypass, because `HOMEBREW_API_DOMAIN` still
served the 403 bottle).  Measured on 2026-11-26: CLI and service both report **2.4.1**
(`opencode --version`, `GET /api/info`), so the user has restarted the service and the config-only
provider picker trap (#60587 / #65793, fixed in 2.4.1) is gone from the running TUI.  None of the
2.4.1 notes carries a `Breaking changes` section.  Measured on 2026-11-27: v**2.4.2** was
released 2026-11-26 with no `Breaking changes` (its upgrade notes scope a saved "always allow" web
fetch to one site and keep automations running after a failed run; neither applies here, and no
saved fetch approval exists), but the Homebrew formula still carries **2.4.1** — `brew update` then
`brew outdated opencode` offered nothing, and `brew info` reports 2.4.1 — so CLI and service stay at
2.4.1 and no upgrade was possible.  Expect the same one-day formula lag seen on 11-25.
Measured on 2026-12-03: **v2.4.4** (released 2026-12-03) is out; the bottle lagged in the morning
(`brew info` still 2.4.3) and caught up by the afternoon, when `opencode --version` and
`GET /api/info` both reported **2.4.4**.  No
`Breaking changes` section.  The notes that could have mattered, and the measured reason each does
not: models now take their recommended API from `models.dev` by default and `recommended_api` is gone
(our provider declares `@opencode/ai/providers/openai-compatible` itself, and a request through it
runs); shell truncation now keeps both the start and the end of long output and renames the result
field `outputPath` to `fullOutputPath` (no plugin or script here reads it; the session store keeps
the stub, not the path); `experimental.tool.auto` and `experimental.permission.save` managed policy
actions are new and unused; sending to an archived session no longer unarchives it, reversing the
2.4.2 note (relevant to `opencode run --archived`, which is what scripted runs use, and now stays
archived); workspace sandbox confinement was tightened and path case sensitivity is per-OS (watch for
a shell rule that suddenly refuses a path).  Re-checked in the same run: one provider
`activation: "enabled"` with key length 51, the same three models, plugins `upkeep` and `shell-guard`
active, title prompt 2 749 chars, Plan's `edit * deny` still first.

Measured on 2026-11-30, later the same day: **v2.4.3** (released 2026-11-29) is out and the Homebrew
formula has caught up — `brew info opencode` reports 2.4.3, and `opencode --version` and `GET
/api/info` both report **2.4.3**, so the user upgraded and restarted the service.  Neither 2.4.2 nor
2.4.3 carries a `Breaking changes` section; their upgrade notes and why they do not apply here: a
saved "always allow" for a web fetch now scopes to that site (no saved approval exists here);
automations keep running after a failed run and a shell command past its timeout now fails instead of
moving to the background (no automation is defined here, and `"automations"` is left at its default);
sending to an archived session unarchives it (nothing archived); and Plan mode's rules moved into the
system prompt (the permission rules below still do the enforcement).  Configuration re-checked in the
same run: one provider `activation: "enabled"`, the same three models, plugins `upkeep` and
`shell-guard` active.
Measured on 2026-12-05: **v2.4.5** (released 2026-12-04) is out, the Homebrew formula carries it, and
`opencode --version` and `GET /api/info` both report **2.4.5**.  No `Breaking changes` section.  The
notes and why each is inert here: MCP servers now survive dropped connections and the
`mcp_resilience` flag is gone (no MCP server is configured); with no default model configured,
`opencode run` without `-m` uses the most recent session's model (every scripted run here passes
`-s` and inherits that session's model); Anthropic-compatible streams keep unsigned thinking and gain
`compatibility.requireSignature` (this provider is OpenAI-compatible, so the path is unused); the
Code Mode catalog lists namespaces and pinned tools with `search` (matches what sessions here see);
`~/.config/opencode/.opencode` now loads (none exists); an OpenAI-compatible provider without a
`baseURL` now errors instead of sending the key elsewhere (ours sets `baseURL`); and the shell tool
honours `cwd` as `workdir`, with bundled ripgrep 16 on the shell `PATH`.  Re-checked in the same run:
one provider `activation: "enabled"` with key length 51, the same three models, plugins `upkeep` and
`shell-guard` active.  Note that `providers.WestlakeHPC` in `opencode.json` carries **no `activation`
field** — being present is what enables it, and `activation: "enabled"` is how `GET /api/provider`
reports it.

Measured on 2026-12-09 at **v2.4.6** (released 2026-12-08; CLI upgraded that day, service restarted
the 9th): the Homebrew formula, `opencode --version` and `GET /api/info` all report 2.4.6.  No
`Breaking changes` section.  The notes and why each is inert here: the `model_speeds` flag, `/speed`,
`/fast` and the speed selector are removed (unused); audio/video reading and inline media recovery
are Gemini-native (no such provider); `experimental.server.pair` is a managed-policy action (unused);
the `classify` Code Mode tool appears only when decision models exist; the Code Mode engine moved to
`psychoscript` 0.15 (no plugin here scripts Code Mode); and bundled `models.dev` catalogs plus
`GEMINI_API_KEY`/`GOOGLE_API_KEY` fallbacks do not touch a provider declared in `opencode.json`.
Re-checked in the same run: three models listed (`deepseek-flash`, `glm-flash`, `Qwen`), plugins
`upkeep` and `shell-guard` active, `opencode debug agents` loads the title prompt and Plan's
`edit *` deny, rates 14/14 and docs 22/22 match.

Measured on 2026-12-10: **v2.5.1** (released 2026-12-09; v2.5.0 the same day) is the latest, the
Homebrew formula carries it, and `opencode --version` and `GET /api/info` both report **2.5.1**
— CLI, service and formula agree.  Neither carries a `Breaking changes` section.  The one upgrade
note that could have mattered — `plugin.use` now checks what npm actually installs, so a Git or URL
plugin needs an allow rule naming its exact source — is inert here: the only managed policy is
`provider.use` denying `opencode`, there is no `plugin.use` rule, and every plugin is a local
directory (`plugins/upkeep`, `plugins/shell-guard`).  Other changes and why they do not matter: the
model and agent pickers now follow another client's change (TUI convenience); reverts are cut at the
reverted message's place (this workflow avoids `/undo` and deletes turns by rebuild); remote MCP
servers share one pooled connection (none configured); and OpenAI-compatible hosts no longer receive
a non-string `provider` setting (ours sends a string package id).  Re-checked in the same run: three
models listed, provider enabled with key length 51, `upkeep` and `shell-guard` active, rates 14/14
(Yunqi; Yungu has no billing page), docs 22/22, and the Westlake model table unchanged — 3 online
chat models, 2 serving-only, the same six `offline:!0`.  `oathpass` is **0.4.3**, which is the
latest release according to `.release-state` (`"tag": "v0.4.3"`, checked today), so the plugin had
nothing to install.

Measured on 2026-12-11: **v2.5.1** is still the newest non-prerelease — the newest tag overall is
`cli-rs-v0.1.0-preview.5` (2026-12-10), which is the `opencode-native` preview and not for
installing.  `opencode --version` and `GET /api/info` both report 2.5.1, so CLI, service and formula
agree.  The live model table (the Vue SPA's `js/app.1794542564887.js`) is unchanged from yesterday:
three online chat models (`deepseek-flash`, `glm-flash`, `Qwen`), the two serving-only
`Qwen3-Embedding-8B` and `Qwen3-Reranker-8B`, and the same six `offline:!0` (`deepseek`,
`deepseek_pro`, `glm-5.2`, `minimax`, `glm`, `gemma`) that must not reappear in the config.  Rates
14/14 (Yunqi; Yungu has no billing page), docs 22/22, provider `activation: "enabled"` with key
length 51, and `opencode models` lists the three chat models.  `oathpass` is **0.4.3**, the tag the
plugin's own `.release-state` recorded today, so there was nothing to install.

The release list also carries `cli-rs-v0.1.0-preview.*`: `opencode-native`, a Rust terminal client
that uses the same server, currently a **preview** tested only on Linux x64.  It is not the version
to install — read the newest non-prerelease `v*` tag, never a `cli-rs-*` one.

Measured on 2026-12-13: nothing moved.  **v2.5.1** is still the newest non-prerelease (2026-12-09;
`process-daemon-v0.6.1` and `cli-rs-v0.1.0-preview.6` are sub-project tags, not the application),
the Homebrew formula, `opencode --version` and `GET /api/info` all report 2.5.1, the live model table
is byte-identical to the 12-11 reading (three chat models, two serving-only, six offline), rates
14/14 and docs 22/22.

Measured on 2026-12-19: **v2.6.4** (released 2026-12-18; 2.6.0 on 12-17) is the newest
non-prerelease, but the Homebrew formula still carries **2.5.1** — `brew info opencode` reports
2.5.1 and `brew list --versions` has 2.5.1 installed — while `opencode --version` and `GET
/api/info` both report 2.5.1, so CLI and service agree and no upgrade is possible yet.  v2.6.0
does carry a `Breaking changes` section; none of it touches this headless CLI setup: the Rune
desktop/Web-UI rewrite, retired `beta` desktop channel, removed desktop env vars and the Web UI
cookie-free pairing / newer-browser requirement concern the GUI, which is not used here (no GUI
plugin, plugins are local `upkeep` and `shell-guard` with the `server` entrypoint, kept); the
context-cap changes are for Claude and OpenAI keys (provider is Westlake); Console workspace
config defaults have no Console; automations timeout, Code Mode `shellID`/`pid` omission,
SQLite forward-only migration and the SSE4.2/AVX installer floor (this is an Apple Silicon Mac)
likewise do not apply.  2.6.1–2.6.4 carry no `Breaking changes`.  Config re-checked in the same
run: provider `WestlakeHPC` enabled with key length 51, `opencode models` lists `deepseek-flash`,
`glm-flash`, `Qwen`, plugins `upkeep` and `shell-guard` active, Plan's `edit *` deny still first,
and the new global skill `tikz-figures` is present.  The Westlake model list was refreshed by the
upkeep plugin (three online chat models, the same six offline; the two serving-only entries
skipped).  `oathpass` release check was not in this run's context.


The v2.4.0 upgrade notes
that touch this setup and why they do not: the image tool is now `generate_image` (no permission rule
names it, so nothing to remap); a plugin that follows a version updates itself (every plugin here is
a local directory, and `opencode.json` names none); MCP servers negotiate the newest protocol first
(none is configured; `client-mcp` in `cli.json` is the TUI's own client setting); Code Mode session
tool paths are now `tools.opencode.session.rename` and `.move`, while the direct tool names are
unchanged, so a guide that says `session_move` is still right; automations are new and on by default
(`"automations": false` turns them off) and are left at the default; and the `opencode` theme now
means the new one, `new-designs` having become the default.  The v2.4.1 release fixes the
config-only-provider picker (see Pitfalls).

Measured on 2026-11-18 at v2.3.2 (published 2026-11-18, latest; v2.3.1 the same day, v2.3.2
only a GPT-6.2 prompt-caching fix): neither release carries a `Breaking changes` section, and the
configuration survived unchanged — one provider with `activation: "enabled"`, three models, the
`title` prompt loaded (`opencode debug agents`, 2 749 chars), and Plan's `edit * deny` still the
first rule.  The changes that could have touched this setup, and why they do not:

- **Background compaction is on by default** from 2.3.1, and `experimental.background_compaction` is
  gone.  This config sets `compaction.auto: false`, so no summary is written either way; keep it.
- Shell commands whose timeout expires now move to the background instead of being killed, and the
  `shell_timeout_background` flag no longer exists — neither it nor a foreground `timeout: 0` is set
  here.
- `CLAUDE.md` is read again wherever no `AGENTS.md` exists; every repository here carries one, so the
  fallback never fires.
- The app's *export* dialog can now save to the system temp directory as well as the project folder,
  which supersedes the 2.2.7 note that it always wrote into the current directory; the CLI
  `opencode session export <id>` still streams to stdout and creates no file (measured).

Still true from 2.3.0: subagents always run in the background and report when idle, and the TUI
transcript verbosity defaults to `low`.  Generated titles still carry no model commentary.

`oathpass` release — **done by the plugin, not by hand**:

- `scripts/release-check.sh --apply` runs once per calendar day from the `upkeep` plugin, and is the
  only thing that installs an `oathpass` here.  It compares the installed bytes with the release's
  `SHA256SUMS` (not just the version string), so a locally built binary is replaced even when it
  carries the same number, then prints one line: `oathpass 0.4.3 -> 0.4.4 (v0.4.4, selftest passed)`
  or `oathpass: re-installed …`.  State lives in `~/.config/opencode/.release-state` (untracked).
- If that line appears in a session's context, report it as given; do not re-run the check and do
  not "verify" it with `--version` alone.
- Never rebuild it with `make`, never `make install`, and never bypass the script by fetching an
  asset by hand: the checksum gate and the rollback live there.
- A failure line is information, not an error to fix in passing: the previous binary is still in
  place, and the next day retries.

Westlake HPC billing (campus — no proxy), as part of the daily check:
- `python3 ~/.config/opencode/scripts/hpc-rates.py --check` covers **both campuses**
  (each has its own `source` page; Yungu's is the internal `10.28.0.22:30538`, so it
  needs the campus network). `--profile NAME` narrows it. It fetches
  <https://hpc.westlake.edu.cn/document/science/en/money.html#partition-billing-standards>
  and compares it with `~/.config/opencode/hpc-rates.json`. It exits 0 when
  everything matches, 1 on a difference, 2 when the page cannot be read or no
  longer parses.
- **Report a difference, do not accept it silently.** A rate change is the
  user's decision; after they agree, `--update` rewrites the rate and cores of
  the known partitions, keeps every `min_cores` (local knowledge that the page
  does not publish), and stamps `updated`.
- A partition the group holds but the page never lists carries
  `"local_only": true` (currently `douwj`), so `--check` does not report it as
  gone; `--update` leaves it untouched.  Add the flag with the entry, not later.
- Slurm bills allocated cores per started hour, so a rate change moves what
  `hpc-job` recommends. Storage pricing (currently a 50% → 83.3% → 100%
  schedule) is on the same page; mention it if the schedule moves.
- `python3 ~/.config/opencode/scripts/hpc-docs.py --check` covers the rest of
  the documentation for both campuses (Yunqi's site and Yungu's internal one): it hashes every English page in the sitemap and reports
  added, changed and removed pages (exit 0 clean, 1 moved, 2 unreadable). A
  moved page is a prompt to read it and update `skills/hpc-cluster/SKILL.md`,
  then `--update` to accept the new state. Partitions, QoS and storage live
  there, so a silent page change is how a skill goes stale.  The sitemap also
  carries non-cluster pages (FutureOS, the AI-model page): a move there is often
  informational, so read the title before editing the skill — 2026-11-15 had two
  such pages and neither changed a partition or a rate.

Westlake HPC (campus — no proxy):

- Model table <https://hpc.westlake.edu.cn/#/ai-campus> is a Vue SPA; its data is in
  `https://hpc.westlake.edu.cn/js/app.<hash>.js`. Fetch it and read the `models:` array: an entry
  with `offline:!0` renders as `已下线` (offline) and must not be added.
- Docs `https://hpc.westlake.edu.cn/document/science/soft/more/ai.html`, plus
  `opencode_campus.json` and `opencode_se.json` (these can lag the live table — trust the SPA).
- Endpoint: campus `https://hpc-api.westlake.edu.cn/v1`. Currently online:
  `deepseek-flash`, `glm-flash`, `Qwen`, plus the serving-only `Qwen3-Embedding-8B` and
  `Qwen3-Reranker-8B` (embedding/reranking models — do not add them to `providers` as chat models).
  The live list also still carries `deepseek`, `deepseek_pro`, `glm`, `glm-5.2`, `minimax` and
  `gemma` marked `offline:!0` — they must not reappear in the config.  The check date lives in
  `.update-check`, not here, so this line does not go stale.

## Sync the configuration

1. Keep only **online** models, and match the user's compact JSON style (object fields on their own
   lines; `input`, `output`, and `limit` inline).
2. Preserve `package: "@opencode/ai/providers/openai-compatible"` (the 2.2.x name; older
   `aisdk:@ai-sdk/openai-compatible` is what 2.0/2.1 wrote), `settings.baseURL`, and
   `settings.apiKey: "{env:WESTLAKE_API_KEY}"`.

## Apply and verify safely

- Config edits hot-reload, but `{env:...}` is resolved from the **background service's process
  environment**, so any environment change needs `opencode service restart`. **Never restart the
  service yourself** — the running session lives on it; ask the user to restart.
- Verify with `opencode models` and `opencode api get /api/provider` (the list): it carries
  `activation: "enabled"`, the `package`, `settings`, and the **resolved key in plaintext**, which
  `/api/config` and `/api/model` also return. Every one of them writes the secret into whatever
  records the output, so parse the JSON and print ids, `activation`, `package` and a key *length* —
  never a slice of the raw body. `head -c 300` on `/api/model` leaked the key on 2026-11-11; the
  route is fine, the display was the mistake.
- The single-provider route `GET /api/provider/<id>` was absent in 2.2.6 (`ProviderNotFoundError`)
  and answers again in 2.2.7 (measured 2026-11-11). Try it; do not conclude from the version that
  it is gone. After an upgrade, `opencode debug agents` may also show a **partial** list while
  plugins load (2.2.7: `agent.list`, `integration.list`, `usage.limits`, `vcs.init`, `rpc.call`
  and `artifact.*` no longer wait for plugins) — re-run before reporting an agent missing.

## Pitfalls

- The published `opencode_campus.json` can list models that are now offline (`deepseek_pro`, etc.).
- `GET /api/config` returns the provider key in plaintext to any caller holding the local service
  password.
- Do not put the key in `~/.zshrc`; keep it inside the OpenCode config so it travels with the backup.
- **Empty `/model` picker with a config-only provider.** Upstream issue #60587 (canonical:
  #49309). With `experimental.new-designs: true` in `~/.config/opencode/cli.json`, the new picker
  counts only **saved integration connections** (`/connect`) as connected; a provider declared only
  in `opencode.json` is treated as disconnected, so the dialog falls back to the free-models list and
  shows **no items** — even though the provider works and the session keeps its model.  **Fixed in
  v2.4.1** (2026-11-23, #65793): a config-only provider lists its models without a `/connect` login,
  so the trap and the steps below apply to a service older than that.  Diagnosis and
  fix (status 2026-11-30: CLI and service both report 2.4.3, so the release carrying the fix is
  running; the picker itself was not re-opened to confirm):
  1. `opencode api get /api/model --header x-opencode-directory:<project>` — if the models are listed
     (with `/api/model/default`, `/api/agent`, `/api/command`, `/api/plugin` all valid too), the
     server is fine and the provider config is not at fault;
  2. `grep new-designs ~/.config/opencode/cli.json` — set it to `false` (or save a connection via
     `/connect`) to restore the classic "Select model" dialog; reload the TUI (F5);
  3. do **not** chase the `models.dev` catalog/proxy for this, and do not treat an empty picker as a
     provider problem: an earlier version of this note wrongly blamed the catalog fetch and the
     `ACPCatalogNotReadyError`/"No models are available" strings from the bundle, which belong to the
     ACP integration used by editor clients, not to the TUI dialog.
