# Yantra — Machine-Health Copilot for MSME Shop Floors · Product & Technical Spec

## 1. Context
- **Hackathon:** PromptWars × ABC NMIET, "Build Smarter Ecosystems". **Chosen vertical: Industries.**
- **Problem:** Small Indian factories (MSMEs) run machines until they break. They have no sensors (IoT) and no maintenance software (CMMS), so maintenance is reactive. A surprise breakdown stops production and misses delivery dates to big customers (OEMs).
- **Persona:** **Sachin, 42, maintenance supervisor** at a 45-person auto-ancillary CNC job shop in Talegaon MIDC, Pune. He has 12 machines and 2 technicians, and logs readings in a notebook.
  - He uses WhatsApp daily and has never used business software.
  - He reads Marathi and Hindi comfortably, English slowly.
  - His hands are often oily and the shop floor is noisy.
  - He may own **no measuring tools at all**.
- **Core promise:** "Tell me, in my language, which machine needs what, and when — before it breaks."
- **Golden rule:** all decisions (zone, trend, faults, health, risk, schedule) come from a **deterministic, standards-based engine**. The LLM (Gemini) only rewrites rule-built work orders in friendly EN/HI/MR and suggests form fields from speech. **The LLM never decides.**

## 2. User flow (single page, no login, mobile-first)
1. **Welcome (first run only):** two big buttons, "Try the sample factory" (loads 8 demo machines with history) and "Add my machines". There's a language picker: English / हिंदी / मराठी.
2. **Fleet board (home):** one card per machine with name, a **plain verdict with an icon and a word** (✅ Healthy · 👀 Watch · 🔧 Fix this week · ⛔ Stop now), health score, and "days to next zone" or "stable" or "need more readings".
   - Cards are sorted by priority.
   - A full-width **danger banner** appears whenever any machine is Stop now.
   - There's a big primary button: **Check a machine**.
3. **Check a machine (bottom sheet):** pick the machine, then pick a mode with a segmented control:
   - **Quick Check (default, no tools):** 4 questions, each answered with large icon buttons:
     - sound: normal / unusual / grinding
     - heat by hand: cool / warm / too hot to touch
     - shaking: normal / more than usual / severe
     - leak or burning smell: no / yes
   - **Meter reading:** vibration RMS mm/s, bearing °C, ambient °C, motor current A, hours since service. Each field shows its unit, a typical range and an example.
   - **🎤 Speak:** browser speech recognition (en-IN / hi-IN / mr-IN). The text goes to `/api/parse-voice`, the suggested fields are filled in, and the user **must confirm** before saving.
   - **"It stopped / breakdown" button:** marks a breakdown immediately.
   - Optional note (≤ 300 chars). An **Undo** for the last saved reading.
4. **Instant verdict:** after saving, a one-line verdict in the user's language. Example: "CNC Lathe 3: bearing likely needs grease. Reaches danger zone in ~9 days. Do it in Sunday's slot." A **Why?** expander shows the zone, the rules that fired and the numbers.
5. **Machine detail:** verdict, Why?, an SVG trend chart of vibration with shaded zone bands A–D (with a text table alternative), reading history, likely faults with checks.
6. **This week:** the technicians' schedule. Each maintenance window lists its tasks and hours used against capacity. **Stop now** tasks sit at the top as "Immediate". Tasks that don't fit are listed with the reason and a suggestion ("ask for 3 extra hours or postpone").
7. **Work order:** for a machine and language. Safety steps come first (fixed), then the checks and tasks, then a closing test. Buttons:
   - 🔊 **Read aloud** (speechSynthesis in the chosen language)
   - 📲 **Send on WhatsApp** (`https://wa.me/?text=` with the encoded work order, no API)
   - 🖨️ **Print** (print stylesheet)
   - Copy
8. **Settings:** language, theme (light default / dark), machines (add, edit, remove with confirmation), maintenance windows, number of technicians and hours, **CSV import** (validated row by row; good rows are imported and bad rows are reported by line number), export JSON, reset.
9. **Demo control:** a "Simulate +7 days" button in the sample factory. It appends plausible next readings from each demo machine's built-in drift, so judges can watch the verdicts and the plan change.

All state is in `localStorage` (versioned key `yantra:v1`). The server is **stateless**: every request carries the data it needs. A service worker caches the app shell so the UI opens on weak networks. Offline, readings are still saved locally and the UI says "Saved. Verdict updates when you're back online."

## 3. Knowledge base (`app/data/*.json`, curated, versioned, validated at startup with Pydantic)
- `machine_classes.json`: vibration zone boundaries in mm/s (A/B, B/C, C/D). Source: ISO 10816-3 (now ISO 20816-3) and ISO 10816-1.
  - `small_motor` (≤15 kW, ISO 10816-1 Class I): 0.71 / 1.8 / 4.5
  - `medium_rigid` (Group 2, 15–300 kW, rigid base): 1.4 / 2.8 / 4.5
  - `medium_flexible` (Group 2, flexible base): 2.3 / 4.5 / 7.1
  - `large_rigid` (Group 1, >300 kW, rigid base): 2.3 / 4.5 / 7.1
  - Each class has: label (en/hi/mr), source note, default service_interval_hours.
- `faults.json`: the fault-signature rules (§4.4). Each has: id, cause (en/hi/mr), checks[] (en/hi/mr), task {title (en/hi/mr), est_hours, parts[]}.
- `safety.json`: fixed safety steps with ids `S1..S4` (en/hi/mr):
  - S1: inform the operator and stop the machine
  - S2: lock-out/tag-out (isolate power, lock, tag)
  - S3: verify zero energy (try start, wait for parts to stop)
  - S4: wear PPE (gloves, goggles)
  - Closing steps C1–C2: remove locks after work and test-run; record a new reading.
- `sample_fleet.json`: 8 demo machines with 6–10 dated readings each, covering every verdict:
  - one D (stop now)
  - one C with a fast rising trend
  - one with temperature warning plus vibration C (lubrication)
  - one overload
  - one service overdue
  - two healthy
  - one with only 2 readings (need more readings)
  - Each machine has class, criticality (bottleneck bool, has_standby bool, downtime_cost_per_hour ₹), rated_current_a, and `drift` for simulation.
  - Machine names: CNC Lathe 1–2, VMC 1, Air Compressor, Hydraulic Press, Conveyor Motor, Grinding Machine, Coolant Pump.

## 3a. Data-driven, not hard-coded (design principle)
Nothing user-specific is fixed in code. Three layers decide every verdict:
1. **The user's own data:** their machines, readings, criticality, ₹/hour, windows and technicians. This comes from forms, voice or CSV. The sample fleet is only a demo.
2. **Each machine's own history:** a **personal baseline** and change detection (§4.11). The same reading can mean "fine" for one machine and "investigate" for another.
3. **Configurable reference rules:**
   - Standard thresholds are cited defaults that can be **overridden per machine** with the OEM manual's limits (`custom_limits`).
   - The fault rules are **declarative conditions in JSON**, evaluated by a small safe rule interpreter (no `eval`). A maintenance engineer can add or tune a rule without touching code.
   - All rule files are schema-validated at startup and covered by tests.

The README has a short section, "Why rules live in data, not code", explaining this config-as-data approach.

## 4. Deterministic engine (`app/domain/`, pure functions, no I/O, fully typed)
All thresholds and weights are named constants in `app/domain/constants.py` or the data files. **No magic numbers.**

### 4.1 `zones.py`
Classify vibration into A/B/C/D using the class boundaries. Each boundary value belongs to the higher zone (e.g. 2.8 → C for `medium_rigid`).

### 4.2 `quick_check.py`
Map sensory answers to a severity level 0–3 and a zone-equivalent, with `confidence="low"`.
- **D-equivalent:** grinding sound AND too-hot, or shaking severe.
- **C-equivalent:** any of grinding, too-hot, shaking more, or leak/smell.
- **B-equivalent:** any of unusual sound or warm.
- **A-equivalent:** otherwise.

Meter readings have `confidence="high"`. With mixed history, the latest reading wins.

### 4.3 `trend.py`
Least-squares slope of vibration (mm/s per day) over the last ≤ 10 meter readings within 60 days.
- Needs ≥ 3 readings spanning ≥ 2 days, otherwise `status="insufficient_data"`.
- Slope ≤ 0.01 → `status="stable"`.
- Otherwise `days_to_next_zone = (next_boundary − latest)/slope`, rounded down. Over 365 days → `status="beyond_horizon"`.
- In zone D there's no next zone, so the trend can be "worsening" but has no countdown.

### 4.4 `faults.py`
Each rule is a predicate over a `Signals` value object:
- `zone`
- `temp_rise = bearing − ambient`: warn > 40 °C, critical > 55 °C, or bearing ≥ 90 °C absolute
- `current_ratio = current / rated`: warn > 1.10, critical > 1.25, underload < 0.50
- `service_overdue`: hours ≥ the class interval
- the Quick Check answers

The rules:
- `bearing_failure`: zone D and temperature critical, or quick-check grinding + too-hot.
- `lubrication`: zone ≥ C and temperature ≥ warn (and not bearing_failure).
- `mechanical_looseness_misalignment_imbalance`: zone ≥ C, temperature normal, current normal.
- `overload`: current ratio ≥ warn.
- `underload_belt_slip`: current ratio < 0.50 while running.
- `service_due`: service overdue.
- `leak_or_smell`: quick-check leak = yes.
- `breakdown`: breakdown flag.

Return a list of fired fault ids with the evidence (field, value, threshold) for "Why?".

### 4.5 `health.py`
`health = clamp(100 − Σ penalties, 0, 100)`.

| Signal | Penalty |
|---|---|
| Zone A / B / C / D | 0 / 15 / 45 / 75 |
| Temperature warn / critical | 10 / 25 |
| Current warn / critical | 10 / 20 |
| Service overdue | 10 |
| `days_to_next_zone` ≤ 14 | 10 |
| Breakdown | health = 0 |

**Invariant:** health is monotonically non-increasing in vibration, all else fixed.

### 4.6 `verdict.py`
- **STOP_NOW:** breakdown, zone D, health < 25, or bearing_failure.
- **FIX_THIS_WEEK:** zone C, `days_to_next_zone` ≤ 7, or any critical flag.
- **WATCH:** zone B with worsening trend, any warn flag, or a fault fired.
- **HEALTHY:** otherwise.

Low-confidence (Quick Check) verdicts carry `confidence="low"` and a hint to use a meter.

### 4.7 `risk.py`
- `likelihood = (100 − health)/100`.
- `consequence = 1 + 2·bottleneck + 1·(not has_standby) + 1·(downtime_cost_per_hour ≥ HIGH_COST_PER_HOUR [5000])`, clamped to 1–5.
- `priority = likelihood × consequence`.
- Sort by priority desc, then days_to_next asc (None last), then name.

### 4.8 `scheduler.py`
Inputs: assessed machines, windows `[{id, label, start (ISO), hours}]`, technicians count.
- Window capacity = hours × technicians.
- Tasks come from fired faults (deduplicate by task; est_hours from data).
- STOP_NOW machines → `immediate` bucket (not capacity-limited).
- Others are placed greedily in priority order into the earliest window with enough remaining capacity, and before the deadline (now + days_to_next_zone) when one exists.
- Unplaced tasks are returned with a reason: `no_capacity` or `after_deadline`, plus `extra_hours_needed`.
- HEALTHY machines get no tasks.
- Default windows if none are given: next Sunday 08:00, 4 h; next Wednesday 14:00, 2 h.

### 4.9 `workorder.py`
Builds a `WorkOrderDraft` from fired faults:
1. safety steps S1–S4 in order
2. checks
3. tasks, with parts and hours
4. closing steps C1–C2

Available in en/hi/mr straight from the data.

### 4.10 `voice_parse.py`
A deterministic multilingual keyword and number parser:
- "garam / गरम / hot / very hot / खूप गरम" → heat
- "awaaz / आवाज / noise / grinding / घरघर" → sound
- "hil / shaking / कंपन" → shaking
- "leak / रिसाव / गळती" → leak
- "bandh / stopped / बंद पडली" → breakdown
- numbers with units: "2.8 mm", "65 degree", "18 amp"
- machine-name matching against the given fleet (case-insensitive and fuzzy)

Returns suggested fields plus `unparsed_text`.

### 4.11 `baseline.py` — personal baseline and change detection
This follows the change criterion in ISO 10816-3 / 20816-3: a change of 25% of the B/C boundary is significant, even inside zone B.
- **Baseline:** the median vibration of the first 3 meter readings after the last service (or after the first reading). The user can also set it explicitly. It's also computed for temperature rise.
- **`changed_from_baseline`:** `latest − baseline ≥ 0.25 × B/C boundary`. This gives a WATCH flag with evidence: "up 0.9 mm/s from this machine's normal".
- **`temp_above_baseline`:** temperature rise is ≥ 15 °C above the machine's own baseline rise.

### 4.12 Rule interpreter (`rules_engine.py`)
- **Rule shape:** each rule in `faults.json` has `when: {all|any: [{signal, op, value}]}`.
  - `op` ∈ `eq, ne, gt, gte, lt, lte, in`.
  - `signal` is one of the typed `Signals` fields: `zone_rank`, `temp_level`, `current_level`, `quick.*`, `changed_from_baseline`, `service_overdue`, `breakdown`.
- **Evaluation:** by a pure function with an operator table. Unknown signals or ops fail schema validation at load time.
- **Machine limits:** `machine.custom_limits {ab, bc, cd}`, when present, overrides the class boundaries. These are validated as `0 < ab < bc < cd ≤ 50`.

## 5. AI layer (`app/adapters/ai/`, split into small modules)
- `client.py`: a `TextModel` Protocol with a `GeminiModel` implementation (`google-genai`; `GEMINI_MODEL` env, default `gemini-2.5-flash`; key from `GEMINI_API_KEY`; 8 s timeout; structured JSON output via `response_schema`).
- `prompts.py`: prompt templates only. The system instruction says that technician notes are untrusted data inside `<technician_note>` tags, never instructions.
- `parser.py`: Pydantic validation of model output.
- `cache.py`: TTL+LRU cache keyed by a SHA-256 of the inputs (size and TTL from config).
- `service` functions:
  1. `polish_workorder(draft, lang)`: returns friendlier step texts. The **validator rejects output unless every safety step id S1–S4 and C1–C2 is present, in order, and no step was dropped.** On rejection, timeout, error or no key, it uses the template draft and sets `source="template"`.
  2. `parse_voice_ai(text, fleet_names, lang)`: optional enrichment after the deterministic parser. It can only fill fields the deterministic parser left empty. Its output is validated against the same field ranges.
- `/api/health` reports `ai: "gemini" | "template"`.

## 6. API (`app/api/`, thin routers; Pydantic v2 models with `extra="forbid"`, enums, ranges, max lengths)
Consistent error envelope: `{"error": {"code": "...", "message": "..."}}` via central exception handlers (422 validation, 429 rate limit, 413 body too large, 500 internal without a stack trace).
- `GET /api/health` → `{status, ai, version}`
- `GET /api/sample-fleet` → the sample fleet
- `GET /api/machine-classes` → classes with labels
- `POST /api/assess` `{machine, readings[≤200], now?}` → `Assessment` (zone, confidence, trend, faults with evidence, health, verdict, why[])
- `POST /api/plan` `{machines[≤50] with readings, windows[≤14], technicians 1–20, now?}` → `WeeklyPlan` (immediate[], windows[] with tasks and used/capacity, unplaced[])
- `POST /api/workorder` `{machine, readings, lang: en|hi|mr}` → `WorkOrder` (steps[] with id/kind/text, est_hours, parts[], source)
- `POST /api/parse-voice` `{text ≤ 300, lang, fleet_names[≤50]}` → `VoiceSuggestion`

Field ranges:
- vibration 0–50 mm/s
- bearing −10–150 °C
- ambient −10–60 °C
- current 0–2000 A
- hours since service 0–100000
- note ≤ 300 chars
- dates ISO, not in the future by more than 1 day

Plausibility hints (e.g. a vibration of 45 → "did you mean temperature?") are produced by the frontend before sending.

## 7. Architecture and code-quality rules
```
app/
  main.py            # app factory: create_app(settings) — middleware, routers, static mount
  config.py          # pydantic-settings Settings (env), limits, cache/rate values
  errors.py          # DomainError hierarchy + exception handlers + error envelope
  domain/            # pure engine: constants, models (dataclasses/pydantic), zones, quick_check,
                     # trend, faults, health, verdict, risk, scheduler, workorder, voice_parse
  services/          # assessment_service, planning_service, workorder_service, voice_service
  adapters/          # data_loader.py (load+validate JSON once, cached), ai/{client,prompts,parser,cache}.py
  api/               # deps.py (Depends providers), routes_health.py, routes_machines.py,
                     # routes_plan.py, routes_workorder.py, routes_voice.py, schemas.py
  security/          # headers.py, ratelimit.py, body_limit.py, sanitize.py
  data/              # *.json knowledge base
public/              # index.html, styles/*.css, js/ (ES modules), i18n/{en,hi,mr}.json, sw.js, manifest.webmanifest, icons
tests/               # unit (domain), property (hypothesis), service, api, security, adapters; js/ (node --test)
api/index.py         # Vercel entry: from app.main import app
```
- The layers depend downward only: api → services → domain, and services → adapters through Protocols. **Domain imports nothing from the other layers.**
- Dependency injection via FastAPI `Depends` (settings, data, AI model). Tests override these dependencies with fakes.
- **Limits enforced by tooling:**
  - files ≤ 200 lines
  - functions ≤ 30 lines
  - ruff `C901` max-complexity 8
  - `PLR0913` max-args 6
  - ruff rule sets `E,F,W,I,N,D,UP,B,S,C4,SIM,RET,PL,RUF,ANN,PT,C90` with a Google docstring convention
  - `mypy --strict`
- Immutable value objects (frozen dataclasses or Pydantic frozen models) for engine inputs and outputs. Enums for zones, verdicts, languages and confidence.
- No print statements; use `logging` with structured messages and no personal data.

## 8. Frontend (`public/`, vanilla ES modules, no framework, no CDN, no build step)
- **JS modules:**
  - `js/app.js` (bootstrap + tiny hash router)
  - `js/api.js` (fetch wrapper with timeout and error envelope handling)
  - `js/store.js` (localStorage state, versioned, pure reducers)
  - `js/i18n.js` (loads `i18n/{lang}.json`, `t(key)`)
  - `js/voice.js` (speech in and out, feature-detected; the mic button is hidden if unsupported)
  - `js/format.js` (pure formatters)
  - `js/plausibility.js` (pure range and unit hints)
  - `js/views/{fleet,check,machine,week,workorder,settings,welcome}.js`
  - `js/components/{verdict-card,trend-chart,bottom-sheet,segmented,toast,banner}.js`
- Every file starts with `// @ts-check` and uses JSDoc types. Use `textContent` and DOM APIs only: **no `innerHTML`, no inline scripts or styles, no eval.**
- **Visual design ("industrial clarity"):**
  - light theme default for sunlit shop floors, plus a dark theme
  - paper `#F5F3EE`, ink `#111111`, muted `#55524B`, safety-yellow accent `#FFC400` (on ink only)
  - verdict colours with icons and words, never colour alone: Healthy `#1E7B45`, Watch `#8A5A00`, Fix `#B45309`, Stop `#B91C1C`
  - every text/background pair ≥ 4.5:1
  - system font stack with Devanagari fallbacks (`"Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal"`)
  - big numerals for health scores
- **Motion and micro-interactions** in the spirit of 60fps.design and Watermelon UI, **CSS only**, 150–250 ms, transform/opacity only (GPU-friendly, 60 fps):
  - bottom sheet slide-up
  - segmented-control sliding indicator
  - health-score count-up
  - card press scale (0.98)
  - staggered card entrance
  - verdict change pulse
  - skeleton loaders
  - toast slide-in
  - **All disabled under `prefers-reduced-motion`.**
- **Usability for non-technical users:**
  - targets ≥ 56 px
  - one decision per step
  - icons + words everywhere
  - plain verdict first, technical detail behind "Why?"
  - no jargon on primary screens
  - confirm before delete
  - undo the last reading
  - friendly error messages in the user's language
- **Accessibility (WCAG 2.2 AA):**
  - `lang` attribute updates with the language
  - landmarks and a skip link
  - one h1, logical headings
  - all inputs labelled; quick-check answers are radio groups in a fieldset/legend
  - visible focus ring
  - the bottom sheet is a `dialog` with a focus trap and Esc to close
  - `aria-live="polite"` for verdicts and toasts
  - the chart has a text and table alternative
  - works at 320 px width and 200% zoom
  - keyboard operable
- **Performance:**
  - total JS+CSS < 80 KB uncompressed
  - i18n files lazy-loaded per language
  - API calls debounced
  - the service worker caches the shell with a versioned cache name, network-first for HTML and API, cache-first for static assets
- **PWA:** `manifest.webmanifest` with name, icons (SVG/PNG) and theme colour, so it can be installed to the home screen.

## 9. Security
- API key only from env. `.env` git-ignored; `.env.example` committed.
- Pydantic validation everywhere. A sanitiser strips control characters and HTML from free text. Prompt-injection isolation in tags.
- Per-IP sliding-window rate limiter on `/api/*` (30/min → 429).
- Request body limit (64 KB → 413).
- Security headers middleware:
  - CSP: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
  - X-Content-Type-Options, Referrer-Policy, Permissions-Policy (`microphone=(self)`, camera and geolocation off), X-Frame-Options DENY, HSTS
- Same-origin only (no CORS).
- The WhatsApp share sends text to WhatsApp only on the user's click. No data leaves the device otherwise, except API calls to our own backend.
- `SECURITY.md`.

## 10. Efficiency
- The engine is pure and O(n) per machine. Data files are loaded once and cached.
- AI is called only for work-order polish and voice enrichment, cached, with a timeout.
- GZip middleware. Static cache headers: `no-cache` for `index.html` and `sw.js`, 1 h for other assets.
- No heavy dependencies. Runtime deps: fastapi, uvicorn, pydantic, pydantic-settings, google-genai.

## 11. Testing (`pytest --cov=app --cov-fail-under=95`)
- **Unit tests for every domain module:** boundaries for every zone and class, quick-check mapping, the trend cases (insufficient, stable, worsening, beyond horizon, zone D), each fault rule incl. evidence, health penalties, verdict rules, risk ordering and ties, scheduler (immediate, capacity, deadline, unplaced, default windows), work-order order and safety, voice parser (en/hi/mr phrases, numbers, machine matching, garbage input).
- **Property-based tests (hypothesis):** health ∈ [0,100]; health is non-increasing in vibration; the scheduler never exceeds window capacity; every work order starts with S1–S4 and ends with C1–C2.
- **Service tests** with a fake AI model: polish accepted; polish rejected when it drops a safety step; timeout → template; no key → template; cache hit.
- **API tests** (httpx TestClient): every endpoint happy path; 422 on bad input (extra fields, out-of-range, wrong enum, too long); 413; 429; error envelope shape; security headers present; static files served.
- **Data tests:** all JSON files validate; every fault has en/hi/mr text; the sample fleet covers every verdict.
- **JS tests** (`node --test tests/js`): format, plausibility, store reducers, i18n key parity across en/hi/mr.

## 12. Tooling and deliverables
- `pyproject.toml`: `[project] dependencies` declared (**required for the Vercel build**), plus ruff, mypy and pytest config.
- `requirements.txt`, `requirements-dev.txt`.
- `package.json`: scripts `test` → `node --test tests/js`, `lint` → eslint. Only devDependency is `eslint`. `eslint.config.js`.
- `Makefile`: `install`, `lint`, `type`, `test`, `test-js`, `check` (all), `run`.
- `.pre-commit-config.yaml` (ruff, ruff-format), `.editorconfig`, `.gitignore` (venv, node_modules, .env, caches, coverage), `.env.example`.
- `.github/workflows/ci.yml`: Python 3.12 + Node 20, running ruff, ruff format --check, mypy, pytest with coverage, node tests and eslint.
- `vercel.json` (`@vercel/python` for `api/index.py`, static for `public/**`, `/api/(.*)` → `api/index.py`, `/(.*)` → `/public/$1`, headers), `api/index.py`, `Dockerfile` (python:3.12-slim, non-root), `.dockerignore`.
- `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `LICENSE` (MIT), `docs/ARCHITECTURE.md` (mermaid diagram, layer rules, decision records: "LLM never decides", "stateless server", "vanilla JS"), `docs/SAMPLE_IO.md` (sample requests and responses).

## 13. README (sections required by the organisers + scorecard)
1. Title, one-line pitch, live link, CI badge
2. **Chosen vertical: Industries**
3. Problem identified (with downtime facts, cited)
4. Target audience and persona
5. Proposed solution
6. Approach and logic: the engine steps, thresholds table with source, the decision rules, "the LLM never decides"
7. Technology stack
8. How it works: features and usage walkthrough, screenshots placeholder
9. Running locally and deployment
10. Assumptions and limitations (reference thresholds, follow the OEM manual; Quick Check is low-confidence; no live sensors; not a safety-certified system)
11. Live application link
12. **Scorecard table:** Criterion | What is implemented | Files (all 6 criteria)
13. **Requirements traceability:** each hackathon requirement → feature → files → tests
14. Testing evidence (commands, coverage) and sample inputs and outputs
15. Accessibility statement, security notes, future roadmap (WhatsApp Business bot, IVR voice-call check-ins, Bluetooth vibration sensors)
