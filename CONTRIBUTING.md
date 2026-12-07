# Contributing to Yantra

## Prerequisites
- Python 3.12+ and `uv` (or `pip`)
- Node.js 20+ (used for `node --test` and ESLint only; zero browser build step)

## Setup
```bash
make install
npm install
```

## Coding Rules
1. **File & function budgets**:
   - Python modules: max 200 lines per file, max 30 lines per function, cyclomatic complexity <= 8 (`C901`), max 6 arguments (`PLR0913`).
   - JavaScript modules: `// @ts-check` + JSDoc types, max 200 lines per file, max 30 lines per function, complexity <= 8, max 6 parameters. No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, inline scripts, or inline styles.
2. **Architecture boundary**:
   - `app/domain/` contains pure functions only (zero FastAPI, I/O, or AI SDK imports).
   - Rules and thresholds live in `app/data/*.json` and must validate cleanly against `app/adapters/_data_schemas.py` and `app/adapters/_rule_schemas.py`.
3. **Required checks before committing**:
```bash
make check
```
This runs Ruff lint/format checks, `mypy --strict`, `pytest` (must achieve >= 95% Python coverage), `node --test tests/js/*.test.mjs`, and `eslint public tests/js`.
