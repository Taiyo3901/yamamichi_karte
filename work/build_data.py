"""checkpoint からアプリ用の data/*.geojson と集計CSVを作る。

使い方:
    python build_data.py checkpoint_full.json ../data
"""
import csv
import json
import os
import sys
from collections import defaultdict

MUNI = {
    "34101": "広島市中区", "34102": "広島市東区", "34103": "広島市南区", "34104": "広島市西区",
    "34105": "広島市安佐南区", "34106": "広島市安佐北区", "34107": "広島市安芸区", "34108": "広島市佐伯区",
    "34202": "呉市", "34203": "竹原市", "34204": "三原市", "34205": "尾道市", "34207": "福山市",
    "34208": "府中市", "34209": "三次市", "34210": "庄原市", "34211": "大竹市", "34212": "東広島市",
    "34213": "廿日市市", "34214": "安芸高田市", "34215": "江田島市", "34302": "府中町", "34304": "海田町",
    "34307": "熊野町", "34309": "坂町", "34368": "安芸太田町", "34369": "北広島町", "34431": "大崎上島町",
    "34462": "世羅町", "34545": "神石高原町",
}
SC = ["base", "winter", "rain", "work"]


def mesh_poly(code):
    a, b, c, d, e, f = int(code[0:2]), int(code[2:4]), int(code[4]), int(code[5]), int(code[6]), int(code[7])
    x0 = b + 100 + d * 7.5 / 60 + f * 45 / 3600
    y0 = a / 1.5 + c * 5 / 60 + e * 30 / 3600
    x1, y1 = x0 + 45 / 3600, y0 + 30 / 3600
    r = lambda v: round(v, 6)
    return [[[r(x0), r(y0)], [r(x1), r(y0)], [r(x1), r(y1)], [r(x0), r(y1)], [r(x0), r(y0)]]]


def main(ck_path, out_dir):
    ck = json.load(open(ck_path, encoding="utf-8"))
    os.makedirs(out_dir, exist_ok=True)
    feats, rows = [], []
    for m in ck["meshes"]:
        res = ck["results"].get(m["id"])
        if not res:
            continue
        p = {"id": m["id"], "muni": MUNI.get(m["code"], m["code"]), "kind": m["kind"],
             "pop": m["pop"], "p65": m["p65_25"], "hosp": None}
        for s in SC:
            v = res.get(s)
            if isinstance(v, list):
                p[s + "_min"] = round(v[0] / 60, 1)
                p[s + "_state"] = "ok"
                if s == "base":
                    p["base_km"] = round(v[1], 2)
                    p["hosp"] = v[2]
            else:
                p[s + "_min"] = None
                p[s + "_state"] = v if v in ("none", "same", "err") else "nodata"
        if p["base_min"] is None:
            # ふだんから経路が見つからないメッシュ（道路データ上の孤立など）は、規制による影響の判定から外す
            p["base_km"] = None
            for s in SC[1:]:
                if p[s + "_state"] == "none":
                    p[s + "_state"] = "same"
        feats.append({"type": "Feature", "geometry": {"type": "Polygon", "coordinates": mesh_poly(m["id"])}, "properties": p})
        rows.append(p)
    json.dump({"type": "FeatureCollection", "features": feats}, open(f"{out_dir}/meshes.geojson", "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))

    rf = []
    for cat, name, lon, lat, ln, extra in ck["regs"]:
        p = {"cat": cat, "name": name, "len_m": ln}
        if cat == "rain":
            p["th"] = extra
        if cat == "work":
            reason, kind, start, end = (extra.split("|") + ["", "", "", ""])[:4]
            p.update(reason=reason, kind=kind, start=start, end=end)
        rf.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": p})
    json.dump({"type": "FeatureCollection", "updated": "2026-11-26", "features": rf},
              open(f"{out_dir}/regs.geojson", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    hf = [{"type": "Feature", "geometry": {"type": "Point", "coordinates": [h["x"], h["y"]]}, "properties": {"name": h["n"]}}
          for h in ck["hospitals"]]
    json.dump({"type": "FeatureCollection", "features": hf}, open(f"{out_dir}/hospitals.geojson", "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))

    keys = ["id", "muni", "kind", "pop", "p65", "hosp", "base_min", "base_km"] + [f"{s}_{k}" for s in SC[1:] for k in ("min", "state")]
    with open(f"{out_dir}/meshes.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)

    # 市町別の集計（遠回り＝5分以上増える）
    agg = defaultdict(lambda: defaultdict(float))
    for p in rows:
        g = agg[p["muni"]]
        g["mesh"] += 1
        g["pop"] += p["pop"]
        g["p65"] += p["p65"]
        if p["base_min"] is not None and p["base_min"] >= 30:
            g["far30"] += p["pop"]
        for s in SC[1:]:
            if p[s + "_state"] == "none":
                g[s + "_none"] += p["pop"]
                g[s + "_none_n"] += 1
            elif p[s + "_min"] is not None and p["base_min"] is not None and p[s + "_min"] - p["base_min"] >= 5:
                g[s + "_detour"] += p["pop"]
                g[s + "_detour_n"] += 1
    cols = ["mesh", "pop", "p65", "far30"] + [f"{s}_{k}" for s in SC[1:] for k in ("detour", "detour_n", "none", "none_n")]
    with open(f"{out_dir}/summary_by_muni.csv", "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["muni"] + cols)
        tot = defaultdict(float)
        for k in sorted(agg, key=lambda k: -agg[k]["pop"]):
            w.writerow([k] + [round(agg[k][c]) for c in cols])
            for c in cols:
                tot[c] += agg[k][c]
        w.writerow(["合計"] + [round(tot[c]) for c in cols])
    print(f"meshes {len(feats)} / regs {len(rf)} / hospitals {len(hf)}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
