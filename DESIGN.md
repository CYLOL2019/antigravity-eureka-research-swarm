---
# gstack: design-md-format=spec
name: "Eureka Research Swarm v3.1"
description: "Tri-domain scientific visual design system uniting Springer Nature 1:1 print artwork standards, Distill.pub archival academic observatory UI (with Layer 1.5 Hero Studio), and 6 pluggable Hero Overview Figure styles (nature-gigapath default)."
colors:
  primary: "#18181B"
  on-primary: "#FAF9F6"
  ground: "#FAF9F6"
  surface: "#FFFFFF"
  surface-subtle: "#F4F3EE"
  surface-active: "#EBE9E2"
  border: "#E6E4DD"
  border-strong: "#CFCBC2"
  rule-heavy: "#18181B"
  text: "#18181B"
  text-secondary: "#3F3F46"
  text-muted: "#63636B"
  accent: "#0072B2"
  success: "#065F46"
  success-bg: "#ECFDF5"
  success-border: "#A7F3D0"
  warning: "#92400E"
  warning-bg: "#FFFBEB"
  warning-border: "#FDE68A"
  error: "#991B1B"
  error-bg: "#FEF2F2"
  error-border: "#FECACA"
  dark:
    ground: "#090D16"
    surface: "#111827"
    surface-subtle: "#172033"
    surface-active: "#1E293B"
    border: "#1F2937"
    border-strong: "#374151"
    rule-heavy: "#E5E7EB"
    text: "#F3F4F6"
    text-secondary: "#CBD5E1"
    text-muted: "#94A3B8"
    primary: "#F3F4F6"
    on-primary: "#090D16"
    data-ours: "#56B4E9"
    data-sota: "#E69F00"
    data-donor: "#2DD4BF"
    data-pruned: "#64748B"
    success: "#6EE7B7"
    warning: "#FCD34D"
    error: "#FCA5A5"
  okabe-ito:
    black: "#000000"
    orange: "#E69F00"
    sky-blue: "#56B4E9"
    bluish-green: "#009E73"
    yellow: "#F0E442"
    blue: "#0072B2"
    vermillion: "#D55E00"
    reddish-purple: "#CC79A7"
  nature-plot:
    canvas: "#FFFFFF"
    spine: "#222222"
    tick: "#222222"
    grid-optional: "#EAEAEA"
    pruned-grey: "#8C8C94"
    diagram-text: "#333333"
    diagram-arrow: "#555555"
    container-panel: "#F2F2F2"
  diagram:
    blue-fill: "#DAE8FC"
    blue-stroke: "#6C8EBF"
    green-fill: "#D5E8D4"
    green-stroke: "#82B366"
    orange-fill: "#FFE6CC"
    orange-stroke: "#D79B00"
    purple-fill: "#E1D5E7"
    purple-stroke: "#9673A6"
    pink-fill: "#F8CECC"
    pink-stroke: "#B85450"
    yellow-fill: "#FFF2CC"
    yellow-stroke: "#D6B656"
    grey-fill: "#F5F5F5"
    grey-stroke: "#999999"
  hero-gigapath:
    rose-fill: "#F4D0D2"
    rose-soft: "#EED6D6"
    lavender-fill: "#CBD0E4"
    slate-cyan-fill: "#CADBE9"
    mint-ice-fill: "#EEF6EC"
    ice-blue-fill: "#DCEBFA"
    ice-blue-stroke: "#6C9BD2"
    sage-green-fill: "#DCF0DC"
    sage-green-stroke: "#76B578"
    apricot-fill: "#FFECC8"
    apricot-stroke: "#DF9F28"
    apricot-accent: "#F4C29F"
    plum-matrix: "#B87B9B"
    violet-matrix: "#6C5B9E"
    peacock-matrix: "#4A90B8"
    module-border: "#222222"
    tensor-edge: "#2B2B2B"
    paper-mat: "#FCFBF9"
typography:
  display:
    fontFamily: "\"Source Serif 4\", Charter, \"Bitstream Charter\", \"Iowan Old Style\", Georgia, \"Noto Serif CJK SC\", \"Source Han Serif SC\", \"Songti SC\", serif"
    fontWeight: "600"
    fontSize: "1.375rem"
    lineHeight: "1.3"
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Source Sans 3\", \"IBM Plex Sans\", \"Segoe UI\", -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans CJK SC\", sans-serif"
    fontWeight: "400"
    fontSize: "0.875rem"
    lineHeight: "1.6"
  label:
    fontFamily: "\"Source Sans 3\", \"IBM Plex Sans\", \"Segoe UI\", \"PingFang SC\", \"Noto Sans CJK SC\", sans-serif"
    fontWeight: "500"
    fontSize: "0.75rem"
    letterSpacing: "0.02em"
  mono:
    fontFamily: "\"JetBrains Mono\", \"IBM Plex Mono\", ui-monospace, SFMono-Regular, \"SF Mono\", Menlo, Consolas, monospace"
    fontSize: "0.8125rem"
    fontFeature: "tnum"
  nature-figure:
    fontFamily: "Helvetica, Arial, \"Liberation Sans\", \"DejaVu Sans\", sans-serif"
    panelLabelSize: "8pt"
    panelLabelWeight: "700"
    axisLabelSize: "7pt"
    tickLegendSize: "6pt"
    hardFloorSize: "5pt"
rounded:
  none: "0px"
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  full: "9999px"
spacing:
  2xs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border-strong}"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.sm}"
  input:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border-strong}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
  figure-canvas:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.border}"
    rounded: "{rounded.sm}"
  kpi-strip:
    borderColor: "{colors.border}"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
  booktabs-table:
    topBottomRuleColor: "{colors.rule-heavy}"
    rowRuleColor: "{colors.border}"
    microBarColor: "{colors.accent}"
  hero-studio-stage:
    backgroundColor: "{colors.hero-gigapath.paper-mat}"
    borderColor: "{colors.border}"
    rounded: "{rounded.sm}"
---

# Eureka Research Swarm v3.1 — Tri-Domain Visual Design System (v3.0 Baseline + v3.1 Hero Overview Studio)

> **Single Visual Source of Truth (SSOT)** for Wave 2 scientific plotting engines (`eureka-nature.mplstyle`, `eureka_viz.py`, `plot_evolution.py`, `eureka_overview_composer.py`, Draw.io/Clean Academic SVG templates, `lib-figure-lint.mjs`, `lib-hero-overview-lint.mjs`, `lib-image-provider.mjs`, `@res-visualizer`, `@res-illustrator`, `@res-art-critic`) and the zero-CDN interactive research portal (`plugin/hooks/lib-portal-renderer.mjs` & `plugin/hooks/lib-portal-hero-studio.mjs`).

## Overview

**Creative North Star:** *Color belongs strictly to empirical evidence; chrome recedes into archival paper and hairline rules so every chart reads like a camera-ready Springer Nature proof inside a live Distill.pub computational monograph.*

- **Product & Users:** Eureka Research Swarm (`v3.0` / `v3.1`) is an autonomous zero-trust multi-agent computer science research engine (`18` built-in specialist roles + `@user-liaison` = `19` total seats in `v3.1`, expanding `v3.0`'s `17` roles with `#18 @res-illustrator` dedicated exclusively to finalization `Figure 1` Hero Method Overviews). Its outputs are inspected by **Principal Investigators (PIs) / Advisors** (30-second executive verification), **Researchers / PhD Students** (10-minute hypothesis lineage & ablation forensics), and **Peer Reviewers** (camera-ready publication figures & Booktabs LaTeX tables).
- **Mode per Surface (`impeccable` Dual-Mode Calibration):**
  - **Domain A (`work/figures/**` & `paper-kit/results/figures/fig2..N`):** **Publication Print Artwork (`Eureka-Nature-Baseline`)** — 1:1 physical column dimensions (`89 / 120 / 183 mm`), editable TrueType/SVG vectors, zero chartjunk, CVD + B&W grayscale survival.
  - **Domain B (`lib-portal-renderer.mjs` + `lib-portal-hero-studio.mjs` Explorer Portal):** **`Operate + Read` Hybrid Academic Observatory** — Layer 1 KPI strip, **Layer 1.5 Hero Overview Interactive Studio**, & Layer 2 lineage/diff explorer operate in **`Operate`** mode (high-density scanability, zero decorative chrome, one-click actions); Layer 1 empirical narrative & Layer 3 manuscript/table/caption workbench operate in **`Read`** mode (`65–75ch` prose measure, editorial serif headings, quiet warm-paper contrast).
  - **Domain C (`work/overview/<T>/**` & `paper-kit/results/figures/fig1_method_overview.*`):** **Pluggable Hero Method Overview Studio (`Eureka-Hero-Overview`)** — `Substance` (`overview-blueprint.json` 1:1 code-anchored topology) × `Style` (`style-dna.json`, 6 pluggable top-venue presets with **`nature-gigapath` locked as `[SYSTEM DEFAULT]`**), producing 6-layer editable `.svg` + uncompressed `.drawio` + zero-Type-3 `.pdf` + BT.709 `*_gray.png` exclusively at `COMPLETED` finalization (`0-Token` dormant during exploration).
- ** Reference Benchmarks:** Springer Nature *Formatting Guide* & *Final Artwork Guide*, Bang Wong & Martin Krzywinski (*Nature Methods* "Points of View"), Distill.pub (`distillpub/template`), Observable Plot (`observablehq/plot`), and Transformer Fig. 1 (*Attention Is All You Need* pale-tint/same-hue-stroke diagram grammar).
- **Incumbent Codebase Visual Debt Diagnosis (`plugin/hooks/lib-portal-renderer.mjs` v2.9.1 Audit):**
  1. **SaaS Indigo/Slate Template Palette (`L717-763`):** Uses generic Tailwind `#f8fafc` ground and `#3730a3` / `#eef2ff` / `#818cf8` indigo accent across buttons, badges, pills, left borders, and charts — violating the violet/indigo SaaS ban and drowning empirical signals in UI chrome.
  2. **Solid Colored Letter-Square Logo (`L771-772`, `L1271`):** Renders `<span class="brand-mark">E</span>` inside a `28×28px` solid `#3730a3` rounded square — the #1 tell of an AI-generated dashboard template.
  3. **Emoji Proliferation (`L1331`, `L1363`, `L1501`, `L1552`, `L1559`, `L1991-1993`, `L2146`, `L2517`, `L2520`):** Scatters `🏆`, `✅`, `❌`, `⚠️`, `⏳`, `🔬`, `🧭` across navigation pills, integrity seals, filter tabs, and `<noscript>` fallbacks, undermining academic authority and rendering inconsistently across Linux/Windows/macOS hosts.
  4. **7-Layer Bento Card-in-Card Nesting (`L794-835`, `L1441-1670`):** Wraps `.kpi-card`, `.seal-item`, `.finding-box > .pillar-col`, `.advisor-nav-box > .advisor-axis-card`, and `.six-bridge-box > .bridge-chip` in stacked `1px solid #e2e8f0` rounded boxes, plus `3px/4px` colored left borders on rounded cards (`L795`, `L872`).
  5. **Under-Powered Data Visuals (`L1673-1867`, `L2188-2212`, `L2407-2418`):** Evolution SVG lacks `±1 SD` confidence ribbons, ancestor lineage highlighting, log-scale toggle, and clean `.svg` export; `renderInsightMiniSvg` only draws single-column rounded bars; tables lack `2px` micro-bars and two-row `\multirow` `Mean/Std` LaTeX toggle; Lightbox lacks B&W grayscale print check and `\caption{}` copy.

---

## Colors

**Strategy:** **Strict Data-First Restraint (`<= 4%` Colored Pixels across the Entire Viewport).**
All structural chrome (backgrounds, navigation, borders, buttons, headers, table rules) is 100% achromatic/warm-neutral. Chromatic ink is reserved exclusively for **Okabe-Ito empirical data series** and **low-frequency semantic status pills** (`>= 4.5:1` WCAG AA contrast on every text tier).

- **Light Scene (`Archival Warm Paper` — Default):** Calibrated for daytime lab monitors, conference room projectors, and printed advisor handouts. `#FAF9F6` warm archival paper ground reduces harsh white glare while letting `#FFFFFF` chart canvases step forward cleanly via a `1px` `#E6E4DD` hairline without drop shadows. Primary actions use near-black graphite ink (`#18181B`), never saturated blue/indigo buttons.
- **Dark Scene (`Deep Observatory` — `[data-theme="dark"]`):** Calibrated for late-night terminal/SSH GPU monitoring sessions. Built on `#090D16` deep obsidian-navy ground and `#111827` elevated chart surfaces with `#374151` interactive control outlines, zero neon halos, and two perceptually distinct secondary greys (`#CBD5E1` and `#94A3B8`, both `>= 6.2:1` contrast).
- **Directional Polarity Rule:** Color on metric deltas (`Δ vs SOTA`, `B - A`) encodes **scientific desirability (`isFavorable`)**, never raw arithmetic sign (`+` vs `-`). A latency or perplexity reduction (`-12.4%` when `higherIsBetter === false`) receives `--status-pos-ink`; a `0.00%` or undefined delta renders in neutral `--ink-muted` (`#63636B`) with an em-dash `—`.

---

## Typography

Two distinct typographic worlds govern the two domains, each strictly zero-CDN and offline-safe:

1. **Domain A (`Eureka-Nature-Baseline` Publication Figures):**
   - **Single Sans-Serif Chain:** `Helvetica -> Arial -> Liberation Sans -> DejaVu Sans` across every panel, axis, tick, legend, and diagram node. Zero serif mixing inside figures (except standard italic math variables `$x_i$`).
   - **1:1 Print Size Narrow Band (`5–7 pt` Body + `8 pt` Panel Labels):** Panel labels `a, b, c` at `8 pt Bold` upright lowercase without parentheses; axis titles at `7 pt Regular` Sentence case (`Quantity (unit)`); ticks, frameless legends, and annotations at `6 pt Regular`; absolute print floor `>= 5 pt`.
2. **Domain B (`Distill.pub × Nature` Portal UI):**
   - **Editorial Headings (`{typography.display.fontFamily}`):** Academic serif voice (`20–22px` page title, `18px` layer headings, `15.5px` core empirical finding lead) providing immediate monograph gravitas without landing-page oversized display type (`<= 24px` header rule).
   - **UI & Prose (`{typography.body.fontFamily}`):** Clean humanist sans-serif at `14px / 1.6` (`65–75ch` max reading measure on narrative blocks) and `12px` Sentence-case labels (hard UI floor `>= 11px`).
   - **Tabular Figures Everywhere (`font-variant-numeric: tabular-nums lining-nums`):** Mandatory on all KPI numbers (`30px` lead / `22px` siblings), table numeric columns (`13px`), confidence intervals (`±std`), badges, round IDs, and SVG axis ticks so digits align vertically to the pixel.

---

## Layout

- **Portal Shell Grid:** Centered `max-width: 1320px` container (`padding: 0 24px 64px` desktop; `0 16px 48px` mobile `<= 640px`).
- **First-Viewport Budget (`1440×900` Desktop):** Must answer the PI's primary question (*"Did this topic beat open-source SOTA under fair compute and clean-room audits?"*) above the fold without scrolling:
  1. Compact `48px` sticky Topbar (Geometric Vector Emblem + Project Title + Status Stamp + Theme / `中/EN` / Deep-Link tools) + `38px` Underline Topic Switcher (`1px` full-width bottom rule, `2px` `#18181B` active indicator — replacing bulky filled indigo pills).
  2. **Frameless 4-Column KPI Strip** (`76px` tall, `1px` top/bottom/vertical hairline dividers).
  3. **Inline 4-Seal Integrity Ledger Bar** (`36px` tall compact strip) + **Editorial Core Finding & 3-Column Hairline Pillars** (`~160px`).
  4. **Layer 2 Interactive Evolution Trajectory Header & Controls** visible at the bottom of the first viewport.
- **Heading Rhythm:** Always more vertical air above a section heading than below it (`margin-top: 32px; margin-bottom: 12px`).
- **Responsive Breakpoints:**
  - **Desktop (`>= 1101px`):** 4-col KPI strip, 3-col hairline pillars, side-by-side 2-up `domain_insights` SVG grid, full Booktabs tables.
  - **Tablet (`641px–1100px`):** 2×2 KPI strip (even grid, zero orphan half-row), 1-col pillars, full-width charts, horizontal scroll inside `.table-wrap` with sticky first column.
  - **Mobile (`375×812` / `<= 640px`):** Zero horizontal page scroll (`overflow-x: clip` on body); Topbar actions collapse cleanly with `>= 44×44px` touch targets; Topic switcher scrolls horizontally inside its own bar; KPI strip folds to clean 2×2 hairline grid (`Champion` top-left); Chart controls stay on **one single compact row** above full-width (`190px`-tall) SVG canvas; Tables maintain sticky identity column inside horizontally scrollable frame or 2-line stacked summary mode.

---

## Elevation & Depth

- **Flat Archival Surfaces (`0` Resting Shadows):** Cards, chart canvases, and tables use **zero `box-shadow`**. Surface separation relies strictly on `1px solid var(--border)` hairlines or a single tone step (`#FAF9F6` paper ground vs `#FFFFFF` chart canvas; `#090D16` vs `#111827` in dark mode).
- **Floating Overlays Only:** Subtle offset shadows are permitted exclusively on transient floating layers:
  - `.svg-tooltip`: `box-shadow: 0 4px 12px rgba(24, 24, 27, 0.08)` (light) / `0 6px 16px rgba(0, 0, 0, 0.45)` (dark), `1px solid var(--border-strong)`.
  - `.lightbox-inner`: `box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35)` over `rgba(9, 13, 22, 0.82)` dim backdrop (no `backdrop-filter: blur()` glassmorphism).
- **Zero Dark-Mode Glow:** `0px`-offset colored glows (`box-shadow: 0 0 12px ...`) and radial spotlight gradients are strictly forbidden.

---

## Shapes

- **Tight Technical Radius Scale:**
  - `0px` (`{rounded.none}`): KPI hairline strip, Booktabs three-line tables, topic underline tabs, bar chart columns (square corners on baseline).
  - `2px` (`{rounded.xs}`): Table bottom micro-bars, inline status tags.
  - `4px` (`{rounded.sm}`): Buttons, segmented switches, filter chips, search inputs, figure canvases.
  - `6px` (`{rounded.md}`): Floating SVG tooltips, attempt archive rows, modal lightbox frame.
- **Anti-Nesting Geometry:** Never place a bordered rounded box inside another bordered rounded box. Inner subdivisions use `1px` hairlines (`border-top` / `border-right`) with `0px` radius.

---

## Components

Every interactive component in `lib-portal-renderer.mjs` implements explicit `:hover`, `:focus-visible` (`2px solid var(--data-ours); outline-offset: 2px`), `:active`, `:disabled` (`opacity: 0.48; cursor: not-allowed` with explanatory `title`), **5 data states** (`Loading`, `Empty`, `Error`, `Partial`, `Success`), **`375×812` mobile safety**, and **F5 state persistence**. Complete DOM/SVG blueprints for the four core components are specified in **Domain B (§B.4)** below.

---

## Do's and Don'ts

### Do
- **Do** create every Matplotlib and Draw.io figure at exact 1:1 Nature physical column width (`89 mm`, `120 mm`, or `183 mm`, height `<= 170 mm`) with `pdf.fonttype = 42`, `ps.fonttype = 42`, and `svg.fonttype = 'none'`.
- **Do** triple-encode every multi-series plot (`Okabe-Ito HEX` + `linestyle` + `3 pt marker shape`) and verify legibility in the companion `*_gray.png` / Lightbox `B&W Print Check` mode.
- **Do** overlay semi-transparent jittered individual run scatter points (`3 <= n <= 15`) on bar and box/violin plots, keeping bar Y-axes anchored at `0`.
- **Do** keep total colored pixels in the Portal UI `<= 4%`, reserving `#0072B2` / `#D55E00` / `#009E73` strictly for empirical data marks while rendering KPIs as unboxed hairline typography and tables as pure vertical-line-free Booktabs.
- **Do** normalize exported `.svg` files from the Portal to canonical `#FFFFFF` paper ground and print Okabe-Ito HEX values regardless of whether the user's browser is currently in Dark Mode.

### Don't
- **Don't** include any in-figure title (`ax.set_title`, `fig.suptitle`, Draw.io top title banner, or `"Figure 1: ..."` inside the artwork) — titles belong exclusively in `\caption{}` / `figure-manifest.json`.
- **Don't** use `(a)`, `(b)`, uppercase `A, B`, or italic `*a*` panel labels, and **never** put a panel label `a` on a single-panel figure.
- **Don't** use SciencePlots' closed 4-spine black box, inward ticks, `text.usetex = True`, `jet`/`rainbow` colormaps, red-vs-green encoding, drop shadows (`shadow=1`), gradients, 3D bars, or `< 0.25 pt` hairlines.
- **Don't** render solid colored single-letter squares (`"E"`), decorative emojis (`🏆/✅/❌/⚠️/🔬/🧭`), SaaS violet/indigo chrome (`#3730a3`), zebra-striped tables, or nested Bento cards-inside-cards in `lib-portal-renderer.mjs`.
- **Don't** embed any personal host home directory or hardcoded desktop application install path (always resolve `os.homedir()` / `stateRoot()` / `PATH` dynamically) or external CDN URL (`https://fonts.googleapis.com`, `unpkg`, `jsdelivr`) anywhere in `plugin/**`.

---

## Motion

- **Approach:** `minimal-functional` — App screens have no entrance choreography (`app-screens.md` §2.8). Content renders immediately in `< 50ms` with zero fade-in delay.
- **Easing & Duration:**
  - Micro hover / button border / active pill: `100ms ease-out`
  - **The One Authored Interaction Moment:** Hovering or clicking an attempt node on the Evolution SVG canvas triggers a `140ms cubic-bezier(0.22, 1, 0.36, 1)` **Ancestor Lineage Illumination** — non-ancestor branches recede to `opacity: 0.22` while the candidate's causal parent chain (`R0 -> ... -> Winner`) lights up in `#0072B2` solid / `#009E73` donor-dashed vector strokes.
  - Lightbox open/close & B&W grayscale filter switch: `150ms ease-out`.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables all transitions (`transition-duration: 0.01ms !important; scroll-behavior: auto !important`).

---

## Domain A: Eureka-Nature-Baseline Scientific Visualization System

> **Target Modules (Wave 2 `be-dev-1` & `be-dev-2`):**
> `plugin/skills/eureka-research-swarm/scripts/styles/eureka-nature.mplstyle`, `eureka_viz.py`, `plot_evolution.py`, `references/visual-design/{01-nature-figure-standard,02-drawio-svg-architecture,03-python-data-plots}.md`, `plugin/hooks/lib-figure-lint.mjs`, `visualizer/SKILL.md`, and `art-critic/SKILL.md`.

### A.1 Physical Canvas Dimensions & 1:1 Print Conversion Table

All figures MUST be initialized at **1:1 target print dimensions** (`1 in = 25.4 mm`, `1 in = 72 pt` PostScript / SVG user units). Drawing oversized canvases (e.g. `10 × 6 in`) and scaling down in LaTeX `\includegraphics[width=\columnwidth]` shrinks `10 pt` text to an illegible `3.5 pt` and `0.5 pt` strokes into `< 0.18 pt` hairlines.

| Preset Key (`width=`) | Springer Nature Spec | Exact Millimeters | Exact Inches (`mm / 25.4`) | Rounded `.mplstyle` `figsize` Width | PostScript / SVG `viewBox` (`72 pt/in`) | Draw.io `1:1` Logical Grid (`96 px/in` @ `scale=1`) | `600 dpi` Preview Raster Width | Typical Use Cases |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`single`** | 1-Column Width | **`89 mm`** | **`3.5039 in`** | **`3.50 in`** | `252.3 pt` | `336 px` (or `2×` `672 px` with `14–16 px` font locked to `7–8 pt` print) | `2,102 px` | Single convergence curve, single bar/slice comparison, compact ablation, ECDF, confusion matrix |
| **`1.5col`** | 1.5-Column Width | **`120 mm`** | **`4.7244 in`** | **`4.72 in`** | `340.2 pt` | `454 px` (or `2×` `908 px`) | `2,835 px` | Asymmetric 2-panel plot, wide Pareto scatter with direct labels, medium pipeline |
| **`double`** | 2-Column Full Width | **`183 mm`** | **`7.2047 in`** | **`7.20 in`** | `518.7 pt` | `692 px` (or `2×` `1,384 px`) | `4,323 px` | Full system architecture / pipeline strip, `1×3` or `2×2` multi-panel composite, 3D surface + 2D contour pair |
| **`max_height`** | Maximum Page Depth | **`<= 170 mm`** | **`<= 6.6929 in`** | **`<= 6.69 in`** | `<= 481.9 pt` | `<= 642 px` (at `1×`) | `<= 4,016 px` | Hard vertical ceiling leaving room for Nature `\caption{}` on the same page |

**Standard Aspect Ratios (`width × height` in inches):**
- `single` Golden Quantitative Plot: `3.50 × 2.35 in` (`89 × 59.7 mm`)
- `single` Square Matrix / Heatmap: `3.50 × 3.20 in` (`89 × 81.3 mm`, including colorbar)
- `1.5col` Wide Plot: `4.72 × 2.85 in` (`120 × 72.4 mm`)
- `double` `1×2` Side-by-Side Composite: `7.20 × 2.65 in` (`183 × 67.3 mm`)
- `double` `1×3` Small Multiples: `7.20 × 2.25 in` (`183 × 57.2 mm`)
- `double` `2×2` Multi-Panel Grid: `7.20 × 4.80 in` (`183 × 121.9 mm`)

---

### A.2 Typography, Sentence-Case Grammar & Editable Vector Font Tokens

| Visual Role | Font Family Stack | Print Size (`pt`) | Weight & Style | Color HEX | Exact Formatting & Placement Contract |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Global Font Chain** | `Helvetica -> Arial -> Liberation Sans -> DejaVu Sans` | — | Sans-serif only | — | `font.family: sans-serif`; `mathtext.fontset: custom` (`mathtext.rm: Helvetica/Arial`, `mathtext.it: Helvetica:italic`). **Never** set `text.usetex: True`. |
| **In-Figure Top Title** | *FORBIDDEN* | **`0 pt` (BANNED)** | — | — | **Zero `ax.set_title` / `fig.suptitle` / top banner.** Only exception: homogeneous small-multiples condition tag (`6.5 pt Regular`, `#222222`, noun/dataset token like `WikiText-103`, never a sentence). |
| **Multi-Panel Label (`a, b, c`)** | Same sans-serif chain | **`8 pt`** | **Bold (`700`), Upright (Roman)** | `#111111` | **Lowercase without parentheses**: `a`, `b`, `c`, `d` (NEVER `(a)`, `A`, or italic). Anchored top-left outside Y-axis label & plot box (`(-10 pt, +6 pt)` physical offset from top-left spine corner). **Omitted on 1-panel figures.** |
| **Axis Title (`xlabel`, `ylabel`)** | Same sans-serif chain | **`7 pt`** | Regular (`400`) | `#222222` | **Sentence case** + **`Quantity (unit)`** in round parentheses: `Inference latency (ms)`, `Validation accuracy (%)`, `Training budget (GPU h)`. Forbidden: `Latency / ms`, `Inference Latency`, bare `t`. |
| **Tick Labels & Frameless Legend** | Same sans-serif chain | **`6 pt`** | Regular (`400`) | `#222222` | `legend.frameon: False`, `legend.numpoints: 1`, `legend.handlelength: 1.8`. `ScalarFormatter(useOffset=False)` — forbid `+1e3` corner multipliers; fold scale into unit (`10^3 tokens/s` or `ms`). |
| **In-Plot Callouts / `Δ` Tags / Diagram Text** | Same sans-serif chain | **`6 pt`** (`5.5–6.5 pt`) | Regular (`400`) | `#333333` | Horizontal text only (`0°` rotation; `90°` allowed solely on Y-axis title). Direct tail labels preferred for `2–3` well-separated curves. |
| **Hard Minimum Print Floor** | Same sans-serif chain | **`>= 5 pt`** | Regular (`400`) | `#333333` | Any rendered glyph `< 5.0 pt` at final `89/120/183 mm` width is an automatic `viz-check` / `@res-art-critic` failure (`REVISE_TYPOGRAPHY`). |
| **Math Variables vs. SI Units** | Italic variable / Upright unit | `6–7 pt` | Italic `$x_i$` / Roman `$\mathrm{ms}$` | `#222222` | Variables italic (`$n$`, `$d_{\mathrm{model}}$`, `$\tau$`); units, numbers, operators, and descriptive subscripts roman (`$\mathrm{GB}$`, `5 mm` thin space, SI prefix attached `kHz`). |
| **Vector Embedding & Color Space** | TrueType (`Type 42`) / Raw SVG `<text>` | — | Editable RGB | RGB | `pdf.fonttype: 42`, `ps.fonttype: 42`, `svg.fonttype: none`, `savefig.dpi: 600` (for preview PNG & selective `rasterized=True` heavy 3D/10k-scatter data layers only). |

---

### A.3 Coordinate Axes, Ticks, Grid & 3-Tier Stroke Hierarchy

> **Critical Correction over `SciencePlots` (`nature.mplstyle`):** Upstream `SciencePlots` inherits a closed 4-sided black box (`top/right spines = True`) and inward ticks (`direction = 'in'`) from `science.mplstyle`, plus `text.usetex = True`. `Eureka-Nature-Baseline` overrides all three to match authentic *Nature* & *Nature Methods* layout rules.

| Element | Parameter / `.mplstyle` Key | Exact Token Value | Visual & Exception Rules |
| :--- | :--- | :--- | :--- |
| **Open L-Shaped Spines** | `axes.spines.top` / `axes.spines.right` | **`False` / `False`** | Only left and bottom spines drawn (`True`). *Sole exception*: `heatmap` / confusion matrix / qualitative image cells use a `0.5 pt` `#222222` 4-sided bounding frame. |
| **Spine Stroke & Color** | `axes.linewidth` / `axes.edgecolor` | **`0.55 pt`** (`0.5–0.6 pt`) / **`#222222`** | Crisp dark charcoal `#222222` avoids harsh black ink bleed against `1.0 pt` data curves. |
| **Outward Major Ticks** | `xtick.direction`, `ytick.direction` | **`out`** (`size: 2.5 pt`, `width: 0.55 pt`) | Ticks point outward so they never pierce data curves or `bottom=0` bars. Pad `tick.major.pad: 2.5 pt`. |
| **Minor Ticks** | `xtick.minor.visible`, `ytick.minor.visible` | **`False`** (linear) / **`True`** (log axis: `size: 1.5 pt`, `width: 0.45 pt`) | Keep linear axes clean; enable minor outward ticks automatically on logarithmic axes to signal non-linear spacing. |
| **Background & Grid** | `axes.facecolor` / `axes.grid` | **`#FFFFFF`** / **`False` (No Grid)** | Pure white plot area (`savefig.facecolor: white`). If an explicit wide-span plot opts into horizontal reading guides: `axis='y'`, `0.4 pt`, solid `#EAEAEA`, `zorder=0`. |
| **Tier 1 Stroke — Primary Data** | `lines.linewidth` (Champion / Main Flow) | **`1.05 pt`** (`1.0–1.1 pt`) | Reserved for `Ours / Champion` curve, Pareto frontier envelope, and primary pipeline arrows. |
| **Tier 2 Stroke — Secondary / Reference** | Secondary series / SOTA & R0 reference lines | **`0.80 pt`** (series) / **`0.60 pt`** (reference `--`) | Baseline/SOTA reference lines use `0.60 pt` dashed (`(4.0, 2.5)`), labeled directly or in frameless legend. |
| **Tier 3 Stroke — Structure & Uncertainty** | Spines, ticks, error bars, box outlines, diagram borders | **`0.55 pt`** (`0.5–0.6 pt`, `capsize: 2.0 pt`) | Error bar caps `2.0 pt` half-width; diagram module borders `0.6–0.75 pt` (Draw.io `strokeWidth=1` at print scale). |
| **Forbidden Stroke Extremes** | Hairline floor & chunky ceiling | **BANNED: `< 0.25 pt` or `> 1.8 pt`** | Any stroke `< 0.25 pt` vanishes in offset print/PDF preview; any stroke `> 1.8 pt` creates clumsy AI-chart blotches. |

---

### A.4 Okabe-Ito 8-Color HEX × Linestyle × Marker Triple-Encoding Table

Every quantitative multi-series plot MUST encode each series across **three independent channels** (**CVD-safe Okabe-Ito color** + **dash pattern** + **distinct `3.0 pt` marker geometry**) so the figure remains 100% unambiguous for red-green color-blind reviewers (~8% of male readers) and in grayscale (`*_gray.png`).

| Cycle Rank | Okabe-Ito Canonical Name | Exact HEX | Exact RGB `(R, G, B)` | BT.709 Rel. Luminance `Y` | Assigned Scientific Semantic Role | Matplotlib / SVG Linestyle (`dash`) | Marker Shape (`ms = 2.8–3.2 pt`) | Confidence Ribbon / Bar Fill Alpha |
| :-: | :--- | :---: | :---: | :---: | :--- | :--- | :--- | :--- |
| **1** | **Blue** *(Hero Default)* | **`#0072B2`** | `(0, 114, 178)` | `0.151` | **Proposed Method (`Ours` / `Champion`)** | Solid `'-'` (`none`) · `1.05 pt` | Filled Circle `'o'` (`ms=3.0`) | `alpha = 0.18` (`#0072B2`) |
| **2** | **Vermillion** | **`#D55E00`** | `(213, 94, 0)` | `0.228` | **Best Open-Source SOTA / Primary Challenger / Negative Ablation Drop** | Dashed `'--'` (`4.0, 1.8`) · `0.90 pt` | Filled Square `'s'` (`ms=2.8`) | `alpha = 0.15` (`#D55E00`) |
| **3** | **Bluish Green** | **`#009E73`** | `(0, 158, 115)` | `0.256` | **Complementary Donor / Strong Baseline #2 / Positive Gain** | Dash-dot `'-.'` (`4.0, 1.5, 1.0, 1.5`) · `0.85 pt` | Filled Up-Triangle `'^'` (`ms=3.1`) | `alpha = 0.15` (`#009E73`) |
| **4** | **Orange** | **`#E69F00`** | `(230, 159, 0)` | `0.402` | **Compute-Matched Enhanced Baseline (`E1`) / Ablation Variant A** | Dotted `':'` (`1.3, 1.5`) · `0.90 pt` | Filled Diamond `'D'` (`ms=2.7`) | `alpha = 0.16` (`#E69F00`) |
| **5** | **Reddish Purple** | **`#CC79A7`** | `(204, 121, 167)` | `0.304` | **Baseline #3 / Subgroup Slice / Secondary Regime** | Long-dash `(6.0, 2.0)` · `0.85 pt` | Filled Down-Triangle `'v'` (`ms=3.1`) | `alpha = 0.15` (`#CC79A7`) |
| **6** | **Sky Blue** | **`#56B4E9`** | `(86, 180, 233)` | `0.422` | **Prior Architecture Family / Auxiliary Baseline #4** | Dense-dash `(2.4, 1.4)` · `0.85 pt` | Hollow Circle `'o'` (`mfc='#FFFFFF'`, `mec='#56B4E9'`, `mew=0.75`) | `alpha = 0.18` (`#56B4E9`) |
| **7** | **Black** *(Structural Anchor)* | **`#000000`** | `(0, 0, 0)` | `0.000` | **Theoretical Upper Bound / Oracle / `R0` Initial Anchor** | Dash-dot-dot `(4.0, 1.4, 1.0, 1.4, 1.0, 1.4)` · `0.75 pt` | Cross / X `'x'` (`ms=3.2`, `mew=0.8`) | `alpha = 0.10` (`#000000`) |
| **8** | **Yellow** *(Surface-Guarded)* | **`#F0E442`** | `(240, 228, 66)` | `0.786` | **8th Categorical Fill ONLY (Requires Dark Edge on White)** | Solid with dark border / **NEVER bare line or text on `#FFFFFF`** | Filled Pentagon `'p'` with **`mec='#333333'`, `mew=0.65 pt`** (`ms=3.4`) | Bar/box fill `#F0E442` + `0.55 pt #555555` edge |

> **White-Background Guardrail for `#F0E442` & Pruned Neutral Grey:** Because Okabe-Ito Yellow (`#F0E442`) has `1.28:1` contrast against `#FFFFFF`, `eureka_viz.py` places it 8th in the qualitative cycle and enforces a `0.65 pt #333333` outline whenever used as a bar/marker fill; for inactive/pruned baselines (`PRUNED` / constant ablation context), use **Recessed Neutral Grey `#8C8C94`** (`RGB 140, 140, 148`, hollow circle `mfc='#FFFFFF'`, `0.6 pt`).

**Continuous & Diverging Colormap Rules & Statistical Overlays:**
- **Sequential (0 -> Max, Attention, Density, Confusion Matrix):** `viridis` (default) or `cividis` (maximum CVD fidelity); optional `cmcrameri.batlow` when installed. Always include a `6 pt` labeled colorbar (`Quantity (unit)`). Confusion matrices MUST normalize **row-wise across True class (`axis=1`)** (`Y = True label`, `X = Predicted label`) with automatic contrast-flipped cell text (`#FFFFFF` on dark cells, `#222222` on light cells).
- **Diverging (Signed Residuals, Correlation, $\Delta$ vs Baseline):** `RdBu_r` or `coolwarm` (optional `cmcrameri.vik`) locked strictly to the true neutral zero midpoint via `matplotlib.colors.TwoSlopeNorm(vmin=..., vcenter=0.0, vmax=...)`.
- **Small-Sample Individual Data Overlay (`3 <= n <= 15` Seeds / Runs):** All bar charts (`bottom=0` mandatory) and box/violin plots (`inner='quart'`) with `3 <= n <= 15` independent runs MUST overlay individual run scatter points (`ms = 2.3 pt`, `alpha = 0.65`, horizontal deterministic seed-jitter `±0.11 × bar_width`, `mec='#222222'`, `mew=0.35 pt`) beneath/beside the `0.55 pt` error bar (`s.d.` or `95% CI` explicitly named in `figure-manifest.json`).

---

### A.5 Draw.io & Clean Academic SVG Concept/Architecture Diagram Token Table

System architectures, method pipelines, ISO 5807 control flowcharts, and 2D stacked feature-map diagrams MUST use **Pale-Tint Fill + Darker Same-Hue Stroke + `#333333` Sans-Serif Text** (Transformer Fig. 1 pixel convention). **Pure `#000000` borders around pale-tinted boxes are strictly forbidden.**

| Group # | Semantic Module Role (Enforce 1 Meaning = 1 Color Across Whole Paper) | Pale-Tint Fill HEX | Darker Same-Hue Stroke HEX | Text Color HEX | Draw.io `mxCell` Style Snippet (`compressed="false"`, `shadow=0`) |
| :-: | :--- | :---: | :---: | :---: | :--- |
| **1** | **Headline Contribution / Attention / Novel Operator** *(Focal Accent)* | **`#FFE6CC`** | **`#D79B00`** | **`#333333`** | `rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#FFE6CC;strokeColor=#D79B00;fontColor=#333333;strokeWidth=1;shadow=0;sketch=0;` |
| **2** | **Core Backbone / Model Layer / Conv / FFN** | **`#DAE8FC`** | **`#6C8EBF`** | **`#333333`** | `rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#DAE8FC;strokeColor=#6C8EBF;fontColor=#333333;strokeWidth=1;shadow=0;sketch=0;` |
| **3** | **Data Stream / Activation / Softmax / Verified State** | **`#D5E8D4`** | **`#82B366`** | **`#333333`** | `rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#D5E8D4;strokeColor=#82B366;fontColor=#333333;strokeWidth=1;shadow=0;sketch=0;` |
| **4** | **Output Head / Linear Projection / Loss Objective** | **`#E1D5E7`** | **`#9673A6`** | **`#333333`** | `rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#E1D5E7;strokeColor=#9673A6;fontColor=#333333;strokeWidth=1;shadow=0;sketch=0;` |
| **5** | **Input Embedding / Tokenization / Representation** | **`#F8CECC`** | **`#B85450`** | **`#333333`** | `rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#F8CECC;strokeColor=#B85450;fontColor=#333333;strokeWidth=1;shadow=0;sketch=0;` |
| **6** | **Lightweight Gate / Add & Norm / Residual Adapter** | **`#FFF2CC`** | **`#D6B656`** | **`#333333`** | `rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#FFF2CC;strokeColor=#D6B656;fontColor=#333333;strokeWidth=1;shadow=0;sketch=0;` |
| **7** | **Frozen Pretrained Block / Normalization / Outer `N×` Repeat Panel** | **`#F5F5F5`** *(Outer container: `#F2F2F2`)* | **`#999999`** | **`#333333`** | `rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#F5F5F5;strokeColor=#999999;fontColor=#333333;strokeWidth=1;dashed=1;shadow=0;` |

**Structural Diagram Invariants (Draw.io Raw XML & Headless Clean Academic SVG Fallback):**
- **Color Budget:** At most **`<= 4` chromatic semantic groups** in any single architecture diagram; all structural framing, frozen blocks, and outer `N×` repeat containers use Group 7 (`#F5F5F5` / `#F2F2F2` + `#999999`).
- **Z-Order Stacking (Back -> Front):** `1. Outer #F2F2F2 Repeat Container` < `2. Pale-Tint Module Boxes` < `3. #555555 Orthogonal Flowline Arrows` < `4. #333333 Text & Tensor Dimension Labels` (never occluded by lines).
- **Flowlines & Arrows:** Color **`#555555`**, stroke `0.75–1.0 pt`, **single filled classic triangle head (`6–8 pt`)** across the entire figure; solid = forward data/tensor flow, dashed = backpropagation / gradient / feedback / optional path; explicit fixed perimeter anchors (`exitX/exitY/entryX/entryY` with `orthogonalEdgeStyle=1;rounded=1;jettySize=auto;`). **Single primary flow axis** (`L -> R` for pipelines; `B -> T` permitted for neural compute graphs; zero upward-then-downward zigzagging).
- **Neural Feature Maps & Operators:** Draw feature tensors as **2D stacked thin rectangular slabs** (2–3 offset rectangles, schematic thickness) with tensor shape (`B × L × d` or `H × W × C`) in frameless `6 pt` `#333333` text **outside below** the slab; element-wise merge as `14×14 px` circle `⊕` (`fillColor=#FFFFFF;strokeColor=#555555`); repeated blocks drawn **once** inside a `#F2F2F2` container labeled `N×` outside.
- **Zero-Crash XML Hygiene:** `mxfile compressed="false"`, HTML `<sub>`/`<sup>` for subscripts/superscripts (avoiding headless Draw.io MathJax glyph-drop bug), and strict ban on JavaScript `Object.prototype` / `Array.prototype` names (`concat`, `length`, `name`, `constructor`, `toString`, `valueOf`, `__proto__`, `prototype`) as `mxCell id` attributes.

---

### A.6 The 12-Rule Anti-Ugly Figure Blacklist (`Eureka-Nature-Baseline` Gate)

Any figure hitting even one row below MUST be blocked by `lib-figure-lint.mjs` (`research-ledger-cli.mjs viz-check`) or rejected by `@res-art-critic` (`<= 3`-strike loop):

| # | Forbidden Anti-Pattern ("Ugly / Desk-Reject Tell") | Root Visual / Scientific Harm | Automated `lib-figure-lint.mjs` Check | `@res-art-critic` Verdict Code |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **In-Figure Top Title / Banner** (`ax.set_title`, `fig.suptitle`, `"Figure 1: ..."`, Draw.io `y:0..40` header bar) | Duplicates LaTeX `\caption{}`, wastes 15% vertical print depth, screams amateur notebook export. | AST/Regex scan on `.py`/`.svg`/`.drawio` for `suptitle`, `Figure \d`, top-centered `font-size >= 10pt` header text. | `REVISE_TYPOGRAPHY` |
| **2** | **Wrong Panel Labels** (`(a)`, `A`, italic `*a*`, or labeling a single-panel figure `a`) | Violates Springer Nature house style (`8 pt Bold` upright lowercase `a, b, c`; single panel unlabeled). | Regex check on panel label `<text>` nodes & `figure-contract.json` `panel_count === 1` guard. | `REVISE_TYPOGRAPHY` |
| **3** | **Arbitrary Non-Print Canvas Scaling** (e.g. `figsize=(10, 6)` or `12–14 pt` oversized fonts shrunk later) | Causes post-reduction font sizes `< 5 pt` or clumsy giant labels inconsistent across panels. | Verify SVG `width`/`viewBox` & PDF `/MediaBox` match `89 / 120 / 183 mm` (`±1.5 mm`) and `height <= 170 mm`. | `REVISE_LAYOUT` |
| **4** | **PDF Type 3 Bitmap Fonts or Outlined Dead SVG Paths** (`pdf.fonttype=3` or `svg.fonttype='path'`) | Type 3 blurs in print and triggers ACM/IEEE/Nature desk rejection; outlined paths violate Nature editable text rule. | Binary scan `.pdf` for `/Subtype\s*/Type3`; scan `.svg` requiring live `<text>` nodes when labels exist. | `REVISE_TYPOGRAPHY` |
| **5** | **Closed 4-Sided Black Box, Inward Ticks, or Heavy Dark Gridlines** | Traps data inside visual prison; inward ticks collide with `y=0` bars and outer curves. | Check `.mplstyle` / SVG spine count (top/right spines absent on cartesian plots) & grid stroke obscurity. | `REVISE_LAYOUT` |
| **6** | **`jet` / `rainbow` / `hsv` Colormaps or Red-vs-Green Semantic Pairs** | Creates up to `7.5%` perceptual false boundaries, unreadable to ~8% CVD male reviewers, collapses in B&W. | Block `cmap=['"]?(jet|rainbow|hsv|gist_rainbow)` and pure red/green hex pairs without lightness separation. | `REVISE_PALETTE` |
| **7** | **Color-Only Single-Channel Series Encoding (Fails B&W Grayscale)** | Indistinguishable when printed in grayscale or viewed with deuteranopia/protanopia. | Require companion `*_gray.png` existence; verify distinct `stroke-dasharray` / marker symbols across series. | `REVISE_PALETTE` |
| **8** | **Truncated Non-Zero Bar Chart Baseline or Naked Small-Sample Mean Bars (`3 <= n <= 15`)** | Truncated bars exaggerate trivial deltas (`88.1% vs 88.4%` looks `4×` taller); naked bars hide run variance. | Verify bar baseline includes `0` and small-sample contracts (`3 <= n <= 15`) render individual scatter + error bars. | `REVISE_LAYOUT` |
| **9** | **Chartjunk: Drop Shadows, Gradients, 3D Bars/Cubes, Hand-Drawn `sketch=1`, Pure `#000` Box Borders** | Lowers data-ink ratio; Nature explicitly flags *Shadowing* and *3D effects* as common figure errors. | Block Draw.io `shadow=1`, `sketch=1`, `gradientColor=`, SVG `<feDropShadow>`, and `fillColor=#...` with `strokeColor=#000000`. | `REVISE_PALETTE` |
| **10** | **Missing Axis Units, Slash Ratios (`Latency / ms`), Title-Case Spam, or `+1e3` Corner Offsets** | Ambiguous physical quantities; floating `1e-3` corner text gets misread or cropped. | Inspect axis `<text>` / contract `x_label`/`y_label` for `Quantity (unit)` pattern and absence of `1e+` offset node. | `REVISE_TYPOGRAPHY` |
| **11** | **Unaligned Multi-Panel `comparison_group` Scales or Unnormalized Confusion Matrices** | Autoscale across peer panels deceives visual comparison; unnormalized confusion matrices obscure per-class recall. | Validate `figure-contract.json` `comparison_group` shared `ylim`/`ticks`/`vmin`/`vmax` before rendering. | `REVISE_LAYOUT` |
| **12** | **Text Collision, Clipped Legend/Labels, or Draw.io Reserved JS Prototype `mxCell id`s** | Overlapping labels destroy credibility; `id="concat"` or `id="length"` silently crashes mxGraph rendering. | Block reserved JS prototype IDs in `.drawio`; `@res-art-critic` multimodal pixel check rejects any glyph overlap/clipping. | `REVISE_LAYOUT` |

---

## Domain B: Distill.pub × Nature Academic Observatory UI System (`lib-portal-renderer.mjs`)

> **Target Modules (Wave 2 `fe-dev`):**
> `plugin/hooks/lib-portal-renderer.mjs`, `plugin/hooks/lib-portal-collector.mjs`, and `docs/{index.html, eureka-showcase-standalone.html}` synchronization.
> **Hard Architectural Constraints Preserved:** `100%` zero external CDN / webfont / script requests; strict CSP (`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'`); `< 50ms` offline `file://` load; safe `document.createElement` / `textContent` DOM construction; strict single-topic share redaction.

### B.1 Dual-Theme Complete CSS Token Specification & `@media print` Stylesheet

Replace the legacy Tailwind slate/indigo `:root` block (`lib-portal-renderer.mjs` `L717-763`) with the following complete dual-theme academic token sheet:

```css
:root {
  /* 1. Surfaces & Structural Hairlines — Archival Warm Paper (Default Light) */
  --bg: #FAF9F6;
  --surface: #FFFFFF;
  --surface-subtle: #F4F3EE;
  --surface-active: #EBE9E2;
  --border: #E6E4DD;          /* 1px structural hairline (~1.18:1 on #FAF9F6) */
  --border-strong: #CFCBC2;   /* Interactive button / input / tooltip border */
  --rule-heavy: #18181B;      /* Booktabs 1.5px top/bottom rule & 2px active tab bar */

  /* 2. Typography Ink Hierarchy (All >= 4.5:1 WCAG AA on --bg and --surface) */
  --ink: #18181B;             /* 17.1:1 primary graphite ink */
  --ink-secondary: #3F3F46;   /* 9.8:1 body prose & table cells */
  --ink-muted: #63636B;       /* 5.6:1 labels, metadata, axis ticks, placeholders */

  /* 3. Neutral Chrome Controls (Zero violet/indigo UI buttons) */
  --btn-primary-bg: #18181B;
  --btn-primary-ink: #FAF9F6;

  /* 4. Empirical Data Tokens ONLY (<= 4% viewport pixels · Okabe-Ito Exact) */
  --data-ours: #0072B2;                      /* Champion / Proposed Method */
  --data-ours-ribbon: rgba(0, 114, 178, 0.16);
  --data-ours-microbar: rgba(0, 114, 178, 0.24);
  --data-ours-microbar-best: rgba(0, 114, 178, 0.52);
  --data-sota: #D55E00;                      /* Best Open-Source SOTA Reference & Negative Drop */
  --data-donor: #009E73;                     /* SOTA-Beating Verification & Complementary Donor */
  --data-ablation: #E69F00;                  /* E1 Matched Baseline / Ablation Step */
  --data-aux: #CC79A7;                       /* Secondary Slice / Subgroup */
  --data-sky: #56B4E9;                       /* Auxiliary Series */
  --data-pruned: #8C8C94;                    /* Pruned / Eliminated Branch */
  --chart-grid: #EAE8E1;                     /* Faint 1px horizontal SVG guide */

  /* 5. Restrained Semantic Status Pills (Pale Tint + Same-Hue Dark Ink >= 4.5:1) */
  --status-pos-ink: #065F46;
  --status-pos-bg: #ECFDF5;
  --status-pos-border: #A7F3D0;
  --status-warn-ink: #92400E;
  --status-warn-bg: #FFFBEB;
  --status-warn-border: #FDE68A;
  --status-neg-ink: #991B1B;
  --status-neg-bg: #FEF2F2;
  --status-neg-border: #FECACA;
  --status-neu-ink: #3F3F46;
  --status-neu-bg: #F4F3EE;
  --status-neu-border: #E6E4DD;

  /* 6. Offline Typography Stacks & Geometry */
  --font-serif: "Source Serif 4", Charter, "Bitstream Charter", "Iowan Old Style", "Sitka Text", Georgia, "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", serif;
  --font-sans: "Source Sans 3", "IBM Plex Sans", "Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  --font-mono: "JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
}

[data-theme="dark"] {
  /* Deep Observatory — Zero neon glow, two distinct readable greys */
  --bg: #090D16;
  --surface: #111827;
  --surface-subtle: #172033;
  --surface-active: #1E293B;
  --border: #1F2937;
  --border-strong: #374151;
  --rule-heavy: #E5E7EB;

  --ink: #F3F4F6;             /* 16.4:1 */
  --ink-secondary: #CBD5E1;   /* 11.8:1 */
  --ink-muted: #94A3B8;       /* 6.2:1 */

  --btn-primary-bg: #F3F4F6;
  --btn-primary-ink: #090D16;

  /* Luminance-lifted Okabe-Ito screen tokens for #111827 canvas (SVG file export normalizes back to print HEX) */
  --data-ours: #56B4E9;
  --data-ours-ribbon: rgba(86, 180, 233, 0.18);
  --data-ours-microbar: rgba(86, 180, 233, 0.24);
  --data-ours-microbar-best: rgba(86, 180, 233, 0.50);
  --data-sota: #E69F00;
  --data-donor: #2DD4BF;
  --data-ablation: #F59E0B;
  --data-aux: #E08BB9;
  --data-sky: #7DD3FC;
  --data-pruned: #64748B;
  --chart-grid: #1F2937;

  --status-pos-ink: #6EE7B7;
  --status-pos-bg: rgba(6, 95, 70, 0.30);
  --status-pos-border: rgba(110, 231, 183, 0.28);
  --status-warn-ink: #FCD34D;
  --status-warn-bg: rgba(146, 64, 14, 0.30);
  --status-warn-border: rgba(252, 211, 77, 0.28);
  --status-neg-ink: #FCA5A5;
  --status-neg-bg: rgba(153, 27, 27, 0.30);
  --status-neg-border: rgba(252, 165, 165, 0.28);
  --status-neu-ink: #CBD5E1;
  --status-neu-bg: #172033;
  --status-neu-border: #1F2937;
}

/* Themed Browser Surfaces (Selection, Focus Ring, Tabular Numerals) */
::selection { background: rgba(0, 114, 178, 0.18); color: var(--ink); }
:focus-visible { outline: 2px solid var(--data-ours); outline-offset: 2px; }
.num, .kpi-val, .kpi-std, th.num-col, td.num-col {
  font-variant-numeric: tabular-nums lining-nums;
}

/* Clean Advisor Handout / PDF Print Stylesheet */
@media print {
  :root, [data-theme="dark"] {
    --bg: #FFFFFF !important;
    --surface: #FFFFFF !important;
    --surface-subtle: #F8F8F6 !important;
    --border: #D4D4D8 !important;
    --rule-heavy: #000000 !important;
    --ink: #000000 !important;
    --ink-secondary: #27272A !important;
    --ink-muted: #52525B !important;
    --data-ours: #0072B2 !important;
    --data-sota: #D55E00 !important;
    --data-donor: #009E73 !important;
  }
  body { background: #FFFFFF !important; color: #000000 !important; font-size: 11pt; }
  .topbar .toolbar, .topic-bar, .filter-bar, .chart-controls, .table-actions, .lightbox, .toast {
    display: none !important;
  }
  .topbar { position: static !important; border-bottom: 1.5pt solid #000000 !important; padding: 0 0 8pt !important; }
  .shell { max-width: 100% !important; padding: 0 !important; }
  .kpi-strip, table.acad-table, .figure-card, .attempt-card { break-inside: avoid; page-break-inside: avoid; }
  .chart-wrap, .table-wrap { overflow: visible !important; }
}
```

---

### B.2 Geometric Vector Academic Emblem & Complete Emoji Replacement Map

1. **Geometric Vector Academic Emblem (`.brand-emblem` — Replaces `.brand-mark` `"E"` Box at `L771`, `L1271`):**
   - A `22×22px` transparent-ground inline `<svg viewBox="0 0 24 24" aria-hidden="true">` constructed via `svgEl()`:
     - Outer precision observatory meridian ring: `<circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--ink)" stroke-width="1.4"/>`
     - Bifurcating evolutionary trajectory from `R0` origin to pruned branch & promoted Pareto apex:
       - `<path d="M6.5 16.5 L11.5 12.5 L17.2 7.2" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-linecap="round"/>`
       - `<path d="M11.5 12.5 L16.5 14.8" fill="none" stroke="var(--ink-muted)" stroke-width="1.2" stroke-dasharray="2 2" stroke-linecap="round"/>`
     - Single Okabe-Ito discovery focal node (the only `2.4px` spot of color in the entire header): `<circle cx="17.2" cy="7.2" r="2.4" fill="var(--data-ours)"/>`
   - Zero colored background rectangle, zero single-letter monogram.

2. **Zero-Emoji Academic Glyph & Vector Replacement Table (All 8 Legacy Sites in `lib-portal-renderer.mjs`):**

| Legacy Code Location | Banned Emoji | Academic Observatory Replacement |
| :--- | :---: | :--- |
| `L1331`, `L1363` (Topic Switcher & Portfolio Matrix SOTA mark) | `🏆` (`\ud83c\udfc6`) | `6px` solid `--data-donor` (`#009E73`) geometric diamond SVG dot `◆` or compact `SOTA` micro-tag (`11px` `500` pale `--status-pos-bg` chip) |
| `L1501` (`sealNodes` Integrity Seals: Verified / Failed / Warning / Pending) | `✅ / ❌ / ⚠️ / ⏳` | `12×12px` `1.5px`-stroke monochrome/semantic vector icons (`check` polyline, `cross` lines, `triangle-alert` outline, `circle-dot` pending) inside `--status-*` pill |
| `L1552`, `L2517` (Exploration Advisor — Vertical Iteration) | `🔬` (`\ud83d\udd2c`) | Crisp typographic axis prefix `AXIS I ·` (`font-family: var(--font-mono); font-size: 11px; color: var(--ink-muted)`) |
| `L1559`, `L2520` (Exploration Advisor — Horizontal Topic Breadth) | `🧭` (`\ud83e\udded`) | Crisp typographic axis prefix `AXIS II ·` (`font-family: var(--font-mono); font-size: 11px; color: var(--ink-muted)`) |
| `L1991-1993` (Layer 2 Attempt Status Filter Chips) | `🏆 / ❌ / ⚠️` | Pure text + tabular count (`Winners (3)`, `Pruned (5)`, `Challenged (1)`) paired with a `6px` SVG legend swatch matching the exact scatter point geometry |
| `L2146` (Attempt Card `Beats Open SOTA` Stamp) | `🏆` (`\ud83c\udfc6`) | Semantic status chip `Beats Open SOTA` (`background: var(--status-pos-bg); color: var(--status-pos-ink); border: 1px solid var(--status-pos-border)`) |

---

### B.3 Frameless Magazine-Grade KPI Strip & De-Bento Layer 1 Hierarchy

Replace the 4 boxed `.kpi-card` tiles (`L796-802`, `L1441-1491`) and nested `.seal-item` / `.finding-box > .pillar-col` boxes with an editorial monograph layout:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [◎] Topic Title — Eureka Observatory   [SOTA Verified] [8× A100]        [Matrix] [Dark] [中/EN] [Link]  │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  T1 · Sparse KV Routing  ◆      T2 · Block-Rank Compression · R4      T3 · Speculative Gate · Stopped   │ ← 1px rule + 2px ink active bar
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘

  ────────────────────────────────────────────────────────────────────────────────────────────────────────  ← 1px solid var(--border)
  Current Champion (val_acc ↑)    │  Best Open-Source SOTA       │  R0 Anchor Baseline          │  Weakest Subgroup Guardrail
  84.62 ±0.14   [vs SOTA +2.18%]  │  82.81                       │  79.40                       │  76.15
  r04/b02 · Targeted Refinement   │  FlashKV-v2 (Incl. E1 83.05) │  vanilla-kv (a3f09c1)        │  Latency: 11.4ms · VRAM: 14.2GB
  (30px / 600 — LEAD ANSWER)      │  (22px / 400 — SIBLING)      │  (22px / 400 — SIBLING)      │  (22px / 400 — SIBLING)
  ────────────────────────────────────────────────────────────────────────────────────────────────────────  ← 1px solid var(--border)
  INTEGRITY SEALS   [✓ Test Split Conserved]   [✓ Anti-Leakage Canary]   [✓ 5-Channel Novelty]   [✓ Clean-Room Repro]
  ────────────────────────────────────────────────────────────────────────────────────────────────────────  ← 1px solid var(--border)

  "Dynamic layer-wise KV budget routing improves long-context retrieval accuracy by +2.18% over compute-matched
   FlashKV-v2 while holding P99 tail latency within 11.4 ms."  (16px Source Serif 4, max-width 78ch, zero box)

   1. Supporting Evidence              │  2. Applicable Boundaries            │  3. Open Questions
   Verified across 5 seeds (p < 0.01)  │  Holds for sequence lengths >= 8k;   │   behavior under 2-bit quantization
   and clean-room blind reproduction.  │  neutral on < 2k short prompts.      │  remains untested.
```

**Exact KPI Strip Rules (`app-screens.md` §5):**
- **Column Order:** **Current Champion** moves to **Column 1 (far left)** so the screen's primary answer leads the reading order, followed by **Best Open-Source SOTA** (Col 2), **R0 Anchor Baseline** (Col 3), and **Weakest Subgroup & Overhead Guardrail** (Col 4).
- **Typographic Hierarchy:** Label sits *above* the number (`12px`, `--ink-muted`, Sentence case). Lead Champion figure is **`30px` (`font-weight: 600`, `--ink`, `letter-spacing: -0.02em`)**; sibling figures are **`22px` (`font-weight: 400`, `--ink`)** — an exact `1.36×` focal ratio (`>= 1.3×` minimum). `±std` is `14px` `--ink-muted`; units are `13px` `--ink-muted` suffixes.
- **Zero Tile Chrome:** `.kpi-strip` uses `border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); background: transparent;`, with `border-right: 1px solid var(--border)` + `padding: 14px 20px` between columns (`padding-left: 0` on Col 1). Zero icons, zero sparklines, zero outer card borders.

---

### B.4 Four Core Interactive Components — Visual, Geometry & 5-State Specifications

#### Global Persistence Contract (F5 Refresh & Shareable Deep Links)
- **URL Hash Route (`window.location.hash`):**
  `#topic=<T>&round=<rXX>&branch=<bXX>&scale=<linear|log>&pruned=<1|0>&latex=<single|multirow>`
  - Default values (`scale=linear`, `pruned=1`, `latex=single`) may be omitted from clean hashes when unchanged, or parsed deterministically on `DOMContentLoaded` and `hashchange` so pressing **F5** or sharing a link preserves the exact analytical view.
- **`localStorage` Preferences (`eureka_portal_prefs_v3` JSON, wrapped in `try/catch` for strict privacy/sandboxed `file://` browsers):**
  Persists `{ theme: "light"|"dark", lang: "zh"|"en", latexMode: "single"|"multirow", showPruned: true|false }` across reloads whenever URL hash does not explicitly override them.

---

#### Component ①: Interactive Evolution Main SVG Canvas (`renderEvolutionSvgChart`)

- **Canvas & Axes Geometry:**
  - Embedded inside a flat `#FFFFFF` (`var(--surface)`) `1px solid var(--border)` frame (`border-radius: 4px`, `padding: 16px 20px`).
  - **Single-Row Control Header** above the SVG: Left = frameless inline legend (`4` true SVG mark swatches: Champion solid line+circle, SOTA dashed vermillion line, Complementary hollow green triangle, Pruned hollow grey circle); Right = `[ Linear | Log ]` segmented Y-scale switch + `[ Pruned (N) ]` visibility toggle + `[ Export Nature .svg ]` ghost button.
  - **Open L-Shaped SVG Axes:** Left Y-spine and bottom X-spine (`stroke="var(--ink-secondary)" stroke-width="1"`), top and right spines omitted; `4` faint horizontal guide lines (`stroke="var(--chart-grid)" stroke-width="1"`); outward `4px` ticks; Sentence-case Y-axis title (`11.5px`, `Quantity (unit)`).
- **`±1 SD` Shaded Confidence Ribbon:**
  - Along each contiguous evaluation-protocol group (`groupId`: `g1`, `g2`, …), construct an SVG `<path>` polygon through upper points `(x_i, y(mean_i + sd_i))` left-to-right and lower points `(x_i, y(mean_i - sd_i))` right-to-left (`fill="var(--data-ours-ribbon)" stroke="none"`).
  - Protocol calibration boundaries (`g1 -> g2`) draw a `1px` vertical dashed divider (`stroke="var(--ink-muted)" stroke-dasharray="3 3"`) and **break** both thepolyline and confidence ribbon so incomparable metric protocols never visually bridge.
- **Hover / Click Ancestor Lineage Highlight Chain:**
  - Precompute each attempt's ancestor set via `attempt.parent` (primary parent) and `attempt.donors[]` (crossover donors) back to `R0`.
  - On `mouseenter`, `focus`, or `click` of node `A`:
    - Add SVG layer `<g class="lineage-overlay">` drawing crisp `1.8px` solid `--data-ours` segments along primary parent links and `1.4px` dashed `--data-donor` segments along donor links;
    - Keep `A` and all ancestor nodes at `opacity: 1` with a `r + 3px` outer ring (`stroke="var(--data-ours)" stroke-width="1.5"`);
    - Dim unrelated nodes/ribbons to `opacity: 0.22` (`transition: opacity 140ms ease-out`).
    - Clicking pins the lineage selection into `UI.selectedRound` / `UI.selectedBranch` (persisted to `#round=...&branch=...`), clicking empty SVG background or `Esc` clears pin.
- **1-Click Clean Nature `.svg` Export (`exportCleanNatureEvolutionSvg`):**
  - Generates a standalone XML SVG (`xmlns="http://www.w3.org/2000/svg"`, `width="183mm" height="68mm" viewBox="0 0 518.7 192.8"`):
    - **Zero in-figure title** (omits web header/controls);
    - **Resolves all CSS variables to canonical light-mode Nature print HEX** (`#FFFFFF` background, `#222222` `0.55pt` open L-spines & `2.5pt` outward ticks, `#0072B2` `1.05pt` trajectory & `rgba(0,114,178,0.18)` ribbon, `#D55E00` `0.6pt` dashed SOTA line, `6–7pt` `Helvetica, Arial, sans-serif` `<text>` nodes, zero background gridlines);
    - Triggers immediate client-side Blob/data-URI download as `<topicId>_evolution_nature.svg`.

---

#### Component ②: `domain_insights.json` 4-Archetype Native SVG Chart Engine (`renderInsightChartSvg`)

Replaces `renderInsightMiniSvg` (`L2188`) with four zero-CDN SVG renderers dispatched via canonical `chart.type` (`grouped_bar` | `ablation_waterfall` | `pareto_scatter` | `lollipop`, accepting kebab/legacy aliases `grouped-bar` | `waterfall` | `pareto` | `bar` | `line` so existing `v2.x` `domain_insights.json` files upgrade seamlessly):

| Canonical `chart.type` (& Accepted Aliases) | Auto-Detection Fallback Trigger | Visual & SVG Geometry Specification |
| :--- | :--- | :--- |
| **`grouped_bar`**<br>*(aliases: `grouped-bar`, multi-series `bar`)* | `Array.isArray(chart.series)` with `>= 2` series across shared `labels[]` | Open L-axes; **Y-axis locked to `0` baseline** (unless signed values exist, where a `1px #18181B` zero rule spans across); square-cornered vertical or horizontal grouped columns (`gap: 2px` intra-group, `12px` inter-group); `Ours` in `--data-ours` (`#0072B2`), baselines in `#8C8C94`, `#56B4E9`, `#E69F00`; `1px` `#222222` (`--ink`) `±1 SD` error whiskers with `4px` flat caps (+ jittered individual run dots when `runs[]` `3 <= n <= 15`); frameless header swatch legend. |
| **`ablation_waterfall`**<br>*(aliases: `waterfall`, `ablation`)* | `chart.type` matches waterfall/ablation or `id/title` matches `/ablation\|waterfall\|消融/i` with delta/baseline items | Shared Y-axis anchored by a `0.8px` dashed Baseline/Full-Model reference line; first bar & final full bar grounded in `#3F3F46` / `--ink` (`#18181B`); intermediate floating step bars linked by `1px` dotted connectors (`--border-strong`): beneficial additions in `--data-ours` (`#0072B2`), detrimental removals/drops in `--data-sota` (`#D55E00`); direct tabular `+Δ / -Δ` callout (`11px`) placed `4px` outside each bar end without collision. |
| **`pareto_scatter`**<br>*(aliases: `pareto`, `scatter`)* | `chart.type` matches pareto or items carry `{ x, y }` / `{ cost/latency, value }` coordinates | Open L-axes with explicit `X: Overhead Quantity (unit)` and `Y: Performance Quantity (unit)`; computes non-dominated Pareto set respecting `xLowerIsBetter` / `higherIsBetter` and draws a `1.5px` `--data-ours` staircase/piecewise frontier line; Pareto-optimal `Ours` points as `r=5px` filled `#0072B2` double-ring circles, SOTA challenger as `5×5px` `#D55E00` squares, dominated candidates as `r=4px` hollow `#8C8C94` circles (+ optional `xStd`/`yStd` error crosshairs); greedy vertical nudge (`>= 12px` separation) prevents direct point label overlap. |
| **`lollipop`**<br>*(default upgrade for 1-series `bar`)* | Default for 1D ranked slice / subgroup comparison (`chart.type === "lollipop"` or 1-series `items[]`) | Left-aligned category labels (`padL = 148px`, `12px --ink-secondary`), `1px` zero/reference vertical tick line, `1.2–1.5px` horizontal stem (`--border-strong` for baselines, `--data-ours` for highlighted `Ours`) terminating in a `r=3.5–4.5px` solid circle (`--data-ours` filled vs `--ink-muted` filled) + optional `1px` horizontal `±SD` whisker; right-aligned tabular values (`font-mono`, `12px`) aligned to a single flush right column edge (`W - 8px`). |

---

#### Component ③: Booktabs Academic Three-Line Table + `2px` Micro-Bar + Dual LaTeX Exporter (`renderInteractiveTableCard`)

- **Pure Booktabs Styling (`table.acad-table`):**
  - Remove outer `.panel` + `.table-wrap` double border: table sits directly under a clean flex toolbar (`Table Title + Source Path` on left; `[ a±b | Mean/Std ]` LaTeX mode switch + `[ Copy LaTeX ]` `[ Markdown ]` `[ CSV ]` on right).
  - Top rule (`thead tr:first-child th`): `border-top: 1.5px solid var(--rule-heavy);`
  - Mid rule (`thead th`): `border-bottom: 1px solid var(--rule-heavy); background: transparent;` (`12px` Sentence-case `--ink-secondary`, `font-weight: 600`, zero shaded header band).
  - Body rows (`tbody td`): `padding: 8px 12px; border-bottom: 1px solid var(--border);` (zero vertical borders, zero zebra striping).
  - Bottom rule (`tbody tr:last-child td`): `border-bottom: 1.5px solid var(--rule-heavy);`
  - Numeric alignment: `th.num-col, td.num-col { text-align: right; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }`. Sort indicator (`▲` / `▼`) shown ONLY on the active sorted column.
  - Rank semantics: Best value in column = `font-weight: 700; color: var(--ink)` (`\textbf{}`); second-best = `text-decoration: underline; text-underline-offset: 3px` (`\underline{}`).
- **`2px` Bottom Baseline Micro-Bar:**
  - In numeric metric columns (`colMeta[c].isNumeric && colMeta[c].direction !== 'none'`), render a `2px`-high non-intrusive bar inside the cell's bottom padding (`position: relative` on `td.num-col`; child `<span class="cell-microbar">` at `position: absolute; right: 12px; bottom: 2px; height: 2px; border-radius: 1px;`):
    - Normalized width `wPct = ((val - colMin) / (colMax - colMin)) * 72%` (inverted `(colMax - val) / (colMax - colMin)` when `direction === 'lower'` so **longer bar always means better performance**; `0px` stub on `0` or missing `—`).
    - Fill: `var(--data-ours-microbar-best)` on rank-1 cell, `var(--data-ours-microbar)` on other cells. Never overlaps or cuts behind text digits (`@media print` hides `.cell-microbar` for pure ink printing).
- **1-Click Dual-Mode Booktabs LaTeX Exporter (`convertTableToLatexTabular(table, { mode })`):**
  - **Mode 1 (`mode: "single"` — Compact Single-Row `mean $\pm$ std`):**
    ```latex
    \begin{tabular}{lrrr}
    \toprule
    Method & Val Acc (\%) & Worst Slice (\%) & Latency (ms) \\
    \midrule
    FlashKV-v2 & \underline{82.81 $\pm$ 0.19} & 73.40 $\pm$ 0.31 & \underline{11.6} \\
    Ours (r04/b02) & \textbf{84.62 $\pm$ 0.14} & \textbf{76.15 $\pm$ 0.22} & \textbf{11.4} \\
    \bottomrule
    \end{tabular}
    ```
  - **Mode 2 (`mode: "multirow"` — Two-Row `\multirow{2}{*}{Method}` `Mean / Std` per `paper-figure-table.skill.md` §3 L79-105):**
    - Automatically splits `mean ± std` cells into a `Mean` row and a `Std` row with an inserted `Stat.` (`l`) column (`\usepackage{booktabs, multirow}` comment hint prepended):
    - **Best value bolding (`\textbf{}`) applies strictly to the `Mean` row** (`\underline{}` to second-best `Mean`); `Std` row remains clean roman numbers; `\addlinespace` separates method blocks (`—` when a deterministic column has no std):
    ```latex
    % Requires: \usepackage{booktabs, multirow}
    \begin{tabular}{llrrr}
    \toprule
    Method & Stat. & Val Acc (\%) & Worst Slice (\%) & Latency (ms) \\
    \midrule
    \multirow{2}{*}{FlashKV-v2} & Mean & \underline{82.81} & 73.40 & \underline{11.6} \\
                                & Std  & 0.19 & 0.31 & --- \\
    \addlinespace
    \multirow{2}{*}{Ours (r04/b02)} & Mean & \textbf{84.62} & \textbf{76.15} & \textbf{11.4} \\
                                    & Std  & 0.14 & 0.22 & --- \\
    \bottomrule
    \end{tabular}
    ```

---

#### Component ④: Figure Inspector Lightbox (`openLightbox`)

- **Layout & Paper Mat:**
  - Full-viewport dialog (`position: fixed; inset: 0; z-index: 100; background: rgba(9, 13, 22, 0.84)`) with centered `.lightbox-inner` (`max-width: min(1120px, 94vw); max-height: 92vh; background: var(--surface); border: 1px solid var(--border-strong); border-radius: 6px; padding: 16px 20px`).
  - **Crisp `#FFFFFF` Print Mat Stage:** Even in `Deep Observatory` dark mode, publication figures (`fg.dataUri`) sit on a `#FFFFFF` `1px solid var(--border)` print stage (`padding: 12px`) because Nature `.svg`/`.png` artwork is authored with `#222222` ink for white paper!
- **Top Inspector Toolbar:**
  1. Figure ID, Physical Spec Badge (`fig1_architecture · 183 mm Double-Col · Vector SVG`), and optional **`ART_VERDICT` Blind Critique Stamp** (e.g. `ART_VERDICT: PASS` in `--status-pos-*` pill when `work/visual-reviews/` has recorded `@res-art-critic`'s latest audit).
  2. **1-Click `B&W Print Check` Switch (`[ Color | B&W Print Check ]`):**
     - When toggled ON: swaps `<img>` `src` to companion `fg.grayDataUri` (`*_gray.png`) if collected, otherwise applies `filter: grayscale(100%)` on the stage + displays a subtle `11.5px` verification bar: *"Grayscale Print Check Active — confirm all curves/boxes remain separable via lightness, linestyle, and markers."*
  3. **Grouped Multi-Format Download Bar:**
     - Groups sibling exports sharing the same figure stem (`fg.formats`: `{ pdf, svg, png, drawio }`):
       `[ Download .PDF ]` `[ Download .SVG ]` `[ Download .PNG ]` `[ Source .DRAWIO ]` (each an `<a>` or Blob trigger with `download` attribute and byte-size hint; formats exceeding inline budget or local-only show path badge `work/figures/<T>/export/...` + 1-click path copy).
  4. Keyboard-accessible `[ Esc · Close ]` button (`44×32px` desktop, `44×44px` mobile touch target) + `← / →` prev/next figure navigation.
- **Bottom Nature `\caption{}` Drawer & 1-Click Copy:**
  - Displays structured caption from `figure-manifest.json` (or synthesized fallback from `fg.caption`):
    - **`Figure N | <Declarative bold title sentence>.`** followed by **`a, b,`** panel descriptions and statistical metadata (`n = 5 independent seeds; error bars indicate ±1 s.d.`).
  - Two copy actions: `[ Copy Plain Caption ]` and `[ Copy LaTeX \caption{} ]` (emits ready-to-paste `\begin{figure}[t]\centering\includegraphics[width=\columnwidth]{...}\caption{\textbf{Title.} \textbf{a,} ...}\label{fig:...}\end{figure}`).

---

#### Component ⑤ (`v3.1` Expansion): `Layer 1.5 · Hero Overview Interactive Studio` (`lib-portal-hero-studio.mjs`)

> **Target Modules (`v3.1` Wave 2 `fe-dev`):** `plugin/hooks/lib-portal-hero-studio.mjs` (dedicated high-cohesion module, `<= 950L`, importing only `node:*` and `./lib-swarm-scope.mjs`), called thinly by `lib-portal-collector.mjs` (`harvestTopicHeroOverview`, independent `1.5 MiB` budget separate from Layer 3's `2 MiB` gallery cap) and `lib-portal-renderer.mjs` (`renderLayer1_5HeroStudio`, mounted immediately below `Layer 1` executive summary & integrity seals).
> **Backward Compatibility Invariants (`T225` Hard Rules):** Preserves the portal's exact 2-`<script>` tag architecture, default single-row `booktabs` LaTeX behavior, and clean `parseHashRoute` key contract while maintaining `100%` zero external CDN and strict `PORTAL_HTML_CSP_HEADER`.

1. **Full-Width Archival Print-Sheet Stage & 4 Anti-Forgery Verification Badges:**
   - **Print-Sheet Matting (`#FCFBF9`):** In Light Mode, the SVG stage sits on `#FFFFFF` (`1px solid var(--border)`). In **Dark Mode (`[data-theme="dark"]`)**, the inner artwork stage explicitly renders on an archival warm-white print sheet **`--hero-paper-mat: #FCFBF9`** (`border: 1px solid var(--border-strong); border-radius: 4px; padding: 16px 20px`) so `nature-gigapath` Morandi pale fills (`#F4D0D2`, `#CBD0E4`, `#DCEBFA`, `#DCF0DC`, `#FFECC8`) and `#222222` `0.75pt` strokes retain 100% true-to-paper chromatic fidelity without dark-inversion distortion.
   - **Lossless Vector Zoom Bar:** `[ Fit ]` (default `100%` responsive width) · `[ 100% ]` · `[ 150% ]` · `[ 200% ]` (`transform-origin: top left` / scrollable viewport container with crisp vector rescaling).
   - **4 Top Anti-Forgery Verification Badges (`11.5px` `tabular-nums` chips, zero emojis):**
     1. **`CODE-ANCHORED 1:1 (N/N Modules)`** (`--status-pos-*` when all `modules[].codeAnchor` verified, `--status-neg-*` if broken);
     2. **`6-LAYER EDITABLE SVG`** (`--status-neu-*` confirming `0` Type-3 fonts, `0` `<foreignObject>`, live `<text>`);
     3. **`STYLE: <preset>`** (e.g. `STYLE: nature-gigapath · 15-SubA`, `--status-neu-*` monospace badge);
     4. **`ART_VERDICT: <PASS|REVISE_*|PENDING>`** (live blind-critique seal from `work/visual-reviews/<T>-overview-strike-*.md`).

2. **Interactive SVG `<->` `Code-Truth & Math Drawer` (`[data-module-id]` Lineage Illumination):**
   - **Canvas Interaction:** Every `<g class="overview-module" data-module-id="<id>">` inside `layer_02_containers` is keyboard-focusable (`tabindex="0"`, `role="button"`) and interactive on `mouseenter` / `click`:
     - Highlights the active module container with a `1.5px` `#0072B2` (`--data-ours`) focus halo and illuminates all incident `.overview-edge[data-source="<id>"], .overview-edge[data-target="<id>"]` connectors (`opacity: 1.0`, `stroke-width` `+0.35pt`);
     - Gently recedes non-incident modules and unrelated connectors to **`opacity: 0.32`** (`transition: opacity 140ms ease-out`); clicking pins selection (clicking canvas background or `Esc` clears pin).
   - **Code-Truth & Math Drawer (Right `360px` Split Pane on Desktop `>= 1101px`; Bottom Collapsible Drawer on Tablet/Mobile):**
     - **Source Coordinate Badge:** Monospace chip `methods/<file>.py : L<start>–L<end> · <symbol>` + `[ Copy Path ]` button;
     - **Sanitized Live Code Excerpt:** `15–28` lines of real winning implementation source (`<pre class="pre-clean num">`, scrubbed via `scrubPortalText`, zero personal paths/keys);
     - **Formal Math & Tensor Contract:** Module `formulaLatex` equation string (+ rendered SVG math preview when present), input/output tensor shapes (`B × L × d`), and linked single-variable ablation delta (`Δ vs Full Model` cross-referenced from `ablation_study.csv` when matched).

3. **Stage-1 AI Draft `⇄` Editable Vector SVG Split-Curtain Slider & 1-Click `B&W Print Check`:**
   - **Split-Curtain Range Slider (`[ Draft ⇄ Vector Split ]`):** Enabled automatically whenever `stage1_style_master.png` data URI is present (hidden cleanly in pure `Tier 3` parametric runs so no dead control appears):
     - Zero-dependency native `<input type="range" min="0" max="100" value="50" aria-label="Compare Stage-1 AI composition draft with editable vector SVG">` driving CSS `clip-path: inset(0 calc(100% - var(--curtain-pct, 50%)) 0 0)` with a `1.5px` `#18181B` vertical divider handle (`44×44px` touch hit area), letting PIs/reviewers verify how AI spatial inspiration was translated into hallucination-free crisp vectors.
   - **1-Click `B&W Print Check` (`[ Color | B&W Print Check ]`):** Swaps/filters the Hero Overview stage to ITU-R BT.709 grayscale (`fig1_method_overview_gray.png` or `filter: grayscale(100%)` on the live SVG) to verify 3D isometric face lightness (`L`, `L+0.08`, `L-0.11`), dashed zoom frustums, and matrix cells remain distinct in black-and-white print.

4. **6-Layer Semantic `<g>` Visibility Pills + `X-Ray` Wireframe Inspector + `figure*` Publication Export Bar:**
   - **6 Semantic Layer Toggle Pills (`11.5px` compact pills with `✓` state):**
     - `[✓ 01 Zones & Frustums]` (`#layer_01_zones`)
     - `[✓ 02 Module Boxes]` (`#layer_02_containers`)
     - `[✓ 03 3D Tensors & Icons]` (`#layer_03_illustrations`)
     - `[✓ 04 Flow Connectors]` (`#layer_04_connectors`)
     - `[✓ 05 Text & Math]` (`#layer_05_typography_and_math`)
     - `[✓ 06 Panel a,b,c]` (`#layer_06_panel_annotations`)
   - **`[ X-Ray Wireframe ]` Toggle:** Applies `.hero-xray-mode` on the SVG stage — outlines all `<text>` bounding boxes in `0.75px dashed #0072B2`, dims fills to `fill-opacity: 0.12`, and exposes vector path/connector anchor cleanliness so reviewers can visually confirm 100% live editable text (zero shredded `vtracer` paths).
   - **Publication Export Bar:**
     - `[ Download .SVG ]` · `[ Source .DRAWIO ]` · `[ Vector .PDF ]` · `[ 600 DPI .PNG ]` (offline Blob/data-URI download or workspace relative-path copy when exceeding `1.5 MiB` inline cap);
     - **`[ Copy LaTeX figure* ]`:** One-click copies full double-column camera-ready LaTeX environment:
       ```latex
       \begin{figure*}[t]
         \centering
         \includegraphics[width=\textwidth]{figures/fig1_method_overview.pdf}
         \caption{\textbf{<Declarative Title>.} \textbf{a,} <Macro pipeline>. \textbf{b, c,} <Micro operator & loss callouts>.}
         \label{fig:method_overview}
       \end{figure*}
       ```

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ LAYER 1.5 · HERO METHOD OVERVIEW STUDIO   [CODE-ANCHORED 1:1] [6-LAYER SVG] [STYLE: nature-gigapath] [PASS] │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Layers: [✓01 Zones] [✓02 Boxes] [✓03 3D/Icons] [✓04 Edges] [✓05 Text/Math] [✓06 a,b,c] │ [X-Ray] [B&W]   │
│ View:   [Fit|100%|150%|200%]  [Draft ⇄ Vector: ════●════ 50%] │ [.SVG] [.DRAWIO] [.PDF] [Copy figure*]   │
├──────────────────────────────────────────────────────────────────────┬───────────────────────────────────┤
│  (#FCFBF9 Archival Print-Sheet Mat — Preserved in Light & Dark Mode) │ CODE-TRUTH & MATH INSPECTOR       │
│  |── Stage 1: Tiling ──|── Stage 2: 3D Tokens ──|── Stage 3: Core ──|│ [methods/router.py:L54-112] [Copy]│
│  a  [3D Skew Plane] ──► [3D Voxel Chain] ──► [16×16 Matrix Core]     │ def select_top_k(self, k_proj):   │
│                           \                      /                   │   scores = norm(U_r.T @ k) / tau  │
│   ┌ - - - - - - - - - - - -` - [Zoom Frustum] - ´- - - - - - - - - ┐ │ ───────────────────────────────── │
│   ┆ b  [3D Latent Slabs + Hourglass]    c  [Color-Underlined Loss] ┆ │ Formula: s_i = ||U_r^T k_i||^2/τ  │
│   └ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -┘ │ Tensor:  B×L×d -> B×k×d (+1.42%)  │
└──────────────────────────────────────────────────────────────────────┴───────────────────────────────────┘
```

---

#### Five-State Interaction Matrix & `375×812` Mobile Adaptation Table

Every Portal component MUST explicitly render all five user-facing states (`app-screens.md` §11 & `gstack-plan-design-review` Pass 2/6):

| Component | `Loading` / Initializing (`R0` Boot) | `Empty` (Zero Records) | `Partial` (1 Point / Missing `std` or Formats) | `Error` (Corrupt / Oversized / Invalid Log Domain) | `Success` (Full Empirical Dataset) | `375×812` Mobile & WCAG AA Adaptation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **KPI Hairline Strip** | Preserves exact 4-col hairline frame; labels visible immediately; values show quiet `—` with subline `Pending R0 calibration lock` (zero shimmer animation). | Prints true `0` as `0` and missing metric as `16px` `--ink-muted` `—` (never `24px` `--` or fake `+100%`). | Renders available `R0`/`SOTA` values honestly; omits `±std` span when `std === null`; `vs SOTA` badge hidden until both `champ` & `sota` exist. | Inline muted badge `Metric parse warning` inside affected cell only (never full-page crash banner). | `30px` Champion lead + `22px` siblings + directional semantic `vs SOTA` pill. | Folds to `2×2` hairline grid (`grid-template-columns: 1fr 1fr`); zero squeezed 4-up columns; `>= 4.5:1` contrast. |
| **Evolution Main SVG** | Frame kept at `220px` height with `R0` horizontal baseline & 1-sentence status: *"Awaiting Round 1 ledger commit to plot trajectory."* | Draws honest `R0` & `Open SOTA` horizontal reference lines across clean L-axes + centered `12.5px` note (no clipart illustration). | Single `R1` point renders at true Y coordinate without degenerate `0`-span NaN (`span` fallback `±10%`), ribbon omitted until `>= 2` points with `std > 0`. | If `Log` scale toggled when any `val - sd <= 0`, blocks NaN crash, falls back to `Linear` (or clamps positive domain) and shows inline notice *"Log scale disabled: dataset contains <= 0 values"*. | Full L-axes trajectory + `±1 SD` ribbon + protocol dividers + hover/click lineage chain + clean `.svg` export. | Single-row compact controls (`min-height: 44px` tap targets); full-width SVG (`195px` tall, `3–4` unrotated X ticks); touch-tap opens pinned tooltip card below chart. |
| **`domain_insights` 4-Chart SVG** | Section omitted cleanly until `domain_insights.json` exists (zero empty placeholder cards in Layer 3). | If `charts: []` but `highlights` exist, renders narrative highlights alone without blank chart boxes (`panel-void` prevention). | Missing `std` omits error whiskers cleanly; 1-series `grouped-bar` auto-simplifies to clean `lollipop` / single-hue bar without redundant 1-item legend. | Malformed chart entry skipped individually by collector; remaining valid charts render normally with inline count. | 2-up balanced grid (`align-items: start`, zero stretched blank bands) of `grouped-bar`, `waterfall`, `pareto`, `lollipop` SVGs. | Stacks 1-up full width (`100%` `viewBox` scaling, minimum `11px` SVG text preserved, zero clipped right labels). |
| **Booktabs Three-Line Table** | Renders table header `\toprule/\midrule` + 1 quiet row *"Awaiting synthesized result tables."* when Layer 3 previewed early. | `0` prints as `0.00`; missing cell prints as `--ink-muted` `—` (`---` in LaTeX); empty filter search keeps table header + full-span row *"No rows match filter."* | Deterministic columns without `± std` leave `Std` row as `---` in `\multirow` LaTeX mode and omit `±` in single-row mode. | Oversized CSV (`> 512 KB`) shows inline notice with relative workspace path `results/<id>.csv` + 1-click path copy. | Full sortable Booktabs rules + `2px` bottom micro-bars + `[ a±b \| Mean/Std ]` 1-click LaTeX copy. | `.table-wrap` scrolls horizontally inside its own frame (`-webkit-overflow-scrolling: touch`) with sticky first column (`position: sticky; left: 0; background: var(--surface)`); page body never scrolls sideways. |
| **Figure Inspector Lightbox** | Thumbnail renders intrinsic aspect ratio box on `#FFFFFF` mat while `dataUri` decodes. | Gallery sub-block hidden if `figures.length === 0`, or shows compact 1-line pointer to `@res-visualizer` when topic is `SUCCEEDED` without figures yet. | Missing `*_gray.png` seamlessly uses CSS `grayscale(100%)` fallback; unavailable `.pdf/.drawio` inline URIs display relative path copy button instead of broken link. | Corrupt/oversized image (`> 512 KB`) displays clean vector wireframe card naming `fileName`, byte size, and workspace path instead of broken `<img>` icon. | `#FFFFFF` print mat + instant `B&W Print Check` + grouped `.pdf/.svg/.png/.drawio` bar + Nature `\caption` copy. | Full-screen sheet (`padding: 12px`), pinch-zoom enabled inside image stage, `44×44px` Close / B&W / Copy buttons, `aria-modal="true"` focus trap. |
| **`Layer 1.5` Hero Overview Studio (`v3.1`)** | Preserves `183 mm` aspect-ratio `#FCFBF9` print-sheet frame (`min-height: 220px`) with status line *"Compiling 6-layer Hero Method Overview SVG (`@res-illustrator`)..."* (zero layout shift). | **`Empty-Not-Finalized` (`Phase 0–2` Exploration Dormant):** Collapses into a quiet `38px` 1-line archival banner (`1px dashed var(--border-strong)`): *"Figure 1 Hero Method Overview sleeps at 0-Token during exploration and compiles once upon COMPLETED finalization."* (Hidden altogether on `PIVOTED_*` abandoned topics). | **`Unconfigured-Relay-Banner` / `Tier-3 Parametric`:** When `IMAGE_PROVIDER_REMINDER_REQUIRED` is active or `Tier-3` pure parametric mode was chosen, displays a calm `--status-warn-*` / `--status-neu-*` notice bar naming active backend (`Relay Configured` vs `Pure Parametric Vector Mode — run image-config set to enable AI micro-icons`) and hides the Stage-1 Split-Curtain slider cleanly. | Invalid SVG / broken `codeAnchor` / oversized bundle (`> 1.5 MiB`) isolates error inside the Layer 1.5 frame showing exact `hero-viz-check` rule code + workspace path `work/overview/<T>/export/fig1_method_overview.svg` copy button without breaking Layers 1/2/3. | Full `#FCFBF9` print-sheet stage + 4 badges + click-to-code/math drawer + Draft `⇄` Vector split curtain + `B&W` + 6-layer pills + `X-Ray` + `figure*` copy. | Zero horizontal page overflow (`375×812`): toolbar wraps into scrollable chip strip (`>= 44px` touch targets); SVG scales `100%` width with touch pan/zoom; `Code-Truth & Math Drawer` stacks cleanly below the stage; Split-Curtain thumb `44×44px`. |

---

## Domain C (`v3.1` Expansion): `Eureka-Hero-Overview` Pluggable Six-Style Figure 1 Design System

> **Target Modules (`v3.1` Wave 2 `be-dev-1` & `be-dev-2`):**
> `plugin/skills/eureka-research-swarm/scripts/eureka_overview_composer.py`, `plugin/skills/eureka-research-swarm/references/visual-design/04-hero-overview-studio.md`, `plugin/skills/eureka-research-swarm-illustrator/SKILL.md`, `plugin/hooks/lib-hero-overview-lint.mjs`, and `plugin/hooks/lib-image-provider.mjs`.
> **Orthogonal Scope & Finalization-Only Lifecycle:** Domain C governs **only `Figure 1: Hero Method / System Overview`** (`work/overview/<T>/**`), running **strictly once** on the sole winning topic at `COMPLETED` finalization (`0-Token` physically dormant during `Phase 0 ~ Phase 2 MILESTONE_READY` and all `PIVOTED_*` topics). Quantitative plots (`Figure 2..N`) remain governed 100% by **Domain A**.

### C.1 Flagship Default Style `nature-gigapath` (`[SYSTEM DEFAULT]` · `15_Prov-GigaPath × 03_MasaCtrl`) Token Specification

Distilled from pixel measurements across 11 *Nature* family & top-venue exemplars (`Prov-GigaPath` *Nature* 2024, `MasaCtrl` ICCV 2023, `AQuA-Net` *Nat. Biomed. Eng.* 2025, `scFoundation` *Nat. Methods* 2024, `Morpheus` *Nat. Biomed. Eng.* 2025, `PromptIR` NeurIPS 2023, `Restormer` CVPR Oral, `Diamond` *Nat. Mach. Intell.* 2025, `Pangu-Weather` *Nature* 2023, `Aurora` *Nature* 2025, `MeshHeart` *Nat. Mach. Intell.* 2025, and `DeepPrep` *Nat. Methods* 2025), **`nature-gigapath`** fuses `Prov-GigaPath`'s end-to-end macro-to-micro narrative and Morandi palette with `MasaCtrl`'s stage timeline ruler and isometric 3D tensor geometry.

#### 1. `nature-gigapath` Morandi Low-Saturation Palette & Same-Hue Stroke Table

| Token Slug | Semantic Role in `Figure 1` Hero Overview | Exact Fill HEX | Exact RGB `(R, G, B)` | Paired Stroke / Accent HEX | BT.709 Grayscale Behavior & Usage Rule |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **`rose-fill` / `rose-soft`** | Stage 1 Input / Local Patch Container & Tensor Cube Cluster A | **`#F4D0D2`** / **`#EED6D6`** | `(244, 208, 210)` / `(238, 214, 214)` | **`#222222`** (`0.75pt`) or **`#B87B9B`** | Warm smoky rose (`L* ≈ 86%`); high contrast behind `#18181B` / `#333333` text. |
| **`lavender-fill`** | Stage 2 Backbone / Cross-Scale Encoder Zone & Zoom Frustum Tint | **`#CBD0E4`** | `(203, 208, 228)` | **`#222222`** (`0.75pt`) or **`#6C5B9E`** | Dusty lavender-blue (`L* ≈ 83%`); frustum cone uses `fill-opacity="0.16"`. |
| **`slate-cyan-fill`** | Stage 3 Global Aggregator / Context Memory / Auxiliary Callout Zone | **`#CADBE9`** | `(202, 219, 233)` | **`#222222`** (`0.75pt`) or **`#4A90B8`** | Quiet slate-cyan (`L* ≈ 85%`); pairs cleanly beside `#CBD0E4`. |
| **`mint-ice-fill`** | Lightweight Conditioning / Frozen Branch / Clean Background Zone | **`#EEF6EC`** | `(238, 246, 236)` | **`#76B578`** (`0.75pt`) | `03_MasaCtrl` signature pale mint (`L* ≈ 95%`); ideal for subtle outer zone trays. |
| **`ice-blue-pair`** | Spatial / Mesh / Multi-Scale Encoder-Decoder Module (`24_MeshHeart`) | **`#DCEBFA`** | `(220, 235, 250)` | **`#6C9BD2`** (`0.75pt` same-hue) | Crisp misty ice-blue fill + `35%`-darker steel-blue stroke. |
| **`sage-green-pair`** | Temporal / Sequence Transformer / Verified Closed-Loop Block | **`#DCF0DC`** | `(220, 240, 220)` | **`#76B578`** (`0.75pt` same-hue) | Morandi sage green; never pure neon green, CVD-safe against `#DCEBFA` & `#FFECC8`. |
| **`apricot-focal-pair`** | **Headline Novel Contribution (`Ours` Core Operator / Latent Bottleneck)** | **`#FFECC8`** *(Accent: **`#F4C29F`**)* | `(255, 236, 200)` / `(244, 194, 159)` | **`#DF9F28`** *(or `#D79B00`, `0.85pt`)* | **Strategic Focal Highlight**: reserved for the paper's #1 novel operator / LoRA / gate so reviewers lock onto it in `< 3 seconds`. |
| **`matrix-accents`** | Structured `16×16` Sparse / Banded / Dilated Attention Matrix Cells | **`#B87B9B`** · **`#6C5B9E`** · **`#4A90B8`** | `(184,123,155)` · `(108,91,158)` · `(74,144,184)` | Cell grid **`#444444`** (`0.35pt`), outer **`#18181B`** (`0.75pt`) | Plum (`#B87B9B`), Deep Violet (`#6C5B9E` diagonal), Peacock Blue (`#4A90B8` global/dilated tokens), paired with `#F4C29F` sink/anchor cells. |
| **`ink-and-structure`** | Primary Module Labels / Sub-labels / Flow Arrows / Outer Canvas | Canvas **`#FFFFFF`** | `(255, 255, 255)` | Labels **`#18181B`** / **`#333333`**, Arrows **`#333333`** / **`#555555`** | Zero drop shadows, zero radial gradients, zero `#000000` heavy `>1.5pt` borders. |

#### 2. `nature-gigapath` 3-Tier Fine Stroke Hierarchy, Isometric HSL Formula & Macro-Micro Sub-Layouts

- **3-Tier Precision Stroke Hierarchy (at `183 mm` = `518.7 pt` / `692 px` 1:1 Double-Column Scale):**
  1. **Tier A — Micro Tensor & Matrix Internal Edges (`0.55 pt` / Internal Matrix Grid `0.35 pt`):** Isometric 3D voxel cube/slab edges (`#2B2B2B` or same-hue dark stroke) and internal `16×16` attention matrix grid lines (`#444444`, `>= 0.35 pt`, well above the `0.25 pt` print floor).
  2. **Tier B — Module Containers & Primary Orthogonal Connectors (`0.75 pt`):** All module `<rect rx="4..6">` / `<polygon>` hourglass outlines (`#222222` or paired same-hue dark stroke `#6C9BD2` / `#76B578` / `#DF9F28`) and solid orthogonal forward tensor arrows (single filled classic triangle head `5.5–7 pt`).
  3. **Tier C — Stage Timeline Ruler, Macro-to-Micro Zoom Frustums & Focal Accent Box (`0.85 pt`):** Top `03`-style stage ruler baseline & tick dividers (`#222222`), dual dashed zoom-frustum projection rays (`stroke-dasharray="4 3"`, `#222222` or `#376B86`), and headline novel operator border (`#DF9F28`).
- **Deterministic Single-HEX Isometric 3D Face Lightness Formula (Zero Muddy Gradients):**
  Given any base Morandi HEX $C_{\text{base}} \to (H, S, L_{\text{base}})$ in HSL space, `draw_isometric_tensor` computes three flat polygon faces:
  $$L_{\text{front}} = L_{\text{base}}, \qquad L_{\text{top}} = \min(0.97,\; L_{\text{base}} + 0.08), \qquad L_{\text{right}} = \max(0.18,\; L_{\text{base}} - 0.11)$$
  Because the three faces differ strictly in luminance ($\Delta L \in [+0.08, -0.11]$), every 3D voxel chain (`voxel_cube_chain`), `03`-style latent slab stack (`latent_slab_03`), and `2.5D` offset token column (`dx=+4, dy=-4`) preserves crisp 3D volumetric depth even in `fig1_method_overview_gray.png` B&W print!
- **Dual Macro-Micro Grid Proportions (`183 mm` Double-Column Width, Height `<= 150 mm`):**
  - **`15-SubA` (`[PRIMARY DEFAULT]` — Vertical `46 : 54` T-Shape Macro-Over-Micro):**
    - Top Optional Stage Ruler: `y = 2%..7%` (`draw_stage_timeline_ruler`, column-aligned stage headers in `6.5 pt SemiBold #18181B`, **never** a `"Figure 1:"` banner);
    - Upper Full-Width Band **`a` (`46%` height, `width = 100%` inner canvas):** Complete end-to-end paper pipeline `Raw Input (-18° skew plane) -> Tokenization / 3D Voxel Stream -> Core Backbone (with inline 16×16 matrix) -> Downstream Output`;
    - Lower Split Band **`b, c` (`54%` height, `48.5% + 3% gutter + 48.5%` two-column or `100%` single wide callout):** Connected to `a`'s core module(s) via `fill-opacity="0.16"` translucent frustum polygon + `0.85pt` dashed projection lines, unpacking internal novel operator mechanics (`b`) and color-underlined training objective / mathematical loss loop (`c`).
  - **`15-SubB` (`[COMPACT LANDSCAPE VARIANT]` — Horizontal `50 : 50` L-Shape Left-Trunk / Right-Frustums):**
    - Left `50%` (`a`): Multi-scale encoder-decoder 3D latent slab pyramid (`L->R` or U-shape) + bottom-left frameless geometric operator micro-legend (`#F4F3EE` subtle tray);
    - Right `50%` (`b, c` stacked vertically): Two borderless translucent tinted zoom frustums (ice-blue `#E8F3F8` `opacity: 0.65` & pale cream-apricot `#FFF9E7` `opacity: 0.75`) projecting horizontally from the core block to unpack novel operators and transposed/structured matrix equations (`PromptIR` / `Restormer` layout).

---

### C.2 Complete Six-Preset Pluggable Visual Token Registry (`--overview-style <preset>`)

`Substance` (`overview-blueprint.json`) contains **zero hardcoded HEX values**. Switching `--overview-style` swaps the entire layout solver and palette tokens below in `< 1s`:

| Preset ID (`--overview-style`) | Exemplar Lineage | Grid Topology & Proportions | Background / Zone Surface HEX | Module Fill & Stroke Pairings | Focal / Edge / Matrix Accent HEX | Signature Geometry & Best-Fit CS Domain |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`nature-gigapath`**<br>*(`[SYSTEM DEFAULT]`)* | *Nature* `Prov-GigaPath` (`15`) × ICCV `MasaCtrl` (`03`) + `16..25` | **`15-SubA` `46:54` T-Shape** (top full-width `a` + bottom dual frustum `b, c`) or **`15-SubB` `50:50` L-Shape** | Canvas `#FFFFFF`; Zones `#F4D0D2`, `#CBD0E4`, `#CADBE9`, `#EEF6EC` | `#DCEBFA/#6C9BD2` (Blue), `#DCF0DC/#76B578` (Sage), `#EED6D6/#222222` (Rose), `rx=4..6px`, `0.75pt` | Focal `#FFECC8/#DF9F28` (`#F4C29F`); Matrix `#B87B9B`, `#6C5B9E`, `#4A90B8` | `-18°` skew input plane, HSL 3D voxel/slab tensors, `16×16` `<rect>` matrix, top stage ruler, zoom frustums. **Universal ML / CV / NLP / AI4Science default.** |
| **`clean-swimlane-3d`** | CVPR `TRELLIS` (`01`) × ICLR `SAM 2` (`05`) | **2-Tier Borderless Rounded Swimlanes (`44:56` vertical split)**, `L->R` dual horizontal streams | Swimlanes: Ice `#F5FAFD`, Lilac `#F5F2F8`, Apricot `#FDF8F3`, Mist `#E3E7ED` (`rx=14px`, `stroke=none`) | Borderless pastel operator blocks (`stroke=none`, `rx=8px`): `#CBE6FC`, `#DCE0FA`, `#FDD7DC`, `#D7F8D7` | Output pill `#3A414A` (`#FFFFFF` text); Flow arrows `#4A5568` (`0.85pt`); Watermark `#94A3B8` (`opacity: 0.25`) | Zero black borders, large `14px` swimlane radii, bottom-right italic calligraphic operator watermarks ($\mathcal{E}, \mathcal{D}, \mathcal{G}$), 4-stage 3D object state evolution. **3D Vision / Diffusion / Video.** |
| **`systems-layered-stack`** | FAST Best Paper `Mooncake` (`06`) × *Nat. Methods* `DeepPrep` (`25`) | **4-Tier Top-Down (`T->B`) Full-Bleed Aligned Stack (`18:22:36:24`)** + hardware bus footer | Canvas `#FFFFFF` or Ice `#EAF0F7`; Tier bands `#F6CBB7`, `#B7E1C1`, `#C1E4F4`, `#DDECC8` | Crisp white `#FFFFFF` capsules (`#3B73B9` `0.85pt` stroke) + stacked multi-node hardware cards (`#222222` `0.7pt`) | Engine zoom box `#C00000` (`1.0pt` dashed); Throughput `#C55A11`; RDMA bus `#46A0D8`; TCP `#BF8AD9`; NVMe `#234975` | Pixel-flush left/right cross-beams, vertical driver pillars, transparent micro-architecture capsules, multi-protocol color-coded orthogonal buses. **OSDI / SOSP / FAST / Systems / Compilers.** |
| **`agentic-code-loop`** | ICLR `Eureka` (`07`) × ICLR Oral `AFlow` (`08`) × ACL `Co-STORM` (`09`) | **`24 : 50 : 26` Left Context Cards -> Center Clockwise 4-Quadrant Evolution Ring -> Right Emergent DAG** | Quadrants: Mint `#D9FEF0`, Warm Apricot `#F8E5D2`, Soft Lemon `#FFFBE0`; Code cards `#FFFFFF` | `1px` semantic-bordered monospace code cards (`rx=6px`, `#FFFFFF` fill, real `methods/` Python snippet) | Sample purple `#9B51E0`, Reflect blue `#2F80ED`, Env green `#27AE60`, Gain lime `#BDD732`; Section tags `#18181B` | Wide circular clockwise background arc arrow, real monospace code cards, inline `§3.x` section anchor badges, MCTS/workflow growth DAG. **LLM Agents / RL / Code Gen / AutoML.** |
| **`contrast-teaser-route`** | ICLR Oral `Self-RAG` (`10`) × NeurIPS `HippoRAG` (`11`) | **`37 : 63` Asymmetric Pain-Point vs. Solution Split** separated by `1pt` `#CFCBC2` vertical divider | Left baseline pane `#EFEFEF` (cold neutral); Right proposed pane `#FFFFFF` + `#F4F7FB` step trays; Graph `#5B76A8` | Left flawed steps `#F8E6E6/#C0392B`; Right proposed steps `#EAF4EE/#1E8449` & `#DCEBFA/#2B6CB0` | Critique red `#E08283` / `#C0392B` (`?` / wavy underline); Verified green `#B8E986` / `#1E8449` (`✓`); Active path `#F6D57A` | Red wavy error underlines + speech-pointer critique callouts on left; clean `Step 1..3` causal flow, control-token chips & shortest-path graph highlight on right. **RAG / Alignment / Security / Ultra Transfer.** |
| **`algebraic-matrix-duality`** | ICML `Mamba-2` (`12`) × *Nature* `MatterGen` (`13`) × *Nat. Mach. Intell.* `Diamond` (`21`) | **Frameless Pure-White Mathematical Equation & Matrix Duality Canvas (`100%` `#FFFFFF`, zero outer zone boxes)** | Pure `#FFFFFF` ground; Zero-entry matrix background `#FCFDC7` / `#FFF5EB` or `#CEE1D7` | Minimalist `0.6pt #333333` matrix bounding ticks/frames; zero decorative containers | Scientific value ramps: Cividis / Viridis / Spectral (`#5E4FA2 -> #3288BD -> #66C2A5 -> #FDAE61 -> #D53E4F`); Focus `#7B3294` / `#F5A623` | Exact Python-evaluated `16×16` `<rect>` heatmaps arranged as live algebraic identities $(Q K^\top) \odot L = M$ or Markov transition chains + `latex+dvisvgm` vector equations. **Theory / SSM & Attention Kernels / Optimization.** |

---

### C.3 6-Layer Semantic `<g>` Editable Vector Contract & Hybrid Asset Matting Rules

1. **Mandatory 6-Layer `<g>` DOM Hierarchy (`export/fig1_method_overview.svg`):**
   Every preset MUST compile into the exact same 6 top-level `<g>` layers (back-to-front painter's order) with **zero `<foreignObject>` tags** and **`<= 1,200` total `<path>` nodes** (`<= 120` per `<symbol>` icon):
   - `layer_01_zones`: Background swimlanes, Morandi zone trays, top `03` stage ruler, and `0.16`-alpha zoom-frustum polygons;
   - `layer_02_containers`: Native `<rect>` / `<polygon>` / `<ellipse>` module boxes wrapped in `<g id="module_<id>" class="overview-module" data-module-id="<id>" data-code-file="..." data-code-symbol="..." data-code-lines="L1-L2">`;
   - `layer_03_illustrations`: Parametric 3D tensors/matrices and `2–5` text-free transparent visual metaphor slots (`<use href="#asset_slot_...">` or `>= 300–600 DPI` RGBA `<image>`);
   - `layer_04_connectors`: Channel-routed orthogonal rounded arrows (`rx=4pt` corners, zero text/box crossings) with `data-edge-id`, `data-source`, `data-target`;
   - `layer_05_typography_and_math`: `100%` live editable `<text>` (`Helvetica, Arial, Liberation Sans, DejaVu Sans`, `5–7 pt`) + standalone vector math `<g class="overview-math" data-latex="...">` compiled via `latex + dvisvgm` (or `matplotlib.mathtext` `svg.fonttype='none'` fallback);
   - `layer_06_panel_annotations`: `8 pt Bold` upright lowercase `a, b, c` (omitted when single-panel) and frameless micro-legends.
2. **Seamless Morandi Integration for Third-Party Relay Micro-Icons:**
   - Prompts for `RelayImageClient` micro-icons MUST append the active preset's `style-dna.json` HEX anchors + *"flat 2D/isometric scientific vector schematic icon, zero text, zero letters, zero numbers, clean transparent background"*;
   - When a third-party relay strips alpha and returns an opaque white or checkerboard background, `Border-Connected 8-Neighbor Flood-Fill Alpha Matting` + `1.5 px` color-decontaminated alpha ramp MUST strip the outer background cleanly while preserving internal white highlights, so placing the icon over `#F4D0D2` or `#CBD0E4` produces zero white rectangular halo.

---

## Reference Literature & Skill Audit Traceability Ledger

> **Mandatory Verification Audit (`swarm_viz_ui_architecture_plan.md` §6.1 & §6.2):** Every parameter in Domain A and Domain B was cross-checked directly via `read_file` against the exact line ranges of the local reference skills and current repository code below. Zero personal host home or desktop-install paths are permitted anywhere in `plugin/**`.

| Source File (Read via `read_file`) | Exact Line Ranges Audited | Absorbed Design Principles & Exact Visual Tokens | Corrected, Adapted, or Excluded Items ("Take Essence, Discard Dross") | Target Eureka `v3.0` Truth Location |
| :--- | :--- | :--- | :--- | :--- |
| **`design-taste-frontend/references/app-screens.md`** | `L1-140` (`L11-32` 23-screen pixel study 8 laws; `L37-55` blind-test warnings; `L56-83` product identity), `L141-350` (`L168-230` data truth & screen's 1 question; `L349-350` zero entrance motion), `L450-1199` (`L473-556` KPIs & directional deltas; `L557-675` minimal-chrome charts; `L676-814` tables & `2px` inline bars; `L872-1008` `>=4.5:1` contrast & light/dark tokens; `L1031-1199` 5 states, phone folding, 24 generated-dashboard tells) | 1) **`<= 4%` colored pixels reserved for data** (`L17-18`, `L633`, `L947`), near-black `#18181B` primary button (`L487`, `L984`);<br>2) **`KPIs are type, not tiles`** (`L19-20`, `L507-529`): 1 container split by `1px` hairlines, label above value, Champion lead `30px` >= `1.3×` siblings `22px` (`L522-526`), zero icons/sparklines;<br>3) **Flat surfaces (`0` shadow)** + `1px` borders (`L21-22`, `L950-954`) + zero nested cards;<br>4) **Directional delta polarity** (`L43`, `L547-555`: color = good/bad per metric direction, `0` = grey);<br>5) **Replace black/colored letter square `"E"`** (`L67-68`) & ban all UI emojis (`L1147`);<br>6) **Zero-zebra right-aligned tabular tables** (`L29`, `L691-746`) + **`2px` thin inline bars** (`L801-804`);<br>7) **Honest `0` vs `—` missing states, layout-preserving loading, in-block error, phone `2×2` KPI fold** (`L1031-1117`). | 1) **Excluded external Chrome/Node inspector scripts** (`draw.mjs`, `lint.mjs`, `inspect.mjs` at `L234`, `L305`): Eureka's portal renderer must remain `100%` zero-dependency pure Node + inline SVG;<br>2) **Adapted typography for hybrid academic monograph**: `app-screens.md` (`L876`) defaults to 1 neo-grotesk (`Inter`); per our Distill.pub × Nature brief, we pair `Source Serif 4 / Charter` editorial headings (`<= 22px`, respecting `L880` ban on `>32px` landing-page headers!) with sans body and tabular numerals. | Domain B (`§B.1–§B.4`) -> `plugin/hooks/lib-portal-renderer.mjs` |
| **`impeccable/SKILL.md`** | `L1-86` (`L10-14` core craft principles; `L23-28` brief wins & redesign vs refinement; `L30-40` `Persuade / Operate / Read / Experience` surface modes) | 1) **`Operate + Read` Dual-Mode Calibration (`L12`, `L35-39`):** Ambition on `Operate` (KPIs, lineage graph, A/B diff, filters) and `Read` (empirical narrative, manuscript draft, Booktabs tables) manifests as **precision, restraint, scanability, and familiar academic conventions**, rather than `Persuade` marketing hero theater;<br>2) **Redesign replaces (`L26`):** Treats v2.9.1's Tailwind indigo Bento look as anti-reference while preserving 100% of product truth, CSP security, and data schemas. | **Excluded CLI binary launcher (`impeccable.cmd` `L17` & `PRODUCT.md` init flow `L75`):** Avoids external binary execution or sidecar config drift inside Swarm runtime. | Overview & Domain B (`§B.1`, `§B.3`) -> `lib-portal-renderer.mjs` |
| **`figure-design-standard.skill.md`** | `L1-46` (`§0` Panel Contract), `L47-566` (`§1` 6 Iron Laws, venue widths/DPI/formats/RGB/font limits/Type 3 ban; `§2` color decision tree, Okabe-Ito 8 exact HEX `L199-210`, 7 Pale-Fill + Darker Same-Hue Stroke pairs `L285-296`, `#333333` text & `#555555` arrows `L346-350`, `jet` & red-green ban `L302-337`; `§3` `1.0/0.5 pt` 3-tier lines, single triangle arrow, italic/roman math, `Quantity (unit)`, `3 pt` triple-encoded markers, 6 chartjunk bans), `L1187-1450` (`§7` 16 figure recipes), `L1474-1687` (`§8.2` no in-figure title, `§8.7` lowercase naming, `§8.10` Nature `8 pt bold lowercase a, b, c`) | 1) **Multi-panel `figure-contract.json` first (`L26`)** locking `comparison_group` scales;<br>2) **Nature 1:1 physical widths** (`89 / 120 / 183 mm`, height `<= 170 mm`, `L68`, `L76`), RGB editable vector (`pdf/ps.fonttype=42`, `svg.fonttype='none'`, `L104`, `L118`, `L149-151`);<br>3) **`5–7 pt` Helvetica/Arial scale + `8 pt Bold` upright lowercase `a, b, c`** without parens (`L134`, `L468`, `L1614`);<br>4) **Strict ban on in-figure titles** (`L1474-1481`) &宣傳 adjectives in captions (`L1490-1493`);<br>5) **Verified exact Okabe-Ito 8 HEX** (`L199-210`) + **7 Pale-Fill/Same-Hue-Stroke pairs** (`L285-294`) + `#333333` text / `#555555` arrows (`L346-350`) + `<= 4` semantic hues (`L356`);<br>6) **3-tier strokes (`1.0 / 0.5 pt`, no `<0.25 pt` hairline)**, triple encoding (`ms=3 pt`), 6 banned chartjunk items (`L389-550`), bar `y=0`, row-normalized confusion matrices, t-SNE no ticks (`L1298-1344`). | 1) **Converged 6-venue forks to single `Eureka-Nature-Baseline`:** Excluded conflicting IEEE (`8 pt Times`, bottom `(a)`), Cell/Science (uppercase `A, B, C`), and PNAS (italic `A`) defaults (`L68-75`, `L134-138`, `L1614-1619`) so first-edition figures are 100% unified;<br>2) **Discarded unverified Crameri approximate HEX endpoints** (`L252`, `L266` `#011959/#FACCFA`, `#90BCD1` flagged `⚠️` in source) in favor of exact Matplotlib `viridis`/`cividis`/`RdBu_r` colormaps;<br>3) **Deferred downstream LaTeX prose cross-ref rules** (`Figure~\ref{}` `L1532-1560`) to manuscript authoring phase. | Domain A (`§A.1–§A.6`) -> `eureka-nature.mplstyle`, `eureka_viz.py`, `01-nature-figure-standard.md`, `lib-figure-lint.mjs` |
| **`paper-figure-table.skill.md`** | `L70-110` (`§3` Booktabs `\toprule/\midrule/\bottomrule`, zero vertical rules, two-row `Mean / Std` `\multirow` standard & bolding best `Mean` only) | 1) **Booktabs Three-Line Table Grammar (`L77`):** `\toprule`, `\midrule`, `\bottomrule`, zero vertical lines, `\addlinespace` group spacing;<br>2) **1-Click Dual-Mode LaTeX Toggle (`L79-105`):** Added exact two-row `\multirow{2}{*}{...} & Mean / Std` exporter (bolding best `Mean` row only) alongside compact single-row `mean $\pm$ std`. | **Excluded ~75% venue/domain-coupled LaTeX clauses:** Stripped CAS/IEEEtran author blocks, `\FloatBarrier`, `longtable/sidewaystable`, and CEC2017 / L-SHADE swarm-optimization-specific mandates so Eureka stays general across all CS subfields. | Domain B (`§B.4` Component ③) -> `lib-portal-renderer.mjs` (`convertTableToLatexTabular`) |
| **`gstack-design-consultation` & `gstack-plan-design-review`** | `gstack-design-consultation/SKILL.md` `L485-575`, `L942-1073`; `gstack-plan-design-review/SKILL.md` `L240-261`, `L894-1073`; `lib/design-md.ts` `L30-265`, `L360-402` | 1) **Open `DESIGN.md` `spec` Format:** Validated YAML frontmatter (`colors`, `typography`, `rounded`, `spacing`, `components` with resolvable `{path}` refs) + 8 canonical `##` sections;<br>2) **7-Pass Completeness Rigor:** Explicit first-viewport IA hierarchy, 5-state (`Loading/Empty/Partial/Error/Success`) matrix, AI-slop hard-rejection elimination, themed browser surfaces (`::selection`, `:focus-visible`, `@media print`), `375×812` mobile & `44px` touch-target specs. | **Adapted font loading to Zero-CDN Security Invariant:** Replaced external Google Fonts/Fontshare `<link>` loading (`L918`) with prioritized local academic stacks (`Source Serif 4 / Charter`, `Source Sans 3 / IBM Plex Sans`, `JetBrains Mono`) so strict `default-src 'none'` CSP and offline `<50ms` `file://` guarantees remain unbroken. | Root `DESIGN.md` (`spec` format) |
| **`lib-portal-renderer.mjs` & `lib-portal-collector.mjs`** *(Read-Only Audit)* | `lib-portal-renderer.mjs` `L1-892`, `L893-1352`, `L1402-2650`; `lib-portal-collector.mjs` `L1-1180` | Preserved 100% of zero-trust security invariants: `PORTAL_HTML_CSP_HEADER` (`L39-40`), `safeSerializeJsonForHtmlScript` (`L706-713`), `el()` / `svgEl()` XSS-safe DOM builders (`L1126-1183`), `sanitizeSvgContent` (`collector L773-814`), capability-token URLs, and single-topic isolation. | Diagnosed and scheduled replacement of `L717-763` slate/indigo palette, `L771`/`L1271` `"E"` square, 8 emoji sites, 7-layer Bento card nesting, 1-mode `renderInsightMiniSvg`, single-mode LaTeX export, and bare `openLightbox`. | Domain B (`§B.1–§B.4`) implementation spec for `fe-dev` |
| **`ppt-redesign-image.skill.md` & `pdf-to-ppt-vision-0728.skill.md`** *(`v3.1` Audit)* | `ppt-redesign-image.skill.md` `L27-185`; `pdf-to-ppt-vision-0728.skill.md` `L15-90` | 1) **Strict separation of non-factual visual layer vs. deterministic local compositor** (`ppt L37, L94`): AI image models never render text, numbers, formulas, or topology;<br>2) **Upfront `Style DNA` lock & plastic-3D/glowing-orb ban** (`ppt L48-55`) + **`recompose` 0-Token `<1s` local layout repair** (`ppt L165-185`);<br>3) **Evidence-first slot pruning (zero fabricated placeholders)** & deterministic vector formula compilation (`0728 L24-25, L54-81`). | Excluded flat `1920×1080` raster slide output and fixed university/competition header coordinates (`ppt L74-85`) as well as 20-slide `.pptx` deck coupling (`0728 L17-50`), upgrading to 6-layer editable `.svg` + `.drawio` + `codeAnchor`-verified `Figure 1` compilation. | Domain C (`§C.1–§C.3`) & Domain B Component ⑤ -> `eureka_overview_composer.py`, `lib-hero-overview-lint.mjs`, `lib-portal-hero-studio.mjs` |
| **25 Curated Top-Venue Hero Overview Exemplars (`01..25`) & 15 GitHub OSS Projects** *(`v3.1` Audit)* | `style15_deep_exemplars.md` `L1-212` (`15_Prov-GigaPath` × `03_MasaCtrl` + `16..25` *Nature* family pixel HEX & 4 sub-layouts); `hero_overview_refined_spec.md` `L1-258`; `hero_overview_tech_research.md` `L70-107` | 1) **`Substance × Style` decoupling** (`penrose`) across **6 retained presets** with **`nature-gigapath` locked as `[SYSTEM DEFAULT]`** (`15-SubA` `46:54` T-shape & `15-SubB` `50:50` L-shape, Morandi HEX palette, HSL 3-face isometric tensors, `16×16` `<rect>` matrices, top stage ruler, zoom frustums);<br>2) **6-layer `<g>` isolation** (`SVGDreamer`/`svgedit`), channel orthogonal routing (`d2`), uncompressed `.drawio` (`next-ai-draw-io`), and `#FCFBF9` dark-mode print-sheet matting + Draft `⇄` Vector split curtain + Code-Truth drawer. | Rejected `mermaid` `<foreignObject>` & boxy Dagre waste, `PlotNeuralNet` occluding 3D cubes, `Excalidraw` `sketch=1` roughness, full-image `vtracer` shredded-path pseudo-text (`>1,200` `<path>`), heavy GPU `SAM+OCR` / `diffvg` loops, and silent no-key fallback (replaced by `IMAGE_PROVIDER_REMINDER_REQUIRED`). | Domain C (`§C.1–§C.3`) & Domain B (`§B.4` Component ⑤) |

---

## Decisions Log

| Date | Decision | Rationale |
| :--- | :--- | :--- |
| 2026-12-21 | Locked Domain A default figure style to **Springer Nature (`Eureka-Nature-Baseline`)** (`89 / 120 / 183 mm`, `5–7 pt` Helvetica/Arial, `8 pt Bold` lowercase `a, b, c`, zero in-figure titles, open L-axes, no grid, `Type 42` editable vectors) | Eliminates multi-venue ambiguity for `@res-visualizer` and `@res-art-critic`, fixes SciencePlots' 4-sided box & `usetex=True` crash pitfalls, and guarantees camera-ready vector assets out of the box while keeping `--style` extensible. |
| 2026-12-21 | Locked Domain B Portal UI to **`Archival Warm Paper` (`#FAF9F6`) / `Deep Observatory` (`#090D16`)** with **`<= 4%` colored pixels** reserved strictly for Okabe-Ito empirical data | Eliminates AI-generated Tailwind indigo Bento dashboard fatigue; aligns interactive exploration with print figure colors (`#0072B2`, `#D55E00`, `#009E73`) and Distill.pub academic monograph authority. |
| 2026-12-21 | Replaced `.brand-mark` `"E"` square & all 8 UI emojis with a **Geometric Vector Academic Emblem** and monochrome/semantic vector glyphs; flattened KPI cards into a **Frameless Hairline KPI Strip** | Directly fulfills `app-screens.md` empirical rules (`KPIs are type, not tiles`, zero letter-in-square logos, zero decorative emojis, zero nested cards) while preserving `100%` zero-CDN offline `<50ms` CSP safety. |
| 2026-12-21 | Standardized Dark-Mode SVG Export Normalization & Lightbox `#FFFFFF` Print Mat | Ensures figures authored for white journal paper remain legible in Dark Mode and any `.svg` exported while viewing Dark Mode resolves CSS variables to canonical Nature print HEX (`#0072B2` / `#222222` on `#FFFFFF`). |
| 2026-12-22 | Added `v3.1` **Domain C (`Eureka-Hero-Overview`)** with 6 pluggable `--overview-style` presets, locking **`nature-gigapath` (`Prov-GigaPath × MasaCtrl`)** as `[SYSTEM DEFAULT]` and restricting `#18 @res-illustrator` strictly to `COMPLETED` finalization | Preserves `0-Token` exploration speed while giving the winning paper's `Figure 1` authentic *Nature* Morandi macro-to-micro narrative, isometric 3D HSL tensors, `16×16` structured matrices, 1:1 `codeAnchor` truth, and `<1s` zero-code style switching. |
| 2026-12-22 | Added `v3.1` **Domain B Component ⑤ (`Layer 1.5 · Hero Overview Interactive Studio`)** on `#FCFBF9` archival print-sheet matting with SVG-to-Code drawer, Stage-1 `⇄` Vector split curtain, `B&W` check, and 6-layer `<g>` / `X-Ray` inspector | Elevates `Figure 1` from a static thumbnail to an interactive code-verifiable scientific instrument inside `lib-portal-hero-studio.mjs` (`1.5 MiB` isolated budget) without bloating `lib-portal-renderer.mjs` or breaking `T225` CSP/script invariants. |
