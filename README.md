# Twiggy Genie

**An AI-powered food ordering assistant with personalized discovery, MCP tool integration and explicit user approval.**

Twiggy Genie turns natural-language requests into restaurant discovery, dietary-aware recommendations, cart management and simulated food orders. Instead of allowing an AI model to place orders autonomously, it separates AI assistance from trusted user authorization.

> Hackathon prototype: orders, payments and delivery progress are simulated. The restaurant and dish information comes from the supplied dataset, not a live restaurant network. Allergen filtering relies on dataset labels and is not a guarantee against real-world cross-contact.

## Feature status

Implemented: individual AI-assisted ordering, discovery, cart, checkout, approvals, simulated delivery and tracking. Deferred: smart group ordering and voice ordering. No real payments or fulfillment.

## Features

- Conversational AI powered by Gemini, with multi-turn memory, streaming text and visible MCP tool activity.
- Personalized restaurant and dish discovery using city, cuisine, diet, allergen, price, rating, spice, distance and estimated delivery time filters.
- Recommendation ranking, budget awareness and structured food cards with direct cart actions.
- User authentication, dietary profiles and saved delivery addresses.
- Cart quantity management, pricing breakdown, single-restaurant restrictions and cart versioning.
- Order preview, explicit customer approval, additional approval above ₹2,000 and protected placement.
- Order history, status timeline, live delivery updates via Server-Sent Events (SSE), and eligible-order cancellation.
- Model fallback and guarded tool execution.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for the data model, service boundaries and design trade-offs.

```mermaid
flowchart TD
    U[Customer] --> F[React frontend]
    F --> B[Express commerce API]
    B --> D[(PostgreSQL)]
    B --> A[Genie agent]
    A <--> G[Gemini]
    A <--> M[MCP server]
    M -->|Scoped token and validated requests| B
    B --> S[Order lifecycle simulator]
    S --> D
    B -->|SSE chat and tracking| F
    F -->|Explicit approval and placement| B
```

The agent connects to eight MCP tools through a stateless Streamable HTTP server. The backend owns all business logic and authorization checks. The frontend renders structured food results, secure order previews and live tracking.

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Zustand, React Router |
| Commerce API | Node.js, Express, TypeScript, Zod |
| Database | PostgreSQL, pg, Prisma migration/contract tooling |
| AI | Gemini, Vercel AI SDK |
| Agent integration | Model Context Protocol SDK, Streamable HTTP |
| Authentication | JWT, bcrypt |
| Realtime | Server-Sent Events |
| Dataset | 120 restaurants, 3,000 dishes |

## MCP tools

| Tool | Purpose |
| --- | --- |
| `search_restaurants` | Personalized restaurant and dish search |
| `get_menu` | Retrieve a personalized restaurant menu |
| `add_to_cart` | Add, update, remove or clear cart items through validated operations |
| `view_cart` | Inspect cart contents, pricing and safety checks |
| `preview_order` | Generate a secure order preview |
| `place_order` | Place a previously approved order |
| `track_order` | Retrieve order status and delivery information |
| `cancel_order` | Cancel an eligible order |

The Genie agent does not directly expose placement or cancellation to the language model. These require trusted application actions. The MCP server exposes the protocol tools, and backend authorization remains authoritative.

## Security and responsible AI

- User and restricted MCP JWT scopes; private resources are checked for ownership.
- Server-side diet, allergen and restaurant availability checks at cart and checkout boundaries.
- Validated tool names and arguments, sequential execution, tool-call limits and sanitization of untrusted external data.
- Explicit user approval through the application; the model cannot manufacture trusted approval.
- Expiring, single-use confirmation IDs bound to the cart version, approved price and order snapshot.
- Additional approval for orders exceeding ₹2,000.
- Transactional protection against duplicate placement, stale cart snapshots and confirmation replay.
- No automatic mutation retries after uncertain failures.
- Fallback model use is restricted after a mutation or streamed output has occurred.
- User-scoped order tracking and cancellation, with terminal status protection.

## Repository structure

```text
TWIGGY-GENIE/
├── backend/                  # Commerce API, Genie agent, database and tests
│   ├── src/
│   ├── migrations/
│   ├── tests/
│   └── .env.example
├── mcp-server/               # MCP transport, tool definitions and commerce client
│   ├── src/
│   ├── tests/
│   └── .env.example
├── frontend/                 # React customer application
│   ├── src/
│   └── .env.example
├── dataset/twiggy_genie_v1/   # Supplied sample restaurants, dishes and intents
└── docs/
    └── DEMO.md
```

## Local setup

### Prerequisites

- Node.js and npm (use a recent version compatible with the checked-in lockfiles)
- PostgreSQL server and an empty local database for a fresh installation
- A Google Gemini API key with access to the configured model
- Git and three terminal windows

Commands below use PowerShell on Windows. Run them from the repository root unless stated otherwise.

### 1. Install dependencies

```powershell
foreach ($folder in @("backend", "mcp-server", "frontend")) {
    Push-Location $folder
    npm ci
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Installation failed: $folder" }
    Pop-Location
}
```

### 2. Configure local environment

Create local environment files only if they do not already exist:

```powershell
foreach ($folder in @("backend", "mcp-server", "frontend")) {
    if (-not (Test-Path "$folder/.env")) {
        Copy-Item "$folder/.env.example" "$folder/.env"
    }
}
```

Edit `backend/.env` locally:

- Set `DATABASE_URL` to your PostgreSQL connection string.
- Set `JWT_SECRET` to a secure 128-character hexadecimal string. Generate one using `node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"` and paste it into your private local file.
- Set `GOOGLE_GENERATIVE_AI_API_KEY` to your own key.
- Set `GEMINI_MODEL` and the optional fallback model to models available to your account.
- Ensure `MCP_SERVER_URL=http://127.0.0.1:5001/mcp`.

Keep the evaluation endpoint disabled by default. Never publish a real `.env`, JWT, API key or database credential.

In `mcp-server/.env`, use host `127.0.0.1`, port `5001` and `COMMERCE_API_URL=http://localhost:5000/api`. In `frontend/.env`, use `VITE_API_BASE_URL=http://localhost:5000/api`. Only public application configuration belongs in Vite environment variables.

### 3. Initialize the database

From `backend/`, use the checked-in Prisma configuration and migration history in `migrations/`. Consult `prisma-8.md` and `prisma.config.ts` for the repository's migration workflow. The checked-in Prisma 8 guide documents `npx prisma db init` to initialize tables in a fresh database. Use it only on a confirmed empty database; the deployment initialization has not yet been verified on Render. Do not reset an existing database.

After the tables exist:

```powershell
cd backend
npx prisma db init
# Stop if initialization fails.
npm run seed
cd ..
```

The seed script expects the `dataset/twiggy_genie_v1/` directory and validates the 120 restaurant and 3,000 dish records.

### 4. Start all three services

In three separate terminals opened at the repository root:

**Terminal 1 — Commerce API**

```powershell
cd backend
npm run dev
```

**Terminal 2 — MCP server**

```powershell
cd mcp-server
npm run dev
```

**Terminal 3 — Frontend**

```powershell
cd frontend
npm run dev
```

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Commerce API health | http://localhost:5000/api/health |
| MCP health | http://127.0.0.1:5001/health |
| MCP endpoint | http://127.0.0.1:5001/mcp |

Register a new test user and configure a diet, allergens, budget and a delivery address in a supported dataset city. Use fictitious details for demonstration. An existing developer test account is not required and is not seeded by these instructions.

### 5. Production build and checks

```powershell
foreach ($folder in @("backend", "mcp-server", "frontend")) {
    Push-Location $folder
    npm run build
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Build failed: $folder" }
    Pop-Location
}
```

The backend and MCP server also support `npm start` after building. The frontend supports `npm run preview` for local build preview. For cloud deployment, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Test login

A fresh installation does not automatically contain a demo account.

For the public hackathon demo, create the following intentionally shared account using registration (fictional details only), then add a sample delivery address. These credentials are reserved for simulated judging, not a real account.

| Field | Value |
| --- | --- |
| Email | demo@example.com |
| Password | TwiggyDemo@2026 |
| City | Pune |
| Diet | Vegetarian (`veg`) |
| Allergens | peanut, shellfish |
| Budget | ₹500 |

The deployment guide includes commands to create and verify this account. Until that step succeeds, this login is not active on a new deployment. Judges can also register a fresh account for isolated cart and order history.

## AI usage log

| Stage | AI use |
| --- | --- |
| Design and implementation | ChatGPT-assisted planning, TypeScript/React/Express code generation, review and debugging. |
| Tests and documentation | ChatGPT assisted with PowerShell functional scripts, deterministic safety tests, setup documentation and troubleshooting; developer executed the reported checks. |
| Runtime | Gemini via the AI SDK; the primary model is configured as `gemini-3.5-flash-lite` with optional `gemini-3.5-flash` fallback. |
| Reliability | The developer switched the primary model after provider errors, verified real MCP tool calls and reran the functional suite. |

No AI-generated approval substitutes for a customer's explicit checkout approval. Model and tool results remain subject to backend validation.

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Public frontend/API/MCP URLs are pending deployment and must be added to this README once verified. Local test results are not evidence of a successful public deployment.

## Try it

- “Find spicy vegetarian dishes under ₹300 in Pune. Respect my dietary preferences and allergens.”
- “Show me restaurants with the fastest delivery.”
- “Add two of the selected dish to my cart.”
- “Show me my cart and create an order preview.”
- Review the preview, then explicitly approve and place the simulated order using the UI.
- Open My orders to see live tracking and cancellation eligibility.

The demo delivery simulator completes the normal lifecycle in approximately 80 seconds. Actual estimated delivery times are displayed separately.

## Validation

Development checks reported during implementation:

| Test suite | Result |
| --- | --- |
| Order approval, placement, expiry and concurrency | 17/17 passed |
| Order tracking, SSE, cancellation and isolation | 18/18 passed |
| Genie functional regression | 18/18 passed |
| AI safety and fallback tests | 28/28 passed |
| Final AI security integration checks | 7/7 passed |
| MCP functional suite | 19/20 initially; the failed test's unsafe-dish request was manually verified to be correctly rejected |
| Backend and MCP builds | Passed |
| Frontend production build | Passed |
| Frontend history, live tracking and cancellation | Developer-reported pass |

For deterministic AI safety checks:

```powershell
cd backend
npm run test:safety
```

PowerShell integration suites are also present in the backend and MCP test directories; review their setup before running. They may create simulated orders or modify test carts and require running services, a test database and valid model access.

## Scope and limitations

This submission implements individual ordering, not real payment processing or real restaurant fulfillment. Group ordering and voice ordering were deferred to prioritize a reliable core workflow. The project runs locally, requires a configured database and Gemini access, and uses the supplied dataset's stated allergens and availability. Delivery ETA and ranking are estimates; they are not live logistics information. Fresh-clone migration setup should be verified before external deployment.

## Author

Yash Jagdish Varpe — Computer Engineering student, Dr. D. Y. Patil Institute of Technology, Pune.

See [the demo guide](docs/DEMO.md) for a suggested walkthrough.
