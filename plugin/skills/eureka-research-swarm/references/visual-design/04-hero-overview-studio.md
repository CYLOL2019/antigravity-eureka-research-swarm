# Hero Method Overview Studio (`Figure 1`): Dual-Anchor Editable SVG & 6-Style Guide

> **Operational Reference (`v3.1.0`)** for `@res-illustrator`, `@res-art-critic`, `@res-synthesizer`, and `@res-reviewer`. Governs **`Figure 1: Hero Method / System Overview`** (`work/overview/<T>/**`) compiled via `eureka_overview_composer.py` and audited by `hero-viz-check --strict`.

---

## 1. Finalization-Only Lifecycle & Dual-Anchor Architecture (Route C)

1. **Finalization-Only Window (`HERO_OVERVIEW_RESERVED_FOR_FINALIZATION`)**:
   - `@res-illustrator` runs **strictly once** when the sole winning topic enters `COMPLETED` finalization. During `Phase 0` (`KICKOFF_READY`), `Phase 1` (`BASELINE_LOCKED`), `Phase 2` (`MILESTONE_READY`), and all `PIVOTED_*` topics, it remains `0-Token` dormant.
2. **Substance × Style Physical Decoupling (`< 1 s` Lossless Re-Skinning)**:
   - **`Substance` (`blueprint/overview-blueprint.json`)**: Extracted strictly from verified winning source code (`work/topics/<T>/methods/**` or `work/framework/**`). Declares `macroStages[]`, `macroZones[]`, `modules[]` (every module MUST carry a verified `codeAnchor: { file, symbol, lineStart, lineEnd }`), `edges[]`, `tensorOut`, and `formulaLatex`. **Zero hardcoded `#RRGGBB` color literals are allowed in `overview-blueprint.json`.**
   - **`Style` (`blueprint/style-dna.json`)**: Instantiated automatically from `--overview-style <preset>` (default **`nature-gigapath`**) and `--sub-layout <auto|15-SubA|15-SubB>`, storing exact grid proportions, Morandi/venue HEX pairings, stroke hierarchy, isometric HSL shading deltas, and relay prompt suffixes.
3. **Dual-Anchor Synthesis (Rejecting Full-Canvas Bitmap Tracing)**:
   - **Anchor I (Deterministic Vector Skeleton)**: 100% of module containers, orthogonal rounded channel connectors, live `<text>` labels (`5–7 pt` sans-serif), and `latex + dvisvgm` (or `matplotlib.mathtext` `svg.fonttype='none'`) equations are compiled deterministically in native SVG coordinates.
   - **Anchor II (Text-Free Transparent Micro-Icons)**: When an OpenAI-compatible image relay is configured, `RelayImageClient` generates at most `2–5` text-free visual metaphor slots (`assets/slot_<id>.png`), automatically rescued by 8-neighbor border-connected flood-fill alpha matting (`border_flood_fill_alpha_matting`) if the relay returns an opaque white or checkerboard background. Full-canvas `vtracer` outlining (`> 1,200` `<path>` elements or `<foreignObject>`) is strictly banned (`HERO_SHREDDED_PATH_PSEUDO_TEXT`).

---

## 2. Six Pluggable Top-Venue Style Presets (`--overview-style`)

| Preset ID (`--overview-style`) | Exemplar Lineage | Grid Topology & Proportions | Core Palette Tokens (Zone / Module / Focal) | Best-Fit CS Domain |
| :--- | :--- | :--- | :--- | :--- |
| **`nature-gigapath`** *(`[DEFAULT]`)* | *Nature* `Prov-GigaPath` × ICCV `MasaCtrl` | **`15-SubA` (`46:54` T-shape: top trunk `a` + bottom dual frustums `b, c`)** or **`15-SubB` (`50:50` L-shape)** | Zones `#F4D0D2`, `#CBD0E4`, `#CADBE9`, `#EEF6EC`; Modules `#DCEBFA/#6C9BD2`, `#DCF0DC/#76B578`; Focal `#FFECC8/#DF9F28`; Matrix `#6C5B9E`, `#B87B9B`, `#4A90B8` | Universal ML, LLM, Multimodal, CV, NLP, AI4Science |
| **`clean-swimlane-3d`** | CVPR `TRELLIS` × ICLR `SAM 2` | **2-tier borderless rounded swimlanes (`44:56`, `rx=14px`, `stroke=none`)** | Lanes `#F5FAFD`, `#F5F2F8`, `#FDF8F3`; Blocks `#CBE6FC`, `#DCE0FA`, `#FDD7DC`, `#D7F8D7`; Output `#3A414A` | 3D Vision, Graphics, Diffusion / Flow Matching, Video |
| **`systems-layered-stack`** | FAST `Mooncake` × *Nat. Methods* `DeepPrep` | **4-tier top-down (`T->B`) full-bleed stack (`18:22:36:24`) + bus footer** | Tiers `#F6CBB7`, `#B7E1C1`, `#C1E4F4`, `#EAF0F7`; Zoom `#C00000`; Buses `#46A0D8` (RDMA), `#C55A11`, `#BF8AD9` | OSDI / SOSP / FAST Systems, Distributed Inference, Compilers |
| **`agentic-code-loop`** | ICLR `Eureka` × `AFlow` × ACL `Co-STORM` | **`24:50:26` Left context cards -> Center clockwise 4-quadrant loop -> Right DAG** | Cards `#D9FEF0`, `#F8E5D2`, `#FFFBE0`, `#FFFFFF`; Loop `#9B51E0`, `#2F80ED`, `#27AE60`, `#BDD732` | LLM Agents, Program Synthesis, RL, Automated Workflows |
| **`contrast-teaser-route`** | ICLR `Self-RAG` × NeurIPS `HippoRAG` | **`37:63` Left baseline failure critique vs. Right `Step 1..3` causal solution** | Left `#EFEFEF` + `#F8E6E6/#C0392B`; Right `#F4F7FB` + `#EAF4EE/#1E8449`, `#DCEBFA/#2B6CB0`, `#F6D57A` | RAG, Hallucination Mitigation, Security Defense, Task Teasers |
| **`algebraic-matrix-duality`** | ICML `Mamba-2` × *Nature* `MatterGen` | **Frameless `#FFFFFF` algebraic equation & structured matrix duality canvas** | Ground `#FFFFFF`; Zero-cell `#FCFDC7` / `#FFF5EB`; Ramps Cividis/Viridis/Spectral; Focus `#7B3294` / `#F5A623` | Theory, SSM / Linear Attention Kernels, Scientific Generation |

### Five Parametric Vector Primitives Built into `nature-gigapath`
1. **`draw_perspective_input_plane`**: $-18^\circ$ affine-skewed input plane (`G_r × G_c` clipped grid) + `#B85450` `0.6 pt` projection rays into unrolled $1 \times K$ sequence slices.
2. **`draw_isometric_tensor`**: Single-HEX deterministic HSL 3-face shading ($L_{\text{front}} = L$, $L_{\text{top}} = \min(0.97, L + 0.08)$, $L_{\text{right}} = \max(0.18, L - 0.11)$) across `voxel_cube_chain`, `latent_slab_03`, and `hourglass_enc_dec_03` — guaranteeing 3D volumetric separation in `*_gray.png` B&W print.
3. **`draw_structured_matrix_grid`**: Zero-gap $16 \times 16$ `<rect>` attention/routing kernel grid supporting `dilated_band`, `causal_lower`, `sliding_window_sink`, `block_diagonal`, `semiseparable_decay`, and `custom_weights`.
4. **`draw_stage_timeline_ruler`**: Top `y = 10..24` column ruler (`0.85 pt #222222`) labeling `macroStages[]` without violating the `Eureka-Nature-Baseline` zero-in-figure-title rule.
5. **`draw_macro_to_micro_zoom_frustum`**: Translucent `fill-opacity="0.16"` projection cone + `0.85 pt` `stroke-dasharray="4 3"` rays linking macro focal modules in `a` to micro callout panels `b, c`.

---

## 3. Mandatory 6-Layer Semantic `<g>` Tree & 8-Rule Static Gate

Every compiled `export/fig1_method_overview.svg` MUST preserve six ordered top-level `<g>` layers:
1. `layer_01_zones` — Macro zone trays, stage ruler, and zoom-frustum cones.
2. `layer_02_containers` — `<g id="module_<id>" class="overview-module" data-module-id="<id>" data-code-file="..." data-code-symbol="..." data-code-lines="L1-L2" data-bbox="x,y,w,h">` wrapping native `<rect>`, `<polygon>`, or `<ellipse>` primitives.
3. `layer_03_illustrations` — Parametric 3D tensors/matrices and matted RGBA micro-icons.
4. `layer_04_connectors` — Orthogonal rounded connectors carrying `class="overview-edge" data-edge-id="..." data-source="..." data-target="..."`.
5. `layer_05_typography_and_math` — Live `<text>` labels (`5–7 pt`) and vector `<g class="overview-math" data-latex="...">` equations (**zero `<foreignObject>`**).
6. `layer_06_panel_annotations` — `8 pt Bold` upright lowercase `a, b, c` (omitted on single-panel figures) and frameless micro-legends.

### CLI Workflow (`eureka_overview_composer.py` & `hero-viz-check`)

```bash
# 1. Bootstrap AST-verified blueprint from winning methods/ source
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" init-blueprint \
  --cwd "." --topic "T1" --out "work/overview/T1/blueprint/overview-blueprint.json" --json

# 2. Compile (or <1s re-skin across any of the 6 styles) full publication bundle
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_overview_composer.py" compile \
  --blueprint "work/overview/T1/blueprint/overview-blueprint.json" \
  --overview-style nature-gigapath \
  --sub-layout 15-SubA \
  --image-mode auto \
  --out-dir "work/overview/T1/export" --json

# 3. Run 8-rule deterministic static gate before @res-art-critic dual-vision review
node "<plugin-root>/hooks/research-ledger-cli.mjs" hero-viz-check --topic "T1" --strict --json
```

All eight static rules (`HERO_MISSING_OR_INVALID_BLUEPRINT`, `HERO_CODE_ANCHOR_BROKEN`, `HERO_SVG_SEMANTIC_LAYER_MISSING`, `HERO_SHREDDED_PATH_PSEUDO_TEXT`, `HERO_CONTAINER_NOT_PRIMITIVE`, `HERO_INHERITED_NATURE_BASELINE`, `HERO_UNDECLARED_CONTAINER_COLLISION`, `HERO_MISSING_GRAY_OR_CAPTION_MANIFEST`) MUST return `0` errors, and **zero personal paths or plaintext `sk-...` API keys** may ever appear in any blueprint, manifest, SVG, or Draw.io file.
