# Deployment guide — Render

Deploy the existing repository, not a new project. This guide assumes a fresh dedicated
PostgreSQL database, the checked-in dataset and npm lockfiles, and an available Gemini key.
All orders are simulated. Keep the database and API key private.

Official references: [web services](https://render.com/docs/web-services),
[monorepo roots](https://render.com/docs/monorepo-support),
[Postgres connection URLs](https://render.com/docs/postgresql-creating-connecting),
[static site rewrites](https://render.com/docs/redirects-rewrites), and
[free instance limits](https://render.com/docs/free).

## 1. Create and initialize PostgreSQL

In Render create a PostgreSQL 18 database, using the same region for the API and MCP
services. Wait until the database is available. Select a free plan only if it meets
the judging period. The database must be dedicated to this demo.

The local seed needs the sibling dataset directory. Run the following from the
existing Windows clone after installing backend dependencies. This temporarily uses
the **External Database URL** in the current shell only; it does not edit your local
.env file or alter a running local backend. Do not paste a URL into chat or publish it.
Use only the new empty cloud database. If access is restricted, temporarily allow
your own IP in the database access control; do not disable TLS certificate checks.

```powershell
cd D:\TWIGGY-GENIE\backend
$previous = $env:DATABASE_URL
$secure = Read-Host "Paste the NEW Render External Database URL" -AsSecureString
try {
    $env:DATABASE_URL = [System.Net.NetworkCredential]::new("", $secure).Password
    $dbUri = [Uri]$env:DATABASE_URL
    if ($dbUri.Host -notlike "*.render.com" -or $dbUri.Host -eq "localhost") {
        throw "Expected a Render external database hostname. Stop and verify it."
    }
    if ((Read-Host "Confirm this is an EMPTY demo database by typing INIT") -ne "INIT") {
        throw "Initialization cancelled"
    }
    npx prisma db init
    if ($LASTEXITCODE -ne 0) { throw "Initialization failed; do not reset." }
    npm run seed
    if ($LASTEXITCODE -ne 0) { throw "Dataset seed failed." }
} finally {
    if ($null -eq $previous) {
        Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    } else {
        $env:DATABASE_URL = $previous
    }
    Remove-Variable secure, dbUri, previous -ErrorAction SilentlyContinue
}
```

The command is the one documented in the repository's Prisma 8 guide, not a verified
cloud migration run. Stop and inspect errors rather than resetting anything.
The dataset seed expects 120 restaurants and 3,000 dishes. If the URL uses a different
provider hostname, verify it manually; do not blindly remove the safeguard.

## 2. Deploy the commerce API

Render Dashboard → New → Web Service → connect the GitHub repository
`Yash-0120/twiggy-genie`, branch `main`.

| Setting | Value |
| --- | --- |
| Name | twiggy-genie-api-yash (or available unique name) |
| Runtime | Node |
| Root Directory | backend |
| Build Command | npm ci --include=dev && npm run build |
| Start Command | npm start |
| Health Check Path | /api/health |
| Region | same as database |

Environment variables (enter directly in Render, not GitHub):

| Name | Value |
| --- | --- |
| NODE_ENV | production |
| NODE_VERSION | 24.24.0 (compatible Node 24 release; use a supported compatible version if unavailable) |
| DATABASE_URL | Render database **Internal Database URL** |
| JWT_SECRET | New 128-character hex value, generated privately |
| JWT_EXPIRES_IN | 1d |
| BCRYPT_SALT_ROUNDS | 12 |
| CORS_ORIGINS | http://localhost:5173 (temporary; replace with actual static site origin in step 5) |
| GOOGLE_GENERATIVE_AI_API_KEY | Your private Gemini API key |
| GEMINI_MODEL | gemini-3.5-flash-lite |
| GEMINI_FALLBACK_MODEL | gemini-3.5-flash |
| AI_FALLBACK_ENABLED | true |
| AI_MAX_STEPS | 10 |
| AI_MAX_OUTPUT_TOKENS | 2048 |
| MCP_SERVER_URL | http://127.0.0.1:5001/mcp (temporary; replace in step 5) |
| ENABLE_EVAL_ENDPOINT | false initially; see evaluation note below |
| RESTAURANT_AVAILABILITY_MODE | dataset |
| ORDER_SIMULATOR_ENABLED | true |
| ORDER_SIMULATOR_INTERVAL_MS | 2000 |

Generate the JWT secret on your own computer using
`node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"`.
Keep the generated value private. Render supplies PORT (normally 10000).
The API begins listening on that port. Its health route is a liveness check,
not a database or AI readiness check. Copy the actual public API origin after deploy.

## 3. Deploy MCP server

New → Web Service → same repository and branch.

| Setting | Value |
| --- | --- |
| Name | twiggy-genie-mcp-yash (or available unique name) |
| Runtime | Node |
| Root Directory | mcp-server |
| Build Command | npm ci --include=dev && npm run build |
| Start Command | npm start |
| Health Check Path | /health |
| Region | same as API |

| Environment variable | Value |
| --- | --- |
| NODE_ENV | production |
| NODE_VERSION | 24.24.0 |
| MCP_HOST | 0.0.0.0 |
| MCP_PORT | 10000 |
| MCP_SERVER_NAME | twiggy-mcp-server |
| MCP_SERVER_VERSION | 1.0.0 |
| COMMERCE_API_URL | Actual HTTPS API origin followed by /api |
| COMMERCE_API_TIMEOUT_MS | 60000 |
| ALLOWED_ORIGINS | http://localhost:5173 (temporary; add actual static site origin in step 5) |

The MCP URL for judges is the actual MCP public origin followed by `/mcp`.
MCP authenticates against the Commerce API; it does not need the JWT secret or Gemini key.

## 4. Deploy frontend

New → Static Site → same repository and branch.

| Setting | Value |
| --- | --- |
| Name | twiggy-genie-web-yash (or available unique name) |
| Root Directory | frontend |
| Build Command | npm ci --include=dev && npm run build |
| Publish Directory | dist |

| Environment variable | Value |
| --- | --- |
| NODE_VERSION | 24.24.0 |
| VITE_API_BASE_URL | Actual HTTPS API origin followed by /api |
| VITE_APP_NAME | Twiggy Genie |
| VITE_APP_VERSION | 1.0.0 |

In Redirects/Rewrites, add: Source `/*` → Destination `/index.html` → Action **Rewrite**.
This enables direct navigation and refresh on React Router routes.

## 5. Connect the services

Update the API's Render environment:
- `MCP_SERVER_URL`: actual MCP HTTPS origin plus `/mcp`.
- `CORS_ORIGINS`: actual frontend HTTPS origin, no trailing slash or path. Optionally
  comma-separate localhost for local development.

Update MCP's `ALLOWED_ORIGINS` to the actual frontend origin (and optionally
localhost). Save the changes and redeploy the affected services.

## 6. Create the deliberately shared demo login

Use fictional data only. The provided demo credentials are intentionally public,
and anyone who knows them can access that demo account; don't use them elsewhere.
Fresh registrations are preferable for independent judging.

Once API database access works, run on your Windows computer, using the **actual**
API origin (without a trailing slash):

```powershell
$api = (Read-Host "Actual HTTPS API origin").TrimEnd("/") + "/api"
$demo = @{
    name = "Twiggy Demo"
    email = "demo@example.com"
    password = "TwiggyDemo@2026"
    diet = "veg"
    allergens = @("peanut", "shellfish")
    city = "Pune"
    defaultBudget = 500
}
try {
    Invoke-RestMethod "$api/auth/register" -Method Post -ContentType application/json -Body ($demo | ConvertTo-Json) -ErrorAction Stop | Out-Null
} catch {
    if (-not $_.Exception.Response -or [int]$_.Exception.Response.StatusCode -ne 409) { throw }
}
$login = Invoke-RestMethod "$api/auth/login" -Method Post -ContentType application/json -Body (@{ email = $demo.email; password = $demo.password } | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.data.token)" }
$addresses = Invoke-RestMethod "$api/addresses" -Headers $headers
if (@($addresses.data).Count -eq 0) {
    $address = @{
        label = "Demo"
        addressLine = "Fictional demo address, Pune"
        city = "Pune"
        pincode = "411001"
        lat = 18.5204
        lng = 73.8567
        isDefault = $true
    }
    Invoke-RestMethod "$api/addresses" -Method Post -Headers $headers -ContentType application/json -Body ($address | ConvertTo-Json) | Out-Null
}
Write-Host "Demo account login verified."
```

If the address response shape differs, add the fictional address through the frontend.
Do not print the login response token.

## 7. Essential incognito checks

1. Open API /api/health and MCP /health to wake both web services. Verify success.
2. Open frontend public URL in incognito and sign in using the demo login.
3. Explore dishes, add a dish, preview price and address, explicitly approve and
   place the simulated order; verify history and live tracking.
4. In Genie ask for vegetarian meals under INR 300 in Pune. Verify an actual MCP
   tool trace and food cards.
5. Refresh a nested frontend route. Confirm the SPA rewrite works.
6. Confirm the repo is public in incognito. Add verified frontend/API/MCP URLs to
   README and push the documentation change.

If the brief requires the public `POST /api/eval/token` endpoint to issue a fresh
restricted MCP token, enable `ENABLE_EVAL_ENDPOINT=true` in the dedicated judging
environment only. It is disabled by default and returns 403 until enabled. The
endpoint accepts diet, allergens, city and budget. It creates a new user without
a saved address. Enabling it permits anonymous creation of evaluation identities;
keep this a disposable demo with no real customer data and monitor usage. For
a lasting public service, add rate limiting and disable the endpoint after judging.
Check the actual hackathon brief for the required evaluation setting.

Free services may spin down and take time to wake, share compute-hour quotas, and
a free database expires after its plan's limited lifetime. A cold start or external
Gemini quota error can affect a first attempt. Do not claim production readiness
or successful hosting until the above checks pass.
