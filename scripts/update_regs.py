"""DoboX の道路規制情報（本日・今後）と事前通行規制区間を取得し、data/regs.geojson と data/reg_lines.geojson を作り直す。

regs.geojson は区間の中ほどの点、reg_lines.geojson は区間の線（ナビで経路と重なる位置を調べるのに使う）。

GitHub Actions から毎時実行する想定。標準ライブラリだけで動く。
"""
import json
import math
import re
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = "https://hiroshima-dobox.jp"
DATASETS = {"pre": 1245, "today": 1257, "future": 1258}
JST = timezone(timedelta(hours=9))


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "yamamichi-karte/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8")


def latest_resource(ds: int) -> list:
    html = fetch(f"{BASE}/datasets/{ds}")
    rid = re.search(r"resources/(\d+)", html).group(1)
    data = json.loads(fetch(f"{BASE}/resource_download/{rid}"))
    if isinstance(data, list):
        return data
    for v in data.values():
        if isinstance(v, list):
            return v
    return []


def ok(p):
    return 131.9 < p[0] < 133.7 and 33.9 < p[1] < 35.2


def parse_lines(wkt: str):
    if not wkt:
        return []
    body = re.sub(r"^\w+\s*\(+", "", wkt.strip())
    body = re.sub(r"\)+\s*$", "", body)
    lines = []
    for part in re.split(r"\)\s*,\s*\(", body):
        pts = []
        for s in part.replace("(", "").replace(")", "").split(","):
            xy = s.split()
            if len(xy) == 2:
                p = (float(xy[0]), float(xy[1]))
                if ok(p):
                    pts.append(p)
        lines.append(pts)
    return lines


def hv(a, b):
    r = math.pi / 180
    dl, dn = (b[1] - a[1]) * r, (b[0] - a[0]) * r
    x = math.sin(dl / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin(dn / 2) ** 2
    return 2 * 6371008.8 * math.asin(math.sqrt(x))


def midpoint(lines):
    segs, total = [], 0.0
    for ln in lines:
        for a, b in zip(ln, ln[1:]):
            d = hv(a, b)
            if d > 5000:  # 座標の誤りとみられる飛び値は除く
                continue
            segs.append((a, b, d))
            total += d
    if not segs:
        return None
    acc = 0.0
    for a, b, d in segs:
        if acc + d >= total / 2:
            t = (total / 2 - acc) / d if d else 0
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, total)
        acc += d


def clean_lines(lines):
    """座標の飛び値（800m超）で線を切り、小数5桁に丸める"""
    out = []
    for ln in lines:
        cur = []
        for p in ln:
            if cur and hv(cur[-1], p) > 800:
                if len(cur) > 1:
                    out.append(cur)
                cur = []
            cur.append(p)
        if len(cur) > 1:
            out.append(cur)
    return [[[round(x, 5), round(y, 5)] for x, y in ln] for ln in out]


def main():
    feats, line_feats = [], []

    def add(props, m, lines):
        props["rid"] = len(feats)
        feats.append({"type": "Feature", "properties": props,
                      "geometry": {"type": "Point", "coordinates": [round(m[0], 5), round(m[1], 5)]}})
        cl = clean_lines(lines)
        if cl:
            line_feats.append({"type": "Feature", "properties": {"rid": props["rid"], "cat": props["cat"], "name": props["name"]},
                               "geometry": {"type": "MultiLineString", "coordinates": cl}})
    for r in latest_resource(DATASETS["pre"]):
        lines = []
        for i in range(10):
            lines += parse_lines(r.get(f"kukan_{i}") or "")
        m = midpoint(lines)
        if not m:
            try:
                rep = (float(r["lon"]), float(r["lat"]))
            except (TypeError, ValueError, KeyError):
                continue
            if not ok(rep):
                continue
            m = (rep[0], rep[1], 0)
        basis = r.get("basis") or ""
        cat, th = None, ""
        if "冬期" in basis:
            cat = "winter"
        elif "大雪" in basis:
            cat = "snow"
        else:
            mm = re.search(r"時間雨量:\s*(\d+)\s*mm/h,\s*日雨量:\s*(\d+)", basis)
            if mm and int(mm.group(1)) > 0:
                cat, th = "rain", f"{mm.group(1)}/{mm.group(2)}"
        if not cat:
            continue
        props = {"cat": cat, "name": re.sub(r"\s+", "", r.get("rosenname") or ""), "len_m": round(m[2])}
        if th:
            props["th"] = th
        add(props, m, lines)

    seen = set()
    for key in ("today", "future"):
        for r in latest_resource(DATASETS[key]):
            if "通行止め" not in (r.get("kiseinaiyo") or "") or r.get("id") in seen:
                continue
            seen.add(r.get("id"))
            lines = parse_lines(r.get("kukanroot") or "")
            m = midpoint(lines)
            if not m:
                continue
            add({
                "cat": "work", "name": re.sub(r"\s+", "", r.get("rosenname") or ""),
                "reason": r.get("kiseireason") or "", "kind": r.get("kiseinaiyo") or "",
                "start": (r.get("start_date") or "")[:10], "end": (r.get("end_date") or "")[:10],
                "len_m": round(m[2])}, m, lines)

    out = {"type": "FeatureCollection",
           "updated": datetime.now(JST).strftime("%Y-%m-%d %H:%M"),
           "features": feats}
    with open("data/regs.geojson", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)
    with open("data/reg_lines.geojson", "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "updated": out["updated"], "features": line_feats}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(feats)} points / {len(line_feats)} lines written")


if __name__ == "__main__":
    main()
