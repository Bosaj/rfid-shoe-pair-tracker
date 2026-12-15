# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/), versioning: [SemVer](https://semver.org/).

## [Unreleased]
### Added
- Browser tab icon and logo: a left and right shoe under a radio signal (`web/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192/512.png`), a web app manifest, and the logo beside the page title. `tests/web_icons.test.mjs` checks the links and files.
- The simulator page is now in Arabic, French and English: a three-button language switcher, the whole page translated, right-to-left layout for Arabic, and the choice remembered on the device (`?lang=ar|fr|en` also works). Page text lives in `web/i18n.js`.
- Station messages and engine errors are shown in the page language; the engine keeps its English reasons so it still matches Python, and `tests/web_i18n.test.mjs` checks that the English text rebuilt by the page equals the engine's reason for every case.

## [0.5.0] - 2026-12-14
### Added
- Packing-station simulator in `web/` (static, deployed on Vercel): pair check with green / red / yellow screen and optional buzzer, preset cases (good pair, wrong size, wrong model, one shoe, too slow), a tag lab to make and read EPCs, and a shelf count that finds single shoes and downloads the CSV report. Runs in the browser; nothing is sent anywhere.
- `web/engine.js`, a JavaScript port of the EPC encoder, `PairCorrelationEngine`, `PackingStationUIState` and `MultiLocationInventoryService`, checked against fixtures from the Python engine (`scripts/make_fixtures.py`, `tests/web_engine.test.mjs`); `tests/test_web_fixtures.py` fails when the fixtures are stale.
- CI job that runs the Node tests; flake8 now also checks `scripts/`.
- `vercel.json` with a strict Content-Security-Policy (no network calls from the page).

### Changed
- `web/index.html` is now the full simulator instead of a single toggle, and uses generic model names.

## [0.1.0] - 2026-10-18
### Added
- Initial repository scaffold: README (with architecture, roadmap and an LLM-handoff section), LICENSE, .gitignore, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, issue/PR templates, and wiki pages.
