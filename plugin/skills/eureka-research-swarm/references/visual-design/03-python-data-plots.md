# Quantitative Data Figures: `eureka-nature.mplstyle` & `eureka_viz.py` Recipes

> **Operational Reference** for `@res-visualizer`. All empirical quantitative charts, ablations, Pareto frontiers, confusion/diverging matrices, tail-latency ECDFs, and 3D loss/benchmark landscapes use `eureka_viz.py` with `styles/eureka-nature.mplstyle`.

---

## 1. Pure `Axes` Component Contract & Multi-Panel Composition

Every plotting primitive in `eureka_viz.py` obeys **`def plot_<recipe>(ax, data, *, contract=None, style="nature", **kwargs) -> ax`**:
- Operates strictly on the caller-supplied `ax` and returns `ax` (never calls `plt.subplots()`, `plt.tight_layout()`, `plt.show()`, `ax.set_title()`, `fig.suptitle()`, or `fig.savefig()` internally).
- Single-panel figures omit panel letters; multi-panel figures (`>= 2` panels) lock shared comparison axes (`sharey=True` or `contract` `limits`), attach `8 pt Bold` lowercase `a, b, c` via `add_panel_label`, place at most one shared frameless external legend, and export atomically via `export_publication_figure` (`pdf.fonttype=42`, `ps.fonttype=42`, `svg.fonttype='none'`, `600 dpi` `.png`, and ITU-R BT.709 `*_gray.png`).

```python
import sys
from pathlib import Path

# Add plugin scripts directory dynamically relative to current script or PLUGIN_ROOT
import eureka_viz as ev

fig, (ax_a, ax_b) = ev.create_figure(width="double", height_mm=67.0, nrows=1, ncols=2, sharey=True)

ev.plot_evolution(
    ax_a,
    {
        "series": [
            {"name": "Ours", "x": [0, 1, 2, 3, 4], "y": [76.2, 79.8, 82.4, 84.1, 85.0], "std": [0.3, 0.4, 0.3, 0.3, 0.2]},
            {"name": "FlashKV-v2 (E1)", "x": [0, 1, 2, 3, 4], "y": [76.2, 78.1, 79.9, 80.8, 81.2], "std": [0.4, 0.4, 0.5, 0.4, 0.4]},
        ],
        "bestOpenSota": 81.2,
        "xlabel": "Evolution round (round)",
        "ylabel": "Validation accuracy (%)",
    },
    show_legend=False,
)
ev.plot_ablation(
    ax_b,
    {
        "variants": [
            {"name": "Full (Ours)", "runs": [84.8, 85.1, 85.0, 84.9, 85.2], "is_baseline": True},
            {"name": "- Router", "runs": [80.9, 81.4, 81.1, 81.0, 81.3], "is_highlight": True},
            {"name": "- Donor", "runs": [82.7, 83.1, 82.9, 83.0, 82.8], "is_highlight": True},
        ],
        "xlabel": "Ablation variant",
        "ylabel": "",
    },
)

ev.add_panel_label(ax_a, "a")
ev.add_panel_label(ax_b, "b")
handles, labels = ax_a.get_legend_handles_labels()
fig.legend(handles, labels, loc="upper center", bbox_to_anchor=(0.5, 1.04), ncol=3, frameon=False)

ev.export_publication_figure(
    fig,
    "work/figures/T1/export/fig2_main_and_ablation",
    preview_dir="work/figures/T1/preview",
)
```

---

## 2. The 7 Built-In CS Publication Recipes & JSON CLI

One-command JSON rendering without writing boilerplate Python:

```bash
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_viz.py" render \
  --recipe <evolution|ablation|pareto|slices|heatmap|ecdf|landscape3d> \
  --input "work/figures/T1/src/fig2_data.json" \
  --out-stem "work/figures/T1/export/fig2_results" \
  --preview-dir "work/figures/T1/preview" \
  --contract "work/figures/T1/contracts/figure-contract.json" \
  --width single --style nature --json
```

| Recipe | Scientific Use Case | Mandatory Statistical & Visual Invariants |
| :--- | :--- | :--- |
| **`evolution`** | Multi-round optimization / training convergence | Okabe-Ito triple encoding (`color + linestyle + 3 pt marker`); `fill_between(..., alpha=0.18, lw=0)` `±1 SD` / `95% CI` ribbon when `std > 0`; vertical dashed protocol-change breaks; `R0` & `Open-source SOTA` reference lines. |
| **`ablation`** | Controlled single-variable component removal | **Y-axis anchored at `0`** (`bottom=0`); shared `ylim` across peer panels; constant context bars recessed grey (`#EAEAEF/#8C8C94`), focal ablated bars highlighted (`#FFE6CC/#D55E00` drop or `#CCE4F2/#0072B2`); horizontal baseline dashed line; `Δ` net change tags; **`3 <= n <= 15` individual seed scatter overlay**. |
| **`pareto`** | Accuracy vs. latency / memory / FLOPs trade-off | Automatic non-dominated Pareto step envelope (`minimize_x`, `maximize_y`); bidirectional `xerr`/`yerr` confidence crosses; recessed hollow markers for dominated baselines; collision-repelled direct text labels. |
| **`slices`** | Overall vs. long-tail / worst-subgroup robustness | `3 <= n <= 15`: zero-bottom grouped error bars + **semi-transparent jittered run points**; `n > 15`: switch `mode="box"` (`1.5x IQR` whiskers) or `mode="violin"` (embedded median + `Q1/Q3` quartile lines). |
| **`heatmap`** | Confusion matrix or signed residual / attention delta | `mode="confusion"`: `Y = True class`, `X = Predicted class`, **row-wise normalization** (diagonal = per-class Recall), `Blues`/`viridis` + contrast-flipped `#FFFFFF`/`#222222` cell text. `mode="diverging"`: `RdBu_r` + **`TwoSlopeNorm(vcenter=0.0)`**. Always includes labeled `0.50 pt` colorbar; **bans `jet`/`rainbow`/`hsv`**. |
| **`ecdf`** | System tail latency CDF or solver benchmark profiles | Monotonic `[0, 1]` `step(..., where="post")` curves + `P95`/`P99` guides. Distinguishes **`profile="performance_profile"`** (Dolan & Moré 2002, solver-dependent $\log_2 \tau$ ratio) from **`profile="data_profile"`** (Moré & Wild 2009, solver-independent budget / $(n+1)$). |
| **`landscape3d`** | 3D loss / benchmark surface + 2D contour pair | Left `mplot3d` `plot_surface(..., rcount=80, ccount=80, linewidth=0, antialiased=True, rasterized=True)` (`computed_zorder=False`, `view_init(elev=35, azim=-60)`) + right `contourf` with global optimum `*` marker (`#D55E00`). **Only the heavy surface mesh is rasterized at `600 dpi`; axes, ticks, labels, and colorbar remain pure searchable TrueType vectors.** |

> **Embedding Plots (t-SNE / UMAP Note)**: When plotting 2D embeddings on a custom `Axes`, hide meaningless embedding ticks (`ax.set_xticks([]); ax.set_yticks([])`), verify stability across `>= 2` random seeds, and disclose `perplexity` or `(n_neighbors, min_dist)` in `figure-manifest.json`. Never interpret cluster size or inter-cluster distance quantitatively.

---

## 3. Optional Zero-VRAM Live PyTorch Compute-Graph Export (`torchview`)

When a topic builds a live PyTorch `nn.Module` and requires an operator-level forward tensor-shape graph (distinct from conceptual Draw.io architecture diagrams), use `torchview` on `'meta'` device (only when `torchview` + system Graphviz `dot` are installed — never required as a hard dependency):

```python
from torchview import draw_graph

graph = draw_graph(
    model,
    input_size=(1, 128, 768),
    device="meta",          # Zero GPU/CPU memory allocation
    expand_nested=True,
    save_graph=False,
)
graph.visual_graph.render("work/figures/T1/export/fig_operator_graph", format="pdf", cleanup=True)
graph.visual_graph.render("work/figures/T1/export/fig_operator_graph", format="svg", cleanup=True)
```

---

## 4. Mandatory Vector & Font Post-Export Verification

Before setting `VISUAL_STATUS: READY_FOR_CRITIQUE`, run static verification:
1. `node "<plugin-root>/hooks/research-ledger-cli.mjs" viz-check --topic <T> --strict --json` must report `ok: true, errorCount: 0`.
2. Zero `/Subtype /Type3` bytes in any `.pdf` (`pdffonts` shows `TrueType` / `emb=yes`).
3. Every `.svg` preserves live `<text>` nodes (`svg.fonttype = 'none'`) and zero external URLs or `<script>` tags.
4. Both `preview/<fig>.png` and `preview/<fig>_gray.png` exist and pass visual legibility check.
