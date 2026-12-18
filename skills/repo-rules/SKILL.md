---
name: repo-rules
description: Shared repository conventions: Python style, git/PR workflow, LaTeX writing and source style, tooling and upkeep
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  workflow: github
---

# Shared repository conventions

Machine-global rules: they load in every OpenCode session on this Mac, in every repository.
Project-specific rules (physics, config schema, figure layout, engine details) stay in each
repository's own `AGENTS.md` and `.opencode/skills/`.

This file lives in the global repository (`myhsia/workbench`, checked out at
`~/.config/opencode`); general conventions learned anywhere belong here.

## Repository etiquette

- **A piece shared by sibling checkouts has one owner.** Change the canonical copy, run every
  mirror's sync script, and commit each repository. A copy script copies but does not delete, so a
  renamed or removed shared file is removed in the mirrors by hand; a leftover copy is dead code
  that the guide no longer names.
- **Retire superseded scripts/tools.** When a new requirement replaces an existing script or tool,
  delete the old script and every reference to it (workflow, README, `AGENTS.md`, skill) in the same
  task. Consolidate the replacement into one entry point --- never keep a legacy script beside the
  new one --- and record the retirement in the commit/guide.
- **Preserve the user's uncommitted changes.** If `git status` shows uncommitted changes you did
  not make, treat them as the user's intentional edits: never discard, revert, overwrite, or "fix"
  them back. Build on top of them; if they cause a problem (e.g., a compile overfull), flag it
  instead of silently undoing.
- **Preserve the user's staging.** When `git status` shows some paths staged and others unstaged,
  leave the index exactly as found --- never run `git add`, `git reset`, `git restore --staged`, or
  `git stash` to "tidy" it. Partly-staged work is intentional: the user keeps the remaining changes
  unstaged so they stay visible in `git diff`.
- **Keep the guides in sync (routine).** At the end of every task, run
  `bash ~/.config/opencode/scripts/guides-due.sh .` in the repository and review whether its
  `AGENTS.md` and skill need updating --- new or changed files/scripts, commands, conventions,
  figures/plotting, or pitfalls --- and update them as part of the same task.  The script only says
  whether the guides are older than the code; what changed in them is still a judgement.
- **Commit by pathspec.** When another session may have staged files, commit with
  `git commit -- <paths>` so unrelated staged work is not swept into the commit.
- **A checkout can move under you.** Re-read `git status` and `git log -1` immediately before
  staging; another session can commit or amend the tree you are editing and absorb your
  uncommitted files into its commit. Stage by pathspec and check `git diff --cached` before
  committing.

## Python coding style

All Python code (not just the moment modules): spaces around `=` in keyword arguments and
decorator parameters (`BathMode(sig = -1, n = ...)`, `key = lambda x: (x.n, x.fam)`,
`@dataclass(frozen = True, slots = True)`), with consecutive keyword-argument lines of a call
aligning their `=` to one column; one parameter per line in multi-line signatures with
`) -> type` on the closing line, and a `# %%` marker at the top of a module.  File trees/tables
align their inline comments to a common column, and a related group of imports aligns the
`import` keyword.

- **Explicit over abstraction.**  A definition the reader needs to see stays where it is used:
  the observable sets (`A`, `Brho0`), model and coupling coefficients, and one-line constants
  are written out in the driver, built from the shared primitives (`Pauli`, `basis`,
  `ohmic_J`).  A helper has to earn its keep through non-obvious logic or repeated use with
  different arguments; a one-line wrapper that only renames a formula
  (`alpha = pi*lambd/wC`) hides it from the reader and is not added.  The primitive still
  lives in the library; the composition stays visible at the call site.
- **One canonical implementation.**  A primitive has exactly one implementation.  Two backends
  of the same formula (numpy and mpmath, say) are kept only when a caller genuinely needs the
  different numeric type.  If a second backend is unavoidable, state what it buys and how far
  the results differ; otherwise delete the duplicate and report the shift (for example "the
  moment kernels move by at most 2e-16").
- **No optional-dependency shims.**  A package declared in `requirements.txt` or
  `environment.yaml` is a hard dependency: import it directly.  No
  `try: from numba import njit` / `except ImportError` fallback that silently changes speed or
  accuracy.  A shim is legitimate only where the code truly treats the package as optional,
  and then the degraded path is documented and tested.
- **A default has one value, in every carrier.**  A tunable default lives in the `argparse`
  definition, its `help` text, the function signature it feeds, the workflow input description
  that shadowed it, and the guide sentence that quotes it.  Changing it means changing all of
  them in one commit; a `help` that disagrees with `default` is a bug, because the reader (and
  the CI, which passes nothing and inherits the parser) get different numbers.  The `-dt`
  default in `sh4oqs/source/sh.py` was the counter-example: `default = 0.005` sat beside
  `help = "… (default: 0.01)"`, and the workflow text and `run()` also said `0.01`, so a bare
  `python sh.py` ran `0.005` while every doc promised `0.01`.
- **A refactor is verified, not asserted.**  A pure move, rename, or consolidation is shown
  numerically neutral before it is reported: the regression suite, or an equivalence check
  against the old expression.  State any deviation with its size, and report an unrun check as
  unrun.
- **The source tree stays free of bytecode.**  A run script sets
  `sys.pycache_prefix = os.path.abspath("./output/pycache")` after the third-party imports and
  before the first project import; a syntax/`compileall` job sets `PYTHONPYCACHEPREFIX` (the
  runner temp in CI) so the checkout is never written to.  A `__pycache__` beside a source file
  means the redirect is missing, not that the directory should be ignored.
- **A name means one thing in a function.**  Never rebind a module-level object with a loop
  variable or a parameter: `A = P_list[i]` inside `main` replaced the module-level `A` dict with an
  array, so the later `A["cohe"]` failed.  Rename the loop variable (`proj`) instead of working
  around the shadow.
- **A binary mode switch is a boolean.**  When a helper chooses between two behaviours, take a
  flag (`compress: bool = False`) and branch on it.  A string-valued mode (`fmt = "npz"`) invites
  unhandled values and silent fallbacks; reserve strings for a set that is genuinely open.
- **No diagnostic `print` in library or driver code.**  Progress and shape dumps are removed before
  the change is committed: they bypass the logging a caller controls and differ from the sibling
  drivers.  A validation script prints by design; a library module does not.

`scripts/style-lint.py` enforces the **spacing** only: it is token-aware, so strings and comments
are never touched, it prints `file:line`, and it exits 1 on findings (a directory is scanned
recursively, skipping `.git/`, `__pycache__/` and `*_legacy/`).  **Alignment is advisory** — no
tool checks it.  No formatter runs in CI: ruff and black are deliberately absent, because they
would rewrite the house style.  A review comment, not a failed check, is what asks for alignment.

The machine-wide `commit-msg` hook (`core.hooksPath=~/.config/opencode/hooks`) runs `style-lint.py`
over the **tracked** Python files of every repository, so the spacing is gated at commit time
rather than in CI.  Tracked files only — a generated `output/` tree is never crawled — merge and
revert commits are skipped, and the check **fails open**: a missing interpreter or script prints a
warning and lets the commit through.  `--no-verify` is the deliberate bypass.

### Placement of shared code

- A helper used by more than one driver goes to the **top-level `library/`** as a named module
  (`fsutils.py`, `corrmat.py`): it is then the single home of its definition (the metric, the
  loader, the data contract) and can be synced to a sibling repository as one file.  Plotting code
  lives in the repository that owns the figure toolchain (`talks/plot/`), not in the data repos.
- A helper used by exactly one driver **stays in that driver** — a one-off `f"{m}/{n}"` key or a
  scan loop is not worth a library round-trip.

### Numerical and array conventions

- State the **sign convention** once, in the docstring of the function that defines it: the
  transform direction (`e^{\pm i H t}`, `e^{\pm i \mathcal L t}`) and the Fourier/Laplace kernel.
  Two modules that disagree on the sign disagree on every odd moment; never leave it to a call
  site to guess.
- Units: the physical parameters are the config values.  An internal rescaling (`scale` and the
  like) is a **numerical device**, stated as such, with the exact power by which stored quantities
  are scaled and recovered.
- State array shapes and axis order on the function (`(n_moments,)`, `(n_orders, d, d)`), and say
  whether a stored series starts at order 0 or at order 1 with the zeroth order implied.
- Operator algebra: put the commutator and metric sign next to the definition, not in a comment
  three call levels away.
- **A matching (hafnian) sum over an *ordered* kernel cannot group equal factors by type.**  Wick's
  theorem in an ordered string contracts `i < j` as `Tr[rho A_i A_j]`, which is not the transpose of
  `Tr[rho A_j A_i]` when the two operators do not commute (`<q p> = i/2` against `<p q> = -i/2`), so
  two copies of one type at different positions leave different remaining *orders*: grouping them and
  multiplying by their count is wrong, silently and only from the length where an interleaved repeat
  first appears (4 and 6 factors agreed, 8 did not, and the moment was off by 10 %).  Recurse over the
  remaining sequence, memoised on it, and keep the type grouping only for a kernel that is symmetric.
- **Convert `mpmath` at the boundary.**  Hand values to numpy, scipy and format strings as
  `float()`/`complex()`.  An `mpf` inside a `complex128` array silently makes it `dtype=object`, and
  NumPy 2 then raises `_UFuncOutputCastingError` on the next in-place add, while an f-string raises
  `TypeError: unsupported format string passed to mpf.__format__`.  Extended precision belongs to
  the check (`### Verification`), not to values that flow into the solver.
- **One array per time or grid axis.**  Build the grid once and pass it; never let two
  `np.arange(0, tf + dt, dt)` calls define a paired x/y.  Built in different units (rescaled and
  not) they can differ by one sample, and the mismatch then surfaces at plot time as
  `x and y must have same first dimension`, far from the cause.
- **A rational reconstruction is judged by the object that is shipped.**  When one denominator is
  shared across many elements, that denominator may come from a *relaxed* fit (a free numerator per
  element) for the sake of conditioning, but the degree rule and every accuracy claim must read the
  misfit of the shipped object: a free numerator reproduced the samples at `1e-13` while the
  moment-derived numerator missed them by `1e11`, and a degree chosen on the relaxed residual is the
  wrong degree.
- **Take a shared pole set from a well-conditioned fit, never from inverting a Pade system.**  The
  tail equations of a decaying moment sequence are ill conditioned by construction (`|q|` reaches
  `1e15`, `rcond` `1e-24`), and a minimum-norm solve returns a different, much worse approximant
  (`0.73 %` against `40.9 %` on the same data).  A common denominator also has to be the *long*
  polynomial: with a shorter denominator the numerator has to cancel tens of digits at the window
  end, and the reconstruction fills with poles.

### Verification

- **A rejected method leaves a `REJECTED.md`, not a directory.**  A negative result is recorded
  once, in the repository's `REJECTED.md`: what was tried, the mechanism of failure, the measured
  numbers, and how to find or regenerate them.  **Deleting its code needs the user's explicit
  call**: propose it in the task report, wait, and only then delete — keeping is the default, and an
  agent that tidies a tree on its own initiative has done an unauthorised deletion.  Never delete a
  pre-existing negative result (a documented dead end in another package) on the strength of someone
  else's failure.  The rule exists because an unrecorded deletion makes a wrong claim
  unfalsifiable: removing the code that proves a verdict was wrong restores the wrong verdict.
- Check any identity about moments, coefficients or spectra in **extended precision** (`mpmath`,
  `dps` raised to about 100) before trusting the double-precision result; the ill-conditioning of
  a moment sequence only shows up above machine precision.
- Compare against an **independent route** — a second engine, exact diagonalisation, or a closed
  form — and report the residual, not just the agreement.  Compare the fitted object against its
  target, not against the shape it ought to have: a decomposition of a complex kernel must
  reproduce both parts, because qutip's `separate=False` coefficients carry only `Re C(t)`, and the
  missing imaginary part was the dissipative one — every curve stayed plausible and every number
  was wrong.
- Give the tolerance and the quantity it is relative to (`|Δ| / max|ref|`), and state the regime
  in which the approximation holds.
- No unobserved results (machine-wide MUST): a measurement that was not run is reported as not run.
- **A refactor asserted to be output-identical must be shown to be.**  Snapshot the outputs before the
  edit, regenerate, and compare artefact by artefact: rasterise each page (`mutool draw`) and compare
  arrays, or compare the extracted text (`mutool draw -F txt`), because a PDF's timestamp and ID differ
  even when its content does not.  For code that produces no rendered artefact, compare the produced
  data over the same inputs (array equality, or a stated tolerance).  "The code path is unchanged" is
  an argument, not a measurement; this applies to code, not only to documentation prose.
- **A claim about position needs a route that can see position.**  Extracted text (`mutool draw -F
  txt`) is identical through a 2.7 pt shift, and a rasterised page shows a difference without saying
  which entry moved, so read the coordinates: `mutool draw -F stext` writes a `bbox` per line and a
  `quad` per glyph, and splitting that output on `<page ` and comparing page by page turns the claim
  into "these entries moved by this amount and no later page reflowed".  Measure the changed entry
  against its unchanged counterpart, quote both coordinates, and name the range of identical pages;
  for a spacing or alignment fix this is the only evidence that the text itself did not move.
- **A test added for a guard must be shown to be able to fail.**  Disable the guard, run the case,
  and watch it go red before restoring the guard and recording both runs in the change.  A case that
  passes either way pins the behaviour that was there before, not the one the change introduces, and
  an input the code never reaches proves nothing about the branch that names it — a character the
  format already discards, a glyph the test font does not have, a list that is empty before the guard
  runs.  Read the failing output, not only its presence: the reported value must be the wrong one for
  the reason the guard exists.  The same case decides between rival conventions only when it
  separates them by orders of magnitude: a conjugation convention was settled by `1.0e-5` against
  `2.2e-1`, and a case where the candidates agree decides nothing.

### Plotting

- **One owner per figure specification.**  Exactly one script reads the data, fixes ranges,
  labels and page order; every other consumer includes that PDF instead of redrawing it.
- Document the **page map** in the driver (page 1 the legend bar, page 2 the body, …), so an
  include names a page number and nothing else.
- **Underlining two strings side by side needs a common depth.** LaTeX's `\underline` puts
  its rule at the depth of the box it wraps, so a comma or a descender in one of them drops that
  rule a step below the other; wrap each in `\strut` (`\underline{\strut\texttt{...}}`) so both
  rules sit on the same baseline-relative depth.
- Pin labels by a fixed baseline coordinate rather than measuring them from ink, and build the
  legend once and reuse it across the pages of a figure family.
- **A rounded box keeps its corners circular only when the corner size is in display units.**
  `boxstyle="round,rounding_size=r"` measures `r` in the patch's own coordinates, so a patch
  drawn in axes fractions or data units gets a quarter-ellipse whose aspect is the axes ratio.
  Set `mutation_aspect` to the display scale per x unit over the display scale per y unit, in
  one shared helper, never a `rounding_size` tuned per figure.  Reduce a fill's opacity in the
  face colour, not with a patch-level `alpha`: that fades the frame together with the fill.

### Data and report outputs

- Strict JSON: `null` for absent or infeasible entries — never `NaN` (not valid JSON) and never a
  placeholder string.  Write with `json.dump(..., indent = 2)` and a canonical key order.
- Every row records the window, threshold or order it was computed under, so the report can be
  re-read without the code that made it.
- A relative error names its window, its norm (per-curve L2, global Frobenius) and its denominator,
  so two numbers are comparable only when all three agree.  A best value that is non-monotone in a
  convergence knob is reported as best achieved, not certified.
- Machine-readable file first; the human-readable summary is generated from it and never edited by
  hand.
- A ranking or comparison table caps its unreadable tail: a pair whose error is orders of magnitude
  above the rest is dropped from the table (with the count of what is shown), while the
  machine-readable file keeps every row.  Declare the cutoff as a named constant in the module that
  owns the report, next to the metric it applies to.

### Tooling pitfalls

- Pin the interpreter in one place (the environment file), and let CI and the local shell use the
  same pinned version; an unpinned `python3` is the default source of "works here" failures.
- Use a crash-proof sentinel: write a completion marker, or rename into place atomically, only
  after the whole step succeeds, so a partial run cannot be mistaken for a finished one.
- Budget resources explicitly — worker count, per-worker threads, memory — and treat a nested
  parallelism default as a bug.
- A plugin hook payload may not carry the session directory; a `process.cwd()` fallback silently
  pins the first directory, so state the limitation where the hook is written, not only in a
  review note.
- `curl -f --retry 3` can exit 0 on a persistent HTTP 404 with curl 8.14.1 (the `-f` error is
  printed but the retry path returns success); do not rely on it to fail a build.  Use
  `curl -f -L --output` without `--retry`, and still check the exit status and a pinned hash.

### Distribution binaries (PyInstaller on CI)

- **Build against the oldest glibc the consumer has, not the runner's.** A wheel's `manylinux_2_28`
  tag is a floor, and a frozen binary built on `ubuntu-22.04` (glibc 2.35) does not start on a
  Rocky 9 node (2.34). Build inside `quay.io/pypa/manylinux_2_28_*`, then prove it twice: audit
  `objdump -T` for the highest `GLIBC_` symbol over every bundled ELF, and run the packed artifact
  in a bare target-OS container. Check the target's `ldd --version` before writing the matrix.
- **A frozen entry script must not share its name with a package it imports.** `dmrg.py` doing
  `from dmrg import chain` freezes as a module named `dmrg` and shadows the package
  ("partially initialized module"). Copy the driver to `<driver>_main.py` and freeze the copy.
- **Publish releases, not workflow artifacts, once assets are tens of MB.** Artifacts count
  against the account's storage (500 MB private); three ~50–80 MB assets per build exhaust it on
  the first run, while release assets do not. Tag with the commit (`bin-<sha7>`) so source and
  binary cannot drift, and let the download script derive the tag from `git rev-parse`.
- **Ship a `--version`; keep the check outside the physics code.** `--version` prints the git sha,
  the interpreter and the *loaded* dependency versions (import nothing extra just to print a
  number), baked in with a generated JSON file collected at freeze time. The verification itself
  belongs in a small standalone tool that drives the binary through its **normal** flags — a
  generated config, a real miniature run, the archive read back and compared — so the driver
  keeps no test scaffolding, and the same tool can run in CI, on the installer's machine and on a
  remote node.
- **A build container may have no `git`.** Pass the commit in as an environment variable and fail
  the build when the frozen `--version` does not echo it; otherwise the Linux asset reports
  `sha=unknown` while the macOS one is correct, and the artifact is unidentifiable on the target.
- **A release tag derived from the commit strands docs-only commits.** Nothing under `source/`
  changed, so nothing was built, so `HEAD` has no release; the installer must fall back to the
  newest release and print the sha it actually received.
- **Never bake configuration into the artifact.** A packed binary should take its inputs as
  arguments — a name, a path, or a glob the driver expands itself so an unexpanded pattern on a
  batch node still works — and fail loudly (`error: no config file at …`, exit 1) when none
  resolves. A frozen copy under the bundle is invisible and goes stale; a plain directory beside
  the executable, found relative to it, is the most a release should assume.
- **Resolve paths instead of assuming the CWD**: keep caches (`NUMBA_CACHE_DIR`, and
  `MPLCONFIGDIR` only if the artifact plots) in a temp directory, skip `sys.pycache_prefix` writes
  when frozen, and honour `SLURM_*` CPU variables, because `os.cpu_count()` reports the whole node
  inside an allocation.


### Typing, docstrings, and import order

Recorded only as far as the code already obeys it; do not retrofit.

**Deliberately unrecorded**: line length, naming conventions, string quoting and f-string policy,
and blank-line placement.  No rule is imposed, nothing is retrofitted, and a change matches the
file it edits.  The one exception is the numeric width of a table or array block, where the
surrounding alignment governs (see "Numerical and array conventions").

- Type annotations appear on a minority of signatures: annotate **new public functions**, and do
  not add annotations to existing ones merely for uniformity.
- No module uses `from __future__ import annotations`; do not introduce it piecemeal.
- Every module opens with a docstring (after the optional `# %%` marker) stating its purpose and
  the output it writes.
- Imports are grouped standard library, then third-party, then project modules, with sibling
  standard-library modules combined on one `import a, b, c` line; `from` imports follow the plain
  ones.  The grouping is followed in practice but not enforced.

## Git, commits, and pull requests

Commits follow `type(scope): short summary` with `type` among `feat`, `fix`, `tune`, `refactor`,
`docs`, `chore`; keep the subject imperative and concise.  Only commit when explicitly requested;
never commit secrets or `output/` artifacts (gitignored).  Never restage the user's work (see
"Preserve the user's staging" above); a mixed staged/unstaged index is intentional.

`gh` (GitHub CLI) is installed and authenticated (account `myhsia`; scopes `gist, read:org`,
`repo`, `workflow`).  Prefer it for GitHub-side and remote interactions: `gh repo view` (instead of
`git remote -v`), `gh pr`/`gh issue`/`gh release`/`gh run`, and `gh api` (instead of `curl` for
GitHub endpoints).  Local history operations (`git add`/`commit`/`push`) still use `git`; its remote
auth is backed by `gh` (run `gh auth setup-git` if push auth ever fails).

**A non-interactive shell never lets git open an editor.**  `git rebase --continue` after a
conflict, `git commit --amend`, and `rebase -i` open an editor; a shell with no terminal has none,
so the process blocks until it is killed.  Pass `GIT_EDITOR=true` (and `GIT_SEQUENCE_EDITOR=true`
for `rebase -i`) or `--no-edit`, and resolve a conflicted rebase in the foreground.  A rebase left
blocked this way is an orphan: finish it from another shell, then kill the old process chain, and
check `git status` — the orphan's commit fails harmlessly once the rebase state is gone, but the
shell record stays "running" in the TUI until it is killed.

### Fixing an issue

One branch, one pull request, one verified reply per issue; group the issues that one root cause
explains into a single pull request rather than opening four.

1. `git switch -c fix/<scope>-<topic> origin/<default>`, where `scope` is the subsystem label of
   the issue, so the branch name predicts the commit scope.  A finding outside the title gets its
   own branch and its own PR.
2. Put each closing keyword on its own line in the PR body (`Fixes #19`, or `Closes #21, #22`).
   That is what closes an issue on merge, it acts only into the default branch, and it does nothing
   inside a sentence: "this should fix #19" closes nothing.
3. Stacked PRs are merged in order, and **a base branch is deleted only after its dependants have
   been retargeted**: deleting it while a PR based on it is open closes that PR, and it cannot be
   reopened ("Could not open the pull request"), which costs the PR number and every link to it.
   Rebase the next branch onto the default branch, `gh pr edit <n> --base main`, then merge; or do
   not stack at all.
4. Verify before replying: the tests the change touches, the sub-second checks, then CI for the
   full suite and the manual.  Reproduce the report's MWE on the merge base and on the merged tree
   and keep both outputs, so the numbers in the reply are measured rather than remembered.
5. Reply by **editing the issue's first reply**, addressed by comment id:
   `gh api -X PATCH repos/<owner>/<repo>/issues/comments/<id> -F body=@file.md`.  Never
   `gh issue comment --edit-last`: it resolves to the newest comment on the account, so once the
   reporter or the user has commented after you it posts a duplicate instead of editing.  List the
   ids first with `gh api repos/<o>/<r>/issues/<n>/comments --jq '.[] | "\(.id) \(.user.login)"'`.
6. The reply states the measured effect, and carries an image when the change can be rendered: a
   `before` rendered from the merge base, an `after` from the merged tree, above the numbers.  A
   change that cannot be rendered (a build error, an API addition) gets the numbers and one line
   saying why there is no picture.  Host the images as "Images in an issue or a pull request"
   describes.
7. After the merge, confirm the closure (`gh issue view <n> --json state`) and the CI run of the
   merged commit.  A comment's revision history can be purged only in the web UI — `edited` →
   `Options` → `Delete revision from history` — because the API exposes it read-only, so a reply
   that was wrong once stays visible to maintainers unless someone clicks that.

### `gh api` request bodies

`-f`/`--raw-field` sends the value **literally**, so `-f body=@file.md` posts the 16-byte string
`@file.md` (this happened once on a public issue). To read a value from a file use `-F`/`--field`
(`-F body=@file.md`), or pass a whole JSON body with `--input file.json`. After creating or editing
an issue/comment/release, print it back once (`--jq '.body'`, `--jq '.html_url'`) to confirm it
expanded before reporting success.

### Images in an issue or a pull request

GitHub's API has no attachment upload, and neither `gh gist create` nor `gh gist edit -a <file>`
accepts a binary: both fail with `failed to upload …: binary file not supported`. A rendering
therefore goes into the repository's gist as a **git** push: clone
`https://gist.github.com/<id>.git`, copy the PNG in, commit, push,
and reference `https://gist.githubusercontent.com/<user>/<id>/raw/<name>.png` in the body. Both
hosts may be unreachable directly, so export `https_proxy`/`http_proxy` from
`~/.config/opencode/proxy` for the clone, the push and the check. Verify the raw URL once —
`curl -sS -o /dev/null -w '%{http_code} %{size_download}\n' <url>` with the proxy — and keep one
gist per repository, the files named `<repo>-issue<N>-<slug>.png`.  A branch in the repository that
is never merged (`docs/screenshots/<scope>/…`) serves the same purpose when no gist is at hand, at
the cost of a stray branch that the next reader has to recognise as deliberate.

### Push and pull-request status

After every push, check the result and report it: `gh run list --limit 3`, or `gh run watch <id>`
for the run just triggered, and `gh pr checks <n>` when a PR is open.

`gh pr create` on this machine can print a `gh event listen` help block instead of the new pull
request's URL, while the pull request is created all the same; confirm with
`gh pr list --head <branch> --json number,url` before reporting it.

Triage pull requests:

- **Dependabot version updates** (the `conda` and `github-actions` ecosystems): once the checks
  pass, approve and merge directly (`gh pr review <n> --approve`, then `gh pr merge <n> --squash
  --delete-branch`); no need to ask first.
- **Anything else** (contributor PRs, and external ones once a repository is public): read the
  change and its checks, summarize, and ask the user before approving or merging; never merge on
  your own.

### Status check

Before reporting, run `git status -sb` in the global config repository (`~/.config/opencode`) and
in every sibling checkout named by the workspace guide.  State, for each, the branch, whether
`HEAD == origin/main`, and whether the tree is dirty.  A settled state is `## main...origin/main`
with `HEAD == origin/main`.  Call out uncommitted changes (and whether they are the user's or the
agent's) and any unpushed commit; never "tidy" the index to make it look clean.

### Commit gate (guides)

Before `git commit`, run the check rather than recalling it:

```bash
bash ~/.config/opencode/scripts/guides-due.sh .
```

It prints `OK`, `MISSING`, or `STALE` (exit 0 = stale, 1 = ok, 2 = missing),
counting uncommitted changes and commit order.  The session-start check runs the same script with
`--committed`, which judges the history alone; this gate runs the default form, because at commit
time the working tree is what is about to land.

- **`MISSING`** → **refuse**, and offer to create the guides from
  `~/.config/opencode/templates/AGENTS.md` and `~/.config/opencode/templates/repo-topic/SKILL.md`.
  Only an explicit, one-off instruction from the user lifts this.
- **`STALE`** → **warn**: "this change may alter documented behavior — update the guide, or
  confirm nothing documented changed".  Do not commit until the user answers.
- **`OK`** → commit, unless the diff plainly changes something the guide documents but the guide is
  newer for a different reason; the numbers in this skill's tables are the thing to re-read.
- **State the review.**  The script reads commit order, not content, so it cannot see a convention
  that was never written down.  Whenever the staged diff touches code, config, CI, or output while
  neither guide changes, the commit message and the final report carry one line:
  `guides reviewed: unchanged, because …`.  `OK` answers "has the guide moved since the code", not
  "is the guide complete".
- **`Guides-Reviewed:` trailer.**  Put that line in the commit message's trailer block as
  `Guides-Reviewed: unchanged, because …` (or `Guides-Reviewed: AGENTS.md, .opencode/skills` when
  the guides were reviewed and updated).  It is what makes the review auditable in history with
  `git log --format=%B`, instead of surviving only in a chat report.
- **Both scopes, every run, and the hook enforces it.**  After a build run that changes code,
  config, CI or output, check the working repository's guides **and** the machine-global ones in
  `~/.config/opencode` (`AGENTS.md`, `skills/`, `opencode.json`); a convention that is not specific
  to the project belongs in the global scope.  A `commit-msg` hook installed machine-wide
  (`core.hooksPath=~/.config/opencode/hooks`) runs `guides-due.sh --staged` and refuses the commit
  when neither guide is staged and the message lacks the trailer; it skips merge/revert commits,
  docs-only diffs, and repositories without a guide.  `--no-verify` is the deliberate bypass.
- **Docs-only commits** are never blocked.
- **A prose tree is not code.**  The gate excludes `context/` — the house name for the manuscript
  tree — from the "code" set, in both the working-tree and the history branches, and only when the
  path exists.  A manuscript edit cannot change a command, a flag, a dependency, a schema or a
  CI trigger, so commit order says nothing about whether the guides owe an update; counting it made
  every `docs(context):` commit report `STALE` for ever.  The judgement stays with the author, via
  the `Guides-Reviewed:` trailer.  A listed path may be a file as well as a directory: `README.md`
  is excluded for the same reason, because a README-only commit made the gate report `STALE` for
  ever (measured 2026-11-09).  `docs/` joined the list on 2026-11-18: the handbook lives there, and
  a handbook-only commit (`docs(handbook): …`) reported `STALE` while the commit-msg hook accepted
  it as docs-only — the two halves of the gate disagreed.  Add another prose path to the `prose`
  list in the script rather than working around the gate, and keep that list short: a path that
  holds code must never appear in it.

## Project guide standard

Every repository carries two documents, filled from the code and kept true:

**`AGENTS.md`** (root) — build and orientation:

| section | content |
|---|---|
| title + intro | what it is, what it produces, sibling/shared dependencies |
| Shared rules | pointer to this skill; only exceptions stated locally |
| Environment | conda env, working directory for commands, entry points |
| Project layout | every tracked file/package, one line each, what is generated |
| Conventions and pitfalls | the non-obvious rules, with the reason |
| Workflows | copy-pasteable commands in dependency order, with runtimes |
| Validation | how correctness is checked, the command, the numeric criterion |
| CI | workflows, triggers, matrix, artifacts, local/CI parity |
| Git style | pointer here; repository-specific scopes only |
| Validity (scientific repos, optional) | each parameter and the measurement that justified it |

**`.opencode/skills/SKILL.md`** — the science/architecture the code cannot explain:

| section | content |
|---|---|
| frontmatter | `name`, and a `description` that says *when to use it* |
| Repository rules | pointer to this skill |
| Background | model/architecture, equations or schemas, approximations |
| Current work | what the code does today, its variants, outputs |
| Conventions | units, factors, rescaling, sign/branch conventions, name↔symbol mapping, file naming |
| Workflows and validation | how to run, how to know it worked |

**Review triggers** — update the guides in the same task when any of these happen: a file is added,
renamed, or deleted; a command or flag changes; a dependency or environment changes; a convention or
unit changes; an output schema or filename changes; a CI trigger or job changes; a pitfall is
discovered; validation results change.  Before reporting, re-read the guide diff — a commit that
changes behavior without touching the guide is incomplete.

**When the guides are absent, ask once.**  The first action in a repository the user owns or is
editing is to check for both documents and, when either is missing, to ask once whether to create
them now, later, or never; a guide is never created silently.  A dependency checkout that is edited
for a two-line hotfix is outside that ritual: the hotfix is not the moment to open a guide on it,
and the edit, with the reason it was needed, is recorded in the dependent repository's guide, which
is where the reader of that dependency meets it.

## Writing style (all carriers)

The spelling and voice below apply to every carrier, not only to LaTeX: prose in manuals, guides,
READMEs, and the changelog; code comments and docstrings; and commit messages.

- Write US English: `color`, `center`, `behavior`, `label`/`labeled`, `model`/`modeling`,
  `license`, `recognize`, `canceled`.  British spellings (`colour`, `centre`, `behaviour`,
  `labelled`, `modelling`, `licence`, `recognise`, `cancelled`) are not used.  A licence text
  quoted verbatim keeps its own spelling.
- Impersonal prose in a manuscript (no first-person "we"), as the LaTeX rules below detail; a
  guide may address the reader directly ("run the driver"), and code comments stay terse and
  impersonal.

## LaTeX writing style

- Impersonal prose (no first-person "we"); prefer "detailed workflow" over "by hand".
- Avoid em dashes (`---`); prefer prose with paragraph breaks.  A list is for enumerable items
  (key names, the differences between two implementations), not for narrative, and a long list
  opens with a sentence that says what it enumerates.
- Define each acronym once at first body use (the abstract defines only those it reuses).
- Macros: `\kbproj0`/`\kbproj1` for same-label outer products and `\ketbra|a><b|` for cross
  products; `\iu` (imaginary), `\upe^{}` (exponential), `\d` (differential; never `\,`/`\!`
  or `\, \mathrm d`), `\ab(...)` delimiters (not `\left/\right`), and `\mathord\cdot`
  (not bare `\cdot`); use the `physics3` macros.
- No code-like strings in the rendered text (`\texttt{A-base\_line}`, filenames such as
  `moments.py`); describe physically and `\eqref`/`\zref` the relevant definition or section.
- Move over-long or multi-line inline formulas to a display; label and `\eqref` only if the
  equation is actually referenced.
- After an equation environment the text continues *without* paragraph indent; insert a blank
  line when the following sentence begins a new paragraph.
- A display that continues the sentence ends with a comma, never a period before a lowercase
  continuation.  When the display is the verb's object or complement ("we use the initial state
  $[\rho_0 = \dots]$ and the Mori product"), leave it unpunctuated: the sentence is already
  correct, and punctuation must never be inserted mechanically.  Conversely, a display that
  closes the sentence takes a period even when the next sentence is short.
- No long parenthetical asides in prose; recast the content as a clause, an apposition or a
  sentence of its own, since a multi-clause bracket forces the reader to hold the main clause
  open.  A short locator bracket such as "(bottom row of Fig.~2)" is fine.  The separators of
  CRediT author contributions and acknowledgements are exempt.
- Put a float's label **after** its `\caption`, not inside the caption.  Floats and cross-referenced
  sections use `\zlabel` (their references are `\zref`); `\label` is reserved for `\ref`/`\eqref`
  targets (equations and the remaining sections).  There is no auto-label hook.
- Caption justification: with `caption` under a `revtex4` class, `justification = justified` is an
  empty no-op and a figure's `\centering` leaks into its caption, so the captions render centered;
  load `ragged2e` **before** `caption` and use `justification = Justified` (ragged2e's
  `\justifying` resets `\rightskip`).  `caption` then warns "Unknown document class"; that notice
  is expected for RevTeX.
- Caption content: state the physics and the encoding, and do not narrate a legend the reader can
  read off the figure (name the groups or the methods, not "the top panel is the legend").  Quote
  the parameter values once, at first use; later captions say that the parameters are those of the
  reference scenario and `\zref` the figure that lists them, instead of repeating the numbers.
- Label an equation only when it is actually `\eqref`-referenced; otherwise use an untagged display
  (`equation` environment to `\[…\]`, `align`/`multline` environment to `align*`/`multline*`), and
  downgrade any `\label` whose reference is later removed.
- Label the substantive result, not the intermediate expansion: a result the reader will cite
  (a kernel, a closed form, an observable) earns a label, while a step that only the adjacent
  derivation uses (a series expansion, a substitution) stays untagged even when the text refers
  to it in passing.
- An appendix derivation keeps the result in the body: the body states the closed form and points
  to the appendix, the appendix carries the steps and opens by citing the definitions it starts
  from, and the labels travel with the equations.  A reader who trusts the result never leaves the
  body, and one who checks the algebra lands on the first line of the derivation.
- Use `\equiv` when defining a new symbol; use `=` for derived relations and physical assignments.
- Keep cross-references label-strong: every symbol used should link, directly or via a chain, to
  its defining equation, and each `\eqref` should point to the equation that *explains* the
  quantity; after moving an equation, fix any ranges that then read backwards.
- A break opportunity at a boundary needs a glue, not a kern: a kern of zero width still forbids the
  break there, so a boundary whose spacing is removed keeps a glue of zero advance
  (`width = 0, stretch = 0, shrink = 0`) and the kinsoku or penalty pass can still forbid the break
  it would otherwise allow.  Deleting the spacer outright is the wrong fix whenever the same
  boundary also carries a break rule.
- Floats always use `[htbp]`, never `[tbp]`.  A figure may be stubbed with the TeX Live demo
  `example-image.pdf`.
- **A full-width float is `figure*`, not a `figure` inside `\onecolumngrid`/`\twocolumngrid`.**
  Measured on 2026-11-16 with `revtex4-2[aip,jcp]` and five full-width floats: the grid switch
  places each figure correctly while the float queue is short (one float on an otherwise empty
  page renders fine), but once two tall floats queue up it issues `A float is stuck` and ships the
  second at roughly 1.5 times the column width, clipped at the page edge, with its caption printed
  over the artwork.  Replacing the five `\onecolumngrid … \twocolumngrid` blocks by `figure*`
  removed every `stuck` warning and placed all five at the correct width.  The grid switch is
  therefore for wide *text* (a `\begin{widetext}`-style block), not for floats.
- **A derivation note transcribed from slides is `preprint`, not `reprint`.**  Long factorials in a
  numerator (`\frac{-(-\iu\hbar)^k n_q!}{l!(2-l)!(n_q-l)!}`, the McCoy-type sums) do not fit a
  `reprint` column: measured on 2026-12-15 with `revtex4-2[jcp]`, a 245 pt column, the same 12-slide
  source gave **10 overfull displays** in `reprint` (21.6, 75.2, 164.2, 80.8, 77.2, 98.8, 54.7, 1.1,
  83.1, 52.7 pt) and **0** in `preprint`.  Breaking one inside a 245 pt column needs an
  in-parenthesis `\times` continuation plus a manual `\Bigl(`/`\Bigr)` pair that spans the `\\` (auto
  `\ab` cannot), which mangles a product for no gain; the single column is the honest layout for a
  note that is not a submission.  Report the option change to the user, since the class line is
  usually theirs.

## LaTeX source style

- **RevTeX's AIP emulation drops two front-matter items the real class prints.** In `reprint` mode
  `aip4-2.rtx` empties `\refname` in its `\setup@hook`, so `\bibliography` emits no heading; set
  `\renewcommand{\refname}{References}` immediately before it to recover the printed `REFERENCES`.
  A publisher note under the affiliations ("This paper is part of the … Special Collection") has no
  field at all: `\thanks`/`\footnote` on the title page is rejected, and `\preprint` and
  `\affiliation[]{…}` both misplace it above the title, so it stays a source comment rather than a
  typeset line.
- Spacing (cosmetic but kept uniform): spaces around relations and binary operators
  (`a = b`, `a + b`, `a - b`), space before operator-like macros and before `\d`
  (`\lambda\omega_C \int ... \d x`), and align continuation lines under the leading expression;
  leave scripts compact (`\sum_{k=1}`).  Write single-token `\frac` arguments without braces
  (`\frac12`, `\frac2\pi`, `\frac\iu2`), and unbrace single-token sub/superscripts and `\text`
  arguments (`x^*`, `\omega_C^n`, `\text P`; keep braces for `^{-1}`, `^{\dagger}`).  Do not use
  `\,` in math.
- Fractions: write reciprocals as negative powers (`\omega^{-1}`, `\omega_C^{-2}`) rather than the
  `1/` slash; avoid a literally nested `\frac`-in-`\frac` (flatten the inner one); otherwise keep
  flat `\frac` (`\frac12`, `\frac2\pi`).
- Delimiters: wrap a math delimiter in `\ab` only when its content is tall enough --- it contains
  a large operator (`\prod`, `\sum`, `\int`, `\frac`), a `\hat` on an ascender (uppercase Latin;
  lowercase `b,d,f,h,i,j,k,l,t`; small Greek except non-ascenders such as `\rho`, `\sigma`),
  `^\dagger`, or a `\hat` raised into an exponent (e.g. `\upe^{-a'\hat q_j}`).  Content whose
  tallest hat is on a baseline non-ascender (`\hat q`, `\hat\sigma`), a lone baseline superscript
  (`^2`), or a `\upe^{...}` with no such hat stays plain (`U(\hat q)`,
  `[\hat\sigma_x,\hat\sigma_y]`, `\coth(\beta\omega/2)`, `o(\hat q_j^5)`).  Use plain `\ab`
  (auto) when a large operator is present, `\ab\big` when the height is from a `\hat`/`^\dagger`,
  and `\ab*` to keep a related set uniform at natural size (e.g. the commutator table, where
  `\sigma` would not grow but `\phi` would).  `\ab` already wraps `\left...\right` in
  `\mathopen{}\mathclose` (so never use bare `\left...\right`); a delimiter that must span a `\\`
  uses manual sizes (`\big`/`\Big`/`\Biggl`).
- Derivatives: do not use inline `\d A/\d B` (the `/` over-grows); use `\odv{A}{B}` (the
  `derivative` package's `\derivset{\odv}[style-frac-/ = \slashfrac[none]]` keeps its slash at
  natural size) or the display form.
- Alignment: `align`/`aligned` align the trivial `=`; use `alignat` when the left-of-`=` parts
  have quite different lengths (then left-align them).
- Alignment style: in `align`/`aligned`/`alignat` etc. write `& =` with a space (never `&=`);
  column-align the entries of matrices (`pmatrix`), `dcases`/`cases`, and tables in the source
  (pad each column to its maximum width, single ` & ` separators).
- Labeled (first-row/first-col) matrices: use `kbordermatrix` (`\kbordermatrix(){...}`);
  `nicematrix` cannot be used because it is incompatible with RevTeX (`revtex4-2`).  Leave the
  `\kbordermatrix` source layout as is (its label row/column need not be column-aligned); do not
  "tidy" it.
- Multi-line displays: a single formula broken at a binary operator (`+`, `-`, `\times`) uses
  `multline`/`multline*`; a display with two or more relations (several `=`) stays
  `align`/`aligned`.
- Case distinctions: use `dcases*` with case labels when the operator is identical across cases;
  when each case already has its own symbol, keep `align`/`aligned` with the labels on the
  left-hand side.
- Matrices: pure-numerical matrices are set in `psmallmatrix*` to fit the two-column width;
  symbolic or structured matrices keep `pmatrix*`.
- Long value enumerations: wrap a `\quad`-separated list that would overflow the column into an
  `alignedat` grid; otherwise keep it on one line.
- Standard identities: cite standard results (e.g. `DLMF` for the Gamma/polygamma integrals and
  kernels), not just the physics references.
- Single-letter superscript labels that could be misread as powers are parenthesized and upright
  (`\eta_n^{\text{(q)}}`, `\bm\Omega_n^{\text{(P)}}`); multi-letter labels (`^\text{bath}`,
  `^\text{anh}`) stay unparenthesized.
- Wick contraction diagrams: draw the contraction lines with the `simplewick` package
  (`\contraction` above, `\bcontraction` below), giving explicit rises and pre-args so that all
  pairings sit on one line.  State the thermal variance and occupation explicitly at their point
  of use.
- **A vertical constant tuned against `\baselineskip` breaks under `\linespread`.**  The space
  that separates two blocks included one *outer* `\baselineskip` (measured on the Westlake poster,
  the gap was exactly `\baselineskip − 30pt`), so the fixed tightening left the scaled part of the
  gap in place: it grew from 22.42 pt at `\linespread{1.0}` to 38.11 pt at 1.3.  Subtract the
  difference against the design leading (`\dimeval{\f@baselineskip-\baselineskip}`), which survives
  `\linespread` in `\f@baselineskip`, so the space keeps its 1.0 value and the 1.0 output is
  unchanged.  Read the block extents from `mutool draw -F trace` rather than from text positions,
  because the glue is invisible to `stext`.
- **A `\newcommand` with a parameter cannot live inside a beamer frame.**  Beamer reads the frame
  body as an argument, so the `#1` is taken as a parameter of its internal `\iterate` and TeX
  stops at `\end{frame}` with `! Illegal parameter number in definition of \iterate.` (three
  times in one poster frame).  Keep `\newsavebox`/`\newcommand` and the style loads in the
  preamble; `[fragile]` neither helps nor is needed.  To set boxes side by side with their
  vertical centres on one baseline, measure each with `\sbox` and raise it by
  `\dimexpr(\dp<box>-\ht<box>)/2\relax`, then scale the row to its column with
  `\resizebox{\linewidth}{!}{…}`; use fixed `\hspace` gaps, because `\hfill` has zero natural
  width inside the `\hbox` that `\resizebox` measures and would collapse.  A `tabular` cell is a
  single line, so `\baselineskip` is **0 pt** inside it: a length computed there (a `\fancyqr`
  height, a graphic's size) comes out zero, and the failure surfaces far away — `\fancyqr` stops
  with `Invalid operation fp_to_decimal(inf)`.  Set such lengths before the table, or in the
  `tikzpicture` node's own group.
- **A CJK character occupies its em box, not its ink.**  When `ascent + descent = units_per_em` the
  box is a one-em square, which is also what a PDF reader selects, so a rule or a highlight that is
  meant to cover a character is `height = 1em` with `depth = descent`, not the height and depth of
  the ink; a symbol placed under the character measures its gap from the bottom of that box, so
  `0pt` leaves the same white below as the side bearings leave beside.  Read `descent` and
  `units_per_em` from the font file once and cache per file name, since the value is what follows
  the font and the size, not a constant; quote the vertical and the horizontal bearings separately,
  because they differ.  A font without OpenType metrics takes a documented fallback of its own.
- **The top-level hook chunk runs last.**  Code without a label -- `\AddToHook { hook } { … }`, or
  `\hook_gput_code:nnn { hook } { … }` while the current file is the module -- lands in the chunk
  named `top-level`, which the kernel executes after every labelled chunk, whatever the order of the
  calls.  Give the code a label and it runs before it, in the order the labels were first declared,
  and two calls under the same label keep their call order.  A command that dumps a hook therefore
  prints a different chunk and a different order as soon as a label is introduced, so a test that
  compares such a dump is rebaselined on purpose rather than assumed inert.

## TikZ figures

A hand-drawn figure is a composition of modules, not one coordinate system in which every part is
placed by hand.

- **A leaf module owns its own frame.**  Draw it in its own `tikzpicture` used as a node's text
  (`\node[inner sep = 0pt] (osc) {\begin{tikzpicture}…\end{tikzpicture}};`), or as a `pic` when it
  is placed at a point and never needs a sibling's anchor.  Inside the module the only coordinates
  are the drawing's own (a Bezier control point, a ball radius, the spacing of two rails), and the
  module is placed by an anchor, never by a position.
- **A panel is a node that sizes itself.**  Its box is measured from the body and drawn on the
  background layer, never `(x1,y1) rectangle (x2,y2)`: a rectangle at two corners does not follow
  its content, so the content then has to be positioned by hand to stay inside and to keep a common
  margin.  A box that wraps a *picture* must not inherit a fixed text box: `text height`/`text depth`/`minimum
  height` set for an equation clipped a spectrum drawn inside the box to a 38 pt-high frame while
  the content needed 76 pt, and only the pixels show it.  Give such a box its own style with the
  tint and the padding, and nothing else.
  `fit` is the short form (`\node[sys panel, fit = (sysbody)] (sys) {};`) while the body's
  position is free, but it centres the box on its body, so two equal boxes around bodies of
  different height sit at different heights.  Panels of different height are the normal case: put
  each body's north edge on one line (`anchor = north west` at `[xshift = \gap] otherbody.north
  east`) and fit each box around its own body, spacing them by at least twice the padding or the two
  boxes touch.  Only when the panels must also share a *height* do you fit the shorter one around one
  point on the taller body's far edge: `\coordinate (base) at (tallbody.south -| shortbody.west);` then
  `fit = (shortbody) (base)` beside `fit = (tallbody)`.  `fit` then gives the equal height and the
  shared top with no measurement, and places the box, so no `anchor`/`at` is needed.  `(A -| B)`
  takes the x of B and the y of A, which is what keeps that point inside the short panel's width.
- **A node inside a module states its anchor.**  A bare `\node … at (x,y)` inherits the anchor of
  the enclosing node's placement, and that reaches into the module's own picture: `below = … of`
  leaves `anchor = north`, `right = … of` leaves `anchor = west`.  Measured on a mode ladder, the
  first label sat 5.08 pt low (one box depth) because its enclosing node had been placed with
  `below = … of`, while the three placed with `right = … of` came out right only because `west` is
  vertically centred.  Write `anchor = center` (or whatever the node needs) on every node inside a
  module, and give a module whose frame must not depend on its text an explicit
  `\useasboundingbox` at its start, so a row of such modules stays aligned whatever the labels say.
- **Compose by reference.**  `\node[right = <len> of A] (B) …`, `\draw (A.east) -- (B.west);`,
  `(A.east |- B.west)`, `($(A.east)!0.5!(B.west)$)`, `above = <len> of {$(A)!0.5!(B)$}`.  Outside a
  module a number survives only as a length (`node distance`, `xshift`, `inner sep`) or as a factor
  in a `calc` coordinate; no placement may depend on another module's size.
- **Panels of equal height are measured, not guessed.**  `\heightof`/`\depthof` do not exist, and
  the math functions `height("node")` and `depth("node")` return the *text* height (measured
  6.94 pt and 1.94 pt for a node 102 pt tall), so take `north` minus `south` with `\pgfextracty`,
  keep the maximum and add twice the panel's `inner sep`: `minimum height` is checked *after*
  `inner sep`, and a raw content height leaves the two boxes unequal.  The equality is then read off
  the render (`mutool draw -F trace` gives the two boxes' extents), not assumed.
- **A nested `tikzpicture` is a fresh picture.**  It does not inherit the outer picture's
  `node distance` or its options, and the nodes inside it are invisible from outside, so the outer
  picture may use only the module node's own anchors.  Give each inner picture the lengths it uses.
- **A key list nested in a style goes on one line.**  `drop shadow = {opacity = 0.13, shadow
  xshift = 2pt, shadow yshift = -3pt}` inside `\tikzset`; the three-line form raised `I do not know
  the key '/tikz/ opacity'` for some styles under TeX Live 2026 (the key is reported with a leading
  space), and pgfkeys then kept the library default `opacity = .5` while the build still finished,
  so the shadow rendered four times heavier than the source asked.  Read the alpha in
  `mutool draw -F trace` when a shadow looks wrong; a clean build is not evidence that the key was
  accepted.
- **Formatting.**  Two spaces per nesting level, not four.  A continuation line takes one space past
  its statement, except a broken bracket list, which aligns under its first option
  (`\node[inner sep = 0pt, outer sep = 0pt,` then `      below = ...]`).  Numbers carry neither a
  leading nor a trailing zero (`.6pt`, `.25`, `.5ex`, `2` for `2.00`), and an expression inside a
  coordinate is written compactly (`{\x*.25}`, `{1-\x}`).  A node that rides a path is
  `node [ ... ]` with a space while a node statement keeps `\node[`; a relative segment is `--++`;
  a decorative curve is `plot[domain = ..., smooth]`.  Align the `=` of sibling option lines
  (`left  = .5ex`, `below = .5ex`), and place a label that belongs to a module's drawing at the call
  site, on the statement that places the module (`{\spectral} node [below left] at (spec.north east)
  {Ohmic};`).  No blank line opens or closes a picture body.  Where the sampling is load-bearing --
  a curve whose turning points are computed, so that a level must end on the wall -- keep an explicit
  `samples` and say why in the comment, because `smooth` fits a fixed 25 points and hides the check.
  A grid of chips takes the widest header's width as the cell width (`\settowidth{\caselen}
  {\sffamily\small anharmonic}`, then `minimum width = \caselen`) with the headers `above = ... of`
  their cells, so the columns are even and the gap is a length one chooses rather than a by-product
  of how long the labels happen to be.  A gap or a padding is a simple multiple -- `1ex`, `1.5ex`,
  `2ex`, `1em`, `1.5em`, `3em` -- never a converted decimal such as `1.1em`; an `inner sep` is
  3 pt (the natural value) or 6 pt, and nothing else; a comment is one phrase per part, with a
  formula where the part is one.  A style that differs from another only by colour is not a second
  style: keep one and write the colour at the call site (`\node[block, draw = sysred] …`), so the
  `\tikzset` block lists each shape once.  A number that two places share is declared once: a
  padding in three styles, the gap that is both a picture's `node distance` and a term of a derived
  length, the title's height in its style and in the spring pitch.  The shared value may be a macro
  in `ex`/`em`, but halve it with `/2`, never `.5\macro` — TeX concatenates the digits, so `.5` and
  `2em` become `.52em`, and the error is a silently misplaced spring.  A length that takes part in
  arithmetic must be a register (`\newlength`), not a macro: `3\gap` with `\def\gap{22pt}` reads as
  `322pt` inside `\dimexpr`, which silently made a full-width strip 27 cm wide where 18 cm was
  asked for, and the log stays clean because nothing overflowed.  A colour is named for what it
  marks, not for its hue -- `sys`, `bath`, `couple`, `well`, with `light`/`dark` for the shades --
  and the RGB value carries the hue.  When a figure must sit beside a matplotlib one, take its `tab:`
  colours by their HTML values (`\definecolor{tabred}{HTML}{d62728}`) rather than approximating the
  hue.  A tint or a shade is written where it is used -- `sys!20!white` for a fill, `sys!60!black`
  for an accent -- instead of a named `syslight`/`sysdark`, since the mix states the relation.
  A *stroke* cannot be given a colour gradient: `left color`/`right color` (and `shading = axis`)
  on a `\draw` silently paint it black, measured.  Cross-fade instead -- the far colour drawn at
  full strength, the near colour drawn again over it with `path fading = east`, opaque at the west
  end and transparent at the east -- so the result is the linear mix of the two (measured within
  2/255 at the midpoint).  A node's *fill* can be shaded directly (`shading = axis, left color =
  ..., right color = ...`), because a node fill is a filled path.
  Mixing with black or white cannot raise saturation, so an accent that is more saturated than its
  base hue (a rail at `#912227` against a base of `#e6696f`) loses its vividness when derived: keep
  such a tone explicit, or accept the measured shift.
  hue.  A node filled with `fill opacity` fades its *label* too, since glyphs are filled paths: add
  `text opacity = 1`, or the chips come out as pale tints while the build stays clean.
- **A node name is not its centre.**  `\node at (c)` takes a border point of `c` in the direction of
  the current point; only `(c.center)` is the centre.  A highlight square placed `at (c00)` landed
  half a cell off its own grid cell, while `at (c00.center)` coincides exactly — and no warning is
  raised, because the node is exactly where TikZ was asked to put it.
- **A schematic's ink comes from the model.**  When the drawn curve is a physical potential, plot
  that function rather than tracing a look-alike, and place everything that encodes a quantity — a
  level, a turning point, a band edge — by evaluating the same closed form, so one parameter at the
  top of the file re-renders the whole figure and a level's ends meet the wall by construction
  rather than by eye.  A *count* follows the same way: the number of levels that fit under a rim is the
  floor of the inverted spectrum, not a typed integer, so raising the depth adds a level on its own.
  A hand-tuned list of heights looks right until the parameter moves; state the
  model's closed form in a comment, and if the model has no closed form, say which approximation the
  drawing uses and how far it is from the exact value.

## expl3 source style

Applies to any `dtx` written in `expl3` under `%<@@=…>`; a project guide points here rather than
repeating it.

- **Private names come from `@@`.**  The `dtx` sets `%<@@=Module>` once, before the first
  implementation line, and writes `\l_@@_…`, `\g_@@_…`, `\c_@@_…`, `\@@_…`; DocStrip
  expands the leading `@@` to `__Module`, and `l3doc` prints the same expansion when an object is
  documented in the same form.  Never write `@@` inside a Lua block or a Lua string: DocStrip
  rewrites it there too, and the Lua side would no longer match the TeX register it looks up.
  A name that Lua must see crosses with `\cs_to_str:N`, not as a literal.
- **Prefer the interface to the primitive.**  `\hbox:n`, `\hbox_to_wd:nn`, `\box_move_up:nn` and
  `\box_move_down:nn`, `\dim_set:Nn \tex_hsize:D`, `\int_use:N \allocationnumber` (not
  `\the\allocationnumber`), and `\c_zero_dim`/`\c_zero_int` for `\z@`.  Where no interface exists,
  use the `\tex_…:D` alias (`\tex_leaders:D`, `\tex_vrule:D`, `\tex_par:D`, `\tex_noindent:D`),
  not the bare primitive.  Where the function has a variant for the arguments at hand, call the
  variant instead of wrapping the general form: `\iow_open:NV \l_@@_iow \l_@@_path_tl`, not
  `\exp_args:NNV \iow_open:Nn \l_@@_iow \l_@@_path_tl`.  A module that patches a LaTeX2e package (a
  `listings` hook, for instance) stays LaTeX2e, and its `\@…`, `\def` and `\newif` are left alone.
- **A cache key carries the resolved value, never the name that produces it.**  A key built
  from a tl holding a colour name, a font name, or a file name keeps the entry the first call
  built when the document redefines that name, and nothing reports the stale hit; a key built
  from what the name resolves to at call time gets its own entry.  Resolve first, then key.
- **Hooks go through `\hook_gput_code:nnn`.**  `\hook_gput_code:nnn { hook } { Package } { code }`,
  labeled with the package name so the chunk is deterministic; `.` resolves to the module only at
  load time, where the current file still is the module.  `\AtBeginDocument` is exactly
  `\hook_gput_code:nnn { begindocument } { … }`; `begindocument` runs after the `aux` is read but
  still during initialization, `begindocument/end` at the start of the body.
- **A math family is built at `\glb@currsize`, never at `\f@size`.**  The three style fonts of a
  family take the size \LaTeX\ has installed the math fonts for, and `\f@size` is not it: `\text`
  runs a `\mathchoice` whose discarded branches set `\f@size` to the script and scriptscript size,
  so a family built from `\f@size` keeps 5pt for the rest of the document and `\check@mathfonts`
  never restores it, because `\f@size` equals `\glb@currsize` again by the time it looks.
- **A font selected for the package's own use must leave `\font@name` where the caller put it.**
  `\selectfont` writes `\font@name` with `\xdef`, so the assignment is global: a resolution that
  selects a face inside a group restores the family and the size but not that macro, which keeps
  naming the face it selected.  A package that reads `\font@name` afterwards captures the wrong
  font — `unicode-math`'s `\setmathfont` asks it which face it selected, probes that face for the
  italic Latin slots, and leaves every variable at the format's mathcode when the probe fails — so
  save the macro before the first selection of a resolution and `\cs_gset_eq:NN` it back after the
  last one, in every place that selects a font for its own use.
- **Alignment.**  One space between arguments.  A multi-line argument list opens with its brace on
  its own line, one entry per line, padded *inside* the group so the closing braces line up:
  `{ CJK         }`, not `{ CJK }        `.  A run of two or more similar lines aligns the column
  that repeats: the function for a `\tl_new:N`/`\tl_set:Nn` pair, the variable for a `\dim_set:Nn`
  run, and the key, the property and the `=` in `\keys_define:nn`.  In a key block the property
  column is shared by the whole block while the keys are aligned per option family.  A key long
  enough to push its dot one column right of that column gives up the space before the dot
  (`CJLineBreak / normal.code:n`) while such lines stay below a tenth of the block's dot-bearing
  lines; from a tenth on, every line keeps its space and the column moves one column right for the
  whole block.  Length never unaligns a line: a line longer than 80 columns is broken after its
  `=` instead.
- **What else takes a column.**  A run of two or more lines with the same shape shares one column
  each: the `=`, `==`, `+` of Lua assignments and table literals (two-line runs count), the opening
  brace of a run of the same command, the argument column of parallel commands in a demo
  (`\CJKunderdot {…}` padded to `\CJKunderwave[symbol = …]{…}`), and the closing brace of sibling
  groups, so `{ NVV  }` lines up with `{ NVNF }` and a one-character-shorter group gains a space
  before its `}`.  The widening is deliberate: it is the similarity that the reader is meant to see.
  A value aligns token by token, not only at the `=`: `M.attr_font = M.attr_font or nil` pads after
  the first token so that `or` shares a column with its neighbours.  A leading double quote occupies
  one column, so the content inside it lines up with the bare value of the next line
  (`= \int_use:N …` next to `= "\cs_to_str:N …`), and the closing quote, the trailing comma or
  semicolon are not columns and are left where they fall.
  A script that parses the source has to accept the padding these rules allow: match `, *0x` and
  an optional space before a property dot, never the exact column that a line happens to have.
- **`=` takes spaces in a key list.**  `\DocumentMetadata{tagging = on, pdfversion = 1.7}` in the
  driver and `\texttt{depth = 0.2em}` in prose, not `tagging=on`.  The same holds in both
  languages of a bilingual manual, in the code of a `codemo`, and in a warning written from Lua:
  it is what the reader is meant to copy.
- **A repeated statement becomes one map.**  When two or more consecutive statements differ only in a
  name, write the name list once and the statement once: a `\clist_map_inline:nn` around
  `\exp_args:Nc \newattribute { g_@@_#1_attr }`, or the same shape with `:c` variants
  (`\tl_clear:c`, `\dim_new:c`, `\exp_args:Nc \bool_set_false:N`).  To read a variable whose name
  was built as a string, `\exp_args:Nv <fn> { <name> }` is the value of that variable, while
  `\exp_args:Nc` would pass the name itself.  A statement left over that applies to a subset of the
  list follows the list's order, so the reader can see which names are missing.
  Inside a macro body the map's parameter is `##1`, not `#1`: `#1` silently becomes the enclosing
  macro's argument, which compiles and does the wrong thing, and only the manual build notices the
  variant without parameters at all.
  Two cases are not a map: a **declaration block** whose order groups related variables by purpose
  (mapping it by type fragments that grouping), and a **data table** (`CJK_RANGES`, a punctuation
  map), where the repetition *is* the data.
- **A repeated identical call collapses into one comma list.**  `\RequirePackage { a, b, c }` rather
  than one call per line, and `\clist_map_inline:nn { a, b, c }` on one line while it fits; a list
  too long for one line splits into aligned columns rather than one item per line.
- **Two short branches share one line.**  A conditional that is not empty on either side and fits in
  79 columns stays on one line (`{ \phantom {#1} } { #1 }`); only a branch that is itself a block
  keeps its own line.  An empty argument beside a filled sibling is padded to the sibling's width,
  `{  }` under `{ #4 }`, so the pair still reads as a pair.
- **A message separates its words with `~` and a space on either side**, as in
  `Unknown ~ option ~ #1 ~ is ~ being ~ ignored.`: `~` is the space, and the padding keeps the words
  apart in the source.  Two messages of the same shape align those `~` in columns; unrelated
  messages are spaced but never forced onto a common grid.
- **A Lua argument list keeps the comma with the token before it** when the call fits on one line
  (`f ( x, 0 )`), and leaves the comma at the end of the line with a space before it when the list
  breaks (`( \int_use:N \l_x_int ,`).
- **An empty branch is not written.**  A conditional whose true or false branch is empty uses the
  shorter variant: `\bool_lazy_or:nnTF … { } { … }` becomes `\bool_lazy_or:nnF … { … }`, and a
  `\prop_get:NVNTF` with an empty branch becomes `\prop_get:NVNT` or `\prop_get:NVNF`.  The
  existence of the `TF` form guarantees the `T` and the `F` form, and a `\str_case:nn` family call
  has no fallback argument at all, so a trailing `{ }` there is dead code.
- **A long argument breaks after its first token.**  When the content of a braced argument does not
  fit on the command's line, start it on the next line at the content indent and close the group in
  that same column, so the braces pair vertically; a leading token such as `\bfseries` stays with
  the opening brace, and a nested argument follows the same indent.
- **A brace group is a sibling, not a level.**  In a `\str_case` list the body group of a branch
  starts in the column of its `{ key }`, and only the body's own lines move in.  When the list ends
  with a long closing brace and the fallback is short, the fallback moves up onto that line
  (`} { \msg_warning:nnn … }`); a fallback that is itself a multi-line block keeps its own line.
  A `\str_case:nn` (or `:Vn`, `:en`) takes two arguments and has no fallback, so an empty group
  after it is dead code: remove it rather than align it.
- **`\keys{a, b, c}`** lists the keys of one family in a single call; `\keys{a}, \keys{b}` is only
  for keys that are separated by a gloss or belong to different families.
- **Literal braces in prose use `"…"`.**  `l3doc` makes `"` a short verb for the body, so
  `\cs{usepackage}\oarg{options}"{LuaCJK}"` prints the braces; `|…|` stays the default span, and it
  cannot show braces without escaping them.
- **`\cs:w`/`\cs_end:` are for expl3.**  In code under `\ExplSyntaxOn` they replace
  `\csname`/`\endcsname`.  A token written to a file is read with the catcodes of the reader:
  `\keys_set:nn { ctex / option } { engine = luacjk }` appended to `ctexopts.cfg` works because
  `ctex` inputs that file itself, with `\ctex_file_input:n { ctexopts.cfg }` in its own
  `\ProvidesExplPackage` régime, so `\ExplSyntaxOn` is on when the line is read; a plain LaTeX
  document reading the same line would take `\cs` as an undefined command and `_` as a subscript.
- **The catcode of `@` is inherited, not set by `\ExplSyntaxOn`.**  `\ExplSyntaxOn` turns `_`, `:`
  and the rest of the expl3 régime into letters and leaves `@` exactly as it found it.  A package
  or class file is input under `\makeatletter`, so `@` is 11 in it and `\f@size`, `\p@` and `\@…`
  keep working after its `\ProvidesExplPackage` or `\ProvidesExplFile` — the engine files of a
  backend are of this kind, because the package that inputs them is.  A document body has `@` at
  12, so the same line is wrong there.  Before rewriting an `@` name as `\csname …\endcsname` or
  `\use:c { … }`, establish the régime of the file the line lives in; the fact that a probe in a
  document body reports 12 says nothing about a package file.
- **Slashes carry spaces.**  `shipout / before`, `cmd / selectfont / after`, `LuaCJK / math`: the
  space is catcode 9 under `\ExplSyntaxOn`, so the stored name is `shipout/before` while the source
  reads as words.  Outside expl3, in a LaTeX2e file or a test, the name is written without spaces.
  A `\keys_define:nn` block is the one place where the space before the property dot is
  subordinate to the column (see Alignment).
- **One `\GetIdInfo`.**  Every file derived from one `dtx` takes its information from a single block
  in a `%<*a|b|c>` guard: `\NeedsTeXFormat`, `\RequirePackage { expl3 }`, the `$Id$` line, then one
  description line per file and its own `\ProvidesExplPackage` or `\ProvidesExplFile`.  A LaTeX2e
  module keeps `\ProvidesPackage` and repeats the date, version and description in its optional
  argument.  `l3build tag` rewrites the single `$Id$`, so a second copy silently goes stale.
- **A class freezes the values `\GetIdInfo` gives it.**  The `\ExplFile*` variables are global, so
  the next package overwrites them — xeCJK turned a class's own `\risversion` into `7023032e` /
  `2026/08/21`.  Copy version and date into the class's own constants immediately after
  `\ProvidesExplClass`, before anything loads.  Write the `$Id$` version without a leading `v`,
  because LaTeX prints one itself (`vv1.0` otherwise), and remember that `\GetIdInfo` stops after
  the date: the owner field is only read by the line itself, so a copyright is that field plus the
  file's header comment, never a macro that re-parses the line.
- **An error path is tested by entering it.**  `\msg_fatal:nnV` carries module and message as the
  two `n` arguments, so one message argument is `nnV`; `\msg_fatal:nV` does not exist and the
  mistake stayed invisible for the whole life of the class because the branch only runs on an engine
  the document is never built with.  Build the sample once with `pdflatex` (or otherwise with the
  engine the branch rejects) and read the log.
- **No compatibility packages.**  A format floor of 2020-10 or later puts `\NewDocumentCommand` and
  its siblings in the kernel (`xparse`), and 2022-06 puts `\ProcessKeyOptions` there (`l3keys2e`);
  load neither.
- **Lua goes through the public bridge.** `\lua_now:n`/`\lua_now:e` runs a chunk,
  `\lua_escape:n`/`\lua_escape:e` escapes a value for it, and `\lua_load_module:n` runs
  `require`. Never reach for `\directlua`, never hand-build a quoted `"…"` around a value that
  comes from TeX, and never find and load a file with `kpse.findfile` plus `dofile`: the first
  skips the escaping, and the second ignores `LUAINPUTS`, so it works locally and fails in a
  documentation build. A large body belongs in a `.lua` module named by
  `\lua_load_module:n { Module }`; a long `\lua_now:e` argument is unreadable and is re-parsed at
  every call.
- **A value comes back only by printing.**  `\lua_now:n`/`e` runs a chunk and discards whatever it
  returns, so a function that is meant to feed TeX ends in `tex.print(...)` and the caller writes
  `\lua_now:e { tex.print(f(...)) }`, never `\lua_now:e { return f(...) }`; the second form expands
  to nothing and the mistake shows up as a zero value or an empty argument, far from its cause.
  A number that goes *into* Lua crosses as a TeX token list in parentheses, which keeps it a
  number and needs no parsing: `( \the \tex_attribute:D \c_@@_…_int )`.
- **A TeX attribute obeys grouping.**  `\attribute<n> = <value>` is an assignment like any other,
  so an attribute assigned inside a group is taken back when the group ends, while the nodes that
  were already created keep the value they were given.  That is what makes an attribute the right
  carrier for a per-character setting that must not leak out of its group, and it means the value
  has to be computed inside the group that establishes the state it depends on — the font, and so
  the `em` — and assigned after `\group_end:`, crossing the boundary in a variable declared
  `\g_`.  Carry the number itself rather than a key into a Lua table: the value is read when the
  list is shaped, long after the table's entry would have been overwritten by the next selection.
- **A drawing is a box with a stroke around the path.** `l3draw` sizes its box by the bounding box
  of the stroked path, one stroke width wider than the path, and it shifts the drawing so that the
  bottom of that box sits on the baseline, which lifts a path that goes below the baseline. To tile
  a pattern with `\leaders`, give the box exactly one period (`\hbox to <period>`) and absorb the
  excess with `\hss` on both sides, and set the scratch box's height and depth to zero after
  building it, so that a decoration never changes the leading of the line it sits on.
- **A class's fonts come from TeX Live packages, never from the system.**  Two shapes are
  acceptable and both must build on a cloud TeX Live: a **Type1 package** under pdfTeX
  (`newtxtext`+`newtxmath`, `[sfdefault]{FiraSans}`, `tgheros`) or an OTF family set by file name
  under the Unicode engines.  A system font, or a family from the `adobe/` tree, typesets on the
  author's machine and fails elsewhere: this template's first default lived in
  `fonts/opentype/adobe/sourcesans/`, was renamed between TeX Live years (`SourceSansPro-*` in
  older ones), and could not be resolved on Overleaf at all.  Set file-based families with
  `\IfFontExistsTF` and a decade-old fallback (TeX Gyre), so a missing file costs one warning
  instead of the build; the same argument covers `\includegraphics` assets and the wordmark.
- **pdfTeX plus T1 loses the characters inputenc does not map.**  `U+2212` (minus) has no entry in
  the utf8 table, so a document carrying `Am−1` compiles but loses or rejects the sign; map it with
  `\sys_if_engine_pdftex:T { \DeclareUnicodeCharacter { 2212 } { \textminus } }`, guarded because
  `inputenc` and that macro exist only under pdfTeX.  Enumerate the source's non-ASCII characters
  before declaring a document engine-portable.
- **A message with two parameters is `\msg_warning:nnnn`.**  The class is `nnn` for one argument,
  so `\msg_warning:nnn { mod } { name } { a } { b }` over-supplies an argument while the message
  body's `#2` stays undefined, and the failure surfaces far away (a "Missing \begin{document}"
  after the front matter, here).  Count the parameters in the declared body and match the class.
- **`\leaders` repeats its box and drops the remainder.**  Only whole copies fit, so the last
  fraction of the span stays empty: at 10.9095pt a one-point leader leaves 0.91pt blank at the end
  of a highlight whose left edge is exact.  A leader that is a bare rule stretches and fills the
  span instead, so a span covered by one solid rule is emitted as a single rule node of the segment
  width, with the height and depth shifted by the leader box's own translation; only a leader that
  carries a pattern keeps the leaders.
- **Furniture on the first page belongs to `eso-pic`, not to `shipout/background`.**  In the kernel
  hook the picture's origin sits one inch below the top-left corner and its `y` axis runs upward
  from there, which a probe reads as an offset by a whole page: a `\put` that looks right renders
  off the paper, and its text disappears while its rules survive.  `\AddToShipoutPictureBG*{…}`
  has the documented origin at the paper's lower left and covers the current page only.  Shorten
  that page's columns by advancing `\@colht`, `\@colroom` and `\vsize` together — a negative
  `\enlargethispage` left the columns at full height — and check the last baseline against the
  furniture: a shrink small enough to leave room for one more line lets the page builder overfill
  the column rather than break it.
- **A flat panel with 45-degree corner features is redrawn, not stretched.**  When a supplied
  bitmap turns out to be one flat colour plus a white band across each of two corners (a pale
  abstract panel), `\includegraphics[width=…, height=…]` sets different x and y scales, and the
  bands render at `atan(scale_y / scale_x)` — 32.6 degrees instead of 45 on a box three quarters
  the height of the artwork.  Read the feature off the bitmap before redrawing it, and read the whole run, not
  the tail of it: a white band 15.6 px wide (3.7 bp at the artwork's own scale) with 246 grey
  *outside* it is a fold line, not a cut-out, so filling a hexagon throws away
  the flap that belongs in the corner.  Build the panel as a `tcolorbox`
  (`enhanced, frame hidden, opacityback = 0, boxrule = 0pt, sharp corners, boxsep = 0pt`) whose
  `underlay` fills the artwork's inset rectangle in its own colour and strokes the two white bands,
  each from `([yshift=-c]frame.north west)` to `([xshift=c]frame.north west)` and the mirror at the
  south east: both endpoints move by `c`, so the band is exactly 45 degrees at any box height, and
  `c`, the band width and the inset are the only free parameters, all measured on the artwork.

## l3doc source style

- `\begin{macrocode}` and `\end{macrocode}` are written with `%` and **exactly four spaces**.
  `l3doc` reads the body between those two lines with a scan quark, so any other indentation
  leaves the following `\begin{macro}` inside the verbatim region, where it is printed in the
  manual instead of being executed.
- Every other documentation line uses `%` and **one space**, with no nesting indentation of its
  own: `\begin{macro}`, `\begin{variable}`, their `\end{...}`, the description text, and ordinary
  prose all start in the same column, however deeply the object is nested.  The single exception is
  a **multi-line argument list**, which is a brace group and keeps the group's indent: `%   {` two
  spaces in, one entry per line at `%     `, `%   }` to close, then the description back at `% `.
- Mark internal objects with `[int]` (`\begin{macro}[int]{...}`, `\begin{variable}[int]{...}`);
  `[internal]` is accepted but the short form is the house style.  A `variable` whose name is a
  Lua identifier (dots and underscores) *needs* `[int]`: without it `l3doc` emits a reference to
  a label it never defines.
- Keep one blank `%` line between two consecutive entries.
- **A `\changes` date is when the change was made, never the release date.**  In a package whose
  changelog is generated from the `\changes` entries, each entry carries the date of the change
  itself — the pull request's date, or the commit's author date when there is none
  (`git log -1 --format=%ad --date=short`) — so the entries of one version differ and each one
  records when it happened.  The release date lives in the build configuration (`date` in
  `build.lua`), is chosen at release time, and must be no earlier than the latest entry of the
  version being shipped.  A release edits that one field and nothing else in the sources: re-dating
  the entries to the release day destroys the only record of when each change was made, and it is a
  history rewrite, so the check that guards it belongs in the repository (require the release date
  to be no earlier than every entry of the newest version).  Where a flattening has already
  happened, the true date is recoverable: `git log --reverse -S '<the entry text>' -- <source>`
  names the commit that first wrote it, and the repair belongs *in those commits*, not in a new
  one that changes the dates again.
- **In an `environment` entry the prose comes first and `syntax` closes it.**  `\begin{environment}`
  already opens a paragraph, so a `syntax` block placed directly after it renders with an empty
  line above; the entry reads description, then the block, then `\end{environment}`.  A
  `function` entry is the opposite: its `syntax` block follows the name immediately, before the
  description.
- Wrap every function and variable in its own `macro` or `variable`, and nest a helper inside the
  object that calls it: a `\foo` that calls `\@@_foo:` is documented with the inner `macro` inside
  the outer one, so the printed structure mirrors the call graph. Several names that share one
  explanation go to one environment as a comma list (`\begin{macro}{\a, \b}`); a Lua function is
  named by its Lua name (`\begin{macro}{Module.pass}`), while a table or a constant is a
  `variable`. A missing `\end{macro}` swallows the rest of the run and the build dies far from the
  cause, so count the openings and the closings when that happens.
- Name an engine with the `hologo` macros: `\LuaTeX`, `\LuaLaTeX`, `\XeTeX`, `\pdfTeX`. `l3doc`
  provides `\LuaTeX` and `\XeTeX` but not `\LuaLaTeX` or `\XeLaTeX`, so a manual that needs them
  adds `\providecommand*\LuaLaTeX{\hologo{LuaLaTeX}}` and its sibling in the driver.
- **A space after a control word is `\ `, not `{}`.**  `\LaTeX\ tagged-PDF`, `\LaTeXe\ allocates`;
  the empty group means *no* space, and is right only where the next character must attach
  (`\TeX{}book`).
- **"LuaLaTeX" names the format, not the engine.**  It is the LuaTeX engine plus the LaTeX2e
  format, and the two are checked separately: `\NeedsTeXFormat` speaks about the format, while
  `\sys_if_engine_luatex:F` guards the engine and raises "requires LuaTeX".  A package's stated
  requirement therefore says "requires the LuaTeX engine" when the engine is what the code tests,
  and the format's name stays in the instruction that shows how a user runs the file.
- **`\pkg{}` is for a package.**  A format is the logo, `\LaTeX` or `\LaTeXe`: `\pkg` is `\textsf`
  in `l3doc` and files its argument in the index of packages, so `\pkg{LaTeX}` is both the wrong
  face and the wrong index entry.
- **`\tn{}` prints a leading backslash.**  `\tn{name}` is `\name`, and an empty argument leaves a
  lone `\`; a literal pair of backslashes is a code span, `|\\|`, because `\tn{\\}` runs the break
  inside the typewriter group instead of printing it.
- **A stated kernel limit is read out of the kernel.**  Before repeating a number in the prose,
  check it in the kernel source: `\e@mathgroup@top` is 16 in `latex.ltx` only for an engine
  without `\Umathcode`, and 256 under LuaTeX.
- A section does not open with a lone subsection: when a section has a single subdivision, drop
  the subheading and let the section carry the content.
- The user part is grouped by theme, not by command: a section holds two to five subsections and
  covers one area of behavior, rather than a section per macro.  A manual has no `subsubsection`;
  a division that fine belongs in the prose of its subsection.  The implementation part keeps the
  same terminology and a comparable order, but it is organized by code layer rather than mirroring
  the user sections one for one.
- Narration goes between `\end{macrocode}` and the next `\begin{macrocode}`, never into comments
  inside the code: a comment in the verbatim body is printed as part of the listing.
- A name that is fixed is written as a brace group, not as a metavariable: `\tn{begin}\{document\}`,
  not `\tn{begin}\marg{document}`, which prints `{⟨document⟩}`.  Neither `\marg*` nor `\oarg*`
  exists in the current `l3doc`, so the star is not a way out.
- That brace-group form belongs to a `syntax` block, which is set in typewriter.  In running prose a
  whole code line is one code span: `|\begin{document}|`, not `\tn{begin}\{document\}`, where the
  braces and the name come out in the text font while only the command is in the coding font.
- `\file{...}` takes plain text only; a control sequence inside it is typeset literally.  Write
  `\file{luacjk-}\meta{name}\file{.cfg}`, and keep each piece in its own `\file`.
- In a `quote` environment every line except the last ends with `\\`; without it the lines run
  together into one paragraph.
- The manual describes the package, not the repository: no test files, CI, build commands, or
  script names in the documentation part, and the reasoning behind an interface belongs in the
  implementation section rather than beside the instruction for the user.
- A command without arguments needs no `syntax` block, but a command with a visible effect wants a
  demo; the demos are `codemo` pairs of code and result, one per effect or per option group.
- In a demo, parallel commands align their arguments in one column (`\CJKunderline   {…}` under
  `\CJKunderdblline{…}`), a command is not split from the text it affects, and font options come
  before the font name (`\setCJKmainfont[Kana = Kai]{Song}`), broken between the two arguments:
  the option list closes the first line and the font braces open the next, which for a family
  command means `\setCJKfamilyfont{fam}[options]` then `{font}`.
- A length in code drops the leading zero, `\dim_set:Nn \l_x_dim { .3em }` and
  `[Baseline = .3em]`, while the prose keeps it, `\texttt{0.3em}`; the stretch and shrink of a glue
  spec stay as they are, because `.3333em plus` is harder to read than `0.3333em plus`.
- A line-ending `%` in a demo stays only where the space it removes would show in the result: after
  `\LuaCJKsetup{…}` when the next line begins the typeset text, gone after a `\quad` whose trailing
  space is wanted.
- Aligning the continuation of a `syntax` line uses `\` plus spaces, never `\phantom`.
- In LaTeX and Markdown prose, start a sentence on a new source line and break a long sentence at
  a comma, semicolon, or colon rather than mid-phrase.  A paragraph keeps its line count and its
  width; only the break points move, which makes the diff readable without changing the output.
  Code, `syntax` and `quote` blocks, tables, and braced variable-name lists keep their layout.
- Prose uses one space after a sentence-ending full stop, question mark, or exclamation mark, and
  no trailing space at the end of a line: `\TeX` collapses runs of spaces, and the line-breaking
  algorithm decides where a line ends, so neither serves as a typographic control.  Alignment
  padding inside code, `syntax` blocks, docstrip tables, and license boxes is the exception.
- An option name in running text is `\keys{name}`, not `\texttt{name}`, even outside a
  `keyval` environment.  Inside one it appends `=` (docext's item format), so a reference to
  another key in a `keyval` description stays `\texttt`.
- A control sequence in running text is `\cs{name}`.  `\texttt{\textbackslash name}` typesets the
  backslash as a character rather than the name of the command, and it breaks the kerning and the
  index entry that `\cs` provides.
- An option list is a `keyval` environment, never a `function`: a key is not a control sequence,
  and `function` also files the entry in the index of commands. Write each item as
  `\item[\keys{name}]\val{…}`, and give the metavariable with the docext helper that shows the
  default: `\val{\TTF}` for a switch that starts on, `\val{\TFF}` for one that starts off, and
  `\val{\TF}` when the initial value is stated in the text instead. A glue, a style name, or a
  dimension is written plainly (`\val{glue}`). `function` stays for real control sequences.
- A manual whose `codemo` demos execute is typeset by the engine the package targets, with the
  demos running in the same pass; a demo that only shows code does not need that engine.
- **A demo that runs inside the manual is grouped in the source only.**  A font command registers a
  family document-wide and a global key is global by design, so both survive the closing
  `\endgroup`, and the headings after the demo lose the face they had or gain a synthetic one.
  Keep the manual's own setup in one driver command, call it in the preamble, and re-run it from the
  environment's `after` hook, which fires after the demo's result is typeset and before the source
  closes the group.  Clear a key that acts when a family is registered **before** the fonts are set
  again, or the restored family bakes in the fake face that the demo asked for.
- A heading's text also enters a PDF bookmark, which is a plain string: a skip such as `\quad` in
  `\contentsname` or in a section title makes hyperref warn `Token not allowed in a PDF string` and
  drops the token.  Give the printed and the string form separately,
  `\texorpdfstring{目录\quad Contents}{目录 Contents}`.
- Never redirect the terminal output of a TeX run to `\jobname.out`: hyperref reads that file as
  its bookmarks, so the build fails on its own log with errors that point nowhere near the cause.

### Manuals and DocStrip

A `dtx` is both the source and the manual. What only the generated files need stays out of the
documentation, and what only the manual needs stays out of the derived files.

**The local loop is one test; the full build is CI's.**  After a change, the local loop of an
`l3build` project is `l3build unpack` and `l3build check <name>`, plus `l3build save <name>` when a
`.tlg` baseline is meant to move, and it takes seconds to a minute.  `l3build check` over the whole
suite, `l3build doc`, `l3build ctan`, `scripts/ctex-subset.sh` and `l3build upload --dry-run`
belong to CI, which runs them on the same commit on every push: repeating them locally costs
minutes and decides nothing the pushed commit would not decide anyway.  The gates that fail in
about a second stay local — the guide check, `l3build changelog` with its `git diff --exit-code`,
and the char-class and bilingual scripts — because there the wait is not the cost, while CI's
failure arrives only after a commit that could have been right.  Two local full runs remain, each
for a reason: the whole suite before a push that touches the node pipeline, `build.lua`, or more
than one baseline, since one test cannot see a baseline broken elsewhere; and the release assets,
where `l3build ctan` runs once because no other step produces the archives and the manual PDF.  A
manual is built on demand, when the appearance of a demo is the thing under test.  The report then
separates what was measured here from what CI covers, instead of claiming a check nobody ran, and a
doc failure is read from the log artifact CI kept (`gh run download`, see `ci-artifacts`), not
reproduced locally unless the cause is still unclear.

Prove a documentation-only change inert instead of arguing it: unpack the previous commit in a
worktree, `cmp` `build/unpacked/*` against the current build, and compare the text of the two PDFs
(`mutool draw -F txt`).  Both being identical is the evidence that only prose moved.

A manual written in two languages is an obligation, not an intention: state in the repository's
guide that the two parts agree in the environment nesting, in the documented objects and their
arguments, in the section levels, in the list items and in the multiset of interface references,
while the prose and the titles are translated, and name there the check the build runs, if the
repository chooses to have one.  No global checker is imposed; what is global is the obligation to
say where the rule lives.  Two parts that restart the section counter repeat every section
destination and every label l3doc builds from an object name, so a language tag joins the anchor and
the label, and `multiply defined` with `duplicate destination` in the log is then a failure rather
than a warning.

- **A script that reads a source normalises the line ending.**  `.gitattributes` is `* text=auto`, so
  a Windows checkout holds `\r\n`; a comparison that flattens or splits on `\n` must strip `\r`
  first, or a sentence in a CRLF file never matches and the check fails on formatting alone.

- **The driver lives in the `dtx`.** A `%<*driver>` block holds the `\documentclass` and
  `\DocInput{\jobname.dtx}`; a separate driver file is one more thing to keep in step. `l3build`
  then typesets the `dtx` itself (`typesetfiles = {"Name.dtx"}`). Prefer
  `typesetexe = "latexmk -pdflua"` with `typesetruns = 1` to repeated `lualatex` runs: `latexmk`
  knows when a rerun or an index run is still needed. Because `l3build` otherwise appends
  `\input <file>` to the command, and `latexmk` reads that as a file name, this needs a `tex()`
  override that passes the file and the `l3doc` index style. A package that loads Lua through
  `\lua_load_module:n` also needs `LUAINPUTS` in that environment, pointing at the unpacked tree;
  without it `require` sees only the system tree and the doc build fails on a module it just
  generated.
- **The changelog is generated from `\changes`.**  Each user-visible change is a
  `% \changes{v<version>}{<yyyy/mm/dd>}{…}` line next to the object it changes, inside that
  object's `macro`, `environment`, or `variable`, so `\PrintChanges` files it under the object and
  prints the page it points at; work on the manual, the tests, or the repository gets no entry at
  all, and the block right after the driver's `% \fi`, filed as `General`, holds a package-level
  feature that has no single documented object.  An entry in the release that ships a feature
  states the feature in the present tense, and only a later release says that something now
  behaves differently; a history that says "now" in the first release is a development log, not a
  changelog.  **The unit is the shipped feature, not the commit**: a feature built over several
  commits carries one entry that describes what it does when it ships, and a later commit that
  extends it edits that entry rather than adding a second, so a release reads one line per feature
  and the order in which it was built stays in `git log`.  The version and the date stay on the
  first line, only the text wraps.  Commands are `\cs{…}`, keys `\opt{…}`, packages
  `\pkg{…}`, files `\file{…}`, environments `\env{…}`, other literals `\texttt{…}`, and a
  bracketed option list is `\cs{cmd}|[key = …]|` so that it stays one code span; a line inside
  `macrocode` would be copied into the derived file.  `CHANGELOG.md` is then generated from these
  entries, and the generator decides the markup: ctex-kit's `scripts/extract-changes.py` reads
  `\cs`/`\tn`, `\pkg`/`\cls`/`\file`/`\env`, `\opt`, `\texttt`, `|…|` and `\textbf` and drops
  every other command, so with it `\keys` and `\oarg` come out as stray braces (write `\opt`, and
  alias it in the driver for the printed history); a port may read `\keys`, `\oarg` and `\marg`
  directly.  The gate regenerates the file and fails on any byte difference, as ctex-kit's
  `check-changelog.yml` does.  `docext` ships the shared Lua extractor as a runtime file,
  `tex/luatex/docext/docext-extract-changes.lua`; load it with
  `dofile(kpse.find_file("docext-extract-changes.lua", "lua"))` once docext is in TeX Live, or fetch
  docext's tracked `scripts/docext-extract-changes.lua` until then.  A `build.lua` calls
  `M.write{ files = …, target = …, output = … }` (or `M.changelog{…}`): the output path is a table
  field, not `-o`, and `M.main` is only the compatibility command line.  A byte comparison
  against the source repository's own changelogs is the acceptance test; a scheduled job is the
  only way a change there is noticed.
- **`\PrintChanges` reads a `.gls` that l3build will not build.**  `doc.sty` inputs
  `\jobname.gls`, which `makeindex -s gglo.ist` produces from `\jobname.glo`; `l3build` runs that
  step only inside its `for i = 2, typesetruns` loop, so a `latexmk`-driven build with
  `typesetruns = 1` prints no change history and reports no error.  Register the dependency in the
  `tex()` override's `-e` payload (`add_cus_dep(q/glo/,q/gls/,0,q/…/)` plus a sub that runs
  `makeindex -s gglo.ist`), single-quoted on Unix: a double-quoted payload loses its `$_` names to
  the shell, and `latexmk` silently ignores invalid `-e` code.  The new part enters the table of
  contents, which shifts every page reference in the manual by one, and the `\cs{}` names in the
  entries appear in the index at the change-history pages.
- **`latexmk` counts a LuaTeX destination warning as a broken reference.**  With `tagging=on`,
  `latex-lab-testphase-l3doc` gives every function name table a `HD.<n>` destination that nothing
  links to, so LuaTeX warns `warning (pdf backend): unreferenced destination with name 'HD.n'`, and
  `latexmk` matches that line in its own log parser and ends with
  `Latex failed to resolve 4 reference(s)` — on one platform only, and after a different number of
  passes.  A CI doc step therefore judges `build/doc/<name>.log` — a non-empty PDF, and no `^!`, no
  `Reference … undefined`, no `Missing character`, no `multiply defined`, no `duplicate destination`
  — and downgrades a nonzero `l3build doc` to a warning instead of failing on the exit code, since
  the log is the standard the manual is held to.
- **Metadata stays outside the documentation.** `\GetIdInfo` and the `\Provides…` lines sit in the
  hidden part of the file, inside an `internal`-guarded `\iffalse`/`\fi` pair, not in a
  `macrocode` block: everything in `macrocode` is typeset, so the manual would print the metadata
  and the branch markers with it.
- **One guard pair per region.** Open `%<*tag>` once at the start of a region and close it once at
  the end. A pair around every `macro` leaves the marker lines in the manual, because the
  documentation between them is stripped as guarded material rather than as prose.
- **Share one metadata block.** Several files derived from one `dtx` take `\NeedsTeXFormat`, the
  `expl3` requirement, the one `$Id$` line and the `\Provides…` lines from a single `%<*a|b|c>`
  guard. Do not use the complement of a guard that other outputs also match: `%<*!driver>` is true
  for every non-driver output, so it leaks into the `.lua` files as well.
- **The `$Id$` line must be matchable.** `update_tag` rewrites the single `\GetIdInfo` line, so its
  pattern may not assume a guard prefix on that line; a pattern such as `%<[a-z]+>\GetIdInfo`
  silently matches nothing once the metadata shares a block.
- **A line is copied or dropped, not interpreted.**  DocStrip drops a line that starts with `%`
  and copies every other line verbatim, a blank one included.  A stray blank line in a guarded
  region therefore appears in every generated file; when a generated file gains a line nobody
  wrote, look for a bare newline in the `dtx`.
- **A non-TeX preamble sets `\MetaPrefix` twice.**  `\declarepreamble` prefixes each line with
  `\MetaPrefix` and bakes it in at declaration, so a Lua or Python preamble needs
  `\def\MetaPrefix{--}` (or `#`) while the macro is declared, and the block is declared a second
  time rather than shared with the TeX one.  The reference lines at the top of the generated file
  are expanded when the file is *opened*, not at declaration, so `\MetaPrefix` has to hold the
  same value again around the `\generate` that writes it.  Restore the TeX default afterwards, and
  keep the two copies of a file list in step.
- **The README is generated too.** Keep it in a `%<*readme>` block, extract it with
  `\nopreamble\nopostamble` into `README.md`, and copy it back to the repository root from
  `docinit_hook`: the root copy is what the forge shows, and a second hand-maintained copy drifts.
  The hook also drops trailing whitespace and closes the file with one newline, because DocStrip
  copies a `%`-stripped line verbatim, blank line included.
- **One README skeleton serves every package.**  Badges, then the title underlined with `=`, the
  introduction, `Overview` underlined with `-`, `Issues`, `Build status`, and `Copyright and
  License`.  The last three are the same text in every package but for its name and its links, so
  they are carried over rather than rewritten; the introduction states what the package provides as
  a short list, and anything that would open a fourth top-level subject belongs in the manual
  instead.  Headings are setext rather than `#`; a code sample is a four-space indented block rather
  than a fence; and the Actions badge names the workflow file, `.github/workflows/<file>.yaml` with
  `?branch=main`, because a badge built from the workflow's display name breaks when the name does.
- **The front matter is part of the manual's style.** A package manual carries an author with a
  `\mail` helper defined in the driver (`\newcommand \mail[1] {\href{mailto:#1}{\ttfamily #1}}`),
  the address in the `\thanks` of `\author`, and a `\thanks` on `\title` with the CTAN and the forge
  URL as `\url`, so both wrap (load `xurl`).  `\hypersetup` sets `pdfauthor`, `pdfstartview`, and
  `unicode`; `\date` prints `Released \DocFileDate \quad \texttt{\DocFileVersion}`.  The README
  opens with badges in this order: CTAN version, GitHub release, last commit, Actions status,
  stargazers.  Neither document states the project's stage ("early development", "first release"):
  both describe what the package does.
- **Every installed file is declared three times.** A generated file that the package installs
  appears in `installfiles` (CI installs from it and `l3build check` copies each entry into the test
  directory), in `tdslocations` (the TDS zip and `l3build install`), and in the guide's list of
  generated files.  A file generated but absent from `installfiles` reaches no test, and a
  `tdslocations` entry without a matching `installfiles` entry is silently left out of the zip.
  `module` and the TDS directory need not agree in case — a CTAN name may be mixed case while the
  tree is lowercase — and `l3build` builds its default directory from `module`, so a file that is
  installed but absent from `tdslocations` lands in a second, differently-cased directory rather
  than disappearing; write the directory once in a local variable and concatenate.  Derive it
  instead of repeating the literal — `local tdsname = string.lower(module)` — and do not call the
  local after an `l3build` variable of its own (`tdsdir` is the staging tree), because a later
  target in the same file would silently see the string.
- **A dependency list separates hard from soft.**  `DEPENDS.txt` holds one `hard <bundle>` or
  `soft <bundle>` per line.  `hard` is needed for every use of the package; `soft` is needed for an
  optional feature only — an optional output such as a companion package, or an optional key that
  loads a package on demand — and CI installs it all the same, so a test may exercise that feature.
- **`build.lua` opens with the metadata block.** Banner comments delimit the sections, and one
  aligned block holds `module`, `version`, `date`, `maintainer`, `uploader`, `maintainid`, `email`,
  `repository`, `summary`, `description`; `update_tag` reads `version`, `date`, `maintainid`, and
  `email` from it, so the `$Id$` line and the CTAN metadata never disagree.  `version` carries the
  leading `v` (`v0.1.0`), and the changelog is generated (see "Manuals and DocStrip"): its heading
  is the release link `## [<name>-<version>](<repository>/releases/tag/<name>-<version>)`, with
  `<name>` from the `dtx` file name, so the git tag created at release time carries the same
  `<name>-<version>`.  A repository whose changelog is not generated has no such link and may tag
  the release with its `date` (`2026-11-08`) instead; either way the tag names the release, so a
  second release on one day moves the date forward rather than reusing the tag.
- **A release is a push, not a local upload.**  `l3build upload` runs in CI only, from the workflow
  that a push starts; the same job runs `l3build tag` and `l3build ctan` and creates the tag and
  the release.  A local upload leaves the tag behind, so the repository records a version CTAN has
  and the forge does not, and nothing reproduces it.  Run the upload job by pushing the commit that
  the workflow watches, and install locally afterwards with `l3build install`.

## Tagged PDF

Tagging is a property of the document, not of the package: the document turns it on, and anything
that changes how text is typeset has to keep working with it on and off.

- **The package adapts; it never enables tagging.**  The document declares
  `\DocumentMetadata{tagging = on, pdfversion = 1.7, lang = …}` before `\documentclass`, and the
  package never loads `tagpdf`; it tests for `\tag_…` and `\tagpdfpara…` with `\cs_if_exist:NT`, so
  an untagged document takes the same path as before.  A manual under `l3doc` also loads
  `latex-lab-testphase-l3doc` and is built tagged by default, so `l3build doc` is the tagging test;
  `\tagpdfsetup{text / lang = …}` switches the language of the structure elements when a bilingual
  manual changes language.
- **A paragraph may not contain a text block.**  `P --> P` is invalid, so an environment that can
  appear inline branches on mode: in vertical mode it opens a `text-block`, in horizontal mode its
  marked content joins the surrounding paragraph.  A vbox built inline turns the automatic
  paragraph hooks off (`\tagpdfparaOff`) and on again afterwards, or tagpdf reports that the number
  of automatic begins and ends differs.
- **A list under tagging does not compute enumitem's widest label.**  The `latex-lab` emulation
  leaves `labelwidth` at its default, so the labels sit at the text margin and a key list loses its
  `=` column.  Pin `labelwidth` and `labelindent` to one length — the length the labels already
  scale against, `\marginparwidth` in an `l3doc` manual — and keep the two equal.
- **Ink that is not text is marked as such.**  A decoration symbol is wrapped in
  `/Span <</ActualText <FEFF200B>>> … EMC`, so a reader neither copies nor selects it; a key
  restores the plain text.  Do not clone the font instead: a cloned font used in a `\leaders` box
  aborts LuaTeX at shipout.  Rules and drawings need no wrapper, because the tagging code marks
  them as artifacts.
- **A transcript can differ per engine for a reason that is not tagging.**  upTeX loads `cmex10`
  where the other engines do not, so a tagged test whose log names the font needs its own baseline,
  `name.uptex.tlg`; `l3build` selects that file automatically.

## Data and figures

- **One global norm, never a mean of per-element errors.**  A matrix compared with its reference is
  scored by the relative Frobenius norm over the whole matrix,
  `||C - C'||_F / ||C'||_F`.  A mean of per-element relative errors is rejected: a near-zero
  element (an antisymmetric block, a small imaginary part) makes its own ratio explode and dominates
  the mean, so the score stops describing the matrix.
- **Say which case the reference is for.**  A reference archive states the physical case it
  represents (here the quantum-harmonic `qhm` matrix), and every consumer compares against that
  case, not against a case-by-case reference it does not have.  When a repository has no such case,
  the overlays and the scores are drawn without it rather than against a substitute.
- **The grouped archive is canonical, the per-case one is the fallback.**  One producer writes one
  grouped archive (one matrix per case, `save_group`/`load_group`); per-case files are accepted only
  as the fallback that CI fragments and segmented runs leave behind, and the single reader resolves
  grouped first.  Store the generating object and contract it to the observables at analysis time,
  so a derived quantity is never the thing on disk.
- **The schema is per case, not per file.**  Write one archive per (engine, quantity), keyed by
  case, and give every entry its **own** time axis `t_<key>`: a shared `t` silently misreads a case
  that ran on a different grid.  Observable metadata lives in reserved small arrays (`identifier`,
  `component`, `branch`) beside the series, and a key need not be an identifier — an order or a
  parameter pair is stored as `"m/n"`.  Parallel workers return their arrays and the parent writes
  the archive once, so no two processes open the same file.  Moving or merging archives is a repack
  that asserts `np.array_equal` against the old arrays, never a recomputation; for a refactor the
  rendered figures are the oracle.  A `--clean` target must not delete a reference that cannot be
  regenerated.
- **Figures are made locally; CI runs tests and data.**  A figure that needs a TeX toolchain or an
  eye on the result is produced in a local run.  A data job expected to take hours belongs on a
  workstation or a compute node; CI gets the smoke test and the data that fit a runner.
- **A rotated axis label is placed by its baseline, never by its ink or by another label's box.**
  Under `text.usetex` a text bounding box carries fictitious ascent and descent, so measuring ink, or
  copying the offset of a neighbouring label's bbox, moves the label by a glyph-dependent amount, and
  a descender (a subscript `y`) shifts a box-centred label again, while `fig.align_ylabels`
  repositions labels after they are placed.  Pin the label with `rotation_mode="anchor"`,
  `va="baseline"` and `set_label_coords`.  `labelpad` is measured from the *tick-label* box, not
  from the spine, so an x-label takes the tick-label box as its reference rather than the axis: the
  tick numbers already occupy the space next to the spine.
- **Layout, not content.**  A plotting helper owns geometry (grids, axes, page size, label
  anchoring) and nothing else: the caller passes the series, their colours, line styles, labels and
  annotations as explicit values, so one renderer serves every figure and a figure's content is
  visible where it is specified.
- **A machine-dependent number stays out of the prose.**  A timing, a fitted exponent or an error
  figure moves with the CPU model, the core count, the load and the platform, so it changes while
  the physics does not.  The prose states the mechanism, the regime and the fit range; the numbers
  live in the data file and the figure (legend, corner table, axis label), where a re-run updates
  them and the reader can see which machine produced them.

## CTAN releases

- **The package id is lower case and it is the archive's top directory.**  CTAN's submit API
  accepts `pkg` as lower-case letters, digits, `-` and `_` only, and rejects an upload whose
  top-level directory is not exactly that name.  An `l3build` project keeps `module` as the
  package spelling — it names the sources, the changelog heading and the release tag — and derives
  the id as `local pkg = string.lower(module)`, which feeds `ctanpkg`, `uploadconfig.pkg` and the
  `tex/` trees in `tdslocations`.  `moduledir`, and with it the `.tds.zip`'s `doc/` and `source/`
  directories, follows `module` and cannot be overridden: `l3build-variables.lua` assigns it
  unconditionally after `build.lua` is read.
- **A `.tds.zip` is optional, and usually skipped.**  CTAN's
  [TDS guidelines](https://www.ctan.org/help/TDS-guidelines) allow a `pkg.tds.zip` at the top level
  of the upload, beside the flat `pkg/` tree, filed under `install/`; nothing requires one, and the
  guidelines themselves say its usefulness ends once the package reaches the distributions.  Skip
  it unless a distribution asks.  What must not be lost is `tdslocations`: `l3build install` and the
  internal tds build place the files with it, so `packtdszip = false` costs only the two copies of
  the archive, and `build/tds/<pkg>.tds.zip` is still produced on every `l3build ctan`.
- **Keep the form in `build.lua`.**  `uploadconfig` holds every field, so nothing is prompted for
  and no field is left to memory: the mandatory ones (`pkg`, `author`, `uploader`, `email`,
  `ctanPath`, `description`, `summary`, `version`, and the archive itself), plus `license`,
  `repository` and `bugtracker`, `topic` (ids from
  `https://ctan.org/json/2.0/topics`, where tagged PDF is split into `tagged-pdf`,
  `tagged-pdf-partially`, `tagged-pdf-unsupported` and `tagged-pdf-incompatible`, one id each),
  and `update` (`false` only for a first release).  `version` is the tag's version as written
  followed by the release date — `v0.0.2 2026-11-15` — taken from the same field the `\changes`
  entries and the `$Id$` line carry; CTAN drops the leading `v` when displaying the record and its
  maintainers ask that the date found in the package files be repeated there.  `ctanPath` is the
  part after `/tex-archive`, with a leading slash.
- **Give each contact URL once.**  A CTAN upload manager omits the repeated ones, and the catalogue
  page lists a URL per field, so a `home` or a `support` that merely repeats `repository` and its
  `/issues` is noise: "there is no need to fill in every single field".  Fill the distinct ones —
  an owner or developers page that no other field names — and leave the rest out.
- **Read the prose fields, do not type them.**  The announcement belongs to the release notes:
  generate it from the newest section of the changelog — a subject line, then that release's
  bullets — and cap it at 8 192 characters by dropping whole bullets and saying how many were left
  out, because an over-long field is rejected rather than truncated.  The helper belongs in the
  changelog extractor, beside the code that writes that changelog, so `build.lua` stays
  configuration and calls it.  The internal note belongs to one upload: keep it in a tracked
  markdown file, send it while that file is non-empty, and empty it once the upload is through.
- **`l3build upload --dry-run` is not offline.**  It skips the publication step but still posts the
  archive to `https://ctan.org/submit/validate`, which is where the directory and field rules above
  actually fail.  For a check with no network, put a `curl` shim on `PATH` that saves the
  `--config` file and exits 0: the field dump and the exact form are then visible with nothing
  sent.
- **The whole release can be one CI job, and should be.**  Trigger it on the tag push, refuse to run
  unless the build file's version equals the tag's, build the archive there, run `l3build upload`
  with `y` on stdin — the confirmation is the only prompt a complete form still has — and publish
  the GitHub release with the same files, so the bytes built, the bytes uploaded and the bytes
  attached are one set.  This has to be one job: **a release created with the workflow token does
  not start another workflow**, so an upload triggered by `release: published` never fires for a
  CI-made release; CTAN asks for no credentials, which is what allows the archive to be sent from
  the same job.  Keep a release-triggered upload workflow only as a manual re-upload path.
  Leave `update` unset: `l3build` sends `true` and falls back to `false` when CTAN reports that the
  package does not exist, so one table serves a first release and every later one.  Generate the
  release notes from the changelog section the package already writes, never by hand.  Keep the
  generated `.curlopt` as an artifact when the job fails: it is the exact request and the only
  useful evidence.  Write any `run:` that continues a command with a backslash as a literal block
  (`run: |`): a plain YAML scalar folds the backslash-newline into a space and passes a literal `\`
  as an argument, which cost one dispatch.
- **The archives hold no derived files.**  The flat tree carries the source, the `.ins`, the README
  and the manual; a `.sty`, `.lua` or `.def` that DocStrip writes belongs in the `.tds.zip` only,
  and a generated `CHANGELOG.md` belongs in neither.

## Tooling and upkeep

- **Lua on this Mac is `texlua`.**  There is no `lua` on `PATH`, so run `texlua build.lua …` and
  syntax-check with `texlua -e 'assert(loadfile("build.lua"))'`.
- **A public repository gets synced copies, never a link.**  A symlink or a submodule into a private
  sibling cannot survive a standalone clone, so a shared script or library is committed twice and
  kept in step by `tools/sync_from_<source>.sh`.  That script copies the **working tree**: run it
  only on a clean source tree (or copy the committed blob with `git show HEAD:<path>`), never while
  another session holds uncommitted changes — otherwise that work in progress lands in the public
  history.
- **Share a script, not a path.**  A script used by several repositories takes a data root with a
  working default plus an override flag.  A sibling-relative path baked into the code reads nothing
  when the sibling checkout is absent, and it fails silently.
- **Maths in a `.docx` is OMML, not MathML.**  Word stores an equation as `m:oMath` in the
  `…/2006/math` namespace and converts a pasted MathML fragment into that on paste, so a scripted
  edit writes the OMML directly (a fraction is `m:f` with `m:num`/`m:den`), placed as a sibling of
  the `w:r` runs inside the paragraph, with the text runs split around it and `xml:space="preserve"`
  where a run ends in a space.  The root `w:document` normally already declares `xmlns:m`.  Confirm
  the structure — one `m:oMath`, the runs split, `unzip -t`, an XML parse — because `textutil`
  reads the file but **drops the equation from its text output**, and there is no LibreOffice on
  this Mac to render it; the rendering itself is checked by opening the file in Word.
- **A PDF is not model input, so it is converted through `mutool` and its rendered pages.**  The
  `read` tool refuses a PDF ("this model does not support pdf input"), poppler is not installed
  (`pdftotext`/`pdfinfo` are absent, `mutool`/`qpdf`/`gs` are in `/opt/homebrew/bin`), so a paper or
  slide deck is read twice: `mutool draw -F txt -o p%02d.txt in.pdf` gives the words with glyph
  order intact, which already fixes most of the math structure, and `mutool draw -r 130 -F png -o
  pg%02d.png in.pdf` renders each page to an image the model *can* read, which settles the hats,
  the summation limits and the bracket nesting.  The two are independent readings of the same page:
  transcribe a line both agree on, and resolve a disagreement against the image.  Measured
  2026-12-15 on a 12-page deck: the 13-line numerical listing agreed digit for digit, and the two
  passes differed exactly where a nested subscript should be, the text pass printing `n!"+n#"` for
  $n_{q1}+n_{p1}$.
- **A generated document is tracked as its unpacked tree plus a pinning packer.**  Git cannot review
  a zip, so a `.docx` (or any OOXML package) is committed as the directory of its parts and rebuilt
  by a small script; the artifact itself stays gitignored, like any other build output.  The packer
  must pin what a folder cannot hold — entry order, `date_time` on every entry, `external_attr`,
  `create_system`, compression method — and expose a `--check` that rebuilds in a temporary
  directory and compares the bytes; on a Python/zlib upgrade the deflate stream changes while every
  part still matches, and the check must report that case rather than call it a defect.  Binaries
  inside the package are **not** tracked: the packer reads them from the generated figures, so
  regenerating a figure makes `--check` fail until the document is rebuilt — which is the
  stale-document alarm, not a bug.
- **Deleting an OOXML part requires deleting its references first.**  `[Content_Types].xml` overrides,
  the `.rels` entries, `w:footnotePr`/`w:endnotePr` in `settings.xml` and every `w:numPr` in
  `styles.xml` point into the parts being removed; Word refuses the file as "unreadable content"
  when one survives, and `unzip -t`, an XML parse and `textutil` all pass because none of them
  resolves *semantic* references.  Grep the remaining parts for the removed names and element kinds
  before declaring the file clean.
- **Where to record things.**  General conventions go in the global repository
  (`~/.config/opencode`: `AGENTS.md`, `skills/`, `scripts/`, `opencode.json`), which syncs to
  GitHub.  Project-specific rules go in that project's `AGENTS.md` and `.opencode/skills/`.
  Machine secrets and addresses (`proxy`, `service.json`, `cli.json`, the shell rc) stay untracked,
  and nothing tracked may contain them.
- **A repository may declare one session check.**  A check that depends on what only the
  repository knows (a sibling checkout, an upstream script that was ported) is neither a CI job nor
  a global script: ship it as a script in the repository, give it three exit codes — 0 clean,
  1 something to report, 2 cannot run here — and declare it in `AGENTS.md` as
  `` Session check: `scripts/…` `` on a line of its own.  The `upkeep` plugin runs the declared path
  once a day and after a directory change, with the repository as the working directory, and
  injects the first lines of its output; it runs nothing undeclared, so the repository opts in
  through a reviewed file.  The path is executed with `bash`, so it must be a shell script —
  declare a wrapper, not a `.py` — and the plugin kills it after about ten seconds: read array
  headers rather than whole archives, and skip ignored cache trees, or the check fails on the
  budget instead of on the data.  A check that needs the network, a service, or another repository's
  current branch is a poor CI job for the same reason and belongs here instead.
- **Keep the global rules current.**  Whenever a session in any repository establishes a general
  convention — coding style, commit/PR rule, LaTeX style, tool workflow, pitfall — record it in the
  global repository in the same task, then commit and push.  Check every time.
- **opencode (v2).**  `opencode.json` (global, plus a workspace one where a project needs its
  own guards) is kept in strict v2 form.
  `permissions` is an ordered array of `{action, resource, effect}` rules; the **last** matching
  rule wins, and the order of evaluation is each agent's own defaults, then the global block, then
  the project's.  An allow in the global block therefore cancels a restriction an agent sets for
  itself: the blanket `edit` allow that hung the `.git` guards on it let Plan edit files and Explore
  write, because it was merged after their deny rules.  So the global block carries the
  **machine-wide denies only** — `.git/**` and `**/.git/**` (read/edit/`rm`; use git and `gh`
  instead of touching the store) and `**/__pycache__/**` — and never a blanket `read`/`edit`/`shell`
  allow.  A project's own `opencode.json` adds only its specific denies (e.g. `bibliography/`,
  `*_legacy/`) and must **not** repeat a blanket allow after them, which would cancel them.  Plan
  mode is enforced there, not by its prompt: `opencode debug agents` must show Plan's last `edit`
  rule as `deny *` (with `/Users/myhsia/.opencode/plan/*` allowed) and Explore's `*/*` deny with no
  later `edit` allow.  v2 names the shell action `shell`, not `bash`.  `compaction` tunes context
  handling (`auto`, `keep.tokens`, `buffer`).
- The provider lives in the machine-global `~/.config/opencode/opencode.json` (native v2
  `providers` block, `package: "@opencode/ai/providers/openai-compatible"` since 2.2.x,
  `settings.baseURL`).  The CLI
  moved under `session` (`opencode session export|import|list|delete`).  Tool names follow v2:
  `shell` (not `bash`), `subagent` (not `task`), and `read`/`edit`/`write` take `path`.
- **Network access.**  Governed by the global `network-access` skill.  Two regimes: small calls
  (metadata, `gh api`, a few kB of JSON) go **direct** first; bulk transfers (`gh run download`
  artifacts, release assets, big clones, `pip download`) go **through the proxy** even when the
  direct route works, because the GitHub content network (`*.blob.core.windows.net`, where Actions
  artifacts redirect) is throttled to tens of kB/s directly.  The address lives in
  `~/.config/opencode/proxy` (mode 600); never write it into a tracked file.
- **Daily upkeep (`opencode-hpc-update`).**  Not a scheduled job: when a user message arrives,
  quietly consult `~/.config/opencode/scripts/update-due.sh`.  If it prints `DUE`, load the
  skill, refresh the config, and stamp the day with
  `~/.config/opencode/scripts/update-due.sh --mark`; otherwise carry on without mentioning it.
  Timing is Asia/Shanghai: the check is due whenever today's calendar day has no stamp — no
  time-of-day threshold, and a skipped day is due at the next first message, any hour.  The last
  date is in `~/.config/opencode/.update-check`.
- **The model half is automatic; the OpenCode half is not.**  The `upkeep` plugin
  (`~/.config/opencode/plugins/upkeep/index.ts`) runs at prompt admission once a day: it reads
  `https://hpc-api.westlake.edu.cn/v1/models` with `WESTLAKE_API_KEY`, inserts chat models that the
  configuration lacks (skipping embeddings and rerankers, never removing an entry, copying the
  capability block of an existing model), writes `opencode.json` with the text-preserving insertion
  that keeps the hand layout, keeps `opencode.json.bak`, and stamps `.models-check`.  An id listed
  in the versioned `.models-ignore` is never added back: removing a model from `opencode.json` is a
  decision, and the upstream list would otherwise undo it at the next refresh; the plugin mentions
  the id instead.  It does not
  stamp `.update-check`: installing an OpenCode version is not something a plugin may do, so that
  half still goes through the skill, announced as `<context key="upkeep">`.  The same injection
  carries, on **every** session and directory switch, the unconditional line that a task which
  changes a convention, a command, a dependency, or the layout updates `AGENTS.md` and the skill
  with it, plus the `guides-due.sh --committed` verdict when it is not `OK`.
- **Session upkeep (`session-hygiene`).**  Keep each session whole and branch into a new session
  rather than compacting; every session carries a `type(things): …` title.  The auto-title is the
  hidden `title` agent, whose system prompt is ours (`prompts/title.txt` via `agent.title.prompt`);
  a drifting title means that file needs a look, and a non-conforming existing title is renamed in
  passing.  Load the skill for the export → prune → import procedure and its pitfalls.  Never edit
  the session store by hand.
- **Never publish a file under another package's name.**  CTAN rejects a duplicate filename, and a
  copy that sits next to the original silently loses to it.  To take over another package's hook
  file, ship the logic under your own name and redirect through that package's own configuration
  entry point, then check the log of a real end-to-end compile for the file it actually resolved.
- **kpathsea resolves by name, not by intent.**  Within one tree it returns the smallest full
  path, and `\input` searches the current directory before any tree.  So `tex/latex/<mine>/x.def`
  never shadows `tex/latex/<theirs>/x.def` in the same tree, and "install it beside the other
  package" is the one arrangement that cannot work.  A shadowing layer belongs in the document
  directory or in a tree that precedes the main one, and the test must assert the resolved path
  rather than a marker string.
- **A generated config file is read at an arbitrary point.**  A file written at run time for
  another package to `\input` may be read with category codes and an `expl3` state that are not
  yours, so write plain LaTeX2e, avoid `%` as a comment character, and guard the engine check with
  `\@ifundefined`.  An `expl3`-syntax version fails with `Undefined control sequence` at the point
  of use, not while writing the file.

## Local and CI parity

CI builds the same environment from the repository's `environment.yaml` (same pinned interpreter,
channels, `requirements.txt`) and runs the same commands as locally.  When a dependency, the
interpreter pin/channels, a validation suite, or the conda interface changes, update both the
local setup and the CI workflow in the same change.  `environment.yaml` is the single source of
truth: the workflow must not hard-code its own interpreter version or channel list.

**Order the steps by the tools they call.**  A fresh runner holds no TeX Live and no interpreter
until a step installs them, so a guide check that shells out to `texlua`, `latexmk` or `tlmgr` runs
after that install, never before: the first failure is `texlua: command not found` inside a check
that passes locally, where the tools are always present.

A font the build needs is not a TeX Live package: the font steps of `ci-artifacts` §1 carry the
release URLs, the cache keyed by their hash, the per-OS system font directory and `fc-cache -f`.

**The bot proposes, CI decides.**  A dependency bot (Dependabot and the like) can only bump a
declarator in `environment.yaml` or `requirements.txt`; it does not solve the environment, so it
cannot establish that a bump is compatible with the pinned packages.  Pin the interpreter at the
minor level, ignore the lowest-value update class (patches of the interpreter, which carry no
functional change and are the most likely to break compiled extensions), and let the environment
build plus the suite be the gate: an update is "the latest compatible version" exactly when that
gate is green.  State the policy in `dependabot.yml` with its reason, rather than closing
individual PRs, which records nothing and must be repeated release by release.  A repository's
guide points here and adds only what is specific to it.

A TeX Live package list names the **bundle**, not the file: `l3draw.sty` comes from
`l3experimental`, `expl3.sty` from `l3kernel`.  The name a `\RequirePackage` takes is not the name
to install.  A dependency pulled in transitively may also have to be listed: `hyperref` no longer
brings `nameref` and `refcount` with it on every platform, and a test that loads it then dies with
an empty log.  When a job fails on a missing package, add the bundle that provides it.

A bundle leaves the list for the same reason it joins it.  A dependency the code no longer loads,
or one TeX Live now pulls in transitively, is **dropped** rather than left behind: a stale entry
names a package nothing uses, and the next reader treats it as a real requirement.  Removing an
entry is a change to CI, so it carries the guide review that adding one carries.

**A `.tlg` comparison cannot see a TeX error.**  `l3build` compares the log between its `\START`
and `\END` markers, and it runs the engine in `nonstopmode`: an `! Undefined control sequence`
skips the token and the rest of the run continues as though it had not happened, so the `.tlg`
matches and the job is green while the code path behind the error was never executed.  A green
suite therefore proves nothing about the lines a run did not reach, and a test that passes both
before and after a fix in such a path is no evidence of anything.  Check the test logs
themselves — one `file:line:text` record per `^!` line, with an explicit allowlist for the errors
a test provokes on purpose and a comment giving each one's reason — in a step after
`l3build check`; and judge a new test by running it against the code before the fix, so that it
is seen to fail for the reported reason.  LuaCJK's `scripts/check-test-logs.sh` is the worked
example.

**No gate is switched off silently.**  When a job or a step is temporarily off, record beside it
and in the repository's guide why it cannot pass, who re-enables it, and when — the release,
version or dependency that makes it pass again.  An `if: false` with no owner and no condition to
restore is a deleted gate that still looks present.

**An unreleased dependency is bridged, not waited out.**  When the repository needs a change that
its dependency has not released, a CI step clones the branch that carries it and runs
`l3build install` in that module's directory: `l3build` unpacks by itself and writes into
`TEXMFHOME`, which kpathsea searches before `texmf-dist`, so the checkout shadows the released copy
with no `sudo` and no `texhash`, and one command works on all three CI systems.  Track the branch at
its head, install the same branch on the local machine so local and CI run the same tree, and give
the step its removal trigger in the guide: **the upstream pull request being merged and released**,
not a date and not a later review.  That is the constructive half of the rule above — the gate keeps
running instead of being switched off.

**A `ctex` document names its `fontset`.**  `ctex` detects the platform (`windows`, `mac`/`macnew`,
else `fandol`), and a `windows` runner carries none of SimSun, SimHei, KaiTi and FangSong, so the
build dies in `Package fontspec Error: The font "SimHei" cannot be found`, forty times in a row,
after which `latexmk` gives up.  Pass `fontset = fandol`, which every TeX Live carries, and set the
document's real families afterwards: the option is inert once all of them are set explicitly — prove
it by building with and without it and comparing `mutool draw -F txt` — and it takes the platform's
own Chinese fonts out of the build, which is the only thing the fontset can still influence.

## History rewrite and rollback bundles

Rewriting history is a legitimate but destructive operation: it changes every downstream sha, so it
needs an explicit approval, a rollback, and a review gate.

1. **Back up before touching anything**: `git bundle create /tmp/<repo>-pre-rewrite.bundle --all`
   (plus the working tree clean).  After the rewrite, take a `-post-rewrite.bundle` as well.
2. **Prefer the tool that fits**: `git filter-repo` has **no `--tree-filter`** (that was
   `filter-branch`).  Rewrite file contents with `--file-info-callback FILE`, whose body receives
   `(filename, mode, blob_id, value)` and can return a new blob id from
   `value.insert_file_with_contents(...)`; guard on the extension, and never rewrite strings or
   comments — use a token-aware fixer, not a regex.  A subject-only rewrite is a different job and
   must not touch a blob: use `git filter-branch --msg-filter SCRIPT -- <branch>` (or
   `filter-repo --message-callback`), and prove that by comparing `<old>^{tree}` with `<new>^{tree}`
   for **every** pair of commits, not only the two tips — an unchanged tip hides a changed middle.
3. **Prove the change is the intended one**: `git diff -w <old-tip> <new-tip>` must show only the
   commits that legitimately differ; `git diff --name-status old new | grep -v '^M'` must be empty
   (no files added or deleted).  Record both outputs.
4. **Restore the remote and force-push**: `filter-repo` drops `origin`; re-add it, `git fetch`, set the
   upstream, then `git push --force-with-lease`.  Never `--force` bare.
5. **Rollback procedure**: `git bundle verify FILE`; `git fetch FILE 'refs/heads/main:refs/restore'`;
   compare `git log` and the tree; `git push --force-with-lease origin refs/restore:main`.
6. **Record the rollback in the guides, and clean it up in the same task**: a note naming the bundles,
   the recovery commands and the lifecycle rule ("delete the bundles *and* this note once the user
   confirms").  Keep the reminder mechanical — a script the upkeep plugin runs — so it disappears when
   the files are gone.  Deleting the bundles without removing the note leaves stale memory; removing
   the note without deleting the bundles loses the rollback.

Reporting rule: state old and new `HEAD`, the commit counts, the `-w` and name-status checks, and the
bundle paths — a rewrite that cannot show those was not verified.
