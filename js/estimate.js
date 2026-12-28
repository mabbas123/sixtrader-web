/* Price estimate on the pricing page. Same prices as the tables on that page: tests/estimate.test.js compares the two. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SixEstimate = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const PLANS = [
    { id: 'standard', name: 'Standard Licence', monthly: 990, setup: 0, accounts: 300, lps: 1 },
    { id: 'whitelabel', name: 'White Label', monthly: 1990, setup: 3500, accounts: 1000, lps: 3 },
    { id: 'premium', name: 'Premium Licence', monthly: 3490, setup: 7500, accounts: 5000, lps: Infinity },
  ];
  const EXTRA = { account: 2, lp: 250, mcp: 490, prop: 690, crm: 490 };
  const ANNUAL = 0.15;
  const FULL_FROM = 10000; // above this the estimate points to the Full Licence, which has its own quote

  // Needs that some plans do not cover, taken from the "What's included" table.
  const NEEDS = {
    brand: { label: 'your own brand', not: ['standard'] },
    book: { label: 'B-book or hybrid execution', not: ['standard'] },
    ai: { label: 'AI trading assistant', not: ['standard'] },
    mcp: { label: 'MCP server', not: ['standard'] },
    dedicated: { label: 'dedicated servers', not: ['standard', 'whitelabel'] },
    engine: { label: 'in-house matching engine', not: ['standard', 'whitelabel'] },
  };

  const whole = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v)) || min));

  function estimate(input) {
    const accounts = whole(input.accounts, 1, 1000000);
    const lps = whole(input.lps, 1, 50);
    const plans = PLANS.map((p) => {
      const missing = Object.keys(NEEDS).filter((k) => input[k] && NEEDS[k].not.includes(p.id)).map((k) => NEEDS[k].label);
      const licence = input.annual ? p.monthly * (1 - ANNUAL) : p.monthly;
      const lines = [[input.annual ? 'Licence, paid yearly' : 'Licence', licence]];
      const extraAccounts = Math.max(0, accounts - p.accounts);
      const extraLps = Math.max(0, lps - p.lps);
      if (extraAccounts) lines.push([extraAccounts.toLocaleString('en-US') + ' extra accounts', extraAccounts * EXTRA.account]);
      if (extraLps) lines.push([extraLps + ' extra LP connection' + (extraLps > 1 ? 's' : ''), extraLps * EXTRA.lp]);
      if (input.mcp && p.id === 'whitelabel') lines.push(['MCP server', EXTRA.mcp]);
      if (input.prop) lines.push(['Prop firm module', EXTRA.prop]);
      if (input.crm) lines.push(['CRM, from', EXTRA.crm]);
      const monthly = lines.reduce((sum, l) => sum + l[1], 0);
      return { id: p.id, name: p.name, fits: missing.length === 0, missing, lines, monthly, setup: p.setup, firstYear: p.setup + monthly * 12 };
    });
    const best = plans.filter((p) => p.fits).sort((a, b) => a.firstYear - b.firstYear)[0];
    return { accounts, lps, annual: !!input.annual, plans, best: best ? best.id : null, full: accounts > FULL_FROM };
  }

  const usd = (n) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });

  function note(result, plan) {
    return [
      'Estimate from the pricing page: ' + plan.name,
      result.accounts.toLocaleString('en-US') + ' live accounts, ' + result.lps + ' liquidity provider' + (result.lps > 1 ? 's' : ''),
      ...plan.lines.map((l) => l[0] + ': ' + usd(l[1]) + ' / month'),
      'Total: ' + usd(plan.monthly) + ' / month, setup ' + usd(plan.setup) + ', first year ' + usd(plan.firstYear),
    ].join('\n');
  }

  function start(form, out) {
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
    const read = () => {
      const f = form.elements;
      const o = { accounts: f.accounts.value, lps: f.lps.value };
      ['brand', 'book', 'ai', 'mcp', 'dedicated', 'engine', 'prop', 'crm', 'annual'].forEach((k) => (o[k] = f[k].checked));
      return o;
    };
    const draw = () => {
      const r = estimate(read());
      out.textContent = '';
      r.plans.forEach((p) => {
        const best = p.id === r.best && !r.full;
        const card = el('article', 'est-card' + (best ? ' is-best' : '') + (p.fits ? '' : ' is-off'));
        if (best) card.appendChild(el('div', 'plan-tag', 'Lowest first-year cost'));
        card.appendChild(el('h3', '', p.name));
        if (!p.fits) {
          card.appendChild(el('p', 'est-miss', 'Does not include: ' + p.missing.join(', ') + '.'));
          out.appendChild(card);
          return;
        }
        const price = el('div', 'plan-price');
        price.append(el('b', '', usd(p.monthly)), el('span', '', '/ month'));
        card.append(price, el('div', 'plan-setup', (p.setup ? usd(p.setup) + ' one-off setup' : 'No setup fee') + ' · ' + usd(p.firstYear) + ' in the first year'));
        const list = el('ul', 'est-lines');
        p.lines.forEach((l) => { const li = el('li'); li.append(el('span', '', l[0]), el('b', '', usd(l[1]))); list.appendChild(li); });
        const go = el('a', 'btn ' + (best ? 'btn-primary' : 'btn-secondary'), 'Ask for this quote');
        go.href = 'contact.html?plan=' + p.id + '&estimate=' + encodeURIComponent(note(r, p));
        card.append(list, go);
        out.appendChild(card);
      });
      if (r.full) {
        const more = el('p', 'est-full', 'With more than ' + FULL_FROM.toLocaleString('en-US') + ' accounts a Full Licence usually fits better. It has no account limit and is quoted individually. ');
        const a = el('a', '', 'Talk to sales');
        a.href = 'contact.html?plan=full';
        more.appendChild(a);
        out.appendChild(more);
      }
    };
    form.addEventListener('input', draw);
    form.addEventListener('submit', (e) => e.preventDefault());
    form.hidden = false;
    draw();
  }

  if (typeof document !== 'undefined') {
    const form = document.querySelector('[data-estimate]');
    const out = document.querySelector('[data-estimate-out]');
    if (form && out) start(form, out);
  }
  return { PLANS, EXTRA, ANNUAL, estimate, note, usd, start };
});
