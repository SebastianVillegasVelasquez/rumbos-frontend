// Which part of the app may import which. What already broke a rule when the rules
// arrived is listed in .dependency-cruiser-known-violations.json: it is tolerated, new
// code is not. The list only gets shorter (pnpm deps:baseline after removing one).
const SHARED = '^src/(assets|components|fx|hooks|i18n|lib)/'

// From the bottom up: each one may import the ones before it.
const FEATURES = [
  'content',
  'theme',
  'course-map',
  'embed',
  'view3d',
  'tour',
  'quests',
  'hud',
  'audio',
  'heatmap',
  'transfer',
  'suitcase',
  'assessment',
  'trainer',
  'welcome',
  'editor-shell',
]

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'shared-knows-no-feature',
      comment: 'Shared code is used by the features; it never imports one.',
      severity: 'error',
      from: { path: SHARED },
      to: { path: '^src/(features|domains)/' },
    },
    ...FEATURES.map((feature, index) => ({
      name: `${feature}-uses-only-what-is-below`,
      comment: 'A feature imports the ones listed before it, so there are no cycles.',
      severity: 'error',
      from: { path: `^src/features/${feature}/` },
      to: {
        path: '^src/features/',
        pathNot: `^src/features/(${FEATURES.slice(0, index + 1).join('|')})/`,
      },
    })),
    {
      name: 'feature-is-listed',
      comment: 'A new feature takes its place in FEATURES.',
      severity: 'error',
      from: { path: '^src/features/', pathNot: `^src/features/(${FEATURES.join('|')})/` },
      to: {},
    },
    {
      name: 'nothing-imports-the-app',
      comment: 'App, Root and main put the features together; nothing depends on them.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/(App|Root|main)[.]tsx$' },
      to: { path: '^src/(App|Root|main)[.]tsx$' },
    },
    {
      name: 'domain-is-pure',
      comment: 'Domain rules know no React, no network and no other layer.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/domain/' },
      to: {
        path: '^src/domains/$1/(application|infrastructure|ui)/|node_modules/(react|react-dom|@tanstack|konva|react-konva|three)/',
      },
    },
    {
      name: 'domains-through-the-front-door',
      comment: 'Another domain is imported through its index.ts, never through its files.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/' },
      to: {
        path: '^src/domains/[^/]+/',
        pathNot: ['^src/domains/$1/', '^src/domains/[^/]+/index[.]ts$'],
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '[.]test[.]ts$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.app.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.json'] },
  },
}
