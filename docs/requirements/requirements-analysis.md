# Task Management 要求分析

## 目的

Task Management MVP の振る舞いを、要求 ID、仕様 ID、BDD ID で追跡できる
形に整理する。この文書は BDD シナリオの根拠となる要求分析の正本とし、
実装方式や内部設計は扱わない。

## 入力資料

- [Task Management Domain](domain.md)
- [Task Management Screens](screens.md)
- [ユーザーストーリーマップ](user-story-map.md)

テスト要求仕様の方式と因子表は [テスト要求仕様（TRS）](trs.md) を参照する。

## ID 管理

- `REQ-TM-xxx`: ユーザーが達成したいこと、またはプロダクト上の要求。
- `SPEC-TM-xxx`: 外部から観測できる振る舞い、状態、制約。
- `BDD-TM-xxx`: 仕様を具体例として確認するシナリオ。

## 要求

| ID | 要求 | 根拠 |
| --- | --- | --- |
| REQ-TM-001 | ユーザーは、実行対象のタスクを project で整理したい。 | user-story-map.md, screens.md |
| REQ-TM-002 | ユーザーは、完了したタスクと見送ったタスクを一覧で確認したい。 | domain.md, screens.md |
| REQ-TM-003 | ユーザーは、タスクの内容、状態、分類先を作成後に確認・編集したい。 | domain.md, screens.md |
| REQ-TM-004 | ユーザーは、複数タスクの分類先をまとめて変更し、project ごとに一覧したい。 | domain.md, screens.md |
| REQ-TM-005 | 開発者は、固定データを使って本番 UI の操作をローカルで確認したい。 | screens.md |
| REQ-TM-006 | ユーザーは、タスクを完了、見送り、削除したい。 | domain.md, screens.md |
| REQ-TM-007 | ユーザーは、Task list で確認したい status のタスクだけを表示したい。 | domain.md, screens.md |
| REQ-TM-010 | ユーザーは、DS でタスクの分類先と project の並び順をドラッグ&ドロップで変更したい。 | screens.md |
| REQ-TM-011 | ユーザーは、DS の project 内でタスクの表示順を変えたい。 | screens.md |
| REQ-TM-012 | ユーザーは、DS のチャットで選択中タスクのタイトルを確認したい。 | screens.md |
| REQ-TM-013 | ユーザーは、DS の左ペインからタスクを追加したい。 | screens.md |
| REQ-TM-014 | ユーザーは、DS の左ペインで project ごとのまとまりを見分けたい。 | screens.md |
| REQ-TM-015 | ユーザーは、DS の task を右クリックして状態や作業中を切り替え、タイトルをコピーしたい。 | screens.md |
| REQ-TM-016 | ユーザーは、DS で追加した task をすぐ見つけたい。 | screens.md |
| REQ-TM-017 | ユーザーは、外部の MCP クライアントに SIFTQ の操作を委任したい。 | screens.md |
| REQ-TM-017 | ユーザーは、DS の右ペインでタスクの description を確認したい。 | screens.md |
| REQ-TM-018 | ユーザーは、DS でタスクを削除する前に画面中央で確認したい。 | screens.md |
| REQ-TM-019 | ユーザーは、タスクを用途（リポジトリ・生活）ごとのプロジェクトに分けて整理したい。 | screens.md |
| REQ-TM-020 | ユーザーは、アプリを離れずにプロジェクトを追加・改名・削除・並べ替えしたい。 | screens.md |
| REQ-TM-021 | ユーザーは、DS を見ながら選択中タスクの title と description を直したい。 | screens.md |
| REQ-TM-022 | ユーザーは、メモ画面を参照元と同じ色数と導線で使いたい。 | screens.md |
| REQ-TM-023 | ユーザーは、長時間の利用でも目が疲れにくい画面で SIFTQ を使いたい。 | screens.md |
| REQ-TM-024 | ユーザーは、作成したタスクを DS の同じプロジェクトの先頭で見つけたい。 | screens.md |
| REQ-TM-025 | ユーザーは、Tasks のラベル絞り込みを検索と同じ場所から使いたい。 | screens.md |
| REQ-TM-026 | ユーザーは、DS で title と説明を書き終えたら自動で残し、区切りで即時保存したい。 | screens.md |
| REQ-TM-027 | ユーザーは、Tasks の連続した複数をまとめて選択したい。 | screens.md |
| REQ-TM-028 | ユーザーは、Tasks の選択チェックボックスを押し間違えずに操作したい。 | screens.md |
| REQ-TM-029 | ユーザーは、メモを開いてタイトル・本文・色・画像をまとめて直したい。 | screens.md |
| REQ-TM-030 | ユーザーは、Cloudflare 障害や誤削除に備えて D1 を退避しておきたい。 | docs/ops/d1-backup-restore.md |
| REQ-TM-031 | ユーザーは、DS の description に画像を貼り付けて残したい。 | screens.md |
| REQ-TM-032 | ユーザーは、Ideas のカードと詳細ダイアログを必要な操作だけに絞って使いたい。 | screens.md |
| REQ-TM-033 | ユーザーは、URL に含まれる日本語を %xx ではなく日本語で読みたい。 | screens.md |
| REQ-TM-034 | ユーザーは、スマホ（Cookie を制限するブラウザを含む）から GitHub ログインを通したい。失敗しても、その後の操作に影響してほしくない。 | screens.md |
| REQ-TM-035 | ユーザーは、メモを書いている途中にスクリーンショットを貼り付けて、その場に画像を残したい。 | screens.md |
| REQ-TM-036 | ユーザーは、Ideas でも DS の description と同じ操作で画像をプレビューしたい。 | screens.md |
| REQ-TM-037 | ユーザーは、画面に表示するデータ件数が増えても待たされにくい。 | screens.md |
## 仕様

| ID | 親要求 | 仕様 | BDD |
| --- | --- | --- | --- |
| SPEC-TM-001 | REQ-TM-001 | Task は title、description、status、working、order を持つ。 | BDD-TM-001 |
| SPEC-TM-045 | REQ-TM-029 | desc のエディタでは Tab で 1 段（スペース 2 つ）のインデント、Shift+Tab で解除できる（Tab はフォーカス移動に使わない）。保存時に `\u00a0` を半角スペースへ正規化し、レンダラは先頭の 2 スペースを 1 段として `<ul>`/`<ol>` を入れ子に描く（深さ上限 4）。コードブロックは ``` フェンスを使う。 | BDD-TM-053 |
| SPEC-TM-044 | REQ-TM-029 | desc の画像は既定で横 300px・縦 180px 以内の小さめ表示（`max-width: min(100%, 300px)` / `max-height: 180px` / `object-fit: contain`・比率維持）とし、画像の下の「大きく表示」で本文幅まで広げられる。同じ画像を複数含むクリップボードでも 1 回の貼り付けで挿入する画像は 1 枚とする。 | BDD-TM-052 |
| SPEC-TM-043 | REQ-TM-029 | desc の画像は本文幅を上限にした原寸で表示し（拡大しない）、高さが 320px を超える場合は 320px に収めて全体を見せる（`object-fit: contain`・切り取らない）。画像を押すと原寸のライトボックスを開き、`Esc` / 背景クリック / 閉じるで閉じる。編集中の画像にも同じ上限を適用する。 | BDD-TM-051 |
| SPEC-TM-003 | REQ-TM-001 | Task list の検索は `is:<status>` と `working:<on/off>` とフリーワードで絞り込む。 | BDD-TM-003 |
| SPEC-TM-005 | REQ-TM-003 | ユーザーは Task の title と description を作成・編集できる。 | BDD-TM-005 |
| SPEC-TM-006 | REQ-TM-004 | DS は 1 ユーザー 1 メモの単一ペイン画面とし、description（編集 / プレビュータブ）を扱う。 | BDD-TM-006 |
| SPEC-TM-007 | REQ-TM-003 | status を完了または見送りに変更しても、Task の他属性は保持される。 | BDD-TM-007 |
| SPEC-TM-008 | REQ-TM-005 | モック BE プレビューはログイン後に Task list、Ideas、DS の固定初期データを表示する。 | BDD-TM-010 |
| SPEC-TM-009 | REQ-TM-006 | 選択タスクの delete は確認ダイアログを表示し、確認後に完全削除する。 | BDD-TM-015 |
| SPEC-TM-010 | REQ-TM-007 | Task list は `do`、`done`、`skip` の status filter を持ち、選択した status の task だけを表示する。初期値は `do` とし、選択状態を再読み込み後も維持する。 | BDD-TM-016 |
| SPEC-TM-011 | REQ-TM-003 | New task と Task detail の description 編集領域では http/https URL をリンクとして表示し、通常クリックは同じタブ、Ctrl/Command クリックは別タブで開く。保存値はプレーンテキストとする。 | BDD-TM-017 |
| SPEC-TM-012 | REQ-TM-003 | description に http/https URL を貼り付けると編集領域内でリンクとして表示する。Markdown、HTML、その他のリッチテキスト記法は解釈しない。 | BDD-TM-018 |
| SPEC-TM-013 | REQ-TM-007 | Task list は status 絞り込み後の件数を25件単位でページ分割し、ページ番号と前へ/次へで移動する。不正なページ指定は1ページ目へ、範囲超過は最終ページへ寄せる。 | BDD-TM-019 |
| SPEC-TM-020 | REQ-TM-011 | Task は `order` の昇順（同値は id 順）で並び替える。失敗時は元の表示へ戻す。 | BDD-TM-026 |
| SPEC-TM-022 | REQ-TM-013 | API から status を指定して task を作成できる。 | BDD-TM-028 |
| SPEC-TM-025 | REQ-TM-016 | `position: "first"` で作成した task は先頭に挿入し、既存 task の `order` は `+1` する。 | BDD-TM-031 |
| SPEC-TM-026 | REQ-TM-017 | `POST /mcp` は OAuth のアクセストークンで認可し、`initialize` / `notifications/initialized` / `ping` / `tools/list` / `tools/call` を提供する。`read` スコープは読み取りツールのみ、`write` スコープは tasks / ds / ideas の全操作を実行できる。書き込みは `version` 必須で、不一致はエラー結果を返す。未認証は 401 と `WWW-Authenticate: Bearer resource_metadata=...` を返す。 | BDD-TM-032 |
| SPEC-TM-027 | REQ-TM-017 | 外部クライアントへの委任は OAuth 2.1（認可コード + PKCE + 動的クライアント登録）で行う。ユーザーは同意画面で `read` / `write` を許可し、`/connections` からいつでも失効できる。トークンはハッシュのみ保存し、更新トークンは回転する。 | BDD-TM-033 |
| SPEC-TM-031 | REQ-TM-022 | Ideas 画面は検索欄とサイドバー4項目（`メモ` / `ピンあり` / `ピンなし` / `ゴミ箱`、件数付き）で絞り込み、色・期間・並び順・保存した検索のフィルタパネルを置かない。検索欄はグローバルトップバー内のブランド/ナビの並びに置き、見出し行は置かずトップバー下に composer と一覧を表示する。一覧はピンありが先頭、更新日が新しい順で固定する。検索は `メモを検索（タイトル / 本文）` と解除の × を表示し、入力停止 200ms でページを再読み込みせず一覧を絞り込む。検索語は `replaceState` で URL に維持し、メモ保存後も検索条件とフィルタを保持する。複数選択中はトップバーの検索欄を隠し、同じ位置に一括操作バーを表示する。composer は折り畳み時に `メモを入力...` と右側の添付アイコンを表示し、展開時に `タイトル`・`メモを入力...`・右上のピン・下部左のカラーパレット→添付→`⋯`・右端の `閉じる` を表示する。保存・キャンセルのボタンは置かず、カラーパレットはアイコン押下で開く。入力停止 800ms で同じ下書き note id を PATCH して自動保存し、色・添付も同じ下書きへ保存する。composer が開いている間は自動保存した下書きを一覧グリッドに表示しない。タイトルと本文が空の間はレコードを作らず、作成後に空へ戻したら下書きを削除する。`閉じる` と `Ctrl+Enter` は非空なら保存済みカードを一覧先頭に表示して閉じ、空なら下書きを削除して閉じる。`⋯` の `破棄` は確認なしで下書きを削除して閉じる。リロード時は自動保存済みの内容を通常カードとして表示する。 | BDD-TM-037 |
| SPEC-TM-032 | REQ-TM-023 | 全画面は無彩色（彩度 0）のモノクロームとし、ページ `#cccccc`、面板 `#d8d8d8`、操作要素 `#e4e4e4`、本文 `#303030`、補助 `#555555` を使う。一覧・パネル・ポップオーバー・操作要素は 2px `#1f1f1f` の黒縁、黒地の要素は `#262626` + 2px `#dcdcdc` の軟白縁、タスク一覧は外周 1 枠で行間は 1px `#bdbdbd` のヘアライン、ドロップダウンは本体 2px・項目 1px の黒縁とする。本文は Atkinson Hyperlegible と Noto Sans JP を優先するフォントスタック、行間 1.7 とし、文字コントラスト 4.5:1 以上・境界 3:1 以上を満たす（外部フォントは読み込まない）。 | BDD-TM-038 |
| SPEC-TM-033 | REQ-TM-024 | task の作成は、既存 task の `order` を 1 つずつ繰り下げてから新しい task を `order = 1` で挿入する。`/tasks` の新規作成フォームと `POST /api/tasks` の `position: "first"` で同じ並びになる。 | BDD-TM-039 |
| SPEC-TM-034 | REQ-TM-025 | Tasks のラベル絞り込みは `Filter` という表示名で、検索入力欄と 🔍 の間（🔍 の左）に置く。`All labels` / `working:on` / `working:off` を選択でき、絞り込み中は `Filter` を黒地 `#262626` + 2px `#dcdcdc` 縁 + `#dcdcdc` 文字で反転表示する。 | BDD-TM-040 |
| SPEC-TM-035 | REQ-TM-026 | DS のメモは入力が止まって 600ms 後に `PUT /api/ds` で自動保存する。`Ctrl`/`⌘` + `S` と `保存` ボタンは即時保存し、`Ctrl`/`⌘` + `S` ではブラウザ既定の保存を抑止する。案内文言 `Ctrl + S で保存 / Esc で取り消し` と `保存` ボタンを表示する。`Escape` は編集前の値へ戻して保留中の自動保存を取り消す。保存中は「保存中…」、成功時は「保存しました」、失敗時は「保存できませんでした」を表示する。 | BDD-TM-041 |
| SPEC-TM-036 | REQ-TM-027 | Tasks 一覧の checkbox は、直前にクリックした行を起点として Shift + クリックで起点から対象行までの範囲をまとめて選択する。範囲は対象行の新しい状態（選択 / 解除）に揃え、起点が無いときは通常の 1 件トグルとして扱う。全選択の変更と一括操作の完了で起点をリセットする。範囲選択は checkbox のみを対象とし、ページをまたがない。 | BDD-TM-042 |
| SPEC-TM-037 | REQ-TM-028 | Tasks の選択 checkbox は当たり判定を 44×44px、チェック本体を 24px とし、hover で背景 `#dcdcdc` を表示する。一覧の checkbox 列は 44px 幅で、タイトルのリンクと重ならない。ツールバーの全選択 checkbox も 44×44px で、一覧の checkbox と同じ中心 x に揃える。行の余白（`a, button, input, label, summary, details` 以外）のクリックで選択をトグルし、ページ遷移しない。 | BDD-TM-043 |
| SPEC-TM-038 | REQ-TM-029 | Ideas のカードはクリックで詳細ダイアログを開き、カード上では直接文字入力できない。チェックボックスと操作ボタンのクリックでは詳細を開かない。詳細ダイアログはメモの色で表示し、タイトル・本文・色・画像・ピン・ゴミ箱・削除を編集できる。詳細の編集は自動保存し、閉じても破棄しない。 | BDD-TM-044 |
| SPEC-TM-039 | REQ-TM-030 | Worker の Cron Trigger（毎日 03:00 JST）が D1 を SQL ダンプにし、gzip 後 AES-256-GCM で暗号化して R2 `siftq-backups` の `d1/<YYYY>/<MM>/<DD>/siftq.sql.gz.enc` へ保存する。鍵は `SESSION_SECRET` から HKDF-SHA256 で導出し、追加の secret を持たない。`d1/manifest.json` に keyId・IV・平文 sha256・行数を記録し、30 日より古いアーカイブは削除する。復元は手元で復号し、既定はローカル・本番は明示指定と確認を必須とする。 | BDD-TM-046 |
| SPEC-TM-040 | REQ-TM-029 | Ideas の本文欄は内容に合わせて自動で伸びる（本文欄自身はスクロールしない）。短いメモでは詳細ダイアログも縮み、長文では上限 `86vh` まで伸びる。上限を超えたときは詳細ダイアログの本文側だけが 1 本の細いスクロールバーでスクロールする。composer の本文も 2 行から書いた分だけ伸び、12 行で止まる。 | BDD-TM-048 |
| SPEC-TM-042 | REQ-TM-029 | Ideas のサイドバーはデスクトップで画面左端の独立したナビゲーション領域に置く。メインコンテンツ（composer とメモ一覧）は残り領域で中央寄せにし、独立した最大幅 1120px を持たせる。composer と一覧の左右端を揃える。メモ一覧は高さ可変のメイソンリーで、220px 幅の列を入る分だけ並べ、本文は 336px で切り詰めない。60rem 未満では検索欄をトップバー内に置き、サイドバーをトップバーのメニューボタンから開閉するドロワーにし、コンテンツと composer を左右 16px 余白の全幅にする。検索欄・サイドバー・コンテンツ幅・composer の切替は同じ 60rem を基準にし、40rem 未満の既存 topbar 折り返しと矛盾しないように配置する。 | BDD-TM-050 |
| SPEC-TM-041 | REQ-TM-031 | DS の description はタスク詳細と同じリッチエディタを使い、貼り付け / ドラッグ&ドロップで PNG / JPEG / WebP を追加できる。画像は `/api/images` にアップロードして本文へ `/api/images/<id>` トークンとして保存する。1 MiB 超は最大辺 1600px・品質 0.8 に縮小し、縮小後も超える場合とアニメーション画像はエラーにする。画像だけの description を許可する。保存時に本文から消えた画像が他のタスク・Idea から参照されていなければ画像レコードを削除する。 | BDD-TM-049 |## BDD 候補
| SPEC-TM-046 | REQ-TM-032 | Ideas のカード hover アクションは右上にピン、左下にカラーパレット、その右に `⋯` をモノクロ SVG で置き、絵文字と直接のゴミ箱アイコンを置かない。ピンと色はページを再読み込みせず DOM を更新し、ピン切替後はピンありが先頭になる並び順を維持する。通常ビューの `⋯` は削除のみとし、削除はゴミ箱へ移動して画面上部（ヘッダー直下・上部中央）のスナックバーから 5 秒間 Undo できる。スナックバーは一括バーと重ならない位置に置く。ゴミ箱ビューのカードはピンと色を表示せず、`⋯` に元に戻すと確認付き完全削除を置く。一括バーの並びは通常 `選択解除｜N件選択｜色｜ピン｜削除`、ゴミ箱 `選択解除｜N件選択｜元に戻す｜完全に削除` とする。詳細ダイアログの下部は `その他`・`背景色`・`閉じる` のみとし、アーカイブを置かない。背景色パレットは実際の背景色コード（ダーク値）を使い、明るい輪郭と選択中の白いリングで表示する。本文に URL があるメモの保存時にプレビューを取得してカードへ表示する。`/` で検索、`n` で新規メモ、`Esc` でモーダルを閉じ、詳細ダイアログ内にフォーカストラップを置く。 | BDD-TM-054 |
| SPEC-TM-047 | REQ-TM-033 | Tasks / DS / Ideas で URL を表示するとき、表示テキストだけをデコードして日本語で表示する（パス・クエリ・フラグメント・国際化ドメイン）。`href` は元の URL を維持し、不正な `%xx` は原文のまま表示する。デコード処理は共通モジュールに置き、description のリンク描画・markdown の自動リンク・Ideas のカード表示から使う。 | BDD-TM-055 |
| SPEC-TM-048 | REQ-TM-034 | GitHub ログインの state は HMAC 署名付きの URL パラメータとして発行し、有効期限 30 分・Cookie 非依存で検証する（Cookie がある場合は一致も確認する二段構え）。失敗は `state_missing` / `state_mismatch` / `state_expired` / `denied` / `exchange_failed` / `not_allowed` の 6 コードに分け、画面にはコードを出さず原因別の文言と対処だけを表示する（コードは `github_login_failed` としてサーバーログに残す）。失敗時は OAuth 用 Cookie を属性を揃えて削除し、セッションを発行しない。`POST /auth/reset` は `Clear-Site-Data: "cookies"` を返して Cookie を破棄し、ログイン画面へ戻す。`not_allowed` のときは `/auth/github?switch=1` から authorize に `prompt=select_account` を付けて GitHub のアカウント選択画面を出し、併せて GitHub ログアウトとシークレットウィンドウの案内を表示する。switch の試行回数は Cookie で数え、上限（2 回）に達したら `switch_exhausted` を返して切り替え導線を出さない。state の署名は base64url で URL 安全にする。GitHub の認証情報は保存せず、ログに code・access_token・state を出さない。 | BDD-TM-056 |
| SPEC-TM-049 | REQ-TM-035 | Ideas の詳細ダイアログと composer の本文では、貼り付けた画像をカーソル位置へ `![](/api/attachments/<id>)` として 1 枚だけ挿入する。アップロード中は仮トークンを置き、完了後に実 URL へ置き換えてキャレットを画像の直後へ置く。失敗時はその仮トークンだけをエラー文言へ置き換える。画像以外のファイルとドラッグ&ドロップは従来どおり添付欄へ入れる。カードの本文は画像・リンク・テキストのセグメントで描画し、画像は最大幅 100%・角丸で表示する。 | BDD-TM-058 |
| SPEC-TM-051 | REQ-TM-036 | Ideas の詳細ダイアログと composer の本文は、DS / Tasks の description と同じ contenteditable（`data-description-editor`）で編集する。貼り付けた画像は本文中のその位置に `<img data-token>` として表示し、編集/プレビューのタブは置かない。背景色・文字色は Ideas の既存エディタ（composer / detail）に合わせる。保存値は `data-token`（`![](/api/attachments/<id>)`）を連結したテキストで、既存メモの形式を変えない。画像は従来どおり Ideas の添付 API を使い、`/api/images` へは送らない。 | BDD-TM-061 |
| SPEC-TM-052 | REQ-TM-036 | Ideas の本文はテキストをそのまま表示し、Markdown（見出し・強調・リンク化）として整形しない。画像トークン（`![](/api/attachments/<id>)`・`![](/api/images/<id>)`・裸の `/api/attachments/<id>`・`/api/images/<id>`）だけを `<img>` としてプレビュー表示する。改行はそのまま改行で表示する。保存値の形式は変えない。 | BDD-TM-062 |
| SPEC-TM-053 | REQ-TM-032 | Ideas の削除は `ideas` から `ideas_trash` へ移し、復元は逆に移す。どちらも `db.batch` で INSERT→DELETE の順に実行し、changes を確認して NOT_FOUND を返す。ゴミ箱のメモは `deleted_at` が30日以上前になると日次 cron で物理削除し、添付 R2・`idea_attachments`・`idea_images`・未参照の `images` BLOB を後始末する。他のアクティブメモ・ゴミ箱メモ・タスク・DS から参照中の画像 BLOB は残し、添付の個別削除でも R2 の実体を削除する。ゴミ箱画面に30日後の自動削除を案内する。 | BDD-TM-063 |
| SPEC-TM-054 | REQ-TM-037 | `/ideas` `/tasks` `/ds` の画面ルートが実行する D1 クエリ数はデータ件数 N=1 と N=30 で変わらず、予算（`/ideas` 5、`/tasks` 2、`/ds` 1）以下とする。Ideas 画面は notes・counts・images・attachments を一括取得する契約だけを使う。 | BDD-TM-064 |

BDD の ID を受け入れ基準（AC）の ID として扱い、振る舞いを正常・準正常・例外に分類する。該当が無い分類は「なし」と明示する。例外は現状なしとし、認証失敗や 5xx は専用の契約テストが担当する。期待値と因子水準は [テスト要求仕様（TRS）](trs.md) の因子表を正本とする。

| ID | 対象仕様 | シナリオ | 振る舞い |
| --- | --- | --- | --- |
| BDD-TM-001 | SPEC-TM-001 | Task を作成すると、表示と編集に必要な属性を持つ。 | 正常 |
| BDD-TM-053 | SPEC-TM-045 | `- 親` の下に `  - 子` を書くとプレビューで入れ子のリストになり、行頭の空白は nbsp にならず保存される。 | 正常 |
| BDD-TM-052 | SPEC-TM-044 | 同じ画像を 2 つ含むクリップボードを貼っても画像は 1 枚だけ入り、既定は横 300px・縦 180px 以内で表示される。 | 正常 |
| BDD-TM-051 | SPEC-TM-043 | desc の画像が高さ 320px 以内で表示され、押すと拡大が開いて Esc で閉じる。 | 正常 |
| BDD-TM-003 | SPEC-TM-003 | 検索で `is:<status>` と `working:<on/off>` とフリーワードで絞り込める。 | 正常 |
| BDD-TM-005 | SPEC-TM-005 | ユーザーは Task の title と description を保存できる。 | 正常 |
| BDD-TM-006 | SPEC-TM-006 | DS は単一メモの編集 / プレビュータブを切り替えて表示できる。 | 正常 |
| BDD-TM-007 | SPEC-TM-007 | status を完了または見送りにしても他属性は保持される。 | 正常 |
| BDD-TM-010 | SPEC-TM-008 | モック BE プレビューにログインすると、固定初期データを Task list と DS で確認できる。 | 正常 |
| BDD-TM-015 | SPEC-TM-009 | delete confirmation で削除を確定すると task が Task list から消える。 | 正常 |
| BDD-TM-016 | SPEC-TM-010 | Task list で status を切り替えると、選択した status の task だけが表示され、再読み込み後も選択状態が維持される。 | 正常 |
| BDD-TM-017 | SPEC-TM-011 | description のURLを通常クリックすると同じタブで開き、Ctrl/Command クリックでは別タブで開く。保存後もリンク表示が維持される。 | 正常 |
| BDD-TM-018 | SPEC-TM-012 | description に貼り付けた http/https URL はリンクになり、保存時は `<a>` などのHTMLタグを含まないプレーンテキストになる。 | 正常 |
| BDD-TM-019 | SPEC-TM-013 | Task list は25件ごとにページを分け、番号と前へ/次へで移動できる。不正指定と範囲超過は矛盾のないページに寄せる。 | 準正常 |
| BDD-TM-026 | SPEC-TM-020 | Task の表示順を変更でき、再読み込み後も維持される。 | 正常 |
| BDD-TM-028 | SPEC-TM-022 | API から status を指定して task を作成できる。 | 正常 |
| BDD-TM-031 | SPEC-TM-025 | `position: "first"` で作成した task は先頭に挿入され、既存 task の `order` は `+1` する。 | 正常 |
| BDD-TM-032 | SPEC-TM-026 | MCP クライアントが tools/call で task・ds・ideas の操作を実行でき、version 不一致は CONFLICT のエラー結果になる。 | 正常 |
| BDD-TM-033 | SPEC-TM-027 | MCP クライアントが動的登録 → 同意 → トークン取得で /mcp を呼べる。連携アプリ画面で失効すると以後の呼び出しが 401 になる。 | 正常 |
| BDD-TM-037 | SPEC-TM-031 | Ideas の composer は入力停止 800ms で下書きを自動保存するが、開いている間は一覧に表示せず、2 回目以降は同じ下書きを更新して重複作成しない。`閉じる` または `Ctrl+Enter` で非空ならカードを先頭に表示して閉じ、空なら作成しない。`⋯` の破棄で下書きを削除して閉じる。リロード後は自動保存済みの内容がカードとして表示される。検索入力は Enter なしで即時に絞り込まれ、保存後も検索条件を保持する。入力欄の文言が合意どおりである。 | 正常 |
| BDD-TM-038 | SPEC-TM-032 | Tasks・New task・DS・ログインのいずれでもモノクロームの色・2px 黒縁・1 枠のタスク一覧・黒縁のドロップダウンが適用され、フォントスタックに Atkinson Hyperlegible と Noto Sans JP が含まれる。 | 正常 |
| BDD-TM-039 | SPEC-TM-033 | `/tasks` から新規作成した task が一覧の先頭に表示される。 | 正常 |
| BDD-TM-040 | SPEC-TM-034 | Tasks 画面の検索行が 入力欄 → `Filter` → 🔍 の順で並び、ツールバーには `Filter` が無い。`working:on` を選ぶと `Filter` が反転表示になる。 | 正常 |
| BDD-TM-041 | SPEC-TM-035 | DS でメモの編集を止めると 600ms 後に自動保存され、再読み込み後も反映されている。`Ctrl + S` と `保存` ボタンでも保存でき、案内文言が表示される。 | 正常 |
| BDD-TM-042 | SPEC-TM-036 | Tasks 一覧で 2 行目をチェックして 5 行目を Shift + クリックすると 4 件が選択され、`4 of M selected` と `is-selected` 4 行になる。上向きでも同じ範囲になり、選択済みの行への Shift + クリックで範囲を解除できる。 | 正常 |
| BDD-TM-043 | SPEC-TM-037 | Tasks 一覧で行の checkbox の当たり判定が 44×44px・本体が 24px で、全選択の checkbox と同じ中心に並ぶ。行の右余白をクリックすると選択がトグルされ、遷移しない。 | 正常 |
| BDD-TM-044 | SPEC-TM-038 | カードをクリックすると詳細ダイアログが開き、カード上では直接文字入力できない。詳細ダイアログで編集した内容が保存され、再読み込み後も反映される。 | 正常 |
| BDD-TM-045 | SPEC-TM-038 | Ideas のカードを複数選択するとトップバーの検索欄が隠れ、同じ位置に一括操作バーが表示され、通常ビューは `選択解除｜N件選択｜色｜ピン｜削除`、ゴミ箱ビューは `選択解除｜N件選択｜元に戻す｜完全に削除` の順で操作できる。選択解除で検索欄が戻る。通知は画面上部（ヘッダー直下・上部中央）に表示される。 | 正常 |
| BDD-TM-047 | SPEC-TM-038 | Ideas にラベル関連の UI が無く、`/api/ideas/labels` 系のエンドポイントは 404 を返す。 | 正常 |
| BDD-TM-048 | SPEC-TM-040 | 短いメモでは詳細ダイアログが小さく本文欄にスクロールが出ない。長文ではダイアログが伸び、上限では本文側だけが 1 本のスクロールバーになる。 | 正常 |
| BDD-TM-050 | SPEC-TM-042 | 1920px の画面で Ideas のコンテンツ列が最大幅 1120px に収まり、高さ可変のメイソンリーが 4 列になる。1024px では 3 列になり、長文カードは 336px で切り詰められない。390px では検索欄がトップバー内にあり、サイドバーがトップバーのメニューボタンからドロワーで開く。 | 正常 |
| BDD-TM-046 | SPEC-TM-039 | 日次実行で暗号化アーカイブと manifest が作成され、復号すると元の SQL と sha256 が一致する。30 日を超えたアーカイブは削除される。 | 正常 |
| BDD-TM-049 | SPEC-TM-041 | DS の description に画像を貼り付けて保存すると、再読み込み後も画像が表示される。本文から画像を削除して保存すると、参照されていない画像レコードが削除される。 | 正常 |
| BDD-TM-054 | SPEC-TM-046 | カードの hover アクションは右上ピン・左下パレット・その右 `⋯` で、絵文字と直接のゴミ箱アイコンを表示しない。通常ビューの `⋯` は削除のみで、実行するとゴミ箱へ移動し 5 秒間 Undo できる。ゴミ箱ビューのカードはピンと色を表示せず、`⋯` から元に戻すと確認付き完全削除ができる。URL を含むメモは保存時にカードへプレビューが表示される。`/`・`n`・`Esc` と詳細ダイアログのフォーカストラップが機能し、パレットのスウォッチがカードの背景色と一致する。 | 正常 |
| BDD-TM-055 | SPEC-TM-047 | description にパーセントエンコードされた URL を置くと、Tasks / DS / Ideas の表示が日本語になり、リンク先とコピー用の値は元の URL のままになる。 | 正常 |
| BDD-TM-056 | SPEC-TM-048 | state Cookie が保存されないブラウザでもログインが成立し、失敗した場合は原因コードが表示され、同じ失敗が次のログインを妨げない。 | 正常・異常 |
| BDD-TM-057 | SPEC-TM-048 | 許可されない GitHub アカウントで失敗したとき、アカウント選択画面から別アカウントへ切り替えられる。切り替えを上限回数試しても通らない場合は、切り替え導線を出さずログアウト案内に切り替わる。 | 異常 |

| BDD-TM-058 | SPEC-TM-049 | Ideas の詳細ダイアログと composer の本文にスクリーンショットを貼り付けると、カーソル位置に画像が 1 枚だけ入り、添付欄は増えない。再読み込み後もカードの本文に画像が表示される。 | 正常 |
| BDD-TM-059 | SPEC-TM-048 | ログイン失敗画面に内部の原因コードが表示されず、原因はサーバーログで特定できる。ログには認証情報・state・authorization code を出さない。 | 異常 |
| BDD-TM-061 | SPEC-TM-051 | Ideas の本文に画像を貼り付けると、タブ切替なしにその場で画像が表示され、保存後もカードと詳細で画像が見える。 | 正常 |
| BDD-TM-062 | SPEC-TM-052 | `# 見出し` や `**強調**` が記号のまま表示され、画像トークンだけが画像として表示される。 | 正常 |
| BDD-TM-063 | SPEC-TM-053 | メモを削除すると `ideas` から `ideas_trash` へ移り、復元で元に戻る。30日以上前のゴミ箱メモは日次 cron で添付と未参照画像を含めて物理削除され、他のメモ・タスク・DS が参照する画像 BLOB は残る。 | 正常 |
| BDD-TM-064 | SPEC-TM-054 | `/ideas` `/tasks` `/ds` の D1 クエリ数はデータ件数 N=1 と N=30 で増えず予算以下になる。Ideas 画面は per-note の画像・添付取得を呼ばず一括 API を使う。 | 正常 |
## 未決事項

- `Do`、`Done`、`Skipped` をユーザー表示名の正とするか、日本語表示名を正とするか。
- project の `archived` を一覧・DS のグループ表示でどう扱うか。
