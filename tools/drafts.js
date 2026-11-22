// renders each list to a standalone markdown draft in ../drafts/<slug>.md (same source as the site)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/products.json'), 'utf8'));
const dir = path.join(ROOT, 'content/lists');
const money = n => typeof n === 'number' ? '$' + n.toFixed(2) : '—';
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md'))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const fm = {}; src.match(/^---\n([\s\S]*?)\n---/)[1].split('\n').forEach(l => { const i = l.indexOf(':'); fm[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  const cols = fm.columns.split(',').map(c => c.split('=').map(s => s.trim()));
  const blocks = src.split(/^---\n[\s\S]*?\n---\n/)[1].split(/^::/m).map(b => b.trim()).filter(Boolean);
  const get = h => (blocks.find(b => b.startsWith(h)) || '').split('\n').slice(1).join('\n').trim();
  const picks = blocks.filter(b => b.startsWith('pick')).map(b => { const [h, ...rest] = b.split('\n'); const [r, a, label] = h.replace(/^pick\s+/, '').split('|').map(s => s.trim()); const body = rest.join('\n').trim(); const ci = body.search(/^catch:/m); return { r, a, label, verdict: body.slice(0, ci).trim(), cat: body.slice(ci + 6).trim(), d: db.products[a] }; });
  const L = [`# ${fm.seo_title || fm.title}`, '', `*${fm.category} · experiment no. ${fm.no} · updated ${fm.updated} · by the top ten lab team*`, '',
    '> **disclosure:** top ten lab may earn a commission if you buy through links on this page, at no extra cost to you. it never changes the ranking. we rank on specs, price and owner reviews and don\'t claim hands-on testing. [how we rank](/how-we-rank/)', '',
    fm.dek, '', get('intro'), '', '## quick picks', '', ...picks.slice(0, 3).map(p => `- **#${p.r} ${p.label}:** ${p.d.name} (${money(p.d.price)})`), '',
    `## what matters in ${fm.focus}`, '', get('howwepicked'), '', 'every list uses the same top ten lab method: shortlist, read the specs, weigh price, weigh owner reviews, re-check prices weekly. [read how we rank](/how-we-rank/)', '', '## the ranking', ''];
  for (const p of picks) {
    const d = p.d;
    L.push(`### ${p.r}. ${d.name}${d.model ? ' (' + d.model + ')' : ''}: ${p.label}`, '', `**${money(d.price)}** (checked ${db.checked_labels[d.checked]}) · ${d.rating}★ from ${d.ratings_count.toLocaleString('en-US')} amazon ratings${d.low_ratings ? ' · ⚠ few ratings so far' : ''}`, '',
      `**our verdict:** ${p.verdict}`, '', `**the catch:** ${p.cat}`, '', ...d.specs.map(s => `- ${s}`), '', `[check price on amazon →](${d.url})`, '');
  }
  L.push('## compare all 10', '', `| # | ${fm.item} | best for | ${cols.map(c => c[1]).join(' | ')} | price | rating |`, `|---|---|---|${cols.map(() => '---').join('|')}|---|---|`,
    ...picks.map(p => `| ${p.r} | ${p.d.name} | ${p.label.replace(/^best (for )?/, '')} | ${cols.map(c => p.d.attrs[c[0]] || '—').join(' | ')} | ${money(p.d.price)} | ${p.d.rating} (${p.d.ratings_count.toLocaleString('en-US')}) |`), '',
    `prices checked ${[...new Set(picks.map(p => db.checked_labels[p.d.checked]))].join(', ')} (${db.sources[fm.category]}). "—" means the listing doesn't state it. links are plain, untagged amazon product links; no stock or link checks yet.`);
  fs.writeFileSync(path.join(ROOT, '..', 'drafts', fm.slug + '.md'), L.join('\n') + '\n');
  console.log('draft', fm.slug);
}
