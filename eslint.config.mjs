// ESLint for the extension's code (src/: the scripts and the stylesheets, @eslint/css), and for the Node scripts around it:
// the tests, the release scripts and this setup's own rules.
// Run: npm install, then npm run lint (or npm run lint:fix).
// The pages are plain scripts sharing a few globals; no build step, no modules.
import fs from 'node:fs';
import js from '@eslint/js';
import css from '@eslint/css';
import globals from 'globals';
import qdng from './eslint-rules/index.mjs';

// The physical properties and units prefer-logical-properties knows: allowed, except those for left and right,
// which flip in a right-to-left language (top, width or vh are the same in every language the pages use)
const logical = css.rules['prefer-logical-properties'].meta.schema[0].properties;
const UP_DOWN_PROPERTIES = logical.allowProperties.items.enum.filter(p => !/left|right/.test(p));
const VIEWPORT_UNITS = logical.allowUnits.items.enum;

// Settings and Properties reach their form elements by id (window.BtnApply...): those ids are globals there
const idsOf = page => Object.fromEntries([...fs.readFileSync(new URL(page, import.meta.url), 'utf8').matchAll(/\sid="([A-Za-z_][\w]*)"/g)].map(m => [m[1], 'readonly']));

// CODE_STYLE.md, for the extension's scripts, the tests and the release scripts alike: names that say what they hold (qdng/descriptive-names:
// short ones only for loop indexes, events and one-line arrow functions), camelCase (UPPER_SNAKE constants are allowed),
// semicolons, const where nothing reassigns, no var
const CODE_STYLE_RULES = {
	'qdng/descriptive-names': 'error',
	camelcase: ['error', { properties: 'always' }],
	semi: 'error',
	'no-var': 'error',
	'prefer-const': ['error', { destructuring: 'all' }],
	'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }]
};

export default [
	{ files: ['src/**/*.js', 'chrome/**/*.js', 'test/**/*.js', 'release/**/*.js', 'eslint-rules/*.mjs', 'eslint.config.mjs'] },
	{ ignores: ['node_modules/**', 'web-ext-artifacts/**', 'test/node_modules/**', 'release/node_modules/**', 'release/signed/**'] },
	{ files: ['**/*.js', '**/*.mjs'], ...js.configs.recommended },
	// The project's own rules (eslint-rules/), for every script and stylesheet; each block below turns on those it needs
	{ files: ['**/*.js', '**/*.mjs', 'src/**/*.css'], plugins: { qdng } },

	// Stylesheets: the recommended rules, and logical properties for left and right (CODE_STYLE.md: layout works right to left too)
	{
		files: ['src/**/*.css'],
		plugins: { css },
		language: 'css/css',
		rules: {
			...css.configs.recommended.rules,
			// The tokens (--qd-*) are defined in css/ui.css, or set by script, so another file can't look them up
			'css/no-invalid-properties': ['error', { allowUnknownVariables: true }],
			// Baseline means every major browser, Safari included; the extension runs only in Firefox (153 and later).
			// Newly available features are fine there, and so are these three, unprefixed in Firefox
			// (forced-color-adjust since Firefox 113; Safari lacks it).
			'css/use-baseline': ['error', { available: 'newly', allowProperties: ['user-select', 'accent-color', 'forced-color-adjust'] }],
			'css/prefer-logical-properties': ['error', { allowProperties: UP_DOWN_PROPERTIES, allowUnits: VIEWPORT_UNITS }],
			// CODE_STYLE.md: qd- and is-* classes (and the .qd root the base styles sit under), PascalCase ids,
			// --qd- custom properties, and colours only from the tokens in css/ui.css
			'qdng/css-names': ['error', { allow: ['qd'] }],
			'qdng/color-tokens': 'error'
		}
	},
	{
		files: ['src/**/*.js', 'chrome/js/*.js'],
		languageOptions: {
			ecmaVersion: 2024,
			sourceType: 'script',
			globals: {
				...globals.browser,
				...globals.webextensions,
				QDCommon: 'readonly', // js/common.js
				QDClient: 'readonly', // js/common.js
				QDThemes: 'readonly', // js/themes.js
				QDTileLook: 'readonly', // js/tilelook.js: not on the background page (see below)
				QDThemeList: 'readonly', // js/themelist.js: Settings only (see below)
				QDUI: 'readonly' // js/ui.js
			}
		},
		rules: {
			...CODE_STYLE_RULES,
			// ...and the usual aliases in style code: s (settings), g (settings.grid), c (settings.grid.cells)
			'qdng/descriptive-names': ['error', { allow: ['s', 'g', 'c'] }],
			quotes: ['error', 'single', { avoidEscape: true }],
			'no-empty': ['error', { allowEmptyCatch: true }],
			'no-redeclare': ['error', { builtinGlobals: true }], // e.g. a page variable called Image
			'no-implicit-globals': 'error',
			'no-shadow-restricted-names': 'error',
			'prefer-arrow-callback': ['error', { allowUnboundThis: false }],
			// CODE_STYLE.md, Formatting: lines of at most 180 characters (a tab counts as one; the two kinds of long text a line can't break
			// are left out), functions of at most 60 lines of code and 16 paths through them
			'max-len': ['error', { code: 180, tabWidth: 1, ignoreUrls: true, ignorePattern: 'backgroundGradient: \'|exportSnippet = "' }],
			'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
			complexity: ['error', 16]
		}
	},
	// Chrome's own scripts (chrome/js): the service worker's, the offscreen document's, and those of the pages
	{ files: ['chrome/js/background.js'], languageOptions: { globals: { app: 'readonly' } } },
	{ files: ['chrome/js/tilecopies.js'], languageOptions: { globals: { dialGrid: 'readonly', dialPage: 'readonly' } } },
	{ files: ['chrome/js/settingschrome.js'], languageOptions: { globals: { ...idsOf('./src/html/settings.html'), QDStartPages: 'readonly', settingsPage: 'readonly' } } },
	// The scripts that define those globals (with `var` and an /* exported */ comment, so they are window properties)
	{ files: ['src/js/common.js'], languageOptions: { globals: { QDCommon: 'off', QDClient: 'off' } } },
	{ files: ['src/js/themes.js'], languageOptions: { globals: { QDThemes: 'off', QDTileLook: 'off', QDThemeList: 'off' } } },
	{ files: ['src/js/tilelook.js'], languageOptions: { globals: { QDTileLook: 'off', QDThemeList: 'off' } } },
	{ files: ['src/js/themelist.js'], languageOptions: { globals: { QDThemeList: 'off', QDTileLook: 'off' } } },
	// ...and the pages that don't load those two (manifest.json, dial.html, properties.html) can't use them
	{ files: ['src/js/background/*.js', 'src/js/common.js', 'src/js/dialbg.js'], languageOptions: { globals: { QDTileLook: 'off', QDThemeList: 'off' } } },
	{ files: ['src/js/grid.js', 'src/js/dial.js', 'src/js/properties.js', 'src/js/iconpicker.js'], languageOptions: { globals: { QDThemeList: 'off' } } },
	{ files: ['src/js/ui.js'], languageOptions: { globals: { QDUI: 'off' } } },
	// The dial page: js/grid.js draws (dialGrid), js/dial.js controls (dialPage); each uses the other's global
	{ files: ['src/js/grid.js'], languageOptions: { globals: { dialPage: 'readonly' } } },
	{ files: ['src/js/dial.js'], languageOptions: { globals: { dialGrid: 'readonly', QDTileCopies: 'readonly' } } }, // QDTileCopies: Chrome only (chrome/js/tilecopies.js)
	{ files: ['src/js/background/*.js'], ignores: ['src/js/background/app.js'], languageOptions: { globals: { app: 'writable' } } },
	{ files: ['src/js/settings*.js'], languageOptions: { globals: idsOf('./src/html/settings.html') } },
	{ files: ['src/js/properties.js', 'src/js/iconpicker.js'], languageOptions: { globals: idsOf('./src/html/properties.html') } },
	// A page's other scripts (its tabs, the icon picker) are loaded after its main one, which defines the page's object
	{ files: ['src/js/settingsform.js', 'src/js/settingspreviews.js', 'src/js/settingsthemes.js', 'src/js/settingsbackup.js'], languageOptions: { globals: { settingsPage: 'readonly' } } },
	{ files: ['src/js/iconpicker.js'], languageOptions: { globals: { propertiesPage: 'readonly' } } },

	// Node scripts: the tests, the release scripts, and the ESLint setup itself (ES modules). Functions passed to page.evaluate
	// run in the test pages, so the integration tests may also use the host page's helpers (test/index.html, test/mock.js)
	// and the pages' own globals (below).
	{
		files: ['test/**/*.js', 'release/**/*.js', 'eslint-rules/*.mjs', 'eslint.config.mjs'],
		languageOptions: { ecmaVersion: 2024, sourceType: 'commonjs', globals: { ...globals.node } },
		rules: {
			...CODE_STYLE_RULES,
			// Single quotes (template literals too), and Node spacing (if (x) {)
			quotes: ['error', 'single', { avoidEscape: true, allowTemplateLiterals: true }],
			'keyword-spacing': 'error',
			'space-before-blocks': 'error'
		}
	},
	{ files: ['**/*.mjs'], languageOptions: { sourceType: 'module' } },
	// Two release scripts draw pictures in a Playwright page: the functions they pass to it run there
	{ files: ['release/make-amo-icon.js', 'release/make-icon-sets.js'], languageOptions: { globals: { ...globals.browser } } },
	{
		files: ['test/integration/*.js', 'test/lib/*.js', 'test/screenshots/*.js'],
		languageOptions: {
			globals: {
				...globals.browser,
				mockState: 'readonly', fireEvent: 'readonly', loadFrame: 'readonly', frameWindow: 'readonly', backgroundPage: 'readonly', dialFolderBookmarks: 'readonly',
				waitForBackgroundIdle: 'readonly', makeBrowser: 'readonly', tester: 'writable',
				dialGrid: 'readonly', dialPage: 'readonly', settingsPage: 'readonly', propertiesPage: 'readonly',
				...idsOf('./src/html/settings.html'), ...idsOf('./src/html/properties.html')
			}
		}
	},
	// The screenshots draw a browser window around the pages: its host page has setBrowser (screenshots/browser-frame.js)
	{ files: ['test/screenshots/make-screenshots.js'], languageOptions: { globals: { setBrowser: 'readonly' } } },
	// The Firefox smoke test hands functions to the extension's pages, where they run (firefox.run)
	{ files: ['test/firefox/*.js'], languageOptions: { globals: { ...globals.browser, ...globals.webextensions, app: 'readonly', dialPage: 'readonly', QDCommon: 'readonly' } } },
	// ...and so does the one for the Chrome build (chrome.run, page.evaluate)
	{
		files: ['test/chrome/*.js', 'test/screenshots/chrome-store.js'],
		languageOptions: {
			globals: { ...globals.browser, ...globals.webextensions, app: 'readonly', settingsPage: 'readonly', QDCommon: 'readonly', QDClient: 'readonly', QDThemes: 'readonly', ...idsOf('./src/html/settings.html') }
		}
	},
	{ files: ['test/mock.js'], languageOptions: { sourceType: 'script', globals: { ...globals.browser, mockState: 'writable' } } },
	// Benchmarks (test/bench): the Node tools may leave a catch empty where a failure only means "not yet" or "already gone"
	{ files: ['test/bench/*.js'], rules: { 'no-empty': ['error', { allowEmptyCatch: true }] } },
	// ...and three scripts run inside the benchmark copy of the extension (build.js puts them there)
	{
		files: ['test/bench/seed.js', 'test/bench/early.js', 'test/bench/probe.js'],
		languageOptions: {
			sourceType: 'script',
			globals: {
				...globals.browser, ...globals.webextensions,
				BENCH_FORMAT: 'readonly', BENCH_DEFAULTS: 'readonly', BENCH_SCRIPTS: 'readonly', BENCH_OPTIONS: 'readonly', // bench/config.js
				BENCH_SHARED: 'readonly' // bench/shared.js
			}
		}
	}
];
