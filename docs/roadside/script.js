// Mile Marker Roadside: form validation, location lookup and request submission.

// ---------- Keep aria-invalid in step with :user-invalid ----------
// Errors appear only after someone has interacted with a field, and screen
// readers hear the same thing sighted users see.

const linkError = (el, shown) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
};

const announcer = document.createElement('div');
announcer.setAttribute('aria-live', 'polite');
announcer.className = 'visually-hidden';
document.body.append(announcer);
let announceTimer;
let announcedField;

const spokenText = (node) => {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  return copy.textContent.replace(/\s+/g, ' ').trim();
};

const fieldLabel = (el) => {
  if (el.type === 'radio') {
    const legend = el.closest('fieldset')?.querySelector('legend');
    return legend ? spokenText(legend) : '';
  }
  return el.labels?.[0] ? spokenText(el.labels[0]) : '';
};

const announceError = (el) => {
  const error = document.getElementById(el.dataset.error);
  if (!error) return;
  const label = fieldLabel(el);
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = el;
  announceTimer = setTimeout(() => {
    announcer.textContent = (label ? `${label}: ` : '') + spokenText(error);
  }, 500);
};

const flagged = new WeakSet();
const announced = new WeakSet();

const syncAria = (el, announce = false) => {
  if (!el.matches?.('input, select, textarea') || el.type === 'hidden') return;
  const invalid = el.matches(':user-invalid');
  if (invalid) {
    if (announce && !announced.has(el)) {
      announceError(el);
      announced.add(el);
    }
    el.setAttribute('aria-invalid', 'true');
    linkError(el, true);
    flagged.add(el);
  } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
    el.setAttribute('aria-invalid', 'false');
    linkError(el, false);
    flagged.delete(el);
    announced.delete(el);
    if (announcedField === el) {
      clearTimeout(announceTimer);
      announcer.textContent = '';
    }
  }
};

// Radio buttons share one validity state, so sync the whole group together.
const syncGroup = (el, announce) => {
  if (el.type === 'radio' && el.form && el.name) {
    el.form.querySelectorAll(`input[type="radio"][name="${CSS.escape(el.name)}"]`)
      .forEach((radio) => syncAria(radio, announce && radio === el));
  } else {
    syncAria(el, announce);
  }
};

document.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));
document.addEventListener('blur', (e) => syncGroup(e.target, true), true);
document.addEventListener('input', (e) => {
  if (e.target.hasAttribute?.('aria-invalid')) syncGroup(e.target);
});
document.addEventListener('change', (e) => syncGroup(e.target, true), true);
document.addEventListener('invalid', (e) => {
  announced.add(e.target);
  syncAria(e.target);
}, true);
document.addEventListener('reset', (e) => {
  setTimeout(() => [...e.target.elements].forEach((el) => syncAria(el)));
}, true);

// ---------- Request form ----------

const form = document.getElementById('request-form');

if (form) {
  const locateButton = document.getElementById('locate');
  const locationInput = document.getElementById('location');
  const locateStatus = document.getElementById('locate-status');
  const latInput = document.getElementById('latitude');
  const lngInput = document.getElementById('longitude');
  const formError = document.getElementById('form-error');
  const submitButton = form.querySelector('[type="submit"]');
  const done = document.getElementById('request-done');
  const phoneDisplay = '(555) 555-0147';

  // Use my location
  if (!('geolocation' in navigator)) {
    locateButton.hidden = true;
  } else {
    const setStatus = (text, problem = false) => {
      locateStatus.textContent = text;
      locateStatus.classList.toggle('is-problem', problem);
    };

    locateButton.addEventListener('click', () => {
      locateButton.disabled = true;
      setStatus('Finding your location…');

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const lat = coords.latitude.toFixed(5);
          const lng = coords.longitude.toFixed(5);
          const feet = Math.round(coords.accuracy * 3.28084);
          latInput.value = lat;
          lngInput.value = lng;
          locationInput.value = `GPS ${lat}, ${lng} (within ${feet.toLocaleString()} ft)`;
          locationInput.dispatchEvent(new Event('input', { bubbles: true }));
          syncAria(locationInput);
          setStatus('Location added. If you can see an exit number or mile marker, add it too.');
          locateButton.disabled = false;
        },
        (err) => {
          const fallback = 'Type the road and the nearest exit, mile marker or cross street instead.';
          setStatus(
            err.code === err.PERMISSION_DENIED
              ? `Location access is turned off for this site. ${fallback}`
              : `We couldn’t find your location. ${fallback}`,
            true
          );
          locateButton.disabled = false;
          locationInput.focus();
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
      );
    });

    // If someone edits the GPS text by hand, keep the coordinates only while it's still there.
    locationInput.addEventListener('input', () => {
      if (!locationInput.value.startsWith('GPS ')) {
        latInput.value = '';
        lngInput.value = '';
      }
    });
  }

  // Send request. Native validation runs first and moves focus to the first
  // field that needs fixing, so this only runs once everything is filled in.
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';

    try {
      // data-demo skips the network call so the page can be previewed without a backend.
      if (!form.hasAttribute('data-demo')) {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`Request failed: ${response.status}`);
      }

      document.getElementById('done-phone').textContent = form.elements.phone.value.trim();
      form.hidden = true;
      done.hidden = false;
      done.querySelector('h3').focus({ preventScroll: true });
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      done.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    } catch {
      formError.textContent = `Your request didn’t go through. Call us at ${phoneDisplay}, or try sending it again.`;
      formError.hidden = false;
      submitButton.disabled = false;
      submitButton.textContent = 'Send request';
    }
  });
}
