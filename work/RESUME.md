# 経路計算の再開方法

> **2026-11-26 13:13 に全4,331メッシュの計算が完了（エラー0件）。** 結果は `checkpoint_full.json`。アプリ用データは `python build_data.py checkpoint_full.json ../data` で作り直せる。以下は記録として残している。

2026-11-26 に中断。`checkpoint_20261126.json` に途中結果を保存済み。

| 項目 | 値 |
|---|---|
| 対象メッシュ | 4,331 |
| 計算済み | 2,604（約60%、病院までの4シナリオすべて） |
| 残り | 1,727（`remainingMeshIds` に一覧あり） |
| エラー | 0件 |

## checkpoint の中身

- `meshes`：対象の1kmメッシュ（ID、市町コード、人口2020、65歳以上2025、中心座標）
- `hospitals`：病院237か所
- `regs`：規制区間143件（冬期・大雪・雨量・工事）。`[種類, 路線名, 経度, 緯度, 区間長m, 基準や期間]`
- `results`：メッシュID → `{base, winter, rain, work}`。値は `[秒, km, 病院名]`、`"none"`（経路なし）、`"same"`（半径50km以内に該当する規制がない）
- `params`：計算条件（20メッシュ×最寄り5病院、半径50km以内の規制を最大24区間避ける、増加5分以上で影響ありと判定）

## 再開の手順（Claudeに頼めばこの通りに進める）

1. 内蔵ブラウザで `https://nlftp.mlit.go.jp/ksj/index.html` を開く
2. `resume.js` を実行し、`loadBase()` で人口メッシュと病院を読み込む（4,331メッシュ・237病院になることを確認）
3. checkpoint の `regs` を `window._REG` に入れる
4. checkpoint の `remainingMeshIds` を渡して `runRemaining(ids)` を実行（残り1,727メッシュで約50分）
5. 途中で止めるときは `window._job.abort = true` のあと `exportPartial()`
6. ダウンロードした結果を `merge.py` で checkpoint と合わせる

## 注意

- 経路計算は FOSSGIS の公開サーバー（valhalla1.openstreetmap.de）を使っている。サーバー側の道路データが更新されると、前半と後半でわずかに結果がずれる可能性がある
- 規制情報（工事の通行止め）は 2026-11-26 時点のもの。再開時も checkpoint の `regs` を使えば条件はそろう
