# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/), versioning: [SemVer](https://semver.org/).

## [Unreleased]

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
