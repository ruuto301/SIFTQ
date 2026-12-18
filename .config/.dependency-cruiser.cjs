/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "src 内の循環依存を禁止する。",
      from: { path: "^src" },
      to: { path: "^src", circular: true },
    },
    {
      name: "src-not-to-tests",
      severity: "error",
      comment: "src は tests レイヤーへ依存しない。",
      from: { path: "^src" },
      to: { path: "^tests" },
    },
    {
      name: "domain-no-upward-dependency",
      severity: "error",
      comment: "domain は presentation / repository へ依存しない。",
      from: { path: "^src/task\\.ts$" },
      to: { path: "^src/(index\\.tsx|components/|preview/|repository/)" },
    },
    {
      name: "repository-no-presentation-dependency",
      severity: "error",
      comment: "repository は presentation へ依存しない。",
      from: { path: "^src/repository/" },
      to: { path: "^src/index\\." },
    },
    {
      name: "idea-screen-uses-board-contract",
      severity: "error",
      comment: "Ideas 画面ルートは集約 API (IdeaBoardRepository) だけに依存し、per-note 取得を持つ repository へ依存しない。",
      from: { path: "^src/routes/idea-screens\\.tsx$" },
      to: { path: "^src/repository/(?!idea-board-repository\\.ts$)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};
