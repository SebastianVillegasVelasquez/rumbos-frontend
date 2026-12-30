// Which part of the app may import which. There are no exceptions: code that needs one
// belongs somewhere else (lower, in shared, or higher, in app).
const SHARED = '^src/(assets|components|fx|hooks|i18n|lib|shared)/'

// From the bottom up: each one may import the ones before it. They move one by one from
// src/features to src/domains and keep their place here.
const FEATURES = [
  'embed',
  'assets',
  'suitcase',
  'content',
  'theme',
  'course-map',
  'view3d',
  'tour',
  'quests',
  'hud',
  'audio',
  'heatmap',
  'transfer',
  'flow',
  'assessment',
  'trainer',
  'welcome',
  'editor-shell',
]

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'Two files that need each other are one file, or need a third.',
      severity: 'error',
      from: {},
      // The mocks are loaded on demand, once everything else is.
      to: { circular: true, viaOnly: { pathNot: '^src/mocks/' } },
    },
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
      from: { path: `^src/(features|domains)/${feature}/` },
      to: {
        path: '^src/(features|domains)/',
        pathNot: `^src/(features|domains)/(${FEATURES.slice(0, index + 1).join('|')})/`,
      },
    })),
    {
      name: 'feature-is-listed',
      comment: 'A new feature takes its place in FEATURES.',
      severity: 'error',
      from: {
        path: '^src/(features|domains)/',
        pathNot: `^src/(features|domains)/(${FEATURES.join('|')})/`,
      },
      to: {},
    },
    {
      name: 'nothing-imports-the-app',
      comment: 'src/app and main put the features together; nothing depends on them.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/(app/|main[.]tsx$)' },
      to: { path: '^src/(app/|main[.]tsx$)' },
    },
    {
      name: 'mocks-have-one-door',
      comment: 'The stand-in backend is loaded on demand, by the API seam and the embed root only.',
      severity: 'error',
      from: {
        path: '^src/',
        pathNot: '^src/(mocks/|shared/api/index[.]ts$|app/embed/EmbedRoot[.]tsx$)',
      },
      to: { path: '^src/mocks/' },
    },
    {
      name: 'domain-is-pure',
      comment: 'Domain rules know no React, no network and no other layer.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/domain/' },
      to: {
        path: '^src/domains/$1/(application|infrastructure|ui)/|^src/(app|components|fx|hooks|lib|mocks)/|^src/shared/api/|node_modules/(react|react-dom|@tanstack|konva|react-konva|three)/',
      },
    },
    {
      name: 'layers-point-inwards',
      comment: 'ui uses application, application uses infrastructure, all use domain; never back.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/infrastructure/' },
      to: { path: '^src/domains/$1/(application|ui)/' },
    },
    {
      name: 'application-knows-no-screen',
      comment: 'A screen uses the application layer, not the other way round.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/application/' },
      to: { path: '^src/domains/$1/ui/' },
    },
    {
      name: 'index-shows-no-screen',
      comment: 'Screens are exported from ui/index.ts, so using a rule does not load React.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/index[.]ts$' },
      to: { path: '^src/domains/$1/ui/' },
    },
    {
      name: 'outside-uses-the-front-door',
      comment: 'The rest of the app imports a domain through those two files too.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/(domains|mocks)/' },
      to: { path: '^src/domains/[^/]+/', pathNot: '^src/domains/[^/]+/(ui/)?index[.]ts$' },
    },
    {
      name: 'mocks-use-only-the-rules',
      comment:
        'The stand-in backend checks what the real one checks: it reads domain/ and no more.',
      severity: 'error',
      from: { path: '^src/mocks/' },
      to: { path: '^src/domains/[^/]+/', pathNot: '^src/domains/[^/]+/domain/' },
    },
    {
      name: 'domains-through-the-front-door',
      comment:
        'Another domain is imported through its index.ts or ui/index.ts, never through its files.',
      severity: 'error',
      from: { path: '^src/domains/([^/]+)/' },
      to: {
        path: '^src/domains/[^/]+/',
        pathNot: ['^src/domains/$1/', '^src/domains/[^/]+/(ui/)?index[.]ts$'],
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
