# Yantra Architecture

## System Overview
```mermaid
flowchart TD
    UI["Browser PWA (public/js + public/i18n)"] -->|"HTTPS JSON (Same-Origin)"| MW["Security Middleware (Headers, 512KB Limit, 60 req/m)"]
    MW --> API["FastAPI Routers (app/api)"]
    API --> SVC["Application Services (app/services)"]
    SVC --> ENG["Pure Reliability Engine (app/domain)"]
    SVC --> DATA["Validated JSON Rules & Catalog (app/data)"]
    SVC -->|"Optional polish / parse fallback"| AI["Gemini Adapter + Cache (app/adapters/ai)"]
    UI <-->|"yantra:v1 + Offline Queue"| LS["Browser localStorage + Service Worker"]
```

## Layer Rules
1. **Domain (`app/domain/`)**: Zero external I/O, zero HTTP/framework imports, zero LLM dependencies. Pure deterministic functions operate on domain dataclasses and validated rule tables (`app/domain/rules_engine.py`).
2. **Adapters (`app/adapters/`)**: Loads and schema-validates `app/data/*.json` once at startup (`lru_cache`), and wraps optional `google-genai` calls behind strict output parsing, TTL caching, timeouts, and fail-safe template fallback.
3. **Services (`app/services/`)**: Orchestrates pure domain calls, reads cached rules via `DataLoader` protocol, and conditionally calls `AIAdapter` strictly for wording polish (`polish_workorder`) or secondary utterance extraction (`parse_voice`).
4. **API & Security (`app/api/`, `app/security/`)**: Validates all requests with strict Pydantic v2 (`extra="forbid"`), enforces body size and per-IP rate limits, attaches strict CSP/HSTS headers, and returns uniform `{ error: { code, message, detail? } }` envelopes.
5. **Frontend (`public/`)**: Framework-free ES modules (`// @ts-check` + JSDoc), DOM construction via `textContent` / `createElement` only, responsive 56 px touch targets, EN/HI/MR runtime bundles, and `localStorage` + Service Worker offline persistence.

## Architecture Decision Records (ADRs)

### ADR-1: "The LLM never decides"
- **Decision**: Zones, trends, baseline shifts, fault matches, health scores, verdicts, risk priority, weekly scheduling, and safety checklists (`S1–S4`, `C1–C2`) are computed exclusively by deterministic code over versioned JSON rules in `app/domain/` and `app/data/`.
- **Why**: Plant safety and stop/run decisions cannot be left to stochastic text generation or fail when internet/API keys are unavailable on the shop floor. Gemini only optionally polishes already-computed work-order task wording (rejected automatically if safety steps or meaning drop) and parses unstructured speech transcripts.

### ADR-2: Stateless backend + `localStorage` shop-floor state
- **Decision**: Keep FastAPI stateless; store machine lists, readings, maintenance windows, and pending offline checks in browser `localStorage` (`yantra:v1`) with JSON export/import and CSV bulk import.
- **Why**: Zero login friction for non-technical MSME supervisors, instant Vercel serverless cold-start compatibility, offline resilience in factory dead zones, and zero server-side storage of private factory data.

### ADR-3: Framework-free Vanilla JS + Modular CSS
- **Decision**: Author `public/js/` as native ES modules checked via `// @ts-check` and ESLint without bundlers or frontend frameworks.
- **Why**: Keeps total JS+CSS payload under 80 KB uncompressed (`79.75 KB`), loads fast on budget Android phones over 3G/4G shop-floor connections, avoids build-chain rot, and gives direct control over WCAG 2.2 AA semantics, `<dialog>` focus management, and SVG accessibility.
