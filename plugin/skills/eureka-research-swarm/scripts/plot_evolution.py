#!/usr/bin/env python3
"""On-demand read-only evolution figure renderer (zero-dep SVG + optional matplotlib PDF/PNG)."""
import argparse, html, json, os, pathlib, re, sys


def safe_inside(root: str, target: str) -> str:
    real_root, cur = os.path.realpath(root), os.path.abspath(target)
    probe = cur
    while not os.path.exists(probe) and os.path.dirname(probe) != probe:
        if os.path.islink(probe):
            raise ValueError(f"Symlink forbidden: {probe}")
        probe = os.path.dirname(probe)
    if os.path.islink(probe) or os.path.islink(cur):
        raise ValueError(f"Symlink forbidden: {target}")
    real_target = os.path.realpath(cur)
    if real_target != real_root and not real_target.startswith(real_root + os.sep):
        raise ValueError(f"Path escapes workspace root: {target}")
    return cur


def load_series(cwd: str, topic: str, series_arg: str) -> dict:
    if not re.match(r"^T[1-9]\d*$", topic):
        raise ValueError(f"Invalid topic id: {topic}")
    cand = safe_inside(cwd, os.path.join(cwd, series_arg)) if series_arg else os.path.join(
        cwd, "work", "deliverables", "paper-kit", "results", "evolution_series.json")
    if os.path.isfile(cand) and not os.path.islink(cand):
        return json.loads(pathlib.Path(cand).read_text(encoding="utf-8"))
    tdir = pathlib.Path(safe_inside(cwd, os.path.join(cwd, ".eureka-research-swarm", "memory", "topics", topic)))
    read_j = lambda fn: json.loads((tdir / fn).read_text(encoding="utf-8")) if (tdir / fn).is_file() else {}
    bb, base, rfile = read_j("blackboard.json"), read_j("baselines.json"), tdir / "rounds.jsonl"
    rounds = [json.loads(ln) for ln in rfile.read_text(encoding="utf-8").splitlines() if ln.strip()] if rfile.is_file() else []
    pts, groups = [], []
    for r in rounds:
        if not isinstance(r.get("primaryMetric"), (int, float)):
            continue
        gid = str(r.get("groupId") or "g1")
        pt = {"round": int(r.get("round", len(pts) + 1)), "roundId": str(r.get("roundId") or ""), "groupId": gid,
              "primaryMetric": float(r["primaryMetric"]), "std": float((r.get("metrics") or {}).get("std") or 0.0)}
        pts.append(pt)
        (groups.append({"groupId": gid, "points": [pt]}) if not groups or groups[-1]["groupId"] != gid else groups[-1]["points"].append(pt))
    m0 = next((b["primaryMetric"] for b in (base.get("baselines") or []) if isinstance(b.get("primaryMetric"), (int, float))), None)
    sota = (base.get("bestOpenSota") or {}).get("primaryMetric")
    return {"topicId": topic, "title": bb.get("title") or f"Topic {topic}", "primaryMetricKey": base.get("primaryMetricKey") or "primary",
            "m0Baseline": m0, "bestOpenSota": sota if isinstance(sota, (int, float)) else None, "points": pts, "groups": groups}


def render_svg(data: dict, svg_path: str) -> None:
    pts = [p for g in data.get("groups", []) for p in g.get("points", [])]
    vals = [p["primaryMetric"] + d for p in pts for d in (-abs(p.get("std") or 0), abs(p.get("std") or 0))]
    vals.extend(float(v) for v in (data.get("m0Baseline"), data.get("bestOpenSota")) if isinstance(v, (int, float)))
    ymin, ymax = (min(vals) - 0.03 * max(1e-6, abs(min(vals))), max(vals) + 0.03 * max(1e-6, abs(max(vals)))) if vals else (0.0, 1.0)
    ymax = ymin + 1.0 if ymax <= ymin else ymax
    w, h, pl, pr, pt_pad, pb = 760, 420, 72, 36, 48, 54
    xs = lambda idx: pl + (w - pl - pr) * (idx / max(1, len(pts) - 1)) if len(pts) > 1 else (pl + w - pr) / 2.0
    ys = lambda val: pt_pad + (h - pt_pad - pb) * (1.0 - (val - ymin) / (ymax - ymin))
    rmap = {id(p): i for i, p in enumerate(pts)}
    title = f'{data.get("title") or data.get("topicId")} ({data.get("primaryMetricKey") or "metric"})'
    el = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">',
          f'<rect width="{w}" height="{h}" fill="#ffffff"/>',
          f'<text x="{pl}" y="28" font-family="sans-serif" font-size="15" font-weight="bold" fill="#111827">{html.escape(title)}</text>',
          f'<rect x="{pl}" y="{pt_pad}" width="{w - pl - pr}" height="{h - pt_pad - pb}" fill="none" stroke="#cbd5e1"/>']
    for label, val, col in (("M0 Baseline", data.get("m0Baseline"), "#64748b"), ("Open-Source SOTA", data.get("bestOpenSota"), "#dc2626")):
        if isinstance(val, (int, float)):
            yv = ys(float(val))
            el.append(f'<line x1="{pl}" y1="{yv:.2f}" x2="{w - pr}" y2="{yv:.2f}" stroke="{col}" stroke-dasharray="6,4" stroke-width="1.5"/>')
            el.append(f'<text x="{w - pr - 4}" y="{yv - 5:.2f}" text-anchor="end" font-family="sans-serif" font-size="11" fill="{col}">{label}: {val:.4g}</text>')
    groups = data.get("groups", [])
    for gi, grp in enumerate(groups):
        gpts = grp.get("points", [])
        if not gpts:
            continue
        if gi > 0 and groups[gi - 1].get("points"):
            x_div = 0.5 * (xs(rmap[id(groups[gi - 1]["points"][-1])]) + xs(rmap[id(gpts[0])]))
            el.append(f'<line data-divider="protocol-change" x1="{x_div:.2f}" y1="{pt_pad}" x2="{x_div:.2f}" y2="{h - pb}" stroke="#f59e0b" stroke-dasharray="4,4" stroke-width="1.5"/>')
        coords = " ".join(f"{xs(rmap[id(p)]):.2f},{ys(p['primaryMetric']):.2f}" for p in gpts)
        el.append(f'<polyline data-group="{html.escape(str(grp.get("groupId")))}" fill="none" stroke="#2563eb" stroke-width="2.2" points="{coords}"/>')
        for p in gpts:
            xp, yp, sd = xs(rmap[id(p)]), ys(p["primaryMetric"]), abs(float(p.get("std") or 0.0))
            if sd > 0:
                el.append(f'<line x1="{xp:.2f}" y1="{ys(p["primaryMetric"] - sd):.2f}" x2="{xp:.2f}" y2="{ys(p["primaryMetric"] + sd):.2f}" stroke="#1d4ed8" stroke-width="1.4"/>')
            el.append(f'<circle cx="{xp:.2f}" cy="{yp:.2f}" r="4" fill="#1d4ed8"/>')
            el.append(f'<text x="{xp:.2f}" y="{h - pb + 18}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#334155">{html.escape(str(p.get("roundId") or p.get("round")))}</text>')
    pathlib.Path(svg_path).write_text("\n".join(el + ["</svg>\n"]), encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    for flags, dflt in ((("--cwd",), "."), (("--topic",), "T1"), (("--out-dir", "--out"), "work/deliverables/paper-kit/results/figures"), (("--series-json", "--series"), "")):
        ap.add_argument(*flags, default=dflt)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()
    cwd = os.path.abspath(args.cwd)
    out_dir = safe_inside(cwd, args.out_dir if os.path.isabs(args.out_dir) else os.path.join(cwd, args.out_dir))
    os.makedirs(out_dir, exist_ok=True)
    data, svg_path = load_series(cwd, args.topic, args.series_json), os.path.join(out_dir, "evolution_overview.svg")
    render_svg(data, svg_path)
    files = [svg_path]
    if os.environ.get("EUREKA_DISABLE_MATPLOTLIB") != "1":
        try:
            import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt  # noqa: E702
            fig, ax = plt.subplots(figsize=(7.5, 4.2))
            idx = 0
            for gi, grp in enumerate(data.get("groups", [])):
                gpts = grp.get("points", [])
                if gi > 0 and gpts:
                    ax.axvline(idx - 0.5, color="#f59e0b", linestyle="--", linewidth=1.2)
                ax.errorbar(list(range(idx, idx + len(gpts))), [p["primaryMetric"] for p in gpts], yerr=[abs(p.get("std") or 0) for p in gpts], marker="o", color="#2563eb")
                idx += len(gpts)
            for ext in ("pdf", "png"):
                fp = os.path.join(out_dir, f"evolution_overview.{ext}"); fig.savefig(fp, bbox_inches="tight"); files.append(fp)
            plt.close(fig)
        except Exception:
            pass
    print(json.dumps({"ok": True, "topicId": args.topic, "files": files}) if args.json else f"PLOT_EVOLUTION_OK: {svg_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
