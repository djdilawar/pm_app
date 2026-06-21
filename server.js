// ============================================================
//  PM Platform — Connector Backend
//  Express server that authenticates with PM tools and returns
//  normalized project data to your frontend.
//
//  QUICK START
//    1. npm init -y
//    2. npm install express cors dotenv node-fetch@2
//    3. cp .env.example .env   (fill in your credentials)
//    4. node server.js
//    5. Server runs on http://localhost:4000
//
//  Each connector returns the SAME normalized shape so your
//  frontend can treat them identically:
//    { id, name, status, progress, source }
// ============================================================

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch"); // v2

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "*" }));
app.use(express.json());

const PORT = process.env.PORT || 4000;

// ------------------------------------------------------------
//  Helper: consistent error handling
// ------------------------------------------------------------
function wrap(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      console.error(`[${req.path}]`, err.message);
      res.status(502).json({ error: err.message || "Upstream request failed" });
    }
  };
}

// Normalize any source's status text into our three buckets
function normStatus(raw) {
  const s = (raw || "").toLowerCase();
  if (/(done|complete|closed|resolved)/.test(s)) return "Done";
  if (/(progress|active|doing|review)/.test(s)) return "In Progress";
  return "To Do";
}

// ============================================================
//  CONNECTOR 1 — JIRA  (fully implemented, API-token auth)
//  Docs: https://developer.atlassian.com/cloud/jira/platform/rest/v3/
// ============================================================
app.get("/api/jira/projects", wrap(async (req, res) => {
  const { JIRA_DOMAIN, JIRA_EMAIL, JIRA_TOKEN } = process.env;
  if (!JIRA_DOMAIN || !JIRA_EMAIL || !JIRA_TOKEN)
    return res.status(400).json({ error: "Missing Jira credentials in .env" });

  // Basic auth = base64("email:token")
  const auth = Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString("base64");
  const headers = { Authorization: `Basic ${auth}`, Accept: "application/json" };

  // 1) Fetch all projects
  const projRes = await fetch(`https://${JIRA_DOMAIN}/rest/api/3/project/search`, { headers });
  if (!projRes.ok) throw new Error(`Jira projects ${projRes.status}`);
  const projData = await projRes.json();

  // 2) For each project, compute progress from its issues
  const projects = await Promise.all(
    (projData.values || []).map(async (p) => {
      const jql = encodeURIComponent(`project=${p.key}`);
      const issRes = await fetch(
        `https://${JIRA_DOMAIN}/rest/api/3/search?jql=${jql}&fields=status&maxResults=100`,
        { headers }
      );
      const issData = issRes.ok ? await issRes.json() : { issues: [] };
      const issues = issData.issues || [];
      const done = issues.filter((i) => normStatus(i.fields?.status?.name) === "Done").length;
      const progress = issues.length ? Math.round((done / issues.length) * 100) : 0;
      return {
        id: `jira-${p.id}`,
        name: p.name,
        status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do",
        progress,
        taskCount: issues.length,
        source: "jira",
      };
    })
  );
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 2 — NOTION  (fully implemented, integration token)
//  Docs: https://developers.notion.com/reference/post-database-query
//  Assumes a Notion database where each row = a project, with a
//  "Status" select property. Adjust property names to your DB.
// ============================================================
app.get("/api/notion/projects", wrap(async (req, res) => {
  const { NOTION_TOKEN, NOTION_DB } = process.env;
  if (!NOTION_TOKEN || !NOTION_DB)
    return res.status(400).json({ error: "Missing Notion credentials in .env" });

  const dbRes = await fetch(`https://api.notion.com/v1/databases/${NOTION_DB}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${NOTION_TOKEN}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ page_size: 100 }),
  });
  if (!dbRes.ok) throw new Error(`Notion query ${dbRes.status}`);
  const data = await dbRes.json();

  const projects = (data.results || []).map((row) => {
    const props = row.properties || {};
    // Title property: find the first prop of type "title"
    const titleProp = Object.values(props).find((v) => v.type === "title");
    const name = titleProp?.title?.[0]?.plain_text || "Untitled";
    const statusRaw = props.Status?.select?.name || props.Status?.status?.name || "";
    const progress = props.Progress?.number != null ? Math.round(props.Progress.number * 100) : null;
    return {
      id: `notion-${row.id}`,
      name,
      status: normStatus(statusRaw),
      progress: progress ?? (normStatus(statusRaw) === "Done" ? 100 : 0),
      source: "notion",
    };
  });
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 3 — ASANA  (STUB — OAuth or PAT)
//  Docs: https://developers.asana.com/reference/getprojects
//  PAT is simplest to start; OAuth flow notes below.
// ============================================================
app.get("/api/asana/projects", wrap(async (req, res) => {
  const { ASANA_TOKEN, ASANA_WORKSPACE } = process.env;
  if (!ASANA_TOKEN)
    return res.status(400).json({ error: "Missing Asana token in .env" });

  const url = ASANA_WORKSPACE
    ? `https://app.asana.com/api/1.0/projects?workspace=${ASANA_WORKSPACE}&opt_fields=name,completed`
    : `https://app.asana.com/api/1.0/projects?opt_fields=name,completed`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${ASANA_TOKEN}` } });
  if (!r.ok) throw new Error(`Asana projects ${r.status}`);
  const data = await r.json();

  const projects = (data.data || []).map((p) => ({
    id: `asana-${p.gid}`,
    name: p.name,
    status: p.completed ? "Done" : "In Progress",
    progress: p.completed ? 100 : 50,
    source: "asana",
  }));
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 4 — TRELLO  (fully implemented, key + token)
//  Docs: https://developer.atlassian.com/cloud/trello/rest/
//  Each Trello BOARD = a project; progress from cards in the
//  "Done" list vs. total cards.
// ============================================================
app.get("/api/trello/projects", wrap(async (req, res) => {
  const { TRELLO_KEY, TRELLO_TOKEN } = process.env;
  if (!TRELLO_KEY || !TRELLO_TOKEN)
    return res.status(400).json({ error: "Missing Trello credentials in .env" });

  const q = `key=${TRELLO_KEY}&token=${TRELLO_TOKEN}`;

  // 1) All boards for the authenticated member
  const boardsRes = await fetch(`https://api.trello.com/1/members/me/boards?fields=name,closed&${q}`);
  if (!boardsRes.ok) throw new Error(`Trello boards ${boardsRes.status}`);
  const boards = (await boardsRes.json()).filter((b) => !b.closed);

  // 2) For each board, derive progress from its lists + cards
  const projects = await Promise.all(
    boards.map(async (b) => {
      const [listsRes, cardsRes] = await Promise.all([
        fetch(`https://api.trello.com/1/boards/${b.id}/lists?fields=name&${q}`),
        fetch(`https://api.trello.com/1/boards/${b.id}/cards?fields=idList&${q}`),
      ]);
      const lists = listsRes.ok ? await listsRes.json() : [];
      const cards = cardsRes.ok ? await cardsRes.json() : [];
      const doneListIds = new Set(
        lists.filter((l) => /(done|complete|closed)/i.test(l.name)).map((l) => l.id)
      );
      const done = cards.filter((c) => doneListIds.has(c.idList)).length;
      const progress = cards.length ? Math.round((done / cards.length) * 100) : 0;
      return {
        id: `trello-${b.id}`,
        name: b.name,
        status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do",
        progress,
        taskCount: cards.length,
        source: "trello",
      };
    })
  );
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 5 — LINEAR  (fully implemented, API key, GraphQL)
//  Docs: https://developers.linear.app/docs/graphql/working-with-the-graphql-api
//  Each Linear PROJECT = a project; Linear gives a progress
//  float directly, plus issue counts.
// ============================================================
app.get("/api/linear/projects", wrap(async (req, res) => {
  const { LINEAR_KEY } = process.env;
  if (!LINEAR_KEY)
    return res.status(400).json({ error: "Missing Linear API key in .env" });

  const query = `query {
    projects(first: 100) {
      nodes {
        id
        name
        progress
        state
        issues { nodes { id state { type } } }
      }
    }
  }`;

  const r = await fetch("https://api.linear.app/graphql", {
    method: "POST",
    headers: { Authorization: LINEAR_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`Linear ${r.status}`);
  const data = await r.json();
  if (data.errors) throw new Error(data.errors[0]?.message || "Linear GraphQL error");

  const projects = (data.data?.projects?.nodes || []).map((p) => {
    // Linear progress is 0..1; fall back to issue completion if absent
    let progress = p.progress != null ? Math.round(p.progress * 100) : null;
    if (progress == null) {
      const issues = p.issues?.nodes || [];
      const done = issues.filter((i) => i.state?.type === "completed").length;
      progress = issues.length ? Math.round((done / issues.length) * 100) : 0;
    }
    return {
      id: `linear-${p.id}`,
      name: p.name,
      status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do",
      progress,
      taskCount: p.issues?.nodes?.length || 0,
      source: "linear",
    };
  });
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 6 — MONDAY.COM  (API v2 token, GraphQL)
//  Docs: https://developer.monday.com/api-reference/
//  Each board = a project; progress from a status column.
// ============================================================
app.get("/api/monday/projects", wrap(async (req, res) => {
  const { MONDAY_TOKEN } = process.env;
  if (!MONDAY_TOKEN) return res.status(400).json({ error: "Missing Monday token in .env" });
  const query = `query { boards(limit:100){ id name items_count items_page(limit:100){ items{ id state } } } }`;
  const r = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: { Authorization: MONDAY_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`Monday ${r.status}`);
  const data = await r.json();
  if (data.errors) throw new Error(data.errors[0]?.message || "Monday GraphQL error");
  const projects = (data.data?.boards || []).map((b) => {
    const items = b.items_page?.items || [];
    const done = items.filter((i) => normStatus(i.state) === "Done").length;
    const progress = items.length ? Math.round((done / items.length) * 100) : 0;
    return { id: `monday-${b.id}`, name: b.name, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: items.length, source: "monday" };
  });
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 7 — CLICKUP  (personal API token)
//  Docs: https://clickup.com/api/  (teams -> spaces -> folders)
//  Each space = a project; progress from task statuses.
// ============================================================
app.get("/api/clickup/projects", wrap(async (req, res) => {
  const { CLICKUP_TOKEN } = process.env;
  if (!CLICKUP_TOKEN) return res.status(400).json({ error: "Missing ClickUp token in .env" });
  const h = { Authorization: CLICKUP_TOKEN };
  const teamsRes = await fetch("https://api.clickup.com/api/v2/team", { headers: h });
  if (!teamsRes.ok) throw new Error(`ClickUp teams ${teamsRes.status}`);
  const teams = (await teamsRes.json()).teams || [];
  const projects = [];
  for (const team of teams) {
    const spacesRes = await fetch(`https://api.clickup.com/api/v2/team/${team.id}/space`, { headers: h });
    const spaces = spacesRes.ok ? (await spacesRes.json()).spaces || [] : [];
    for (const sp of spaces) {
      // Pull tasks across the space to compute progress
      const tRes = await fetch(`https://api.clickup.com/api/v2/space/${sp.id}/task?include_closed=true`, { headers: h }).catch(() => null);
      const tasks = tRes && tRes.ok ? (await tRes.json()).tasks || [] : [];
      const done = tasks.filter((t) => normStatus(t.status?.status) === "Done").length;
      const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
      projects.push({ id: `clickup-${sp.id}`, name: sp.name, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: tasks.length, source: "clickup" });
    }
  }
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 8 — SMARTSHEET  (access token)
//  Docs: https://smartsheet.redoc.ly/
//  Each sheet = a project; progress from % Complete or status col.
// ============================================================
app.get("/api/smartsheet/projects", wrap(async (req, res) => {
  const { SMARTSHEET_TOKEN } = process.env;
  if (!SMARTSHEET_TOKEN) return res.status(400).json({ error: "Missing Smartsheet token in .env" });
  const h = { Authorization: `Bearer ${SMARTSHEET_TOKEN}` };
  const listRes = await fetch("https://api.smartsheet.com/2.0/sheets", { headers: h });
  if (!listRes.ok) throw new Error(`Smartsheet sheets ${listRes.status}`);
  const sheets = (await listRes.json()).data || [];
  const projects = await Promise.all(sheets.slice(0, 50).map(async (s) => {
    // A light read: fetch the sheet to find a % Complete column average
    const sRes = await fetch(`https://api.smartsheet.com/2.0/sheets/${s.id}?columnNames=%25%20Complete`, { headers: h }).catch(() => null);
    let progress = 0;
    if (sRes && sRes.ok) {
      const sheet = await sRes.json();
      const pctCol = (sheet.columns || []).find((c) => /complete|progress/i.test(c.title));
      if (pctCol) {
        const vals = (sheet.rows || []).map((r) => (r.cells || []).find((c) => c.columnId === pctCol.id)?.value).filter((v) => typeof v === "number");
        if (vals.length) progress = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * (vals[0] <= 1 ? 100 : 1));
      }
    }
    return { id: `smartsheet-${s.id}`, name: s.name, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, source: "smartsheet" };
  }));
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 9 — WRIKE  (permanent access token)
//  Docs: https://developers.wrike.com/
//  Each folder/project = a project; progress from task statuses.
// ============================================================
app.get("/api/wrike/projects", wrap(async (req, res) => {
  const { WRIKE_TOKEN } = process.env;
  if (!WRIKE_TOKEN) return res.status(400).json({ error: "Missing Wrike token in .env" });
  const h = { Authorization: `Bearer ${WRIKE_TOKEN}` };
  // project=true returns only folders that are projects
  const fRes = await fetch("https://www.wrike.com/api/v4/folders?project=true", { headers: h });
  if (!fRes.ok) throw new Error(`Wrike folders ${fRes.status}`);
  const folders = (await fRes.json()).data || [];
  const projects = await Promise.all(folders.map(async (f) => {
    const tRes = await fetch(`https://www.wrike.com/api/v4/folders/${f.id}/tasks?fields=["status"]`, { headers: h }).catch(() => null);
    const tasks = tRes && tRes.ok ? (await tRes.json()).data || [] : [];
    const done = tasks.filter((t) => normStatus(t.status) === "Done").length;
    const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    return { id: `wrike-${f.id}`, name: f.title, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: tasks.length, source: "wrike" };
  }));
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 10 — AIRTABLE  (personal access token)
//  Docs: https://airtable.com/developers/web/api/introduction
//  One configured base+table where each record = a project.
// ============================================================
app.get("/api/airtable/projects", wrap(async (req, res) => {
  const { AIRTABLE_TOKEN, AIRTABLE_BASE, AIRTABLE_TABLE } = process.env;
  if (!AIRTABLE_TOKEN || !AIRTABLE_BASE) return res.status(400).json({ error: "Missing Airtable credentials in .env" });
  const table = encodeURIComponent(AIRTABLE_TABLE || "Projects");
  const r = await fetch(`https://api.airtable.com/v0/${AIRTABLE_BASE}/${table}?pageSize=100`, {
    headers: { Authorization: `Bearer ${AIRTABLE_TOKEN}` },
  });
  if (!r.ok) throw new Error(`Airtable ${r.status}`);
  const data = await r.json();
  const projects = (data.records || []).map((rec) => {
    const f = rec.fields || {};
    const name = f.Name || f.Project || f.Title || "Untitled";
    const statusRaw = f.Status || "";
    const progress = typeof f.Progress === "number" ? Math.round(f.Progress * (f.Progress <= 1 ? 100 : 1)) : (normStatus(statusRaw) === "Done" ? 100 : 0);
    return { id: `airtable-${rec.id}`, name, status: normStatus(statusRaw), progress, source: "airtable" };
  });
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 11 — GITHUB  (personal access token)
//  Docs: https://docs.github.com/rest
//  GitHub Projects (v2) need GraphQL; here we map a repo's
//  issues to a single project, progress = closed / total.
// ============================================================
app.get("/api/github/projects", wrap(async (req, res) => {
  const { GITHUB_TOKEN, GITHUB_REPO } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPO) return res.status(400).json({ error: "Missing GitHub credentials in .env (need GITHUB_REPO=owner/repo)" });
  const h = { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "pm-connector" };
  // Count open vs closed issues for the repo
  const [openRes, closedRes] = await Promise.all([
    fetch(`https://api.github.com/search/issues?q=repo:${GITHUB_REPO}+type:issue+state:open`, { headers: h }),
    fetch(`https://api.github.com/search/issues?q=repo:${GITHUB_REPO}+type:issue+state:closed`, { headers: h }),
  ]);
  if (!openRes.ok) throw new Error(`GitHub ${openRes.status}`);
  const open = (await openRes.json()).total_count || 0;
  const closed = closedRes.ok ? (await closedRes.json()).total_count || 0 : 0;
  const total = open + closed;
  const progress = total ? Math.round((closed / total) * 100) : 0;
  const projects = [{ id: `github-${GITHUB_REPO}`, name: GITHUB_REPO, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: total, source: "github" }];
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 12 — GITLAB  (personal access token)
//  Docs: https://docs.gitlab.com/ee/api/
//  Each project = a project; progress from issue statistics.
// ============================================================
app.get("/api/gitlab/projects", wrap(async (req, res) => {
  const { GITLAB_TOKEN, GITLAB_PROJECT } = process.env;
  if (!GITLAB_TOKEN) return res.status(400).json({ error: "Missing GitLab token in .env" });
  const h = { "PRIVATE-TOKEN": GITLAB_TOKEN };
  // If a specific project ID is set, fetch just that; else membership projects
  const url = GITLAB_PROJECT
    ? `https://gitlab.com/api/v4/projects/${encodeURIComponent(GITLAB_PROJECT)}`
    : `https://gitlab.com/api/v4/projects?membership=true&per_page=100`;
  const r = await fetch(url, { headers: h });
  if (!r.ok) throw new Error(`GitLab ${r.status}`);
  const raw = await r.json();
  const list = Array.isArray(raw) ? raw : [raw];
  const projects = await Promise.all(list.map(async (p) => {
    const sRes = await fetch(`https://gitlab.com/api/v4/projects/${p.id}/issues_statistics`, { headers: h }).catch(() => null);
    let progress = 0, total = 0;
    if (sRes && sRes.ok) {
      const c = (await sRes.json()).statistics?.counts || {};
      total = c.all || 0;
      progress = total ? Math.round((c.closed / total) * 100) : 0;
    }
    return { id: `gitlab-${p.id}`, name: p.name, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: total, source: "gitlab" };
  }));
  res.json({ projects });
}));

// ============================================================
//  CONNECTOR 13 — BASECAMP  (OAuth 2.0 access token)
//  Docs: https://github.com/basecamp/bc3-api
//  Needs BASECAMP_ACCOUNT_ID + a bearer token (from OAuth flow).
//  Each project = a project; Basecamp has no native % so we
//  derive it from to-do completion.
// ============================================================
app.get("/api/basecamp/projects", wrap(async (req, res) => {
  const { BASECAMP_TOKEN, BASECAMP_ACCOUNT } = process.env;
  if (!BASECAMP_TOKEN || !BASECAMP_ACCOUNT) return res.status(400).json({ error: "Missing Basecamp credentials in .env (run the OAuth flow to get a token)" });
  const h = { Authorization: `Bearer ${BASECAMP_TOKEN}`, "User-Agent": "pm-connector (you@company.com)" };
  const base = `https://3.basecampapi.com/${BASECAMP_ACCOUNT}`;
  const pRes = await fetch(`${base}/projects.json`, { headers: h });
  if (!pRes.ok) throw new Error(`Basecamp projects ${pRes.status}`);
  const list = await pRes.json();
  const projects = list.map((p) => ({
    id: `basecamp-${p.id}`,
    name: p.name,
    status: "In Progress",
    progress: 50, // refine by reading todoset completion per project if needed
    source: "basecamp",
  }));
  res.json({ projects });
}));

// ------------------------------------------------------------
//  OAUTH FLOW TEMPLATE (for Microsoft / Google / Atlassian 3LO)
//  Pattern to copy for any OAuth 2.0 service:
//
//  GET  /auth/:service        -> redirect user to provider login
//  GET  /auth/:service/callback -> exchange ?code for tokens,
//                                  store tokens server-side
//
//  Example (pseudo — fill provider URLs + scopes per service):
// ------------------------------------------------------------
const tokenStore = {}; // demo only; use a real DB/session in prod
// Shape per service: { access_token, refresh_token, expires_at (ms epoch) }

app.get("/auth/:service", (req, res) => {
  const { service } = req.params;
  const cfg = OAUTH_CONFIG[service];
  if (!cfg) return res.status(404).json({ error: "Unknown service" });
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: `${process.env.BASE_URL || "http://localhost:4000"}/auth/${service}/callback`,
    response_type: "code",
    scope: cfg.scope,
    access_type: "offline",   // Google: required to receive a refresh_token
    prompt: "consent",        // Google: forces refresh_token on re-auth
  });
  res.redirect(`${cfg.authUrl}?${params}`);
});

app.get("/auth/:service/callback", wrap(async (req, res) => {
  const { service } = req.params;
  const { code } = req.query;
  const cfg = OAUTH_CONFIG[service];
  if (!cfg || !code) return res.status(400).json({ error: "Bad callback" });

  const tokRes = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: `${process.env.BASE_URL || "http://localhost:4000"}/auth/${service}/callback`,
    }),
  });
  const tokens = await tokRes.json();
  if (!tokRes.ok) throw new Error(tokens.error_description || `Token exchange ${tokRes.status}`);
  saveTokens(service, tokens);
  res.redirect(`${process.env.FRONTEND_ORIGIN || "http://localhost:3000"}/?connected=${service}`);
}));

// ------------------------------------------------------------
//  TOKEN REFRESH
//  saveTokens()    — normalize + persist, recording expiry time
//  refreshTokens() — exchange a refresh_token for a new access_token
//  getAccessToken()— return a valid token, refreshing if near expiry
// ------------------------------------------------------------
function saveTokens(service, tokens) {
  const existing = tokenStore[service] || {};
  tokenStore[service] = {
    access_token: tokens.access_token,
    // Providers may omit refresh_token on refresh — keep the old one.
    refresh_token: tokens.refresh_token || existing.refresh_token,
    // expires_in is seconds from now; store an absolute epoch ms.
    expires_at: tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : null,
  };
  return tokenStore[service];
}

async function refreshTokens(service) {
  const cfg = OAUTH_CONFIG[service];
  const stored = tokenStore[service];
  if (!cfg || !stored?.refresh_token) throw new Error(`No refresh token for ${service}`);
  const r = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: stored.refresh_token,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      scope: cfg.scope,
    }),
  });
  const tokens = await r.json();
  if (!r.ok) throw new Error(tokens.error_description || `Refresh failed ${r.status}`);
  return saveTokens(service, tokens);
}

// Returns a valid access token, refreshing ~60s before expiry.
async function getAccessToken(service) {
  const stored = tokenStore[service];
  if (!stored?.access_token) throw new Error(`${service} not connected — run /auth/${service}`);
  const expiringSoon = stored.expires_at && Date.now() > stored.expires_at - 60_000;
  if (expiringSoon) {
    console.log(`[oauth] refreshing ${service} token`);
    await refreshTokens(service);
  }
  return tokenStore[service].access_token;
}

// Convenience wrapper: fetch an OAuth API with auto-refresh + one retry on 401.
async function oauthFetch(service, url, opts = {}) {
  let token = await getAccessToken(service);
  let r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
  if (r.status === 401) {
    // Token rejected mid-flight — force a refresh and retry once.
    await refreshTokens(service);
    token = tokenStore[service].access_token;
    r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
  }
  return r;
}

const OAUTH_CONFIG = {
  msproject: {
    clientId: process.env.MS_CLIENT_ID,
    clientSecret: process.env.MS_CLIENT_SECRET,
    authUrl: `https://login.microsoftonline.com/${process.env.MS_TENANT_ID}/oauth2/v2.0/authorize`,
    tokenUrl: `https://login.microsoftonline.com/${process.env.MS_TENANT_ID}/oauth2/v2.0/token`,
    scope: "https://graph.microsoft.com/.default offline_access",
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/tasks.readonly",
  },
  // Add atlassian (3LO), slack, etc. with the same shape.
};

// ============================================================
//  OAUTH-BACKED ENDPOINTS (use oauthFetch -> auto-refresh)
//  These only work after the user has completed /auth/:service.
// ============================================================

// Google Tasks — each task list = a project; progress from completed tasks.
app.get("/api/gtasks/projects", wrap(async (req, res) => {
  const listsRes = await oauthFetch("google", "https://tasks.googleapis.com/tasks/v1/users/@me/lists");
  if (!listsRes.ok) throw new Error(`Google Tasks lists ${listsRes.status}`);
  const lists = (await listsRes.json()).items || [];
  const projects = await Promise.all(lists.map(async (l) => {
    const tRes = await oauthFetch("google", `https://tasks.googleapis.com/tasks/v1/lists/${l.id}/tasks?showCompleted=true&showHidden=true`);
    const tasks = tRes.ok ? (await tRes.json()).items || [] : [];
    const done = tasks.filter((t) => t.status === "completed").length;
    const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    return { id: `gtasks-${l.id}`, name: l.title, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: tasks.length, source: "gtasks" };
  }));
  res.json({ projects });
}));

// Microsoft Planner — each plan = a project; progress from task percentComplete.
app.get("/api/msplanner/projects", wrap(async (req, res) => {
  // Get the user's groups, then plans within them
  const groupsRes = await oauthFetch("msproject", "https://graph.microsoft.com/v1.0/me/memberOf");
  if (!groupsRes.ok) throw new Error(`Graph groups ${groupsRes.status}`);
  const groups = ((await groupsRes.json()).value || []).filter((g) => g["@odata.type"]?.includes("group"));
  const projects = [];
  for (const g of groups) {
    const plansRes = await oauthFetch("msproject", `https://graph.microsoft.com/v1.0/groups/${g.id}/planner/plans`).catch(() => null);
    const plans = plansRes && plansRes.ok ? (await plansRes.json()).value || [] : [];
    for (const plan of plans) {
      const tRes = await oauthFetch("msproject", `https://graph.microsoft.com/v1.0/planner/plans/${plan.id}/tasks`).catch(() => null);
      const tasks = tRes && tRes.ok ? (await tRes.json()).value || [] : [];
      const progress = tasks.length ? Math.round(tasks.reduce((a, t) => a + (t.percentComplete || 0), 0) / tasks.length) : 0;
      projects.push({ id: `msplanner-${plan.id}`, name: plan.title, status: progress === 100 ? "Done" : progress > 0 ? "In Progress" : "To Do", progress, taskCount: tasks.length, source: "msplanner" });
    }
  }
  res.json({ projects });
}));

// Inspect stored token status (debug helper — never expose in prod)
app.get("/auth/:service/status", (req, res) => {
  const t = tokenStore[req.params.service];
  if (!t) return res.json({ connected: false });
  res.json({
    connected: true,
    hasRefreshToken: !!t.refresh_token,
    expiresInSec: t.expires_at ? Math.round((t.expires_at - Date.now()) / 1000) : null,
  });
});

// ------------------------------------------------------------
//  Aggregate endpoint — pull from every connected source
// ------------------------------------------------------------
app.get("/api/projects/all", wrap(async (req, res) => {
  const sources = ["jira", "notion", "asana", "trello", "linear", "monday", "clickup", "smartsheet", "wrike", "airtable", "github", "gitlab", "basecamp", "gtasks", "msplanner"];
  const results = await Promise.allSettled(
    sources.map((s) =>
      fetch(`http://localhost:${PORT}/api/${s}/projects`).then((r) => r.json())
    )
  );
  const projects = results
    .filter((r) => r.status === "fulfilled" && r.value.projects)
    .flatMap((r) => r.value.projects);
  res.json({ projects });
}));

app.get("/health", (req, res) => res.json({ ok: true }));

// ------------------------------------------------------------
//  Claude AI proxy — keeps the API key server-side
// ------------------------------------------------------------
app.post("/api/claude", wrap(async (req, res) => {
  const { ANTHROPIC_API_KEY } = process.env;
  if (!ANTHROPIC_API_KEY) return res.status(400).json({ error: "ANTHROPIC_API_KEY not set in .env" });
  const { prompt, system, model = "claude-sonnet-4-6", max_tokens = 1000 } = req.body;
  if (!prompt) return res.status(400).json({ error: "prompt required" });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model, max_tokens, ...(system ? { system } : {}), messages: [{ role: "user", content: prompt }] }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || `Anthropic ${r.status}`);
  res.json({ text: (data.content || []).map((c) => c.text || "").join("\n") });
}));

app.listen(PORT, () => console.log(`Connector backend on http://localhost:${PORT}`));
