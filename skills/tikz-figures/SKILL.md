---
name: tikz-figures
description: Use when drawing or editing a chart, plot, schematic, workflow diagram or any figure in LaTeX/TikZ — module and panel architecture, layout patterns, colour and line conventions, house formatting, measured pgf traps, and trace verification.
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  scope: machine-global
---

# TikZ figures

A hand-drawn figure is a composition of modules, ordered source and measured facts — not one
coordinate system in which every part is placed by hand.  The files this skill was distilled from
are `talks/figures/spin-boson4oqs.tex` (module schematic) and `talks/figures/workflow4mkct.tex`
(workflow row).

## File skeleton and grouping

```latex
% One-line header.
\documentclass[tikz, border = 3pt]{standalone}
\usepackage{ … }
\renewcommand* \familydefault {\sfdefault}
\usephxmodu{…}
\usetikzlibrary{calc, positioning, fit, backgrounds,
                arrows, decorations.pathmorphing, fadings, shadows}

\definecolor{…}
\colorlet{…}

\newlength \pad
\setlength \pad {6pt}  % Padding
\def \vgap {2ex}       % Vertical gap
…                      % parameters, then \fpeval derivatives

\newcommand \fadestroke [2]{ … }   % shared helpers first
\newcommand \oscillator [1]{ … }      % then the element modules
…

\tikzset{ … }
% the three Hamiltonians, measured so the blocks share one height
…
\begin{document}
\begin{tikzpicture}
% one blank line between blocks of the body, none inside
\end{tikzpicture}
\end{document}
```

- Groups: preamble (class, packages, library) → colours → parameters/lengths → macros → `\tikzset`
  → body.  **One blank line between groups, none inside**, and no blank line opens or closes a
  picture body; `\usetikzlibrary` wraps by use (layout/composition on one line, drawing/effects on
  the next), not A–Z.
- Everything in the preamble that describes a quantity is declared once and derived: the well's
  physical inputs (`\anharmon`, `\Etop`, `\rimx`, `\rimy`) stay `\def`, their derivatives are
  `\fpeval` (`\aq`, `\cquartic`, `\nmax`, `\qtop`, `\vscale`, `\hscale`), and the mode label is a
  `\newlength` register.
- **Lengths that take part in arithmetic must be registers** (`\newlength`/`\setlength`), never
  `\def` macros: `3\gap` with `\def\gap{22pt}` reads as `322pt` inside `\dimexpr`, silently making a
  strip 27 cm wide where 18 was asked for.  Likewise `2\rimx` with `\def\rimx{.6}` becomes `2.6cm`,
  and `.5\titleh` becomes `.52em` (TeX concatenates the digits) — write `\rimx cm + \rimx cm` and
  `\titleh/2`.  `\dimexpr … \relax` → `\dimeval{…}` (no padded braces).
- A value two places share (a padding in three styles, a gap that is both a picture's `node distance`
  and a term of a derived length, a title's height in its style and in a spring pitch) is declared
  once.
- Sizes scale with the font where the box holds text: gaps in `ex` (vertical) and `em`
  (horizontal), `inner sep` 3 pt (natural) or 6 pt (double), never a converted decimal like `1.1em`.
  A gap that is `ex`/`em` must be set **inside `\sffamily` in the body** — an `ex` in the preamble
    is
  the wrong x-height and moved a stage row by 0.23 pt.

## Architecture

- **A leaf module owns its own frame.**  Draw it in its own `tikzpicture` used as a node's text
  (`\node [ tight ] (osc) {\begin{tikzpicture}…\end{tikzpicture}};`), or as a `pic` when placed at a
  point and never needing a sibling's anchor.  Inside the module the only coordinates are the
  drawing's own (well constants, ball radius, rail length), and the module is placed by an anchor.
- **A panel is a node that sizes itself.**  Fit the box around the body on the background layer,
  never `(x1,y1) rectangle (x2,y2)`.  A box that wraps a *picture* must not inherit a fixed text
  box: `text height`/`minimum height` set for an equation clipped a spectrum inside it from 76 pt to
  38 pt, visible only in the pixels.  Give such a box its own style with the tint and the padding.
  - Panels of different height are the normal case: put each body's north edge on one line
    (`anchor = north west`, `[xshift = \gap] other.north east`) and fit each around its own body.
  - To share a *height* as well, fit the shorter box around one point on the taller body's far edge:
    `\coordinate (base) at (tall.south -| short.west);` then `fit = (short) (base)`.  `(A -| B)`
    takes the x of B and the y of A; writing it the other way round stretches the panel across.
- **Every node inside a module states its anchor.**  A bare `\node … at (x,y)` inherits the anchor
  of the enclosing node's placement (`below = … of` leaves `north`, `right = … of` leaves `west`;
  measured 5.08 pt = one box depth, and only the first item of a row was wrong).  Write
  `anchor = center`, and use `\useasboundingbox` when the frame must not depend on the text.
- **A node name is not its centre.**  `\node at (c)` takes a border point in the direction of the
  current point; only `(c.center)` is the centre (a highlight placed `at (c00)` landed half a cell
  off its grid cell, with no warning).
- **Compose by reference**: `\node [ right = \rowpitch of A ]`, `(A.east) -- (B.west)`,
  `(A.east |- B.west)`, `($(A.east)!0.5!(B.west)$)`, `fit = (a) (b)`, `([yshift = -3\blockspace]
  blockline -| sysbody.center)`; outside a module a number survives only as a length or a factor in
  a `calc` coordinate.
- **A nested `tikzpicture` is a fresh picture**: it does not inherit the outer `node distance` or
  options, and its nodes are invisible from outside.  A `tikzpicture` inside a node keeps a 1 pt box
  if `\useasboundingbox` sits inside that node's text — a module called without its argument gave
  the same silent 1 pt box (probe it, do not assume).
- **A label that belongs to a module's drawing sits at the call site**
  (`{\spectral} node [ below left ] at (spec.north east) {Ohmic};`).
- **A style that differs from another only by colour is not a second style**: keep one and write the
  colour at the call site (`\node [ block, draw = sys,  fill = sys!20!white ]`), so `\tikzset`
  lists each shape once; align the short (`sys`, 3) and long (`bath`, 4) call-site values so the
  following key stays in its column, and let the closing `]` land where the alignment puts it.

## Layout patterns

- **Measured rows / stages** (`workflow4mkct.tex`): one `\stage` macro builds `title`, `body`,
  `output` band out of the same three keys (`draw`, `fill`, title colour), so a block is restyled by
  its arguments; the body height is the `\settototalheight` maximum over the stage bodies, read once
  (`\ifdim\scratch>\stageht … \fi`), and a block's panel is `fit` of its own three parts.
- **Bands are text-width boxes**: the chips of a 2×2 table take the widest header's width
  (`\settowidth{\caselen}{\sffamily\small Anharmonic}`, `minimum width = \caselen`) with the headers
  placed `above = … of` their cell, so the column gap is one length rather than a by-product of the
  label lengths; a header row shares one baseline through a single `\coordinate (headline)`.
- **Connectors that fade**: a stroke cannot carry a colour gradient (`left color`/`right color` or
  `shading = axis` on a `\draw` paints it **black**, measured).  Cross-fade with two passes — the
  far colour at full strength, the near colour on top with `path fading = east` (opaque at the west
  end, transparent at the east), yielding the linear mix (measured within 2/255 at the midpoint);
  factor it into `\newcommand \fadestroke [2]{…}`.  A node's *fill* can be shaded directly
  (`shading = axis, left color, right color`).
- **Interpret a derived line once**: captions sit on a spring line placed by the same expression the
  spring is drawn at (`lowspring = [yshift = -3\blockspace] …`), not "near" it.
- **The model's ink comes from the model**: plot the physical function (`plot [ domain =
  -\qtop:\qtop ]`
  of `V(q) = q²/2 + a²q⁴/4`), put levels at their turning points (`±q(E_n)` from the inverted
  quadratic) so they end on the wall within 0.005–0.011 pt, and derive a *count* as the floor of its
  inverse (`\nmax` from `\Etop`) rather than typing it.  State the approximation in the comment if
    the
  closed form is first-order.  Keep an explicit `samples` when the sampling is load-bearing (a
  `smooth` path fits a fixed 25 points and hides the turning-point check).

## Colours and line widths

- **Name a colour for what it marks**, not its hue (`sys`, `bath`, `well`, `ink` = `darkgray`,
  `tabred` …), the hue living in the value (`{HTML}{F18B1C}`).  Palette block: keep one hue per
  concept across a repository's figures; a matplotlib companion takes the `tab:` set by HTML
  (`\definecolor{tabblue}{HTML}{1f77b4}`, purple `#9467bd`, green `#2ca02c`, red `#d62728`).
  Tints and shades are written where used (`sys!20!white`, `sys!60!black`), not as new named
  colours — but mixing with black/white cannot raise saturation, so an accent more saturated than
  its base loses vividness (`#912227` → `#8a3f43` at 60 %): keep that one explicit or accept it.
- **Default black needs no key**: write no `draw`/`text` for lines and body text; only tinted values
  carry a colour.
- `fill opacity` fades the node's *label* too (glyphs are filled paths): add `text opacity = 1`.
- **Line widths use the pgf aliases**, written as bare option keys (`very thick`, not
  `line width = very thick` which fails): `ultra thin .1`, `very thin .2`, `thin .4`, `semithick
    .6`,
  `thick .8`, `very thick 1.2`, `ultra thick 1.6`.  Map to the nearest alias and keep an explicit
  `line width = 2.4pt` only when far (the energy rails, 33 % away).  A width used in arithmetic
  stays a length (`\panelwd`).
- Global keys in `\tikzset`: `every path/.style = {line join = round, line cap = round}`, `tight`
  (`inner sep = 0pt, outer sep = 0pt`).

## Key order (one canonical order)

1. style (`panel`, `block`, `stage title`, …; in a style body, its own keys):
2. colour — `draw`, `fill`, `text`, bare colour keys, `top/bottom color`, `left/right color`,
   `inner/outer/ball color`;
3. line shape — arrows (`->`, `<->`, `|<->|`), `dashed`, `dotted`, `decorate`/`decoration`, `line
  cap`;
4. thickness — the alias or `line width = 2.4pt`;
5. opacity — `opacity`, `fill opacity`, `text opacity`;
6. geometry — `rounded corners`, `inner sep`/`xsep`/`ysep`, `outer sep`, `text height`/`text depth`,
   `minimum width`/`height`, `align`, `font`, `anchor`, relative placement (`above = of`), `fit`,
   shifts;
7. effects last — `shade`, `shading = …`, `drop shadow`, `path fading`.

`\begin{tikzpicture}[node distance = \vgap, baseline = (ham.center)]` — length keys, then baseline.

## House formatting

- **Two spaces per nesting level**; a continuation line **+2**, except path operations (`node`,
  `plot`, `(coords)`, `cycle`) which are **+1** so the first letter sits under the command letter.
  A broken bracket list aligns under its first option, `=` in one column (least gap: pad only to the
  widest entry, one space).
- `\node [` / `\draw [` / `\path [` / `\fill [` with a space before `[` and **one space inside**
  `[ … ]`; `\shade[` with no space (six characters, so the `[` falls in the same column as the
  others); `\begin{tikzpicture}[…]` / `\begin{scope}[…]` with **no** inner spaces.
- Coordinate shift brackets take **no inner spaces** and **no space after the closing bracket**:
  `([xshift = -1em]dn-left)`, `([yshift = \pad]sysbody.north)`.
- Coordinates `(x, y)` with comma-space; operators spaced (`{\x * .5}`);
  `\foreach \i in {1, ..., 4}`; numbers without leading/trailing zeros (`.6pt`, `.25`, `2` for
  `2.00`); relative segments `--++`.
- A control word is separated from its argument: `\newcommand \name [n]{%`, `\def \name {value}`,
  `\setlength \name {…}`, `\edef \name {…}`, `\settototalheight \name {…}`.
- Comments: **only facts the code cannot show**, capitalised initial.  Trivial values carry a short
  trailing comment aligned in one column; computed/derived values carry it above.  No `% =====`
  banners, no per-module prose labels, no restating what the line says (e.g. drop “first order:
  0.6 mm off the exact levels” — the caveat belongs in the paper's model text).
- Lines at most **80 characters**.  Blank lines only between groups; a `\coordinate` block stays
  attached to its consumer.

## Verification

- Prefer `pdflatex` directly (with a timeout) over `latexmk` while editing: a runaway macro argument
  (e.g. calling a `\newcommand [2]` as `\fadestroke [ coupling ] { … }`, which makes `#1 = [` and
  `#2 = c`) spins silently for minutes.
- `awk 'length($0) > 80'`.
- `mutool draw -F trace` before vs after: a whitespace/comment/order pass must give **0 differing
  lines** (filename aside); a real change should differ only where expected (list what).
- **`trace` does not see shading or fill colours.** Its `<fill_shade>` carries no colour, so a
  gradient change (e.g. dropping `top color`/`bottom color` on a `shade` path, or `outer color`)
  leaves the trace byte-identical while the pixels differ (measured: 14 000 px, up to 125/255).
  For any edit touching colour, shading or opacity, also render both PDFs (`mutool draw -r 200`)
  and compare the PNGs pixel-wise; only then is a removal proven harmless.
- A key equal to the default is redundant and can be dropped once the two checks agree: `draw =
  none`, `align = center` on single-line nodes, `black` text on a default-black path (keep
  `black` on a node riding a coloured path), `variable = \x` in `plot`, `line cap` already set by
  `every path`, `shade` where `top`/`bottom color` already set it, `outer color = white` on a
  shadow.  Keys whose value is on the page (a `minimum height`, an `inner xsep` on a box that is
  fitted, an `anchor`, a `text depth` under a descender-free glyph, `text opacity` under a `fill
  opacity`) are **not** redundant — test each one rather than deleting by inspection.
- `mutool draw -F stext` for page box, ink extents and text presence (a clipped title shows as a
  missing word); `mutool draw -r 300` crops for the eye.
- A tiny probe in a `$TMPDIR` copy printing `\pgfpointanchor{node}{south|north|center}` (and
  `current bounding box`) settles a coordinate question in one run instead of guessing.

## Measured traps

- A **multi-line `drop shadow` key list** in `\tikzset` raised `I do not know the key '/tikz/
  opacity'`
  (leading space in the key) and silently kept the default `opacity = .5`; write the list on one
  line and read the `alpha` in the trace.
- `height("node")`/`depth("node")` return the **text** height (6.94 pt / 1.94 pt for a 102 pt box);
  measure nodes with `\pgfextracty` on `north`/`south`, and remember `\settototalheight` (from
  `calc`) gives height+depth directly.
- `xshift` beside `below = … of` in one option list is **ignored** — place with
  `at ([xshift = …, yshift = …] anchor)` instead.
- TeX `\macro` concatenation (see above) is the most frequent silent error; grep for `2\`, `3\`,
  `.5\` in coordinates.
- A run that ends `Output written` is not proof the key/argument was accepted — read the trace.

## Naming and history

- Name the figure for what it draws and for which repository it serves:
  `<thing>4<repo>.tex` (`spin-boson4oqs.tex`, `workflow4mkct.tex`), not its role (`abstract.tex`).
- A rename updates every reference (`\includegraphics`, `tools/run-figures.sh`, `AGENTS.md`,
  skill lines, comments) and rewrites the file's history so the file appears under the new name from
  its creation commit (`git filter-repo --path-rename old:new --replace-text <file>`, then
  `git push --force-with-lease`, after `git bundle`); the procedure is in `repo-rules` (§ History
  rewrite and rollback bundles).

When a new requirement for a figure is raised, amend this skill (rule plus its measured reason) in
the same task, not a project guide.
