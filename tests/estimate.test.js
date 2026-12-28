/* node --test tests/estimate.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PLANS, EXTRA, estimate, note } = require('../js/estimate.js');
const html = fs.readFileSync(path.join(__dirname, '../pricing.html'), 'utf8');
const plan = (r, id) => r.plans.find((p) => p.id === id);

test('prices are the ones on the pricing page', () => {
  for (const p of PLANS) {
    const card = html.slice(html.indexOf(`<h3>${p.name}</h3>`)).split('</article>')[0];
    assert.ok(card.includes(`<b>$${p.monthly.toLocaleString('en-US')}</b>`), p.name);
    assert.ok(card.includes(p.setup ? `$${p.setup.toLocaleString('en-US')} one-off setup` : 'No setup fee'), p.name);
    assert.ok(card.includes(`Up to ${p.accounts.toLocaleString('en-US')} live accounts`), p.name);
  }
  assert.match(html, new RegExp(`Extra live accounts</td><td class="us">\\$${EXTRA.account} / account`));
  assert.match(html, new RegExp(`Additional LP connection[^<]*</td><td class="us">\\$${EXTRA.lp} `));
  assert.match(html, new RegExp(`MCP server add-on[^<]*</td><td class="us">\\$${EXTRA.mcp} `));
  assert.match(html, new RegExp(`Prop firm module[^<]*</td><td class="us">\\$${EXTRA.prop} `));
  assert.match(html, new RegExp(`Forex CRM or Prop CRM[^<]*</td><td class="us">from \\$${EXTRA.crm} `));
  assert.match(html, /LP bridge connections<\/td><td>1<\/td><td class="us">3<\/td><td>Unlimited/);
  assert.match(html, /Annual prepayment saves 15%/);
});

test('small broker with no special needs: Standard, no setup', () => {
  const r = estimate({ accounts: 300, lps: 1 });
  assert.equal(r.best, 'standard');
  assert.deepEqual([plan(r, 'standard').monthly, plan(r, 'standard').firstYear], [990, 11880]);
});

test('extra accounts and LPs are added', () => {
  const r = estimate({ accounts: 1500, lps: 5 });
  assert.equal(plan(r, 'standard').monthly, 990 + 1200 * 2 + 4 * 250);
  assert.equal(plan(r, 'whitelabel').monthly, 1990 + 500 * 2 + 2 * 250);
  assert.equal(plan(r, 'premium').monthly, 3490);
});

test('needs rule plans out and say why', () => {
  const r = estimate({ accounts: 200, lps: 1, brand: true, engine: true });
  assert.equal(r.best, 'premium');
  assert.deepEqual(plan(r, 'standard').missing, ['your own brand', 'in-house matching engine']);
  assert.equal(plan(r, 'whitelabel').fits, false);
});

test('MCP is paid on White Label and included in Premium', () => {
  const r = estimate({ accounts: 900, lps: 2, mcp: true, prop: true, crm: true });
  assert.equal(plan(r, 'whitelabel').monthly, 1990 + 490 + 690 + 490);
  assert.equal(plan(r, 'premium').monthly, 3490 + 690 + 490);
});

test('yearly payment takes 15% off the licence only', () => {
  const r = estimate({ accounts: 1100, lps: 1, annual: true });
  assert.equal(plan(r, 'whitelabel').monthly, 1990 * 0.85 + 200);
});

test('large brokers are pointed to the Full Licence; odd input does not break it', () => {
  assert.equal(estimate({ accounts: 12000, lps: 1 }).full, true);
  const r = estimate({ accounts: '', lps: '-4' });
  assert.deepEqual([r.accounts, r.lps], [1, 1]);
});

test('note for sales carries the numbers', () => {
  const r = estimate({ accounts: 1200, lps: 1 });
  assert.equal(note(r, plan(r, 'whitelabel')), 'Estimate from the pricing page: White Label\n1,200 live accounts, 1 liquidity provider\nLicence: $1,990 / month\n200 extra accounts: $400 / month\nTotal: $2,390 / month, setup $3,500, first year $32,180');
});
