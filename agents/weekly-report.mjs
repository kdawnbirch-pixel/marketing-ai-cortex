// Weekly report DATA COLLECTION — last 30 days, all three sources.
// Deterministic: pulls numbers + writes a structured JSON. Strategic analysis is done by the Monday routine on top of this.
// Node 18+ (built-in fetch). Reads creds from .report-credentials.json (or env overrides).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const CRED_PATH = new URL('./.report-credentials.json', import.meta.url);
const C = JSON.parse(readFileSync(CRED_PATH, 'utf-8'));
const errors = [];

// ---------- date helpers ----------
const fmt = (d) => d.toISOString().slice(0, 10);
const today = new Date();
const yest = new Date(today); yest.setUTCDate(yest.getUTCDate() - 1);
const cur = { start: new Date(yest), end: new Date(yest) };
cur.start.setUTCDate(cur.start.getUTCDate() - 29);            // 30-day window incl. yesterday
const prior = { end: new Date(cur.start) }; prior.end.setUTCDate(prior.end.getUTCDate() - 1);
prior.start = new Date(prior.end); prior.start.setUTCDate(prior.start.getUTCDate() - 29);
const period = {
  current: { start: fmt(cur.start), end: fmt(cur.end) },
  prior:   { start: fmt(prior.start), end: fmt(prior.end) },
};

// ---------- GA4 ----------
async function gaAccessToken() {
  const r = await fetch(C.ga4.tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: C.ga4.clientId, client_secret: C.ga4.clientSecret,
      refresh_token: C.ga4.refreshToken, grant_type: 'refresh_token',
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('GA token: ' + JSON.stringify(j));
  return j.access_token;
}
async function gaReport(token, body) {
  const r = await fetch(C.ga4.dataApi, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (j.error) throw new Error('GA report: ' + JSON.stringify(j.error).slice(0, 300));
  return j;
}
const rowsToObjs = (resp) => {
  const dims = (resp.dimensionHeaders || []).map((d) => d.name);
  const mets = (resp.metricHeaders || []).map((m) => m.name);
  return (resp.rows || []).map((row) => {
    const o = {};
    dims.forEach((d, i) => (o[d] = row.dimensionValues[i].value));
    mets.forEach((m, i) => (o[m] = Number(row.metricValues[i].value)));
    return o;
  });
};

async function collectGA() {
  const token = await gaAccessToken();
  const dr = (p) => ({ startDate: p.start, endDate: p.end });

  // Headline totals: current vs prior (two date ranges, no dimension)
  const headlineMetrics = ['sessions', 'activeUsers', 'screenPageViews', 'averageSessionDuration', 'userEngagementDuration', 'engagementRate', 'bounceRate'];
  const head = await gaReport(token, {
    dateRanges: [dr(period.current), dr(period.prior)],
    metrics: headlineMetrics.map((name) => ({ name })),
  });
  const headRows = (head.rows || []).map((row) => {
    const o = {};
    headlineMetrics.forEach((m, i) => (o[m] = Number(row.metricValues[i].value)));
    return o;
  });

  // Top pages (current 30d) — the per-blog engagement view
  const topPages = rowsToObjs(await gaReport(token, {
    dateRanges: [dr(period.current)],
    dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
    metrics: ['sessions', 'averageSessionDuration', 'userEngagementDuration', 'engagementRate', 'bounceRate', 'activeUsers', 'screenPageViews']
      .map((name) => ({ name })),
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    limit: 40,
  }));

  // Channels (current 30d)
  const channels = rowsToObjs(await gaReport(token, {
    dateRanges: [dr(period.current)],
    dimensions: [{ name: 'sessionDefaultChannelGroup' }],
    metrics: ['sessions', 'activeUsers', 'averageSessionDuration', 'engagementRate'].map((name) => ({ name })),
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
  }));

  // Daily sessions series (current 30d) — trend
  const daily = rowsToObjs(await gaReport(token, {
    dateRanges: [dr(period.current)],
    dimensions: [{ name: 'date' }],
    metrics: ['sessions', 'activeUsers', 'engagementRate'].map((name) => ({ name })),
    orderBys: [{ dimension: { dimensionName: 'date' } }],
  }));

  return { headline: { current: headRows[0] || {}, prior: headRows[1] || {} }, topPages, channels, daily };
}

// ---------- Pinterest ----------
async function pinAccessToken() {
  const r = await fetch(C.pinterest.tokenUri, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${C.pinterest.appId}:${C.pinterest.appSecret}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: C.pinterest.refreshToken }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('Pinterest token: ' + JSON.stringify(j));
  return j.access_token;
}
async function pinGet(token, path) {
  const r = await fetch('https://api.pinterest.com/v5' + path, { headers: { Authorization: 'Bearer ' + token } });
  const j = await r.json();
  if (j.code && j.message) throw new Error('Pinterest ' + path.split('?')[0] + ': ' + j.message);
  return j;
}
async function collectPinterest() {
  const token = await pinAccessToken();
  const metrics = 'IMPRESSION,SAVE,PIN_CLICK,OUTBOUND_CLICK';
  const acct = async (p) => pinGet(token, `/user_account/analytics?start_date=${p.start}&end_date=${p.end}&metric_types=${metrics}`);
  const account = { current: (await acct(period.current)).all, prior: (await acct(period.prior)).all };

  let topPins = null;
  try {
    const tp = await pinGet(token, `/user_account/analytics/top_pins?start_date=${period.current.start}&end_date=${period.current.end}&metric_types=${metrics}&sort_by=OUTBOUND_CLICK&num_of_pins=15&from_claimed_content=BOTH&pin_format=ALL&app_types=ALL`);
    const raw = tp.pins || (Array.isArray(tp) ? tp : []);
    // enrich each pin with title + destination link so pins tie back to blog URLs
    topPins = [];
    for (const p of raw) {
      const entry = { pin_id: p.pin_id, metrics: p.metrics };
      try {
        const d = await pinGet(token, `/pins/${p.pin_id}`);
        entry.title = d.title || d.grid_title || null;
        entry.link = d.link || null;            // destination URL (the blog post)
        entry.board_id = d.board_id || null;
        entry.created_at = d.created_at || null;
      } catch (e) { entry.enrich_error = e.message; }
      topPins.push(entry);
    }
  } catch (e) {
    errors.push('pinterest.top_pins: ' + e.message);
  }
  return { account, topPins };
}

// ---------- FluentCRM ----------
async function collectFluentCRM() {
  const auth = 'Basic ' + Buffer.from(`${C.fluentcrm.username}:${C.fluentcrm.appPassword}`).toString('base64');
  const base = C.fluentcrm.restBase;
  const get = async (p) => (await fetch(base + p, { headers: { Authorization: auth, Accept: 'application/json' } })).json();

  const first = await get('/subscribers?per_page=1');
  const total = first?.subscribers?.total ?? null;

  // New subscribers: pull most-recent by creation and count those inside each 30d window.
  let new30 = null, newPrior30 = null;
  try {
    const recent = await get('/subscribers?per_page=1000&sort_by=created_at&sort_type=DESC');
    const list = recent?.subscribers?.data || [];
    const inWindow = (s, p) => {
      const t = s.created_at && s.created_at.slice(0, 10);
      return t && t >= p.start && t <= p.end;
    };
    if (list.length && list[0].created_at) {
      new30 = list.filter((s) => inWindow(s, period.current)).length;
      newPrior30 = list.filter((s) => inWindow(s, period.prior)).length;
      // cap only matters if the oldest fetched row is still inside the prior window
      const oldest = list[list.length - 1]?.created_at?.slice(0, 10);
      if (oldest && oldest > period.prior.start) errors.push('fluentcrm: subscriber history may exceed fetched rows; counts could be low');
    } else {
      errors.push('fluentcrm: created_at not available on subscriber objects; only total captured');
    }
  } catch (e) {
    errors.push('fluentcrm.new: ' + e.message);
  }
  // The GHL->FluentCRM migration (late May 2026) bulk-imported contacts with created_at = import date,
  // which inflates "new in last 30d". Flag when the count is implausibly close to the total.
  let caveat = null;
  if (new30 != null && total && new30 > total * 0.5) {
    caveat = `new30 (${new30}) is >50% of total (${total}) — almost certainly inflated by the GHL->FluentCRM migration import, NOT organic opt-ins. Treat email growth as not-yet-baselined; trust it again from the first full month after the migration.`;
  }
  return { total, new30, newPrior30, caveat };
}

// ---------- run ----------
const out = { generatedAt: today.toISOString(), period };
const tasks = [
  ['ga', collectGA], ['pinterest', collectPinterest], ['fluentcrm', collectFluentCRM],
];
for (const [key, fn] of tasks) {
  try { out[key] = await fn(); }
  catch (e) { out[key] = { error: e.message }; errors.push(`${key}: ${e.message}`); }
}
out.errors = errors;

const stamp = fmt(today);
mkdirSync(new URL('./report-data/', import.meta.url), { recursive: true });
const outPath = new URL(`./report-data/weekly-${stamp}.json`, import.meta.url);
writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log('WROTE ' + outPath.pathname);
console.log('Period current: ' + period.current.start + ' .. ' + period.current.end);
if (errors.length) console.log('ERRORS:\n' + errors.map((e) => '  - ' + e).join('\n'));
// quick console summary
if (out.ga?.headline) {
  const h = out.ga.headline.current;
  console.log(`GA 30d: ${h.sessions} sessions, ${h.activeUsers} users, avgDur ${Math.round(h.averageSessionDuration)}s, ${out.ga.topPages?.length} pages`);
}
if (out.pinterest?.account?.current?.summary_metrics) {
  const s = out.pinterest.account.current.summary_metrics;
  console.log(`PIN 30d: ${s.IMPRESSION} impr, ${s.OUTBOUND_CLICK} outbound, ${s.PIN_CLICK} pin clicks, ${s.SAVE} saves`);
}
if (out.fluentcrm) console.log(`FCRM: ${out.fluentcrm.total} total, +${out.fluentcrm.new30} new 30d`);
