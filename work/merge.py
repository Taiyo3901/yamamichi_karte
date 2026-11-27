"""checkpoint と続きの計算結果を合わせ、新しい checkpoint を作る。

使い方:
    python merge.py checkpoint_20261126.json yamamichi_partial.json checkpoint_new.json
"""
import json
import sys


def main(base_path, partial_path, out_path):
    with open(base_path, encoding="utf-8") as f:
        ck = json.load(f)
    with open(partial_path, encoding="utf-8") as f:
        part = json.load(f)
    added = 0
    for mid, v in part["results"].items():
        if mid not in ck["results"]:
            added += 1
        ck["results"][mid] = v
    ck["doneMeshIds"] = list(ck["results"].keys())
    ck["remainingMeshIds"] = [m["id"] for m in ck["meshes"] if m["id"] not in ck["results"]]
    ck["saved"] = part.get("saved", ck.get("saved"))
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(ck, f, ensure_ascii=False)
    print(f"追加 {added} メッシュ / 完了 {len(ck['doneMeshIds'])} / 残り {len(ck['remainingMeshIds'])}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
