// top ten lab: zero-dependency static build.
// content/lists/*.md (copy) + data/products.json (shared product db) + data/categories.json -> dist/
// a new list = one .md file + its products in products.json. nothing else to touch.
const fs = require('fs');
const path = require('path');
const ROOT = __dirname, DIST = path.join(ROOT, 'dist');
const AFFILIATE_TAG = process.env.AFFILIATE_TAG || ''; // intentionally empty: no tag until Brad says so
const BRAND = 'top ten lab';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const dash = v => (v === null || v === undefined || v === '') ? '—' : v;
const money = n => (typeof n === 'number') ? '$' + n.toFixed(2) : '—';
const num = n => Number(n).toLocaleString('en-US');
const buyUrl = u => AFFILIATE_TAG ? u + (u.includes('?') ? '&' : '?') + 'tag=' + encodeURIComponent(AFFILIATE_TAG) : u;
const listUrl = l => `/${l.fm.category}/${l.fm.slug}/`;

// ---------- content ----------
function parseList(src, file) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('no front matter in ' + file);
  const fm = {};
  m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) fm[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  for (const k of ['title', 'slug', 'category', 'no', 'updated', 'dek', 'columns', 'item', 'focus']) if (!fm[k]) throw new Error(`${file}: missing front matter "${k}"`);
  fm.cols = fm.columns.split(',').map(c => { const [key, label] = c.split('=').map(s => s.trim()); return { key, label: label || key }; });
  const out = { fm, intro: '', how: '', picks: [] };
  for (const b of m[2].split(/^::/m).map(b => b.trim()).filter(Boolean)) {
    const nl = b.indexOf('\n'); const head = b.slice(0, nl).trim(); const body = b.slice(nl + 1).trim();
    if (head === 'intro') out.intro = body;
    else if (head === 'howwepicked') out.how = body;
    else if (head.startsWith('pick')) {
      const [r, asin, label] = head.replace(/^pick\s+/, '').split('|').map(s => s.trim());
      const ci = body.search(/^catch:/m);
      const verdict = (ci >= 0 ? body.slice(0, ci) : body).trim();
      const cat = ci >= 0 ? body.slice(ci + 6).trim() : '';
      if (!cat) throw new Error(`${file}: pick ${r} has no "catch:" line (every verdict needs one)`);
      out.picks.push({ rank: +r, asin, label, verdict, catch: cat });
    }
  }
  if (out.picks.length !== 10) throw new Error(`${file}: expected 10 picks, got ${out.picks.length}`);
  return out;
}

// ---------- chrome ----------
const beaker = `<svg class="beaker" viewBox="0 0 32 32" aria-hidden="true"><path d="M12 3h8M13 3v9L6 26a2 2 0 0 0 1.8 3h16.4A2 2 0 0 0 26 26l-7-14V3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 20h13l2.6 5.2a1 1 0 0 1-.9 1.5H7.8a1 1 0 0 1-.9-1.5z" fill="currentColor" opacity=".9"/><circle cx="14" cy="16" r="1.2" fill="currentColor"/><circle cx="18.5" cy="13.5" r=".9" fill="currentColor"/></svg>`;

function layout({ title, desc, body, cats, active, canonical }) {
  const nav = cats.map(c => `<a href="/${c.slug}/"${active === c.slug ? ' class="on"' : ''}>${esc(c.name)}</a>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${canonical ? `<link rel="canonical" href="${canonical}">` : ''}<link rel="stylesheet" href="/assets/style.css"></head>
<body>
<div class="disclosure"><div class="wrap">heads up: ${BRAND} may earn a commission if you buy through links on this site, at no extra cost to you. it never changes the ranking. <a href="/disclosure/">how we make money</a></div></div>
<header class="site"><div class="wrap"><a class="logo" href="/">${beaker}<span>top ten <b>lab</b></span></a><nav>${nav}<a href="/how-we-rank/" class="method${active === 'method' ? ' on' : ''}">how we rank</a></nav></div></header>
<main>${body}</main>
<footer class="site"><div class="wrap"><div class="fbrand">${beaker}<span>top ten <b>lab</b></span></div>
<p>one team, one method, every category: we rank on specs, price and owner reviews, and we re-check prices every week. we don't claim hands-on testing.</p>
<nav>${cats.map(c => `<a href="/${c.slug}/">${esc(c.name)}</a>`).join('')}<a href="/how-we-rank/">how we rank</a><a href="/disclosure/">disclosure</a></nav>
<p class="fine">prices and availability change. the price shown is the one we saw on the date listed; check the retailer for the current price. © 2026 ${BRAND}. </p></div></footer>
</body></html>`;
}

function stars(r) {
  const pct = Math.max(0, Math.min(100, (r / 5) * 100));
  return `<span class="stars" aria-label="${r} out of 5"><span style="width:${pct}%"></span></span>`;
}

const methodBox = `<aside class="methodbox"><p class="qhead">the ${BRAND} method · same for every list</p>
<ol><li><b>shortlist</b> from amazon best-sellers and brand listings with a real ratings history</li><li><b>read the specs</b> that matter for the category, straight from each listing</li><li><b>weigh price</b> against what you get</li><li><b>weigh owner reviews</b>: star rating and how many people left one</li><li><b>re-check prices</b> every week and date-stamp them</li></ol>
<p class="mfoot">we don't test products hands-on and never claim to. <a href="/how-we-rank/">read how we rank →</a></p></aside>`;

const placeholder = d => `<div class="ph" role="img" aria-label="${esc(d.name)}, no official photo">${beaker}<span class="phb">${esc(d.brand)}</span><span class="phm">${esc(d.model || d.name.replace(d.brand, '').trim())}</span><span class="phn">official photo coming</span></div>`;
const thumbOf = l => { const p = l.picks.map(p => db.products[p.asin]).find(d => d.image); return p ? p.image : ''; };

// ---------- pages ----------
function renderList(list, db, cat, cats) {
  const { fm } = list;
  const picks = list.picks.map(p => ({ ...p, prod: db.products[p.asin] }));
  const checkedLabels = [...new Set(picks.map(p => db.checked_labels[p.prod.checked]))];
  const quick = picks.slice(0, 3).map(p => `<li><span class="qrank">#${p.rank}</span><span class="qlabel">${esc(p.label)}</span><a href="#pick-${p.rank}">${esc(p.prod.name)}</a><span class="qprice">${money(p.prod.price)}</span></li>`).join('');
  const cards = picks.map(p => {
    const d = p.prod;
    const img = d.image ? `<img src="${d.image}" alt="${esc(d.name)} product photo">` : placeholder(d);
    return `<article class="card" id="pick-${p.rank}">
  <div class="rank"><span class="no">${String(p.rank).padStart(2, '0')}</span><span class="spec">specimen</span></div>
  <div class="media">${img}</div>
  <div class="body">
    <span class="badge">${esc(p.label)}</span>
    <h3>${esc(d.name)}${d.model ? ` <span class="model">${esc(d.model)}</span>` : ''}</h3>
    <div class="meta">
      <span class="price">${d.unavailable ? "out of stock (last seen " + money(d.price) + ")" : money(d.price)}</span><span class="checked">checked ${db.checked_labels[d.checked]}</span>
      <span class="rating">${stars(d.rating)} ${d.rating} <span class="count">(${num(d.ratings_count)} ratings)</span></span>
      ${d.low_ratings ? '<span class="flag">⚠ few ratings so far</span>' : ''}
    </div>
    <p class="verdict"><span class="vk">our verdict</span>${inline(p.verdict)}</p>
    <p class="catch"><span class="vk">the catch</span>${inline(p.catch)}</p>
    <ul class="specs">${d.specs.map(s => { const i = s.indexOf(':'); return i > 0 ? `<li><span>${esc(s.slice(0, i))}</span>${esc(s.slice(i + 1).trim())}</li>` : `<li>${esc(s)}</li>`; }).join('')}</ul>
    <a class="btn" href="${esc(buyUrl(d.url))}" rel="nofollow sponsored noopener" target="_blank">check price on amazon →</a>
  </div>
</article>`;
  }).join('\n');
  const head = fm.cols.map(c => `<th>${esc(c.label)}</th>`).join('');
  const rows = picks.map(p => { const d = p.prod; return `<tr><td class="c-rank">${p.rank}</td><td class="c-name"><a href="#pick-${p.rank}">${esc(d.name)}</a></td><td>${esc(p.label.replace(/^best (for )?/, ''))}</td>${fm.cols.map(c => `<td>${esc(dash(d.attrs[c.key]))}</td>`).join('')}<td class="c-price">${d.unavailable ? "oos" : money(d.price)}</td><td>${d.rating} <span class="count">(${num(d.ratings_count)})</span></td></tr>`; }).join('');
  const body = `
<section class="hero"><div class="wrap">
  <p class="crumbs"><a href="/">home</a> / <a href="/${cat.slug}/">${esc(cat.name)}</a></p>
  <p class="kicker"><span class="dot"></span>experiment no. ${esc(fm.no)} · ${esc(cat.name)} · updated ${esc(fm.updated)}</p>
  <h1>${esc(fm.title)}</h1>
  <p class="dek">${esc(fm.dek)}</p>
  <p class="byline">by the ${BRAND} team · ranked on specs, price and owner reviews · <a href="/how-we-rank/">how we rank</a></p>
  <p class="intro">${inline(list.intro)}</p>
  <div class="quick"><p class="qhead">quick picks</p><ol>${quick}</ol></div>
</div></section>
<section class="wrap how"><h2><span class="mono">// </span>what matters in ${esc(fm.focus)}</h2><p>${inline(list.how)}</p>${methodBox}</section>
<section class="wrap cards"><h2><span class="mono">// </span>the ranking</h2>${cards}</section>
<section class="wrap compare"><h2><span class="mono">// </span>compare all 10</h2>
<div class="tablewrap"><table><thead><tr><th>#</th><th>${esc(fm.item)}</th><th>best for</th>${head}<th>price</th><th>rating</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">prices checked ${checkedLabels.join(', ')}. "—" means the listing we read doesn't state it, so we left it blank instead of guessing. ratings are amazon star averages and counts on that date.</p></section>`;
  return layout({ title: fm.seo_title || fm.title, desc: fm.dek, body, cats, active: cat.slug });
}

function listCard(l, db, cats, withCat = true) {
  const top = db.products[l.picks[0].asin];
  const thumb = thumbOf(l);
  const cat = cats.find(c => c.slug === l.fm.category);
  const prices = l.picks.map(p => db.products[p.asin].price).filter(n => typeof n === 'number');
  return `<a class="listcard" href="${listUrl(l)}">
<div class="lthumb">${thumb ? `<img src="${thumb}" alt="">` : ''}</div>
<div class="ltext"><span class="lk">no. ${esc(l.fm.no)}${withCat ? ' · ' + esc(cat.name) : ''}</span><h3>${esc(l.fm.title)}</h3><p>${esc(l.fm.dek)}</p>
<span class="lmeta">10 picks · $${Math.floor(Math.min(...prices))}–$${Math.ceil(Math.max(...prices))} · #1 ${esc(top.name)} · updated ${esc(l.fm.updated)}</span><span class="go">read the ranking →</span></div></a>`;
}

function renderHome(lists, db, cfg) {
  const cats = cfg.categories;
  const latest = [...lists].sort((a, b) => b.fm.no.localeCompare(a.fm.no));
  const tiles = cats.map(c => {
    const ls = lists.filter(l => l.fm.category === c.slug);
    const img = ls[0] ? thumbOf(ls[0]) : '';
    return `<a class="cattile" href="/${c.slug}/"><span class="ccode">${esc(c.code)}</span><div class="cimg">${img ? `<img src="${img}" alt="">` : ''}</div><h3>${esc(c.name)}</h3><p>${esc(c.blurb)}</p><span class="lmeta">${ls.length} list${ls.length === 1 ? '' : 's'} live · ${c.next.length} in the lab</span></a>`;
  }).join('') + cfg.coming.map(c => `<div class="cattile soon-tile"><span class="ccode">··</span><h3>${esc(c.name)}</h3><p>${c.lists.map(esc).join(' · ')}</p><span class="lmeta">in the lab</span></div>`).join('');
  const next = cats.flatMap(c => c.next.map(t => `<li>${esc(t)} <span>${esc(c.name)}</span></li>`)).join('');
  const body = `<section class="hero home"><div class="wrap">
<p class="kicker"><span class="dot"></span>top-10 gadget lists · refreshed weekly</p>
<h1>the gear you're about to buy, ranked honestly.</h1>
<p class="dek">${BRAND} ranks espresso machines, robot vacuums, leaf blowers and more with one method in every category: specs, price and owner reviews. we re-check prices every week and never fake a lab test.</p>
<p class="byline"><a href="/how-we-rank/">see exactly how we rank →</a></p></div></section>
<section class="wrap" id="categories"><h2><span class="mono">// </span>categories</h2><div class="catgrid">${tiles}</div></section>
<section class="wrap" id="lists"><h2><span class="mono">// </span>latest lists</h2><div class="listgrid">${latest.map(l => listCard(l, db, cats)).join('')}</div>
<div class="soon"><p class="qhead">next up in the lab</p><ul>${next}</ul></div></section>`;
  return layout({ title: `${BRAND}: gadgets and home gear, ranked honestly`, desc: 'honest top-10 lists for espresso machines, robot vacuums, leaf blowers and more, ranked on specs, price and owner reviews. refreshed weekly.', body, cats, active: '' });
}

function renderHub(cat, lists, db, cats) {
  const ls = lists.filter(l => l.fm.category === cat.slug);
  const body = `<section class="hero"><div class="wrap">
<p class="crumbs"><a href="/">home</a> / ${esc(cat.name)}</p>
<p class="kicker"><span class="dot"></span>category ${esc(cat.code)} · ${ls.length} list${ls.length === 1 ? '' : 's'}</p>
<h1>${esc(cat.name)}, ranked.</h1>
<p class="dek">${esc(cat.blurb)} every list here uses the same ${BRAND} method as the rest of the site.</p>
<p class="byline"><a href="/how-we-rank/">how we rank →</a></p></div></section>
<section class="wrap"><h2><span class="mono">// </span>lists</h2><div class="listgrid">${ls.map(l => listCard(l, db, cats, false)).join('')}</div>
<div class="soon"><p class="qhead">next up in ${esc(cat.name)}</p><ul>${cat.next.map(t => `<li>${esc(t)} <span>in the lab</span></li>`).join('')}</ul></div></section>`;
  return layout({ title: `${cat.name}: top-10 lists · ${BRAND}`, desc: `${BRAND} ${cat.name} lists: ${cat.blurb}`, body, cats, active: cat.slug });
}

function renderMethod(cats) {
  const body = `<section class="wrap prose"><p class="crumbs"><a href="/">home</a> / how we rank</p><h1>how we rank</h1>
<p class="dek">every ${BRAND} list, from espresso machines to leaf blowers, is built the same way by the same team. here's the whole method, including what we don't do.</p>
<h2>1. shortlist</h2><p>we start from amazon's best-seller lists for the category, plus brand-name listings when the best-seller list is crowded with unbranded products. we keep products with a real ratings history and a current price.</p>
<h2>2. read the specs</h2><p>for each category we pick the few specs that actually change the experience, like temperature control and portafilter size for espresso, navigation and dock features for robot vacuums, or airflow, air speed and battery for leaf blowers. we take them from each product's listing. when a listing doesn't state a spec, we show "—" instead of guessing.</p>
<h2>3. weigh price</h2><p>we compare what you get against what it costs today. prices move constantly, so every price on the site shows the date we saw it.</p>
<h2>4. weigh owner reviews</h2><p>we use the amazon star rating and the number of ratings behind it. a 4.6 from 70 people counts for less than a 4.4 from 40,000, and we flag products with few ratings so far.</p>
<h2>5. write the verdict</h2><p>every pick gets the same three things: a "best for" label, our verdict, and <b>the catch</b>, the main reason it might not be right for you.</p>
<h2>6. re-check weekly</h2><p>we re-check prices and ratings every week and update the date on the page.</p>
<h2>what we don't do</h2><p>we don't test products hands-on, and we never claim to. no fake lab results, no invented scores. our name is a nod to the method, not a claim that we run a lab. some links may earn us a commission (<a href="/disclosure/">disclosure</a>). that never changes the order.</p></section>`;
  return layout({ title: `how we rank · ${BRAND}`, desc: `how ${BRAND} ranks every list: specs, price and owner reviews, re-checked weekly. no hands-on testing claims.`, body, cats, active: 'method' });
}

const redirect = to => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>moved</title><link rel="canonical" href="${to}"><meta http-equiv="refresh" content="0; url=${to}"><meta name="robots" content="noindex"></head><body><p>this page moved to <a href="${to}">${to}</a>.</p><p><small>as an amazon associate we may earn from qualifying purchases. <a href="/disclosure/">affiliate disclosure</a>.</small></p></body></html>`;
const write = (rel, html) => { const f = path.join(DIST, rel, 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

// ---------- build ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.cpSync(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true });
const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/categories.json'), 'utf8'));
const cats = cfg.categories;
const dir = path.join(ROOT, 'content/lists');
const lists = fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => parseList(fs.readFileSync(path.join(dir, f), 'utf8'), f));
for (const l of lists) {
  const cat = cats.find(c => c.slug === l.fm.category);
  if (!cat) throw new Error(`${l.fm.slug}: unknown category ${l.fm.category}`);
  for (const p of l.picks) {
    const d = db.products[p.asin];
    if (!d) throw new Error(`${l.fm.slug}: missing product ${p.asin}`);
    if (d.category !== l.fm.category) throw new Error(`${p.asin} is ${d.category}, list is ${l.fm.category}`);
    if (!db.checked_labels[d.checked]) throw new Error(`${p.asin}: no label for checked date ${d.checked}`);
  }
  write(listUrl(l), renderList(l, db, cat, cats));
}
for (const c of cats) write(`/${c.slug}/`, renderHub(c, lists, db, cats));
write('/', renderHome(lists, db, cfg));
write('/how-we-rank/', renderMethod(cats));
write('/disclosure/', layout({ title: `disclosure · ${BRAND}`, desc: 'how top ten lab makes money', cats, active: '', body: `<section class="wrap prose"><h1>disclosure</h1><p>some links on this site may be affiliate links. if you buy through them we may earn a commission at no extra cost to you. this never affects which products we pick or how we rank them. see <a href="/how-we-rank/">how we rank</a>.</p></section>` }));
write('/about/', redirect('/how-we-rank/'));
// legacy flat url from the first preview -> new category url (on render, mirror these as redirect routes in render.yaml)
for (const l of lists) if (l.fm.slug === 'best-espresso-machines-under-500') write(`/${l.fm.slug}/`, redirect(listUrl(l)));
// public: allow indexing + sitemap
const SITE_URL = (process.env.SITE_URL || 'https://top-ten-lab.onrender.com').replace(/\/$/, '');
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
const urls = ['/', ...cats.map(c => `/${c.slug}/`), ...lists.map(listUrl), '/how-we-rank/', '/disclosure/'];
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE_URL}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`built ${lists.length} lists in ${cats.length} categories -> ${DIST}`);
lists.forEach(l => console.log('  ' + listUrl(l)));
