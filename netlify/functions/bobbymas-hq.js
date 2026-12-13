// Bobbymas HQ data: the 12 Days of Bobbymas entries (Netlify Forms) and Dec 13–24 merch sales (Shopify).
// Private: every request needs the HQ password. Nothing is returned without it.
//
// Netlify environment variables (Site configuration > Environment variables):
//   HQ_PASSWORD         a long password only you know (at least 12 characters)
//   NETLIFY_API_TOKEN   a Netlify personal access token (User settings > Applications), to read form entries
//   SHOPIFY_ADMIN_TOKEN already set for the shop; needs the read_orders scope for the sales total and the
//                       buyers list (and read_all_orders to see orders older than 60 days)
// SITE_ID is provided by Netlify automatically.
const crypto = require('crypto');

const FORM_NAME = 'bobbymas';
// Sales window from the rules: 12:00am ET Dec 13 to 11:59pm ET Dec 24, 2026 (EST is UTC-5)
const SALES_FROM = '2026-12-13T05:00:00Z';
const SALES_TO = '2026-12-25T04:59:59Z';
// Everyone who ordered before 12:00am ET Dec 13 is entered once, automatically, with their order email.
const BUYERS_BEFORE = '2026-12-13T05:00:00Z';
// shipping country code -> the country names the entry form and HQ use
const COUNTRY = { AU: 'Australia', AT: 'Austria', BE: 'Belgium', CA: 'Canada', CZ: 'Czech Republic', DK: 'Denmark', FI: 'Finland', FR: 'France', DE: 'Germany', HK: 'Hong Kong', IE: 'Ireland', IL: 'Israel', IT: 'Italy', JP: 'Japan', MY: 'Malaysia', NL: 'Netherlands', NZ: 'New Zealand', NO: 'Norway', PL: 'Poland', PT: 'Portugal', SG: 'Singapore', KR: 'South Korea', ES: 'Spain', SE: 'Sweden', CH: 'Switzerland', AE: 'United Arab Emirates', GB: 'United Kingdom', US: 'United States' };

const headers = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

// constant-time compare of two strings
function same(a, b) {
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

async function netlifyEntries() {
  const token = process.env.NETLIFY_API_TOKEN;
  const site = process.env.HQ_SITE_ID || process.env.SITE_ID;
  if (!token) return { error: 'NETLIFY_API_TOKEN isn’t set in Netlify yet.' };
  if (!site) return { error: 'Netlify didn’t provide SITE_ID. Add HQ_SITE_ID (Site configuration > General > Site ID).' };
  const api = (path) => fetch('https://api.netlify.com/api/v1' + path, { headers: { Authorization: 'Bearer ' + token } });
  const fr = await api(`/sites/${site}/forms`);
  if (!fr.ok) return { error: `Netlify said ${fr.status} when listing forms. Check the access token.` };
  const form = (await fr.json()).find((f) => f.name === FORM_NAME);
  if (!form) return { entries: [], note: 'No “bobbymas” form yet. It appears after the page is deployed with form detection on.' };
  const entries = [];
  for (let page = 1; page <= 200; page++) {
    const r = await api(`/forms/${form.id}/submissions?per_page=100&page=${page}`);
    if (!r.ok) return { error: `Netlify said ${r.status} when reading entries.` };
    const batch = await r.json();
    for (const s of batch) {
      const d = s.data || {};
      entries.push({ id: s.id, at: s.created_at, name: d.name || s.name || '', email: d.email || s.email || '', country: d.country || '', ig: d.instagram || '', rescue: d.charity || '', ip: d.ip || '' });
    }
    if (batch.length < 100) break;
  }
  return { entries };
}

function shopify() {
  const token = process.env.SHOPIFY_ADMIN_TOKEN || process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  const domain = process.env.SHOPIFY_STORE_DOMAIN || 'mfdkk3-7g.myshopify.com';
  if (!token) return null;
  return async (query, variables) => {
    const r = await fetch(`https://${domain}/admin/api/2024-10/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
      body: JSON.stringify({ query, variables }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.errors) {
      const msg = JSON.stringify(j.errors || r.status);
      const said = (Array.isArray(j.errors) ? j.errors.map((e) => e.message).join(' ') : msg).slice(0, 200);
      if (/only available on Shopify/i.test(msg)) throw Object.assign(new Error('Shopify only shares buyers’ names and emails with apps on the Shopify, Advanced and Plus plans. Load your orders export in the Data tab instead.'), { plan: true });
      if (/protected customer data|not approved to access/i.test(msg)) throw new Error('The Shopify app needs access to protected customer data (name, email, address). Shopify said: ' + said);
      if (/scope|read_orders/i.test(msg)) throw new Error('The Shopify app needs the read_orders permission. Shopify said: ' + said);
      throw new Error('Shopify error: ' + said);
    }
    return j.data;
  };
}

// past buyers: one entry per order, merged with any form entry by email in HQ
async function shopifyBuyers() {
  const gql = shopify();
  if (!gql) return { error: 'No Shopify admin token is set.' };
  const q = `query($cursor: String) { orders(first: 250, after: $cursor, sortKey: CREATED_AT, query: "created_at:<${BUYERS_BEFORE} -status:cancelled") {
    pageInfo { hasNextPage endCursor } nodes { id name createdAt email test
      shippingAddress { firstName lastName countryCodeV2 country } billingAddress { firstName lastName countryCodeV2 country } } } }`;
  const entries = [];
  let cursor = null, noEmail = 0;
  try {
    for (let i = 0; i < 40; i++) {
      const d = await gql(q, { cursor });
      for (const o of d.orders.nodes) {
        if (o.test) continue;
        if (!o.email) { noEmail++; continue; }
        const a = o.shippingAddress || o.billingAddress || {};
        entries.push({ id: 'order:' + o.name, at: o.createdAt, name: [a.firstName, a.lastName].filter(Boolean).join(' '), email: o.email, country: COUNTRY[a.countryCodeV2] || a.country || '', ig: '', rescue: '', ip: '', src: 'order', order: o.name });
      }
      if (!d.orders.pageInfo.hasNextPage) break;
      cursor = d.orders.pageInfo.endCursor;
    }
  } catch (e) { return e.plan ? { error: e.message, plan: true } : { error: e.message }; }
  const oldest = entries[0] && entries[0].at;
  const note = [noEmail ? `${noEmail} order${noEmail === 1 ? ' has' : 's have'} no email and can’t be entered.` : '',
    oldest && Date.parse(BUYERS_BEFORE) - Date.parse(oldest) < 61 * 864e5 && Date.now() - Date.parse(oldest) > 58 * 864e5 ? 'Only orders from the last 60 days came through. If you had orders before that, add the read_all_orders permission to the Shopify app.' : ''].filter(Boolean).join(' ');
  return note ? { entries, note } : { entries };
}

async function shopifySales() {
  const gql = shopify();
  if (!gql) return { error: 'No Shopify admin token is set.' };
  // "Sales" per the rules: what was paid for merch, not shipping, tax or refunded items.
  // currentSubtotalPriceSet is the order subtotal after discounts and refunds, before shipping and tax.
  const q = `query($cursor: String) { orders(first: 100, after: $cursor, query: "created_at:>=${SALES_FROM} created_at:<=${SALES_TO} -status:cancelled") {
    pageInfo { hasNextPage endCursor } nodes { currentSubtotalPriceSet { shopMoney { amount currencyCode } } } } }`;
  let cursor = null, total = 0, orders = 0, currency = 'USD';
  for (let i = 0; i < 50; i++) {
    let j;
    try { j = { data: await gql(q, { cursor }) }; } catch (e) { return { error: e.message }; }
    for (const o of j.data.orders.nodes) { total += parseFloat(o.currentSubtotalPriceSet.shopMoney.amount) || 0; currency = o.currentSubtotalPriceSet.shopMoney.currencyCode; orders++; }
    if (!j.data.orders.pageInfo.hasNextPage) break;
    cursor = j.data.orders.pageInfo.endCursor;
  }
  return { total: Math.round(total * 100) / 100, orders, currency };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Use POST.' });
  const pw = process.env.HQ_PASSWORD || '';
  if (pw.length < 12) return reply(503, { error: 'HQ_PASSWORD isn’t set in Netlify (use 12 or more characters).' });
  const given = (event.headers.authorization || event.headers.Authorization || '').replace(/^Bearer\s+/i, '');
  if (!given || !same(given, pw)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return reply(401, { error: 'Wrong password.' });
  }
  const [forms, sales, buyers] = await Promise.all([
    netlifyEntries().catch((e) => ({ error: 'Couldn’t reach Netlify: ' + e.message })),
    shopifySales().catch((e) => ({ error: 'Couldn’t reach Shopify: ' + e.message })),
    shopifyBuyers().catch((e) => ({ error: 'Couldn’t reach Shopify: ' + e.message })),
  ]);
  return reply(200, { at: new Date().toISOString(), forms, sales, buyers });
};
