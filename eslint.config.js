const js = require('@eslint/js');
const g = (s) => Object.fromEntries(s.split(' ').map((k) => [k, 'readonly']));
const BROWSER = 'window document location history localStorage navigator fetch setTimeout clearTimeout setInterval clearInterval Blob URL FileReader confirm getComputedStyle';
const NODE = 'require module exports process __dirname console setTimeout URL Buffer innerWidth Event caches';

module.exports = [
  { ignores: ['node_modules/', 'android/'] },
  js.configs.recommended,
  { rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }], eqeqeq: ['error', 'always', { null: 'ignore' }] } },
  { files: ['assets/*.js'], languageOptions: { sourceType: 'script', ecmaVersion: 2018, globals: { ...g(BROWSER), Gen: 'readonly', Skd: 'readonly', module: 'readonly' } } },
  { files: ['sw.js'], languageOptions: { sourceType: 'script', ecmaVersion: 2018, globals: g('self caches fetch location URL Promise') } },
  { files: ['tests/**/*.js', 'scripts/*.js', 'eslint.config.js'], languageOptions: { sourceType: 'commonjs', ecmaVersion: 2023, globals: { ...g(NODE), ...g(BROWSER), Gen: 'readonly' } } }
];
