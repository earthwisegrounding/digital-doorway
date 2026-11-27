/* Market Compass Group: site behaviour. No dependencies. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Footer year ---------- */
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Header ---------- */
  const header = $('[data-header]');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  const navToggle = $('[data-nav-toggle]');
  const navMenu = $('[data-nav-menu]');
  const setNav = (open) => {
    if (!navToggle || !navMenu) return;
    navToggle.setAttribute('aria-expanded', String(open));
    navMenu.classList.toggle('is-open', open);
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  navToggle?.addEventListener('click', () => setNav(navToggle.getAttribute('aria-expanded') !== 'true'));

  const subToggle = $('[data-sub-toggle]');
  const subItem = subToggle?.closest('.nav-item');
  const setSub = (open) => {
    if (!subToggle) return;
    subToggle.setAttribute('aria-expanded', String(open));
    subItem.classList.toggle('is-open', open);
  };
  subToggle?.addEventListener('click', (e) => { e.stopPropagation(); setSub(subToggle.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('click', (e) => { if (subItem && !subItem.contains(e.target)) setSub(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (subToggle?.getAttribute('aria-expanded') === 'true') { setSub(false); subToggle.focus(); }
    if (navToggle?.getAttribute('aria-expanded') === 'true') { setNav(false); navToggle.focus(); }
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', (mq) => { if (mq.matches) setNav(false); });

  /* ---------- Live clocks ---------- */
  const formatters = new Map();
  const fmt = (tz, style) => {
    const key = tz + style;
    if (!formatters.has(key)) {
      const opts = style === 'long'
        ? { timeZone: tz, hour: 'numeric', minute: '2-digit', weekday: 'long' }
        : { timeZone: tz, hour: 'numeric', minute: '2-digit', weekday: 'short' };
      formatters.set(key, new Intl.DateTimeFormat('en-US', opts));
    }
    return formatters.get(key);
  };
  const clocks = $$('[data-clock]');
  const tick = () => {
    const now = new Date();
    clocks.forEach((el) => {
      const style = el.dataset.clockFormat || 'short';
      const parts = fmt(el.dataset.clock, style).formatToParts(now);
      const get = (t) => parts.find((p) => p.type === t)?.value ?? '';
      const time = `${get('hour')}:${get('minute')} ${get('dayPeriod')}`;
      el.textContent = style === 'long' ? `${time} on ${get('weekday')}` : `${get('weekday')} ${time}`;
    });
  };
  if (clocks.length) {
    tick();
    setInterval(tick, 15000);
  }

  /* ---------- Homepage chart ---------- */
  const chart = $('[data-chart]');
  if (chart) {
    const needle = $('.rose .needle', chart);
    const routeGroup = $('.routes', chart);
    const paths = $$('.route', chart);
    const rows = $$('.route-row', chart);
    const markers = $$('.marker--route', chart);
    const list = $('[data-route-list]', chart);
    const heading = parseFloat(needle?.style.getPropertyValue('--bearing')) || 307;
    const bearings = Object.fromEntries(rows.map((r) => [r.dataset.route, parseFloat(r.dataset.bearing)]));
    let angle = heading;
    let pinned = null;

    const rotateTo = (target) => {
      const delta = ((((target - angle) % 360) + 540) % 360) - 180;
      angle += delta;
      needle?.style.setProperty('--bearing', `${angle}deg`);
    };
    const show = (id) => {
      routeGroup?.classList.toggle('has-active', Boolean(id));
      paths.forEach((p) => p.classList.toggle('is-active', p.dataset.route === id));
      rows.forEach((r) => r.classList.toggle('is-active', r.dataset.route === id));
      markers.forEach((m) => m.classList.toggle('is-active', m.dataset.route === id));
      rotateTo(id ? bearings[id] : heading);
    };
    const pin = (id) => {
      pinned = pinned === id ? null : id;
      rows.forEach((r) => r.setAttribute('aria-pressed', String(r.dataset.route === pinned)));
      show(pinned ?? id);
    };
    const hoverCapable = window.matchMedia('(hover: hover)').matches;

    [...rows, ...markers].forEach((el) => {
      const id = el.dataset.route;
      if (hoverCapable) el.addEventListener('mouseenter', () => show(id));
      el.addEventListener('focus', () => show(id));
      el.addEventListener('click', () => pin(id));
    });
    const release = (e) => {
      const container = e.currentTarget;
      if (e.type === 'focusout' && container.contains(e.relatedTarget)) return;
      show(pinned);
    };
    list?.addEventListener('mouseleave', release);
    list?.addEventListener('focusout', release);
    markers.forEach((m) => { m.addEventListener('mouseleave', release); m.addEventListener('blur', () => show(pinned)); });
  }

  /* ---------- Contact form ---------- */
  const form = $('[data-inquiry-form]');
  if (form) {
    const hint = $('[data-hint]', form);
    const status = $('[data-form-status]', form.parentElement);
    const submit = $('button[type="submit"]', form);
    const HINTS = {
      'Sourcing & Outsourcing': 'Helpful to include: your requirements, estimated volume and timeline.',
      'Business Development': 'Helpful to include: what you sell, who you want to reach and which market you want to enter.',
      'Strategic Opportunities': 'Helpful to include: a brief overview of the opportunity, your objectives and your timeline.',
      'General Inquiry': 'Tell us briefly how we can help.',
    };
    const PREFILL = { sourcing: 'Sourcing & Outsourcing', development: 'Business Development', strategic: 'Strategic Opportunities', general: 'General Inquiry' };
    const MESSAGES = {
      name: 'Enter your name.',
      email: 'Enter an email address, like name@company.com.',
      service: 'Choose an area of interest.',
      message: 'Enter a message of at least 10 characters.',
      consent: 'Confirm that we may contact you about this inquiry.',
    };

    const showHint = (value) => {
      if (!hint) return;
      hint.textContent = HINTS[value] || '';
      hint.hidden = !HINTS[value];
    };
    const preset = PREFILL[new URLSearchParams(location.search).get('service')];
    if (preset) {
      const radio = $$('input[name="service"]', form).find((r) => r.value === preset);
      if (radio) { radio.checked = true; showHint(preset); }
    }
    form.addEventListener('change', (e) => {
      if (e.target.name === 'service') showHint(e.target.value);
      clearError(e.target);
    });
    form.addEventListener('input', (e) => clearError(e.target));

    function fieldOf(input) { return input.closest('.field') || input.closest('.consent-field'); }
    function clearError(input) {
      const field = input && fieldOf(input);
      if (field && field.classList.contains('has-error') && (input.validity?.valid ?? true)) {
        field.classList.remove('has-error');
        input.removeAttribute('aria-invalid');
      }
    }
    function validate() {
      let first = null;
      const checked = new Set();
      $$('input, textarea', form).forEach((input) => {
        if (!input.name || input.name === 'bot-field' || checked.has(input.name)) return;
        checked.add(input.name);
        const group = input.type === 'radio' ? $$(`input[name="${input.name}"]`, form) : [input];
        const valid = group.every((i) => i.checkValidity());
        const field = fieldOf(input);
        const error = field && $('.field-error', field);
        if (!valid) {
          field?.classList.add('has-error');
          group.forEach((i) => i.setAttribute('aria-invalid', 'true'));
          if (error) error.textContent = MESSAGES[input.name] || 'Check this field.';
          first = first || group[0];
        } else {
          field?.classList.remove('has-error');
          group.forEach((i) => i.removeAttribute('aria-invalid'));
        }
      });
      if (first) first.focus();
      return !first;
    }

    const mailtoFor = (data) => {
      const subject = `Inquiry: ${data.get('service')}`;
      const lines = [
        data.get('message'),
        '',
        `Name: ${data.get('name')}`,
        `Email: ${data.get('email')}`,
        data.get('company') ? `Company: ${data.get('company')}` : '',
        data.get('country') ? `Country: ${data.get('country')}` : '',
      ].filter((l, i) => l !== '' || i === 1);
      return `mailto:info@marketcompassgroup.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    };

    const succeed = (mode, data) => {
      const name = String(data.get('name') || '').trim().split(/\s+/)[0];
      const panel = document.createElement('div');
      panel.className = 'form-success';
      panel.setAttribute('tabindex', '-1');
      panel.innerHTML = mode === 'sent'
        ? `<h2>Inquiry sent</h2><p>Thank you${name ? `, ${escapeHtml(name)}` : ''}. Your inquiry about ${escapeHtml(data.get('service'))} is with us, and we’ll reply to ${escapeHtml(data.get('email'))}.</p>`
        : `<h2>Your email is ready to send</h2><p>We opened your email app with your inquiry addressed to info@marketcompassgroup.com. Press send there to reach us.</p><p>If nothing opened, email <a href="mailto:info@marketcompassgroup.com">info@marketcompassgroup.com</a> directly.</p>`;
      form.hidden = true;
      status.replaceChildren(panel);
      panel.focus();
    };
    const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validate()) return;
      const data = new FormData(form);
      if (data.get('bot-field')) return;
      submit.setAttribute('aria-busy', 'true');
      submit.textContent = 'Sending…';
      const endpoint = form.dataset.endpoint;
      try {
        const res = endpoint
          ? await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
          : await fetch(form.getAttribute('action') || '/', {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: new URLSearchParams(data).toString(),
            });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        succeed('sent', data);
      } catch {
        // No form service connected on this host: hand the inquiry to the visitor's email app.
        window.location.href = mailtoFor(data);
        succeed('mailto', data);
      } finally {
        submit.removeAttribute('aria-busy');
        submit.textContent = 'Send inquiry';
      }
    });
  }
})();
