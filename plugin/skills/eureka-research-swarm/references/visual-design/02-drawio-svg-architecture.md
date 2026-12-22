# Concept & System Architecture Figures: Draw.io Raw XML & Headless Clean Academic SVG

> **Operational Reference** for `@res-visualizer` and `@res-art-critic`. Concept overviews, method pipelines, ISO 5807 control flowcharts, and schematic neural-network tensor diagrams MUST use uncompressed `.drawio` Raw XML + Clean Academic `.svg` — **never** assemble conceptual block diagrams with Matplotlib patches.

---

## 1. Uncompressed `.drawio` Raw XML Skeleton (`compressed="false"`)

Always author single-document uncompressed XML so coordinates are deterministic, diffable, and auditable by `viz-check`:
- Keep `<mxCell id="0"/>` and `<mxCell id="1" parent="0"/>` as the first two root cells.
- **Never** embed XML comments (`<!-- ... -->`) inside `<mxGraphModel>` (Draw.io drops elements or fails parse).
- **Never** run automatic layout (`Arrange -> Layout`) after placing manual grid coordinates.
- **Zero-Title Canvas**: Start module coordinates near `y = 20..40` — **do not** reserve a `y: 0..40` top title banner, and never embed `"Figure 1: ..."` inside the canvas.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net" version="24.0.0" type="device" compressed="false">
  <diagram id="fig1_arch" name="architecture">
    <mxGraphModel dx="900" dy="420" grid="1" gridSize="10" guides="1"
        connect="1" arrows="1" fold="1" page="1" pageScale="1"
        pageWidth="692" pageHeight="240" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <mxCell id="blk_repeat" value="" style="rounded=1;arcSize=8;html=1;fillColor=#F2F2F2;strokeColor=#999999;dashed=1;strokeWidth=1;shadow=0;" vertex="1" parent="1">
          <mxGeometry x="190" y="24" width="310" height="156" as="geometry"/>
        </mxCell>
        <mxCell id="lbl_repeat" value="&lt;i&gt;N&lt;/i&gt;&amp;times;" style="text;html=1;align=right;verticalAlign=middle;fontFamily=Helvetica;fontSize=11;fontColor=#333333;strokeColor=none;fillColor=none;" vertex="1" parent="1">
          <mxGeometry x="156" y="92" width="28" height="20" as="geometry"/>
        </mxCell>
        <mxCell id="mod_embed" value="Token Embedding" style="rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#F8CECC;strokeColor=#B85450;fontColor=#333333;fontFamily=Helvetica;fontSize=11;strokeWidth=1;shadow=0;sketch=0;" vertex="1" parent="1">
          <mxGeometry x="28" y="78" width="118" height="48" as="geometry"/>
        </mxCell>
        <mxCell id="mod_gate" value="Spectral KV Router" style="rounded=1;arcSize=12;whiteSpace=wrap;html=1;fillColor=#FFE6CC;strokeColor=#D79B00;fontColor=#333333;fontFamily=Helvetica;fontSize=11;strokeWidth=1;shadow=0;sketch=0;" vertex="1" parent="1">
          <mxGeometry x="214" y="78" width="132" height="48" as="geometry"/>
        </mxCell>
        <mxCell id="op_add" value="&amp;oplus;" style="ellipse;aspect=fixed;html=1;fillColor=#FFFFFF;strokeColor=#555555;fontColor=#333333;fontFamily=Helvetica;fontSize=11;strokeWidth=1;" vertex="1" parent="1">
          <mxGeometry x="382" y="93" width="18" height="18" as="geometry"/>
        </mxCell>
        <mxCell id="edge_fwd1" value="" edge="1" parent="1" source="mod_embed" target="mod_gate"
          style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;exitX=1;exitY=0.5;entryX=0;entryY=0.5;endArrow=classic;endFill=1;endSize=6;strokeColor=#555555;strokeWidth=1.2;">
          <mxGeometry relative="1" as="geometry"/>
        </mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
```

---

## 2. Pale-Tint Semantic Palette & Component Grammar

Enforce **one meaning = one color** across the entire paper (`<= 4` chromatic groups per diagram; structural frames stay neutral grey; **never** pair pale fill with `#000000` black border):

| Group | Semantic Role | Fill HEX | Stroke HEX | Text HEX |
| :-: | :--- | :---: | :---: | :---: |
| `1` | **Headline Novel Operator / Attention** *(Focal)* | `#FFE6CC` | `#D79B00` | `#333333` |
| `2` | **Core Backbone / FFN / Conv Block** | `#DAE8FC` | `#6C8EBF` | `#333333` |
| `3` | **Data Stream / Activation / Softmax** | `#D5E8D4` | `#82B366` | `#333333` |
| `4` | **Output Projection / Objective / Loss** | `#E1D5E7` | `#9673A6` | `#333333` |
| `5` | **Input Embedding / Tokenization** | `#F8CECC` | `#B85450` | `#333333` |
| `6` | **Lightweight Gate / Add & Norm** | `#FFF2CC` | `#D6B656` | `#333333` |
| `7` | **Frozen Block / `N×` Outer Repeat Container** | `#F5F5F5` / `#F2F2F2` | `#999999` | `#333333` |

### Essential Structural Conventions
1. **Z-Order (Back -> Front)**: `Outer #F2F2F2 Repeat Container` < `Pale-Tint Module Boxes` < `#555555 Orthogonal Edges` < `#333333 Frameless Text & Dimension Labels`.
2. **Single Primary Flow Axis**: Choose `L -> R` (default pipeline) or `T -> B` (`B -> T` allowed only for neural compute graphs like Transformer stacks). Never zigzag upward-then-downward. Solid `#555555` classic-triangle arrow = forward tensor flow; dashed `#555555` = gradient / feedback / optional branch.
3. **2D Stacked Feature-Map Slabs**: Represent 3D feature maps as 3 offset 2D thin rectangles (`dx = +6 px, dy = -6 px`, schematic channel thickness — never drawn to true channel count) with frameless dimension text (`H × W × C` or `B × L × d`) placed **outside below** the slab.
4. **ISO 5807 Algorithmic Flowcharts**:
   - Start/End Terminator: `rounded=1;arcSize=40;`
   - Process Step: `rounded=0;`
   - Decision Branch (sole multi-exit shape, every outgoing edge labeled `Yes`/`No`): `rhombus;`
   - Data I/O (must attach perimeter to prevent floating arrows): `shape=parallelogram;perimeter=parallelogramPerimeter;size=0.23;`
5. **HTML-Escaped Subscripts & Superscripts**: Prefer `html=1` with `&lt;i&gt;x&lt;/i&gt;&lt;sub&gt;t&lt;/sub&gt;` and `&lt;sup&gt;-1&lt;/sup&gt;` over CLI MathJax so headless exports preserve 100% selectable `<text>`.
6. **Multi-Panel Equal-Width Formula**: For `n` peer panels across canvas width `W`, outer margin `m`, and uniform gutter `g`:
   `panelW = (W - 2 * m - (n - 1) * g) / n`. Label multi-panel corners with frameless `8 pt Bold` lowercase `a`, `b`, `c` (never `(a)`).

---

## 3. Fatal Crash Guard: Forbidden JavaScript Prototype `mxCell id`s

Draw.io indexes cells on a plain JavaScript object by `id`. Using any `Object.prototype` or `Array.prototype` property name crashes decoding (`d.setId is not a function`). **Always prefix semantic IDs (`mod_`, `op_`, `blk_`, `edge_`, `lbl_`) and NEVER use bare:**

`concat`, `constructor`, `hasOwnProperty`, `isPrototypeOf`, `length`, `name`, `propertyIsEnumerable`, `prototype`, `toLocaleString`, `toString`, `valueOf`, `__proto__`, `__defineGetter__`, `__defineSetter__`, `__lookupGetter__`, `__lookupSetter__`.

---

## 4. Cross-Platform 3-Tier Headless Export CLI (Zero Hardcoded Paths)

Never hardcode local machine binary paths in scripts or markdown. Run `eureka_viz.py export-diagram`, which pre-validates the XML and cascades automatically across three headless tiers:

```bash
python "<plugin-root>/skills/eureka-research-swarm/scripts/eureka_viz.py" export-diagram \
  --drawio "work/figures/T1/src/fig1_architecture.drawio" \
  --out-stem "work/figures/T1/export/fig1_architecture" \
  --preview-dir "work/figures/T1/preview" \
  --width-mm 183 \
  --json
```

- **Tier 1 (`tier1_drawio_cli`)**: Dynamically probes `EUREKA_DRAWIO_BIN`, `PATH` (`drawio` / `draw.io`), and standard OS application directories (wrapping `xvfb-run -a` on headless Linux when available) to export `--crop` vector `.pdf`, editable `.svg`, `3x` `.png`, and BT.709 `*_gray.png`.
- **Tier 2 (`tier2_clean_svg_converter`)**: Generates an editable Clean Academic `.svg` matching the exact `.drawio` grid and Pale-Tint palette, then converts to vector `.pdf` + `600 dpi` `.png` via `rsvg-convert`, `inkscape`, or `cairosvg`.
- **Tier 3 (`tier3_clean_svg_stdlib`)**: Pure Python stdlib container guarantee — delivers `.drawio` + editable Clean Academic `.svg` + raster preview `.png` + BT.709 `*_gray.png` with zero external packages.
