/* Contact form: builds a message and opens WhatsApp or the email app. Nothing is sent to or stored on this website. */
(function () {
  const form = document.querySelector('[data-contact-form]');
  if (!form) return;
  const WA = '447452023861';
  const EMAIL = 'info@codingailabs.com';
  const err = form.querySelector('[data-form-error]');

  // Preselect plan from ?plan=
  const plan = new URLSearchParams(location.search).get('plan');
  const map = { standard: 'Standard Licence', whitelabel: 'White Label', premium: 'Premium Licence', full: 'Full Licence' };
  if (plan && map[plan]) form.plan.value = map[plan];

  // An estimate made on the pricing page lands in the message, where the visitor can still change it.
  const estimate = new URLSearchParams(location.search).get('estimate');
  if (estimate && !form.elements.message.value) form.elements.message.value = estimate.slice(0, 800);

  let via = 'whatsapp';
  form.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', () => (via = b.dataset.send)));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements;
    const bad = [];
    f.name.setAttribute('aria-invalid', String(!f.name.value.trim()));
    if (!f.name.value.trim()) bad.push('your name');
    const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim());
    f.email.setAttribute('aria-invalid', String(!okEmail));
    if (!okEmail) bad.push('a valid email');
    if (!f.consent.checked) bad.push('your consent');
    if (bad.length) {
      err.textContent = 'Please add ' + bad.join(', ') + '.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    const lines = [
      '6 Trader enquiry — ' + f.plan.value,
      'Name: ' + f.name.value.trim(),
      f.company.value.trim() && 'Company: ' + f.company.value.trim(),
      'Email: ' + f.email.value.trim(),
      f.phone.value.trim() && 'Phone: ' + f.phone.value.trim(),
      'Business: ' + f.type.value,
      f.message.value.trim() && '\n' + f.message.value.trim(),
    ].filter(Boolean);
    const text = lines.join('\n');
    if (via === 'email') {
      location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('6 Trader enquiry — ' + f.plan.value) + '&body=' + encodeURIComponent(text);
    } else {
      window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  });
})();
