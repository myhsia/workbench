# Machine-wide OpenCode rules

These apply to every OpenCode session on this Mac, in every repository.  Project guides
(`AGENTS.md` in each repository, and any `AGENTS.md` in a parent directory) add the specifics and
stay authoritative for their own project.

- General conventions — Python style, git/PR workflow, LaTeX writing and source style, tooling and
  upkeep, local/CI parity — live in the global `repo-rules` skill.
- Session upkeep uses the `session-hygiene` skill; config/upstream upkeep uses
  `opencode-hpc-update`; bulk CI work uses `ci-artifacts`.
- The narrative record — what was tried, what failed, and why the rules read as they do — is
  `docs/handbook.md`.  It is history, not policy: where it disagrees with this file, the
  configuration wins and the handbook is corrected.

## At session start

Two checks of the configuration, plus at most one check of the repository, before the task
itself. The global ones are scripts: run them, do not recall them. They run on
the **first prompt of each calendar day** (Asia/Shanghai) and again **whenever the session's
directory changes** (a workspace or repository switch) — not merely once per session.  The
`upkeep` plugin enforces that cadence and injects one short line when a check reports something;
the `at session start` rule below is what makes the answer part of the task.

```bash
bash ~/.config/opencode/scripts/update-due.sh              # exit 0 = DUE
bash ~/.config/opencode/scripts/guides-due.sh --committed .  # exit 0 = STALE
```

- `update-due.sh` printing `DUE` means today's calendar day has no stamp: load
  `opencode-hpc-update`, refresh the config, and stamp the day with `update-due.sh --mark`.
  There is **no 17:00 rule** — the day rolls over at 00:00 Asia/Shanghai, and a skipped day is due
  on the next first message, any hour.  Otherwise say nothing about it.
- Two more checks run without being asked, both once per calendar day from the `upkeep` plugin:
  `scripts/config-sync.sh` fast-forwards this repository to `origin/main` when it is strictly
  behind and the tree is clean — a dirty or diverged tree is reported, never merged — and
  `scripts/release-check.sh --apply` keeps the released binaries current (see *Binaries are
  released*).  Both are plugin-driven like the model refresh, so the two checks above remain the
  only ones a session runs itself.
- `guides-due.sh` in the current repository printing `STALE` or `MISSING` means the guides are part
  of this task, not a follow-up. Report the answer with the status at the end; see the commit gate
  in `repo-rules`.  The `--committed` form judges the history only: a repository being edited is
  dirty by design, and the pre-commit gate runs the default form.  When the target is not a git
  repository (the workspace root, which holds sibling checkouts), it prints one line per child
  repository and exits 0 if any of them is `STALE` or `MISSING`.  A path that holds no repositories
  at all (such as `~`) prints a `NOTE` and exits 1 — nothing to check, nothing to report.
- A repository may declare **one check of its own** in its `AGENTS.md`, as
  `` Session check: `scripts/…` ``.  The `upkeep` plugin runs that declared path on the same cadence,
  with the repository as the working directory.  Exit 0 is silence and exit 2 means "cannot run
  here"; anything else is reported, and its first lines become part of the task.  Only the declared
  path is run, never an undeclared file, so a checkout opts in through its reviewed guide.
- **Plan mode can run the checks, but cannot fix what they report**: shell stays available, and
  `plugins/shell-guard` rejects only commands that would write (`>`, `tee`, `sed -i`, `rm`, `mv`,
  `cp`, `git add|commit|push`, `latexmk`, Python writes).  Run both scripts; never claim a check
  that the mode forbade.  Report a `STALE`/`MISSING` guide as pending rather than fixing it, and
  apply the fix at the first prompt after switching to a build agent.  A check that could not run
  is deferred, never reported as passed.

## Session titles

Every session title is `type(thing): short subject`, with `type` among `feat`, `fix`, `tune`,
`refactor`, `docs`, `chore`. The hidden `title` agent writes it, and its system prompt is ours:
`prompts/title.txt`, wired as `agent.title.prompt`. A drifting title therefore means that file
needs a look, not that an agent forgot to rename; a session titled before the prompt existed is
renamed in passing. The detail is in the `session-hygiene` skill.

One exception is recorded: an administrative session — an annual report, a slide deck, a personal
submission — carries `admin(scope): subject`.  The six types describe work on code and prose and
none of them fits a filled-in form; `admin` is still a fixed type with a scope in parentheses, not
a free-form label.  The title agent is not asked to produce it, so such a session is renamed by
hand during the hygiene pass.

An issue-fix session uses the `issue` scope and leads the subject with the number:
`fix(issue): #9 a discretionary inside \LuaCJKnobreak`, several numbers as
`fix(issue): #1, #2, and #8 font selection and baseline`.  The number never goes inside the scope
(`fix(issue #9)` and `fix(session): issue #10` are both wrong), and the subsystem that changed
belongs in the commit scope, not the title.

## Plan mode

Plan mode is enforced by the permission rules and the OS sandbox, not by the prompt that announces
it.  The rule is narrow: **Plan cannot write in the working repository or in the config repository
(`~/.config/opencode`) and cannot reach the network**; writes are allowed only in the temporary
tree (`$TMPDIR/opencode`, and `~/.opencode/plan` for plan).  `agent.plan` and `agent.explore`
implement the first half by allowing `edit` only under those roots and denying it elsewhere, and by
limiting `subagent` to the read-only `explore`.  The config names the roots as
`{env:TMPDIR}opencode/**` and `{env:HOME}/.opencode/plan/**`, so no machine id is committed; macOS
spells the same temp tree both `/var/folders/…` and `/private/var/folders/…`, and both are listed
because the matcher compares strings.  Neither agent block carries `bash: "allow"` any more: it was
merged last and silently overrode the global `*oathpass*` ask rule (found by a bypass on 2026-12-18;
`opencode debug agents` now ends `plan`/`explore` with the ask rule as the last shell match).

Shell is path-blind — its permission resource is the command text, not the working directory — so
`plugins/shell-guard` applies two layers to every plan/explore shell call:

- **OS sandbox (the enforcement).** The `execute.before` hook rewrites each command into
  `PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0 /usr/bin/sandbox-exec -f <profile> /bin/zsh -c
  '<command>'`, with the Seatbelt profile written at plugin setup to
  `$TMPDIR/opencode/shell-guard.sb`.  The profile allows everything by default and then denies
  `file-write*` outside the temp roots (`$TMPDIR`, `/tmp`, `~/.opencode/plan`, both `/var/…` and
  `/private/var/…` spellings; plus `/dev/null`, `/dev/tty`) and denies `network*`.  The child
  process tree inherits it, so a helper script (`python $TMPDIR/opencode/edit.py`), `oathpass
  rsync`, `hpc-job submit`, `ssh`, `latexmk` — anything, including tools that do not exist yet —
  cannot write outside the temp tree or reach the network.  If `/usr/bin/sandbox-exec` is missing
  or the shell input shape is not the expected `{command, …}` object, the hook throws (fail closed).
  A refusal from the kernel reads `operation not permitted`.
- **Text heuristic (the readable message).** `guard.js` still pre-checks a command that would
  write outside the allowed roots and rejects it with `plan may not modify files in <dir>: <reason>`:
  `>`, `tee`, `sed -i`, `perl -i`, `rm`, `mv`, `cp`, `rsync`, `install`, `mkdir`, `touch`, `chmod`,
  `ln`, `truncate`, `dd of=…`, `find … -delete`, `tar -x`/`unzip`, `curl -o`/`wget -O`, git history
  or worktree commands (`add|commit|push|reset|checkout|switch|apply|mv|rm|stash|clean|restore|am|
  worktree|submodule|gc|notes|lfs|…`), the build writes (`l3build`, `tlmgr`, `latexmk`, `bibtex`,
  `makeindex`), and Python writes (`open(…,'w')`, `.write(`, `os.remove|unlink|rename|replace|
  makedirs|mkdir|rmdir`, `shutil.rmtree|move|copy*`, `Path.unlink|mkdir|rmdir|touch`, `np.save*`,
  `.tofile(`, `.to_csv(`).  The word rules fire only in **command position** (start, after
  `;`/`&`/`|`/`(`, or after `sudo`/`env`/`nohup`/`time`/`command`/`exec`/`xargs`), so
  `grep -rn install .` and `grep -n 'perl -i' notes.txt` stay allowed, while a read-only command
  that *contains* such a call in its own text — `node -e "…os.remove(…)"` — is still refused, and
  an unrecognised wrapper (`foo rm x`) is not seen by the heuristic (the sandbox still stops the
  write).  The heuristic is deliberately narrow: it is a message, not the boundary.

Check `opencode debug agents` when in doubt; `test.mjs` in the plugin directory covers
`guard.js`/`sandbox.js` — with `node`, or `BUN_BE_BUN=1 opencode test.mjs` when only the bundled Bun
is present (reports `all pass (52 cases)` and `sandbox all pass`).  Since the shell remains
available, re-run a check rather than quoting a result from before the switch.  A denied `read` says
`Permission denied: read`; a guard rejection names the reason and the directory; a sandbox refusal
is `operation not permitted`.

## Orchestrating other sessions

An audit asks; the orchestrator answers.  A read-only audit may end with questions, but those are
resolved here — answered, or waived in one written line — never handed back to the user and never
left as a session's last message.

- **One turn, not two.**  Audit, decision and execution are a single build turn: send the decisions
  with the instruction, and require a reply that names what changed, the verification actually run,
  and the literal line `Residue: none`.  A session that ends on a question is parked, exactly like
  one whose audit found nothing — "leave no session parked" covers both.
- **Stay inside the title.**  A finding outside the session's title belongs to a guide session or to
  the machine-global config; ask about it there, or fix it in the same turn without asking.
- **Prune the question turn once it is answered.**  The audit exchange may then be removed in place:
  whole messages only, one transaction per session, after a `sqlite3 .backup`, leaving the task
  history and the single result turn.  No message JSON is edited, ids and titles stay stable;
  `session-hygiene` carries the procedure and its verification.  The 2026-11-11 run and its numbers
  are in `docs/handbook.md`.

## Guide check after every build run (mandatory)

A run that changes code, configuration, CI or output ends by checking **both** scopes, not only the
one being edited:

1. the working repository — `AGENTS.md`, `.opencode/skills/`, `opencode.json`;
2. the machine-global configuration — `~/.config/opencode/AGENTS.md`, `skills/`, `opencode.json`.

Update whichever is stale in the same commit; when neither needs a change, record it in the commit
as `Guides-Reviewed: unchanged, because …`.  A convention that is not specific to the project
belongs in the global scope — forgetting that half is the failure this rule exists for.  A
machine-wide `commit-msg` hook (`core.hooksPath=~/.config/opencode/hooks`) refuses a code/config/CI
commit that carries neither a guide change nor the trailer; docs-only commits and repositories
without a guide pass, and `--no-verify` is the deliberate bypass.  The same hook runs
`scripts/style-lint.py` over the tracked Python files of **every** repository, gating the house
keyword-`=` spacing at commit time (merge/revert commits skipped, fails open when the interpreter
or script is missing).

The hook also holds a manuscript and the talk that presents it together, generically: where a staged
`<name>.tex` has a sibling `<name>-talk.tex` in the same directory (the repository root in `talks`,
or `context/`), the commit must stage some `*-talk.tex` in that directory — the deck or its
transcript — or carry `Talk-Reviewed: unchanged, because …`.
Repositories without such a pair are not checked, so the clause costs nothing elsewhere; it runs
before the guide gate, because a `Guides-Reviewed:` trailer must never hide a stale talk.  A
repository that keeps a pair also reports the same state at session start through its session
check, so a state left behind by `--no-verify` is in front of the next session.

## No unobserved results (MUST)

Never report a measurement you did not run.  Every claimed check, benchmark, error figure or
"it works" carries the command and its actual output; when something was not run, say so plainly
instead of implying it was.

- Label every number: **measured** (a run performed in this task), **derived** (computed from
  recorded data by a stated formula), or **fitted** (a parameter adjusted to match a target).
- Record rejected variants and dead ends with the reason they failed.  A rejected method's **code
  may be deleted, but only on the user's explicit call**: the agent may propose a deletion and must
  never perform one on its own initiative -- keeping is the default.  The lesson is mandatory and
  goes in the repository's `REJECTED.md` **before** anything is deleted: what was tried, the
  mechanism of failure, the measured numbers, and how to find or regenerate them.  Never delete the
  record, and never delete a negative result you did not author; a silently removed attempt reads as
  if it never existed.
- State an approximation with its regime and residual; never let a clean-looking plot stand in for
  a tolerance.
- **A green run is not evidence that it did anything.** A job that treats "nothing to do" as
  success — an issue triage that leaves a title it cannot classify unlabelled, an `--apply` whose
  filter matches no row — exits 0 with every check ticked. Read the log line that says what it
  did (or that it did nothing) before reporting the outcome; "the workflow succeeded" and "the
  label was added" are two different measurements, and only the second is worth stating.

## Binaries are released, never hand-built

A tool that has a release workflow is installed from a release, not compiled in place.  The rule:
CI builds every supported target on a tag; each target must have *run* its selftest, not merely
compiled; the release publishes a `SHA256SUMS` beside the assets; and the installer verifies that
sum and restores the previous binary if the new one fails.  `make install` is a development
shortcut, never the way a tool gets onto a machine.

**This Mac runs releases, never local builds.**  `~/.local/bin/oathpass` is always an asset
downloaded from a release, and the daily check reinstalls it when the installed bytes are not that
asset -- including when a locally built binary happens to carry the same version number.  The check
is automatic: `scripts/release-check.sh --apply` runs once per calendar day from the `upkeep` plugin
(the same stamp-and-report shape as the model refresh below), so no session has to remember it, and
agents must not gate it behind a question or run `make install` in its place.  A failed update
prints one line -- `oathpass: update to vX failed (<reason>); the previous binary is unchanged` --
and is retried the next day; offline (exit 2) is silence.  `hpc-job`, `hpc-rates` and `hpc-docs`
are scripts in this repository, updated by `git`, and are *not* part of the release check.

`oathpass` follows it this way.  CI builds five architectures -- `macos-arm64`, `macos-amd64`,
`linux-arm64`, `linux-amd64`, `windows-amd64` -- with the ARM Linux one running under
`qemu-aarch64-static` and the x86 macOS one under Rosetta, and it also lipos the two macOS slices
into `macos-universal`, which is what the installer takes: on an arm64 Mac `uname -m` reports
`x86_64` whenever the shell runs under Rosetta, so letting the installer choose per architecture
would be a guess.  The installer is
`curl -fsSL https://raw.githubusercontent.com/myhsia/oathpass/main/install.sh | sh`, and the daily
upkeep keeps the installed binary on the latest release.

`windows-arm64` is not released: MSYS2 has no Cygwin layer for ARM, so the source would need a
native Win32 port (fork/poll/termios) before that target can exist.  The askpass mechanism itself is
not the obstacle -- measured on windows-latest with Win32-OpenSSH 9.5p2, a helper wired to
`SSH_ASKPASS` is invoked, so a native build would work once the POSIX calls are replaced.

## Repository etiquette

- **Preserve the user's uncommitted changes.**  If `git status` shows uncommitted changes you did
  not make, treat them as the user's intentional edits: never discard, revert, overwrite, or "fix"
  them back.  Build on top of them; if they cause a problem (a failing build, an overfull box),
  flag it instead of silently undoing.
- **Retire superseded scripts/tools.**  When a new requirement replaces an existing script or tool,
  delete the old script and every reference to it (workflows, README, `AGENTS.md`, skills) in the
  same task.  Consolidate the replacement into one entry point; never leave a legacy script beside
  the new one, and state the retirement in the commit or guide.
- **Commit only when asked.**  Leave the user's staging alone; stage by pathspec when committing.
- **`Guides-Reviewed:` trailer.**  The commit gate in `repo-rules` prescribes one line whenever the
  staged diff changes code, config, CI or output while neither guide changes.  Put it in the commit
  message's trailer block, `Guides-Reviewed: unchanged, because …` (or the reviewed paths), so the
  review lives in history rather than only in the chat report.
- **Report status.**  Before reporting, run `git status -sb` in the global config repository
  (`~/.config/opencode`) and in every checkout of the current workspace (each sibling repository
  named by the workspace guide), then state for each: the branch, whether HEAD == `origin/main`,
  and whether the tree is dirty.  **Never truncate it**: `git status -sb | head -1` prints only
  the branch line and drops the ` M`/`??` lines, so it cannot answer "is the tree dirty" -- a dirty
  config repository was reported as clean that way (2026-11-25), and the uncommitted rule it carried
  was nearly lost.  Call out uncommitted changes (and whose they are) and any
  unpushed commit.
- **Open issues are categorised in the session that sees them.**  Every issue carries one *subsystem*
  label, and its type is the forge's native issue type (`Bug`, `Feature`, `Task`), which is not a
  label.  The subsystem labels are the repository's commit scopes, so the label names where the fix
  lands and predicts the scope of the commit that closes the issue.  A session that finds an open
  issue without one labels it before the task it was asked to do, and a repository that automates the
  report declares the triage script in its session check rather than adding a second one, because a
  repository may declare one check.  Where a forge can label an issue as it opens, a repository may
  also run that script with its "apply" mode from a workflow; the session check stays as the net for
  the issues the rule cannot place, since a guess is worse than no label.
- **Fixing an issue is one branch, one PR, one verified reply.**  Branch from the default branch,
  group the issues that one root cause explains into a single pull request, and put a closing
  keyword on its own line in the PR body (`Fixes #12`): that is what closes an issue on merge, it
  acts only into the default branch, and it does nothing inside a sentence.  Never delete a base
  branch that a stacked PR still needs — GitHub closes the stacked PR instead of retargeting it.
  Reproduce the report's MWE before and after, run the tests the change touches, then edit the
  issue's first reply into the measured effect plus a before/after image; a change that cannot be
  rendered gets the numbers and one line saying why there is no picture.  The reply is an edit
  addressed by comment id, never a second post.
- **Never put secrets or addresses in commits.**  Machine endpoints, proxy addresses, API keys,
  cluster IPs and the cluster's OTP seed stay in untracked files or environment variables.  The
  seed lives in `~/.config/oathpass/config.json`, which is the only place the `oathpass` tool (its
  own repository, `myhsia/oathpass`) reads it from; since the cluster asks for the OATH code alone,
  that file holds the whole cluster credential and stays mode 600.

## Network access

Governed by the global `network-access` skill; the proxy address is not stored here.  Read it at use
time from `~/.config/opencode/proxy` (mode 600).

- Small calls (metadata, `gh api`, a few kB of JSON) go **direct** first.
- Bulk transfers (CI artifacts via `gh run download`, release assets, big clones, `pip download`) go
  **through the proxy** even when the direct route works: the GitHub content network
  (`*.blob.core.windows.net`, which Actions artifacts redirect to) is throttled to tens of kB/s
  directly against ~1.3 MB/s proxied.
- `gh` is a Go binary and honours `https_proxy`/`http_proxy`, so export them before downloading.

```bash
PROXY=$(cat ~/.config/opencode/proxy)
https_proxy="$PROXY" http_proxy="$PROXY" gh run download <run-id> -n <name> -D /tmp
```

## Every repository keeps a guide and a skill

A repository is not workable until it has **`AGENTS.md`** at its root and **`.opencode/skills/SKILL.md`**
(or `skills/<name>/SKILL.md`).

- **First action in a repository**: check both.  If either is missing, **ask the user once**, offering
  *create now / later / never for this repo*.  Never create guides silently.
- Only offer this in a repository the user owns or is editing; not in a third-party checkout that is
  merely being read.
- Creating them means starting from `~/.config/opencode/templates/AGENTS.md` and
  `~/.config/opencode/templates/repo-topic/SKILL.md`, then filling them **from the code** — never
  inventing content.  The required sections are listed in the `repo-rules` skill ("Project guide
  standard").
- **Keep them current.**  Any change to layout, commands, dependencies, conventions, output schema,
  validation, or CI updates the relevant guide **in the same task**, and the guide is committed with
  the change.  Delete stale sections rather than leaving them to rot.  When the code changes and the
  guide does not, the commit says why, in the line the commit gate of `repo-rules` prescribes.
- Guides describe the code **as it is now**; they are not design notes.

## Ambient skills: apply, don't ask

| situation | skill |
|---|---|
| a URL, download, clone, or API call fails, times out, or is slow | `network-access` — switch to the proxy |
| data generation, long or matrixed CI jobs, artifact retrieval | `ci-artifacts` |
| a long session, context pressure, or a topic that needs its own session | `session-hygiene` |
| OpenCode itself, its config, or the Westlake HPC models and endpoints | `opencode-hpc-update` |
| a cluster login, a read-only remote command, or a file transfer | `hpc-cluster` |
| coding style, git/PR rules, LaTeX writing or source style | `repo-rules` |
| drawing or editing a schematic, workflow or plot as a LaTeX/TikZ figure | `tikz-figures` |

Load and apply the matching skill as soon as the trigger appears; do not ask the user whether a skill
may be used.

## Recordings and transcripts

Voice memos and meeting recordings are transcribed locally with `mlx-whisper`, never uploaded: the
venv is `~/.venvs/mlx-whisper` (built from `miniconda3`'s `python3.13`) and the weights live in
`~/models/whisper-large-v3{,-turbo}` (downloaded by `curl` through the proxy; the HF snapshot helper
managed ~1 MB/s where `curl` got 3–7 MB/s). Three measured pitfalls, all of which produced badly wrong
output before they were found (2026-11-24, a 30-minute three-speaker Chinese discussion):

- **Use `large-v3`, not `turbo`, for accented Chinese.** Turbo's distilled 4-layer decoder produced
  `汉部量`/`纽约链` for Hamiltonian/Liouvillian where `large-v3` recovered `contraction`,
  `normal order`, `Fock space` and `Ω_n`. `mlx_whisper` accepts `beam_size` and then raises
  `NotImplementedError("Beam search decoder is not yet implemented")` — do not plan around it.
- **`condition_on_previous_text=True` loops on low-SNR audio.** It emitted `它是在这里。` for two and a
  half minutes. Always set it `False` for room recordings.
- **iPad Voice Memos "stereo" is two incoherent mics.** Cross-correlation 0.54 but TDOA scattered over
  −149…+13 samples, and averaging the channels *lowers* RMS by 1.7 dB — `ffmpeg -ac 1` damages speech.
  Transcribe one channel at a time and use the second as an independent cross-check.

Never present one decode as a transcript. Decode two channels independently, compare per turn, and mark
every disagreement; a turn-level agreement rate is the only honest quality number (this recording: 20 %).
One CPU/GPU decode at a time: two concurrent runs on an 8 GB M1 pushed 7 GB into swap and both slowed
by 3–4×.

## Cluster use requires approval

The HPC cluster is for work that genuinely exceeds this Mac: long DMRG/moments/FSSH sweeps, large
parameter scans, or anything needing far more than the local eight cores.  A session **states the
estimate** (cores, expected wall time, why local is not enough), **asks**, and waits for a yes.  A
"no" ends that subject for the task -- do not re-ask, and do not work around it.

Approved work is batched: one script per approval, not a stream of small commands, because the
permission rule below prompts the user on every shell command that names `oathpass`.  Finish with
`oathpass close`.  The `hpc-cluster` skill carries the workflow, the guarded `run` door, and the
honest note that the guard is a tripwire rather than a jail.

**Heavy generation goes to the cluster, never the Mac, and the user should not have to ask.**  The
cluster is free (electricity is not charged on campus), so the question is never cost but whether
the job is *big enough to matter*: a moment sweep above a handful of orders, a DMRG run, an FSSH
ensemble, or anything whose working set approaches the machine's RAM belongs there.  The measured
failure that set this rule: a 25-moment anharmonic run started on this Mac (8 GB, two cases in
parallel) was still going after **4 h with no output** and 2.3 M pageouts -- it was thrashing, not
computing -- while the same tree and the same moments finished a 4-case 8-moment smoke run on
`douwj` in **51 s**.  A job that swaps on the laptop also makes the laptop unusable for the user's
other work, which is the harm the rule prevents.  The cluster needs its own environment or a frozen
binary (`~/envs/moments` at Yunqi already carries numpy/scipy/sympy/mpmath/joblib/tqdm), so a run
that must precede a release transfers the *working tree* rather than waiting for the binary, and
the harmonic cases serve as the parity check: they must reproduce the stored archive bit for bit
before the new data is trusted.

State the estimate with the partition in mind: the machine-local default partition (see
`hpc-job default`; currently `douwj`, the group's own 10-node, 64-core server) is free for a job up
to its 640 cores, so such a job costs nothing.  Only a request beyond that, or one needing another
node type, goes to a paid partition -- and then the tool refuses unless the partition is named
explicitly (`-p`), so a cost is never entered silently.

**Yungu is the default campus; Yunqi is the fallback.**  The choice is the `default` key in
`~/.config/oathpass/config.json` (not the order of the profiles), currently `Yungu`, and both
`oathpass` and `hpc-job` follow it: a command with no `--profile` lands on Yungu.  Sessions use Yungu
first, and turn to Yunqi only when Yungu genuinely is not enough (a job wider or larger than Yungu
offers) or when its queue is too long -- Yunqi is the busy cluster, so it is not used "just because",
and a session that passes `--profile Yunqi` says so and why in its report.  `hpc-job` prints the
campus and where it came from (`campus  Yungu  (from oathpass default)`), so a silent switch is
visible.

## Keeping these rules current

Whenever a session in **any** repository establishes a convention that is not specific to that
project — a coding style, a commit/PR rule, a LaTeX style, a tool workflow, a pitfall — record it
here or in the matching global skill as part of the same task, then commit and push this repository
(`myhsia/workbench`, checked out at `~/.config/opencode`).  Check every time; never leave a general
rule trapped in a project guide.  TikZ figure conventions live in the `tikz-figures` skill, not in
a project guide; a new figure requirement (layout, colour, width, naming) amends that skill in
the same task.

The daily upkeep check is `~/.config/opencode/scripts/update-due.sh`; the guide freshness check is
`~/.config/opencode/scripts/guides-due.sh` (both used in "At session start").
