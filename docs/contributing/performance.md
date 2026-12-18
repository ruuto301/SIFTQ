# 性能・N+1 の検証

画面の N+1 と性能退行は、自前の正規表現チェッカーを増やさず、型契約と標準ツールで検出する。

## N+1 の型契約

- `src/repository/idea-board-repository.ts` の `IdeaBoardRepository.loadBoard` は、Ideas 画面が必要とする notes・counts・images・attachments を一括で返す。
- `src/routes/idea-screens.tsx` は `IdeaBoardRepository` だけに依存し、per-note の `listImages` / `listAttachments` を呼べない。
- `.config/.dependency-cruiser.cjs` の `idea-screen-uses-board-contract` が、Ideas 画面ルートから他の repository ファイルへの import を禁止する。

## Lint

`.config/vite.config.ts` の `vp lint` で次を強制する。

- `no-await-in-loop`: ループ内の逐次 `await` を禁止する。順序が本質的な保守処理・プロトコル処理・テスト・計測スクリプトだけを設定ファイルの overrides で除外する。
- `no-restricted-syntax`: `src/routes` と `src/repository` では、ループや `.map()` などの配列コールバックから repository を呼ぶコードと async コールバックを禁止する。Oxlint 1.91 に同名ルールがないため、`.config/lint/restricted-syntax.js` が ESLint core の `no-restricted-syntax` を JS plugin として読み込む。Oxlint が標準対応したらアダプターを削除する。

## 実行時クエリ数ゲート

- `tests/helpers/recording-d1.ts` の `RecordingD1Database` は、通常の statement と `batch` 内の全 statement を実行クエリとして数える。
- `tests/screen-queries.test.ts` が `/ideas` `/tasks` `/ds` の画面ルートを N=1 と N=30 のフィクスチャで実行し、クエリ数が増えないことと予算（`/ideas` 5、`/tasks` 2、`/ds` 1）以下であることを検査する。AC（BDD）ID は `BDD-TM-064`（`REQ-TM-037` / `SPEC-TM-054`）。

## size-limit

- `.config/size-limit.json` がクライアント JS と CSS の生バイト予算を持つ。
- `scripts/perf/emit-client-assets.ts` が配信する `CLIENT_ASSETS` を `tmp/size-limit` へ書き出し、`bun run size`（CI では `ci:size`）が `size-limit` で超過を失敗させる。
- 予算は `/ideas` と `/tasks` の共通 JS、`/ds` の JS、CSS の3区分で設定する。

## Lighthouse CI

- `.config/lighthouserc.cjs` がモバイル preset で `/ideas` `/tasks` `/ds` を検査する。
- blocking は決定的な audit だけに限定する: `resource-summary` のサイズ・リクエスト数（script / stylesheet / image / total / third-party）、`third-party-summary`、`uses-long-cache-ttl`、`offscreen-images`。
- performance score、FCP、LCP、Speed Index、TBT、CLS、TTFB（`server-response-time`）、`network-rtt`、`network-server-latency` は warn-only とし、CI を失敗させない。
- `scripts/perf/run-lighthouse-ci.ts` が preview モードのローカル Worker を起動し、専用の署名セッションでデータを投入してから `lhci collect` / `lhci assert` を実行する。結果は `tmp/lighthouse` に置く。
- 実行は `task -t .config/Taskfile.yml ci:lighthouse`。PR では `lighthouse` job が必須ゲートになる。ローカルでは Playwright の Chromium（`PLAYWRIGHT_BROWSERS_PATH`）または `CHROME_PATH` を使う。

## 既存チェックの役割

- `scripts/ci/check_db_queries.py`: 標準ツールで代替しにくい SQL アンチパターン（`SELECT *`、LIMIT のない `.all()`）の静的検査として残す。
- `scripts/ci/check_e2e_budget.py`: E2E スイートの実行時間を warn-only で ratchet する夜間チェックとして残す。ページ遷移の性能とは別物であり、ページ予算はこの文書のツールが担当する。
- `scripts/ci/check_architecture.py` と `.config/.dependency-cruiser.cjs`: domain の副作用禁止と層境界を担当する。N+1 の集約契約は dependency-cruiser の import 境界で強制する。
- `scripts/ci/check_traceability.py`: `BDD-TM-xxx` / `INV-TM-xxx` とテストの対応を維持する。
