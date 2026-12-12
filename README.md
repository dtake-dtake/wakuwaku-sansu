# わくわく 算数アプリ（啓林館 小学校算数 1〜6年生）

小学校1〜6年生向けの算数学習アプリ（全565アプリ）をまとめたポータルサイトです。

- **公開URL**：https://dtake-dtake.github.io/wakuwaku-sansu/
- **対象**：啓林館「わくわく算数」小1〜小6
- **構成**：
  - `index.html`：学年カラー切替・学習タイプ絞り込み対応ポータル
  - `data/apps.json`：全学年・全単元・全アプリ一覧データ
  - `apps/g1/` 〜 `apps/g6/`：各学習アプリHTML
  - `sdk.js`：GitHub Pages 用スタンドアロン SDK（`localStorage` によるクリア記録＆ポータル帰還）
  - `common/avatars/`：共通キャラクター画像
