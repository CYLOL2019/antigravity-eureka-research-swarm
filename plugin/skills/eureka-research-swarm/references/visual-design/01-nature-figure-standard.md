# Eureka-Nature-Baseline: 12 Hard Rules for First-Edition Scientific Figures

> **Operational Reference (`--style nature` default)** for `@res-visualizer`, `@res-art-critic`, `@res-synthesizer`, and `@res-reviewer`. Grounded in Springer Nature *Formatting Guide*, *Nature Portfolio Final Artwork Guide*, and *Nature Methods* "Points of View" (Wong `nmeth.1618`; Krzywinski & Altman `nmeth.2659`, `nmeth.2837`).

---

## 1. The 12 Non-Negotiable Rules & Lint Error Codes

| Rule | Dimension | Exact `Eureka-Nature-Baseline` Requirement | Static Gate (`viz-check`) / `@res-art-critic` Verdict |
| :-: | :--- | :--- | :--- |
| **1** | **Zero In-Figure Titles** | Never draw figure-top or subplot-top title banners (`ax.set_title`, `fig.suptitle`, `"Figure 1: ..."`, or Draw.io top title bars). Titles belong solely in `figure-manifest.json` `\caption{}` bold lead sentences. *Sole exception*: homogeneous small-multiples condition tags (`6.5 pt Regular`, `<= 6` words, e.g., `WikiText-103`). | `IN_FIGURE_TITLE_FORBIDDEN` / `REVISE_TYPOGRAPHY` |
| **2** | **Panel Labels (`a, b, c`)** | Multi-panel figures (`panels >= 2`) use **`8 pt` Bold Upright lowercase letters without parentheses (`a`, `b`, `c`, `d`)** anchored outside top-left (`dx=-10 pt, dy=+6 pt`). **Single-panel figures (`panels == 1`) MUST NOT carry a panel label `a`.** Forbidden: `(a)`, `A`, italic `*a*`, or bottom labels. | `PANEL_LABEL_VIOLATION` / `REVISE_TYPOGRAPHY` |
| **3** | **1:1 Physical Print Width** | Create canvases directly at final Nature print dimensions (`MM = 1 / 25.4`): **`single` = `89 mm` (`3.504 in`)**, **`1.5col` = `120 mm` (`4.724 in`)**, **`double` = `183 mm` (`7.205 in`)**; hard height ceiling **`<= 170 mm` (`6.693 in`)**. Never draw oversized `10 x 6 in` plots and shrink later. | `CANVAS_DIMENSION_OUT_OF_RANGE` / `REVISE_LAYOUT` |
| **4** | **Sans-Serif `5–7 pt` Narrow Band** | Single sans-serif chain across the entire paper: `Helvetica -> Arial -> Liberation Sans -> DejaVu Sans`. Hierarchy: panel label `8 pt Bold`, axis title `7 pt Regular`, ticks/legend/annotations `6 pt Regular`, hard print floor **`>= 5.0 pt`**. | `REVISE_TYPOGRAPHY` |
| **5** | **Sentence Case & `Quantity (unit)`** | Axis titles and legends use **Sentence case** (`Inference latency (ms)`, `Validation accuracy (%)`) — never Title Case (`Inference Latency`) or slash ratios (`Latency / ms`) or bare symbols (`t`). Variables italic (`$x_i$`, `$\tau$`), units/numbers roman (`$\mathrm{ms}$`) with thin space (`$5\,\mathrm{mm}$`). Disable corner `+1e3` offsets (`useOffset=False`). | `AXIS_LABEL_GRAMMAR_WARNING` / `REVISE_TYPOGRAPHY` |
| **6** | **Open L-Spines, Outward Ticks, Gridless** | Hide top and right spines (`#222222`, `0.55 pt`) on cartesian plots (heatmaps/confusion matrices keep a `0.50 pt` 4-sided frame). Point ticks **outward** (`2.5 pt` major). Default **`axes.grid = False`** on pure `#FFFFFF` ground; never use `text.usetex = True`. | `REVISE_LAYOUT` |
| **7** | **3-Tier Fine Stroke Hierarchy** | Primary curves/main flow arrows `1.0–1.1 pt`; secondary curves `0.80 pt` / reference dashed lines `0.60 pt`; spines, ticks, error whiskers, module borders `0.50–0.60 pt`. **Strictly forbid `< 0.25 pt` hairlines and `> 1.8 pt` chunky strokes.** Single filled classic triangle arrowhead per semantic flow. | `REVISE_LAYOUT` |
| **8** | **Okabe-Ito Triple Encoding & B&W Survival** | Encode multi-series data simultaneously via **Okabe-Ito HEX + dash pattern + `3.0 pt` marker shape**. Architecture boxes use **pale-tint fill + darker same-hue stroke + `#333333` text** (`<= 4` chromatic groups). Diverging maps pin `0` via `TwoSlopeNorm(vcenter=0)`. **Hard ban**: `jet`/`rainbow`/`hsv`, red-vs-green pairs, drop shadows, gradients, 3D bars, hand-drawn `sketch=1`. Every export generates `*_gray.png` (BT.709). | `FORBIDDEN_COLORMAP_OR_PERSONAL_PATH` / `DRAWIO_CHARTJUNK_OR_COMPRESSED` / `REVISE_PALETTE` |
| **9** | **Zero-Anchored Bars & `3 <= n <= 15` Scatter** | Bar charts MUST anchor Y at `0` (`bottom=0`). When independent seeds/runs satisfy **`3 <= n <= 15`**, bar and box/violin plots **must overlay deterministic jittered individual run points** (`ms=2.3 pt`, `alpha=0.68`) alongside error bars. Use `1.5x IQR` boxplots or quartile violins when `n > 15`. | `BAR_AXIS_TRUNCATION_FORBIDDEN` / `REVISE_LAYOUT` |
| **10** | **Frameless Shared Legend** | `legend.frameon = False`, `numpoints = 1`. Prefer direct tail labels for `2–3` well-separated curves. Multi-panel figures sharing the same `comparison_group` mapping display **at most one shared external legend**. | `REVISE_LAYOUT` |
| **11** | **Editable RGB Vectors & Zero Type 3** | Export RGB `.pdf` + `.svg` + `600 dpi` `.png` + `preview/*_gray.png`. Lock `pdf.fonttype = 42`, `ps.fonttype = 42` (**zero `/Subtype /Type3`**), and `svg.fonttype = 'none'` (live editable `<text>`, never dead outlined paths). Heavy 3D surfaces or `>= 10k` scatter points set `rasterized=True` on the data artist only. | `PDF_TYPE3_FONT_DETECTED` / `SVG_NON_EDITABLE_OUTLINED_TEXT` |
| **12** | **Companion Nature Caption Manifest** | Write `work/figures/<T>/export/figure-manifest.json` containing: (1) **bold declarative/titular lead sentence** (zero hype words like `superiority`), (2) `a, b,` ordered panel descriptions, and (3) exact `n`, center estimator (`mean`/`median`), interval definition (`s.d.`/`95% CI`/`1.5x IQR`), hypothesis test + two-sided $P$-value, and any `scale_exception` dual disclosure. | `MISSING_CAPTION_MANIFEST_OR_GRAY_PREVIEW` |

---

## 2. Physical Canvas Presets & Okabe-Ito Triple-Encoding Reference

### 2.1 Physical Print Presets (`create_figure`)

| Preset | Width (`mm`) | Width (`in`) | SVG / PDF (`pt`) | `600 dpi` Raster Width | Recommended Height (`mm`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `single` | `89.0` | `3.504` | `252.3` | `2,102 px` | `58–68 mm` (`81 mm` for square heatmap) |
| `1.5col` | `120.0` | `4.724` | `340.2` | `2,835 px` | `68–80 mm` |
| `double` | `183.0` | `7.205` | `518.7` | `4,323 px` | `57–122 mm` (**hard cap `<= 170.0 mm`**) |

### 2.2 Okabe-Ito Qualitative Cycle (`OKABE_ITO_TRIPLE_CYCLE`)

| Rank | Semantic Role | HEX | Linestyle | Marker (`~3.0 pt`) | Ribbon Alpha |
| :-: | :--- | :---: | :---: | :---: | :---: |
| `1` | Proposed (`Ours` / `Champion`) | `#0072B2` | Solid `'-'` (`1.05 pt`) | Filled circle `'o'` | `0.18` |
| `2` | Best Open-Source SOTA / Drop | `#D55E00` | Dashed `'--'` (`0.90 pt`) | Filled square `'s'` | `0.15` |
| `3` | Complementary Donor / Baseline #2 | `#009E73` | Dash-dot `'-.'` (`0.85 pt`) | Filled up-triangle `'^'` | `0.15` |
| `4` | Matched Baseline (`E1`) / Variant A | `#E69F00` | Dotted `':'` (`0.90 pt`) | Filled diamond `'D'` | `0.16` |
| `5` | Baseline #3 / Subgroup Slice | `#CC79A7` | Long-dash `(6, 2)` (`0.85 pt`) | Filled down-triangle `'v'` | `0.15` |
| `6` | Prior Family / Auxiliary #4 | `#56B4E9` | Dense-dash `(2.4, 1.4)` (`0.85 pt`) | Hollow circle `'o'` (`mfc=#FFF`) | `0.18` |
| `7` | Oracle / `R0` Structural Anchor | `#000000` | Dash-dot-dot (`0.75 pt`) | Cross `'x'` | `0.10` |
| `8` | 8th Fill Only (White-Guarded) | `#F0E442` | Solid + `#333333` `0.65 pt` edge | Pentagon `'p'` (`mec=#333333`) | Bar fill only |

> **Recessed Context Grey**: Use `#8C8C94` (`mfc='#FFFFFF'`) for pruned branches or unablated constant context bars.

---

## 3. Pre-Drawing `figure-contract.json` & Pre-Critique Verification Loop

1. **Sign Contract First (`work/figures/<T>/contracts/figure-contract.json`)**:
   - Declare every figure's `figureId`, `kind` (`architecture` | `quantitative`), `canvas` (`preset`, `widthMm`, `heightMm`), and `panels[]`.
   - Panels sharing a non-null `comparison_group` MUST match identically on `quantity`, `unit`, `transform`, `limits`, `major_ticks`, `category_order`, `encoding`, and `statistics` (`summary`, `interval`, `n`).
   - Any free-scale panel must set a non-empty `scale_exception` and disclose it both inside the panel (`different y-scale` / `zoomed`) and in `figure-manifest.json`.
2. **File Naming Discipline**:
   - Lowercase sequential slugs only: `fig1_system_architecture.{pdf,svg,png,drawio}`, `fig2_ablation_and_pareto.{pdf,svg,png}`.
   - Never emit `*_final`, `*_new`, `*_v0`, uppercase names, whitespace, or hardcoded host/personal filesystem paths.
3. **Dual-Vision Audit (`@res-art-critic`)**:
   - Inspect **both** `preview/<fig>.png` (color) and `preview/<fig>_gray.png` (ITU-R BT.709 grayscale) via multimodal `read_file` to verify zero text collision, zero label clipping, and crisp grayscale series separation before issuing `ART_VERDICT: PASS`.
