#!/usr/bin/env python3
"""On-demand read-only evolution figure renderer (Eureka-Nature-Baseline zero-dep SVG + Type-42 PDF/PNG)."""
from __future__ import annotations
import argparse, html, json, os, pathlib, re, sys

FONT_STACK = "Helvetica, Arial, 'Liberation Sans', 'DejaVu Sans', sans-serif"
PROTECTED_OUT = ("work/data", "work/reviews", "work/visual-reviews", "work/repro-reports")

def safe_inside(root: str, target: str) -> str:
    abs_root, real_root, cur = os.path.abspath(root), os.path.realpath(root), os.path.abspath(target)
    rel_chk = os.path.relpath(cur, abs_root)
    if rel_chk == ".." or rel_chk.startswith(".." + os.sep) or os.path.isabs(rel_chk) or (os.name == "nt" and ":" in rel_chk):
        raise ValueError(f"Path escapes workspace root: {target}")
    walk = abs_root
    for seg in ([] if rel_chk == "." else rel_chk.split(os.sep)):
        walk = os.path.join(walk, seg)
        if os.path.islink(walk): raise ValueError(f"Symlink forbidden: {walk}")  # noqa: E701
    real_target = os.path.realpath(cur)
    if real_target != real_root and not real_target.startswith(real_root + os.sep):
        raise ValueError(f"Path escapes workspace root: {target}")
    return cur

def guard_out_dir(cwd: str, out_dir: str) -> str:
    checked = safe_inside(cwd, out_dir if os.path.isabs(out_dir) else os.path.join(cwd, out_dir))
    lrel = os.path.relpath(checked, os.path.abspath(cwd)).replace("\\", "/").strip("/").lower()
    ov = lambda a, b: (not b) or a == b or a.startswith(b + "/") or b.startswith(a + "/")
    if not lrel or lrel.startswith(".") or any(ov(lrel, p) for p in PROTECTED_OUT) or re.match(r"^work/experiments/[^/]+/[^/]+/raw(?:/|$)", lrel):
        raise ValueError(f"Protected output path forbidden: {out_dir}")
    norm_p = lambda s: re.sub(r"(?:/\*\*|/\*)+$", "", str(s).replace("\\", "/").strip()).lstrip("./").strip("/").lower()
    for entry in (os.listdir(cwd) if os.path.isdir(cwd) else []):
        pfile = os.path.join(cwd, entry, "project.json")
        if entry.startswith(".") and os.path.exists(pfile):
            if os.path.islink(pfile): raise ValueError("Symlink project.json forbidden")  # noqa: E701
            proj = json.loads(pathlib.Path(pfile).read_text(encoding="utf-8"))
            if (proj.get("baselineLocked") is True and any(ov(lrel, p) for p in ("work/baselines", "work/framework/evaluator", "work/framework/loader"))) or any(ov(lrel, norm_p(m)) for m in (proj.get("mountedReadOnlyPaths") or [])):
                raise ValueError(f"Protected or mounted read-only path forbidden: {out_dir}")
            for ns in (norm_p(s) for s in (proj.get("sealedPaths") or [])):
                rm, tm = re.match(r"^work/topics/([^/]+)/methods/(r\d{2,})$", ns), re.match(r"^work/topics/([^/]+)$", ns)
                if ov(lrel, ns) or (rm and ov(lrel, f"work/experiments/{rm[1]}/{rm[2]}")) or (tm and ov(lrel, f"work/experiments/{tm[1]}")):
                    raise ValueError(f"Sealed path forbidden: {out_dir}")
    return checked

def load_series(cwd: str, topic: str, series_arg: str) -> dict:
    if topic in {"__proto__", "constructor", "prototype"} or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,31}", topic):
        raise ValueError(f"Invalid topic id: {topic}")
    cand = safe_inside(cwd, (series_arg or "work/deliverables/paper-kit/results/evolution_series.json") if os.path.isabs(series_arg or "") else os.path.join(cwd, series_arg or "work/deliverables/paper-kit/results/evolution_series.json"))
    if os.path.isfile(cand) and not os.path.islink(cand):
        loaded = json.loads(pathlib.Path(cand).read_text(encoding="utf-8"))
        if series_arg or (isinstance(loaded, dict) and loaded.get("topicId") == topic): return loaded  # noqa: E701
    tdir = pathlib.Path(safe_inside(cwd, os.path.join(cwd, ".eureka-research-swarm", "memory", "topics", topic)))
    read_j = lambda fn: json.loads((tdir / fn).read_text(encoding="utf-8")) if (tdir / fn).is_file() else {}
    bb, base, rfile = read_j("blackboard.json"), read_j("baselines.json"), tdir / "rounds.jsonl"
    rounds = [json.loads(ln) for ln in rfile.read_text(encoding="utf-8").splitlines() if ln.strip()] if rfile.is_file() else []
    pts, groups = [], []
    for r in (x for x in rounds if isinstance(x.get("primaryMetric"), (int, float))):
        gid = str(r.get("groupId") or "g1")
        pt = {"round": int(r.get("round", len(pts) + 1)), "roundId": str(r.get("roundId") or ""), "groupId": gid, "primaryMetric": float(r["primaryMetric"]), "std": float((r.get("metrics") or {}).get("std") or 0.0)}
        pts.append(pt); (groups.append({"groupId": gid, "points": [pt]}) if not groups or groups[-1]["groupId"] != gid else groups[-1]["points"].append(pt))  # noqa: E702
    m0 = next((b["primaryMetric"] for b in (base.get("baselines") or []) if isinstance(b.get("primaryMetric"), (int, float))), None)
    sota = (base.get("bestOpenSota") or {}).get("primaryMetric")
    return {"topicId": topic, "title": bb.get("title") or f"Topic {topic}", "primaryMetricKey": base.get("primaryMetricKey") or "primary", "m0Baseline": m0, "bestOpenSota": sota if isinstance(sota, (int, float)) else None, "points": pts, "groups": groups}

def render_svg(data: dict, svg_path: str) -> None:
    pts = [p for g in data.get("groups", []) for p in g.get("points", [])]
    vals = [p["primaryMetric"] + d for p in pts for d in (-abs(p.get("std") or 0), abs(p.get("std") or 0))] + [float(v) for v in (data.get("m0Baseline"), data.get("bestOpenSota")) if isinstance(v, (int, float))]
    ymin, ymax = (min(vals) - 0.04 * max(1e-6, abs(min(vals))), max(vals) + 0.05 * max(1e-6, abs(max(vals)))) if vals else (0.0, 1.0)
    ymax, w, h, pl, pr, pt_pad, pb = (ymin + 1.0 if ymax <= ymin else ymax), 518.74, 198.0, 54.0, 16.0, 14.0, 36.0
    xs = lambda idx: pl + (w - pl - pr) * (idx / max(1, len(pts) - 1)) if len(pts) > 1 else (pl + w - pr) / 2.0
    ys, rmap = (lambda val: pt_pad + (h - pt_pad - pb) * (1.0 - (val - ymin) / (ymax - ymin))), {id(p): i for i, p in enumerate(pts)}
    meta_lbl, mkey = html.escape(str(data.get("title") or data.get("topicId") or "")), str(data.get("primaryMetricKey") or "Primary metric")
    ylbl = html.escape(mkey if "(" in mkey else f"{mkey} (score)")
    el = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.2f}pt" height="{h:.2f}pt" viewBox="0 0 {w:.2f} {h:.2f}" data-topic-label="{meta_lbl}">', f'<rect width="{w:.2f}" height="{h:.2f}" fill="#FFFFFF"/>', f'<line data-spine="left" x1="{pl}" y1="{pt_pad}" x2="{pl}" y2="{h - pb}" stroke="#222222" stroke-width="0.60"/>', f'<line data-spine="bottom" x1="{pl}" y1="{h - pb}" x2="{w - pr}" y2="{h - pb}" stroke="#222222" stroke-width="0.60"/>']
    for ti in range(5):
        tv = ymin + (ymax - ymin) * (ti / 4.0); yv = ys(tv)  # noqa: E702
        el.extend([f'<line data-tick="y" x1="{pl - 2.8:.2f}" y1="{yv:.2f}" x2="{pl:.2f}" y2="{yv:.2f}" stroke="#222222" stroke-width="0.55"/>', f'<text x="{pl - 4.8:.2f}" y="{yv + 2.1:.2f}" text-anchor="end" font-family="{FONT_STACK}" font-size="6.0" fill="#222222">{tv:.4g}</text>'])
    el.extend([f'<text x="{0.5 * (pl + w - pr):.2f}" y="{h - 6.0:.2f}" text-anchor="middle" font-family="{FONT_STACK}" font-size="7.0" fill="#222222">Evolution round (round)</text>', f'<text transform="translate(12.0,{0.5 * (pt_pad + h - pb):.2f}) rotate(-90)" text-anchor="middle" font-family="{FONT_STACK}" font-size="7.0" fill="#222222">{ylbl}</text>'])
    for label, val, col, dash in (("R0 baseline", data.get("m0Baseline"), "#666666", "5,2,1.2,2"), ("Open-source SOTA", data.get("bestOpenSota"), "#D55E00", "4.5,2.2")):
        if isinstance(val, (int, float)):
            yv = ys(float(val)); el.extend([f'<line x1="{pl:.2f}" y1="{yv:.2f}" x2="{w - pr:.2f}" y2="{yv:.2f}" stroke="{col}" stroke-dasharray="{dash}" stroke-width="0.65"/>', f'<text x="{w - pr - 2:.2f}" y="{yv - 2.6:.2f}" text-anchor="end" font-family="{FONT_STACK}" font-size="6.0" fill="{col}">{label}: {val:.4g}</text>'])  # noqa: E702
    groups = data.get("groups", [])
    for gi, grp in enumerate(groups):
        gpts = grp.get("points", [])
        if not gpts: continue  # noqa: E701
        if gi > 0 and groups[gi - 1].get("points"):
            x_div = 0.5 * (xs(rmap[id(groups[gi - 1]["points"][-1])]) + xs(rmap[id(gpts[0])]))
            el.append(f'<line data-divider="protocol-change" x1="{x_div:.2f}" y1="{pt_pad:.2f}" x2="{x_div:.2f}" y2="{h - pb:.2f}" stroke="#8C8C94" stroke-dasharray="3,2" stroke-width="0.65"/>')
        if len(gpts) >= 2 and any(abs(float(p.get("std") or 0.0)) > 0 for p in gpts):
            band = [f"{xs(rmap[id(p)]):.2f},{ys(p['primaryMetric'] + abs(float(p.get('std') or 0.0))):.2f}" for p in gpts] + [f"{xs(rmap[id(p)]):.2f},{ys(p['primaryMetric'] - abs(float(p.get('std') or 0.0))):.2f}" for p in reversed(gpts)]
            el.append(f'<polygon data-band="sd" fill="#0072B2" fill-opacity="0.18" stroke="none" points="{" ".join(band)}"/>')
        coords = " ".join(f"{xs(rmap[id(p)]):.2f},{ys(p['primaryMetric']):.2f}" for p in gpts)
        el.append(f'<polyline data-group="{html.escape(str(grp.get("groupId")))}" fill="none" stroke="#0072B2" stroke-width="1.05" points="{coords}"/>')
        for p in gpts:
            xp, yp, sd = xs(rmap[id(p)]), ys(p["primaryMetric"]), abs(float(p.get("std") or 0.0))
            (el.append(f'<line x1="{xp:.2f}" y1="{ys(p["primaryMetric"] - sd):.2f}" x2="{xp:.2f}" y2="{ys(p["primaryMetric"] + sd):.2f}" stroke="#0072B2" stroke-width="0.55"/>') if sd > 0 else None)
            el.extend([f'<circle cx="{xp:.2f}" cy="{yp:.2f}" r="2.2" fill="#0072B2"/>', f'<line data-tick="x" x1="{xp:.2f}" y1="{h - pb:.2f}" x2="{xp:.2f}" y2="{h - pb + 2.8:.2f}" stroke="#222222" stroke-width="0.55"/>', f'<text x="{xp:.2f}" y="{h - pb + 11.0:.2f}" text-anchor="middle" font-family="{FONT_STACK}" font-size="6.0" fill="#222222">{html.escape(str(p.get("roundId") or p.get("round")))}</text>'])
    pathlib.Path(svg_path).write_text("\n".join(el + ["</svg>\n"]), encoding="utf-8")

def main() -> int:
    ap = argparse.ArgumentParser()
    for flags, dflt in ((("--cwd",), "."), (("--topic",), "T1"), (("--out-dir", "--out"), "work/deliverables/paper-kit/results/figures"), (("--series-json", "--series"), ""), (("--style",), "nature")):
        ap.add_argument(*flags, default=dflt)
    ap.add_argument("--json", action="store_true"); args = ap.parse_args()  # noqa: E702
    try:
        cwd, out_dir = os.path.abspath(args.cwd), guard_out_dir(os.path.abspath(args.cwd), args.out_dir)
        data, svg_path = load_series(cwd, args.topic, args.series_json), os.path.join(out_dir, "evolution_overview.svg")
    except ValueError as exc:
        print(str(exc), file=sys.stderr); return 2  # noqa: E702
    os.makedirs(out_dir, exist_ok=True); render_svg(data, svg_path); files = [svg_path]  # noqa: E702
    if os.environ.get("EUREKA_DISABLE_MATPLOTLIB") != "1":
        try:
            sys.dont_write_bytecode = True; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); import eureka_viz  # noqa: E402,E702
            fig, ax = eureka_viz.create_figure(width="double", height_mm=68.0, style=args.style); eureka_viz.plot_evolution(ax, data, style=args.style)  # noqa: E702
            exp = eureka_viz.export_publication_figure(fig, os.path.join(out_dir, "evolution_overview"), formats=("pdf", "png")); files.extend([exp[k] for k in ("pdf", "png") if k in exp])  # noqa: E702
        except Exception: pass  # noqa: E701
    print(json.dumps({"ok": True, "topicId": args.topic, "points": len(data.get("points", [])), "files": files}) if args.json else f"PLOT_EVOLUTION_OK: {svg_path}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
