# PM Connector Backend — Setup

A small Express server that authenticates with project management tools and returns normalized project data to your frontend, replacing the simulated connections in the prototype.

## Run it

```bash
npm init -y
npm install express cors dotenv node-fetch@2
cp .env.example .env     # then fill in real values
node server.js           # → http://localhost:4000
```

Test it's alive:

```bash
curl http://localhost:4000/health
curl http://localhost:4000/api/jira/projects
```

## What's implemented

| Connector | Auth | Status |
|-----------|------|--------|
| Jira | Email + API token (Basic) | ✅ Full — projects + progress from issues |
| Notion | Integration token | ✅ Full — queries a projects database |
| Asana | Personal access token | ✅ Basic — lists projects |
| Trello | API key + token | ✅ Full — boards as projects, progress from Done lists |
| Linear | API key (GraphQL) | ✅ Full — projects with native progress |
| Monday.com | API v2 token (GraphQL) | ✅ Full — boards as projects |
| ClickUp | Personal token | ✅ Full — spaces as projects |
| Smartsheet | Access token | ✅ Full — sheets as projects, % Complete column |
| Wrike | Permanent token | ✅ Full — project folders |
| Airtable | Personal access token | ✅ Full — one configured base/table |
| GitHub | PAT | ✅ Full — repo issues as one project |
| GitLab | PAT | ✅ Full — projects + issue statistics |
| Basecamp | OAuth token | ✅ Basic — lists projects |
| MS Project / Planner / Teams / To Do | Microsoft Entra OAuth | 🟡 OAuth flow wired (`/auth/:service`) |
| Google Tasks / Sheets | Google OAuth | 🟡 OAuth flow wired |

Every token connector returns the same normalized shape, so the frontend imports them identically. The two OAuth groups use the redirect flow (`/auth/:service`) rather than a token endpoint.

## OAuth token refresh

Microsoft and Google access tokens expire (typically in ~1 hour). The server handles this automatically:

- **At sign-in** (`/auth/:service/callback`), it stores the `access_token`, `refresh_token`, and an absolute expiry time. The auth redirect requests `access_type=offline` and `prompt=consent` so Google actually returns a refresh token.
- **Before each API call**, `getAccessToken(service)` checks expiry and silently calls `refreshTokens()` if the token is within 60 seconds of expiring.
- **On a 401 mid-request**, `oauthFetch()` forces one refresh and retries the call once.
- Providers sometimes omit a new `refresh_token` on refresh; `saveTokens()` keeps the previous one so the chain doesn't break.

Check token state any time (debug only):

```bash
curl http://localhost:4000/auth/google/status
# { "connected": true, "hasRefreshToken": true, "expiresInSec": 3214 }
```

Working OAuth endpoints that use this: `/api/gtasks/projects` (Google Tasks) and `/api/msplanner/projects` (Microsoft Planner). Copy `oauthFetch(service, url)` for any other Graph/Google call.

> In production, replace the in-memory `tokenStore` with a database keyed per user, and encrypt refresh tokens at rest.

## .env.example

```env
# Server
PORT=4000
FRONTEND_ORIGIN=http://localhost:3000
BASE_URL=http://localhost:4000

# --- Jira (token-based, easiest to test) ---
JIRA_DOMAIN=your-team.atlassian.net
JIRA_EMAIL=you@company.com
JIRA_TOKEN=your_atlassian_api_token

# --- Notion ---
NOTION_TOKEN=secret_xxx
NOTION_DB=your_32_char_database_id

# --- Asana ---
ASANA_TOKEN=1/your_personal_access_token
ASANA_WORKSPACE=

# --- Trello ---
TRELLO_KEY=your_trello_api_key
TRELLO_TOKEN=your_trello_token

# --- Linear ---
LINEAR_KEY=lin_api_xxx

# --- Monday.com ---
MONDAY_TOKEN=your_monday_v2_token

# --- ClickUp ---
CLICKUP_TOKEN=pk_xxx

# --- Smartsheet ---
SMARTSHEET_TOKEN=your_smartsheet_token

# --- Wrike ---
WRIKE_TOKEN=your_wrike_permanent_token

# --- Airtable ---
AIRTABLE_TOKEN=pat_xxx
AIRTABLE_BASE=app_xxx
AIRTABLE_TABLE=Projects

# --- GitHub ---
GITHUB_TOKEN=ghp_xxx
GITHUB_REPO=owner/repo

# --- GitLab ---
GITLAB_TOKEN=glpat-xxx
GITLAB_PROJECT=

# --- Basecamp (token from OAuth flow) ---
BASECAMP_TOKEN=
BASECAMP_ACCOUNT=your_account_id

# --- Microsoft (Project/Planner/Teams/To Do) ---
MS_TENANT_ID=
MS_CLIENT_ID=
MS_CLIENT_SECRET=

# --- Google (Tasks/Sheets) ---
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

> **Security:** `.env` holds secrets — add it to `.gitignore` and never commit it. The frontend never sees these; it only calls your backend endpoints.

## Connecting the frontend

In the artifact's Integrations panel, the "Connect" button currently just flips local state. To make it real, point it at this backend. For token connectors:

```js
// Replace the simulated submit() with:
const submit = async () => {
  setConnecting(true);
  try {
    const r = await fetch(`http://localhost:4000/api/${modal.id}/projects`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    // data.projects is the normalized list — import them:
    importProjects(data.projects);
    setConns((c) => ({ ...c, [modal.id]: { since: new Date().toLocaleDateString() } }));
  } catch (e) {
    alert(`Connection failed: ${e.message}`);
  }
  setConnecting(false);
};
```

For OAuth connectors (Microsoft/Google), the button instead opens the auth flow:

```js
window.location.href = `http://localhost:4000/auth/${modal.id}`;
// user logs in → backend stores tokens → redirects back with ?connected=
```

## Adding a new token-based connector

Copy the Notion block in `server.js`, change the URL, headers, and the field mapping in `.map()`. Every connector must return the same shape:

```js
{ id, name, status, progress, source }
```

That uniformity is what lets the frontend display all sources identically.

## Next steps to production

- Swap the in-memory `tokenStore` for a real database (Postgres, Redis) with per-user sessions.
- Add token refresh for OAuth services (`offline_access` scope already requested for Microsoft).
- Add rate-limit handling and caching so you don't hammer upstream APIs.
- Deploy behind HTTPS (Render, Railway, Fly.io, or a cloud function).
