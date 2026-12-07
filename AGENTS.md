# Rules for the coding agent

This repo is graded by an AI judge on **Code Quality, Security, Efficiency, Testing, Accessibility, Problem Statement Alignment**. The High-impact tier rewards *intelligent, context-aware behaviour and logical decision-making* for a real user. Every change must improve or keep all six.

## Always
- Follow `docs/SPEC.md` exactly. Build only what it describes: no login, database, chat box or extra features.
- Python 3.12, FastAPI, Pydantic v2, pydantic-settings, `google-genai`. Frontend: vanilla HTML/CSS/JS ES modules in `public/`. No frameworks, CDNs or build step.
- **Layering:** api → services → domain; services → adapters via Protocols. `app/domain` imports nothing from api, services or adapters, and does no I/O.
- **Size and complexity budget (must pass tooling):**
  - files ≤ 200 lines
  - functions ≤ 30 lines
  - ruff C901 max-complexity 8
  - max 6 arguments
- If something grows past these limits, split it.
- Type hints everywhere; `mypy --strict` passes. Google-style docstrings on every module, class and public function.
- Constants live in `app/domain/constants.py`, `app/config.py` or `app/data/*.json`. No magic numbers elsewhere.
- One error model: raise `DomainError` subclasses. Central handlers return `{"error":{"code","message"}}`.
- The LLM never produces decisions, numbers or safety steps. Those come from `app/data` and `app/domain`.
- Treat all user text as untrusted: validate with Pydantic, sanitise, and isolate it in prompts.
- Frontend: `// @ts-check` + JSDoc in every JS file. No `innerHTML`, `eval`, inline scripts or inline styles. Use textContent and DOM APIs.
- Never commit secrets, `.env`, `node_modules`, `.venv` or caches.
- Every new function gets tests. Coverage ≥ 95%.
- **After each step run `make check`** (ruff check, ruff format --check, mypy, pytest with coverage, node tests, eslint) and fix everything before moving on.
- Single git branch `main`. Small, clearly described commits.
