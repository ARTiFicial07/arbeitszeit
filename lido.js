(() => {
  if (typeof window === 'undefined' || window.Lido) return;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const CHECK = '<svg class="l-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const WARN = '<svg class="l-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5M12 16.5v.01M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z"/></svg>';
  for (const name of ['--edge-s', '--edge-e']) try { CSS.registerProperty({ name, syntax: '<length-percentage>', inherits: true, initialValue: '0px' }); } catch {}
  let shadowApp;
  const home = () => document.querySelector('.l-app') || shadowApp || document.body;
  const hit = (e, sel) => e.composedPath().find(n => n.nodeType === 1 && n.matches(sel));
  const fire = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));

  let live;
  const say = text => {
    if (!live?.isConnected) {
      live = document.createElement('div');
      live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap'; live.setAttribute('role', 'status');
      document.body.append(live);
    }
    live.textContent = ''; setTimeout(() => { live.textContent = text; }, 40);
  };

  function tabs(list) {
    if (list._lTabs) return;
    let pill, now = null, asked = -1;
    const all = () => [...list.querySelectorAll('[role=tab]')].filter(t => !pill?.contains(t));
    const index = t => Math.max(0, t.findIndex(x => x.getAttribute('aria-selected') === 'true'));
    const place = t => {
      const el = t[now]; if (!el) return;
      const end = t.at(-1), w = Math.max(list.classList.contains('wide') ? list.clientWidth : 0, ...[t[0], end].map(x => x.offsetLeft + x.offsetWidth));
      pill.style.width = w + 'px';
      pill.style.setProperty('--edge-s', el.offsetLeft + 4 + 'px');
      pill.style.setProperty('--edge-e', w - el.offsetLeft - el.offsetWidth + 4 + 'px');
    };
    const sync = glide => {
      const t = all(); if (!t.length) return;
      if (!pill?.isConnected) {
        pill = document.createElement('div'); pill.className = 'l-tabs-pill'; pill.setAttribute('aria-hidden', 'true'); pill._h = ''; list.append(pill);
      }
      const html = t.map(x => `<span class="l-tab">${x.innerHTML.replace(/\sid="[^"]*"/g, '')}</span>`).join('');
      if (pill._h !== html) pill.innerHTML = pill._h = html;
      const next = index(t), was = now; now = next;
      if (glide && was !== null && was !== next && t[was]) list.dataset.dir = t[next].offsetLeft > t[was].offsetLeft ? 'end' : 'start';
      else if (!glide) delete list.dataset.dir;
      const shown = t[next].getAttribute('aria-controls');
      t.forEach((x, i) => {
        x.tabIndex = i === next ? 0 : -1; if (x.tagName === 'BUTTON' && !x.hasAttribute('type')) x.type = 'button';
        if (x.getAttribute('aria-selected') !== String(i === next)) x.setAttribute('aria-selected', i === next);
        const id = x.getAttribute('aria-controls'), panel = id && list.getRootNode().getElementById?.(id);
        if (panel && !list.hasAttribute('data-keep')) panel.hidden = id !== shown;
      });
      place(t); list.dataset.ready = '';
      if (was !== null && was !== next) list.scrollTo?.({ left: t[next].offsetLeft - (list.clientWidth - t[next].offsetWidth) / 2, behavior: 'smooth' });
    };
    const choose = (i, focus) => {
      const t = all(); if (!t[i] || t[i].disabled || t[i].getAttribute('aria-disabled') === 'true') return;
      if (focus) t[i].focus({ preventScroll: true });
      if (i === index(t)) return;
      if (list.dataset.lTabs !== 'manual') { t.forEach((x, k) => x.setAttribute('aria-selected', k === i)); sync(true); }
      fire(list, 'l-change', { tab: t[i], index: i });
    };
    list.addEventListener('click', e => { const t = hit(e, '[role=tab]'); if (t && list.contains(t)) choose(all().indexOf(t)); });
    list.addEventListener('keydown', e => {
      const t = all(), n = t.length, at = t.indexOf(hit(e, '[role=tab]')); if (at < 0) return;
      const to = { ArrowRight: (at + 1) % n, ArrowLeft: (at + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); choose(to, true); }
    });
    sync();
    const watch = new MutationObserver(ms => { if (ms.some(m => !pill?.contains(m.target) && !(m.type === 'childList' && [...m.addedNodes, ...m.removedNodes].every(n => n === pill)))) sync(ms.some(m => m.attributeName === 'aria-selected') || undefined); });
    watch.observe(list, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-selected'] });
    const still = () => { delete list.dataset.dir; place(all()); };
    new ResizeObserver(still).observe(list); document.fonts?.ready.then(still);
    list._lTabs = { sync };
  }

  document.addEventListener('change', e => {
    const s = hit(e, '.l-switch'); if (!s) return;
    s.classList.remove('squash'); void s.offsetWidth; s.classList.add('squash');
  });

  const controls = el => [...el.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].filter(c => !c.disabled && c.tabIndex >= 0);
  const stagger = el => [...el.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
  async function handoff(host, load, render, { bone, rows = 3, delay = 120, hold = 420, error = "Couldn't load this. Check your connection.", retry = 'Try again' } = {}) {
    host = typeof host === 'string' ? document.querySelector(host) : host;
    const inTable = host.tagName === 'TBODY', columns = inTable ? host.closest('table').querySelectorAll('thead tr:last-child > *').length || 1 : 0;
    bone ??= inTable ? `<tr>${'<td><span class="l-bone">Loading</span></td>'.repeat(columns)}</tr>` : '<div class="l-row"><div class="l-row-main"><b class="l-bone">Loading this row</b></div></div>';
    if (!inTable) host.classList.add('l-handoff');
    const run = host._lRun = {}, mine = () => host._lRun === run;
    host.setAttribute('aria-busy', 'true'); host.dataset.stale = '';
    const had = host.getRootNode().activeElement, spot = had && had !== host && host.contains(had) ? { name: had.id || had.getAttribute('aria-label'), at: controls(host).indexOf(had) } : null;
    let skel = null, since = 0;
    const timer = setTimeout(() => {
      if (!mine()) return;
      since = performance.now(); delete host.dataset.stale;
      if (inTable) { host.innerHTML = bone.repeat(rows); [...host.children].forEach(r => { r.classList.add('l-skel'); r.setAttribute('aria-hidden', 'true'); }); skel = host; return; }
      skel = document.createElement('div');
      skel.className = 'l-skel'; skel.setAttribute('aria-hidden', 'true');
      skel.innerHTML = bone.repeat(rows); host.replaceChildren(skel);
    }, delay);
    let html, data = null, failed = false;
    try { data = await load(); html = render(data); }
    catch (err) { failed = true; console.error(err); }
    clearTimeout(timer);
    if (!mine()) return null;
    if (skel) await wait(Math.max(0, hold - (performance.now() - since)));
    if (!mine()) return null;
    if (failed) html = `<div class="l-empty" role="alert"><p class="l-error">${WARN}${esc(error)}</p><button class="l-btn" type="button">${esc(retry)}</button></div>`;
    const box = inTable ? host : document.createElement('div');
    box.innerHTML = failed && inTable ? `<tr><td colspan="${columns}">${html}</td></tr>` : html; stagger(box);
    if (failed) box.querySelector('button').onclick = () => handoff(host, load, render, { bone, rows, delay, hold, error, retry });
    delete host.dataset.stale; host.setAttribute('aria-busy', 'false');
    if (!inTable) box.className = 'l-live';
    if (skel) {
      box.dataset.in = ''; if (!inTable) { stagger(skel); skel.dataset.out = ''; host.append(box); }
      setTimeout(() => { if (!inTable) skel.remove(); if (mine()) delete box.dataset.in; }, 720);
    } else if (!inTable) host.replaceChildren(box);
    if (spot && !box.contains(host.getRootNode().activeElement) && [null, document.body, host.getRootNode().host].includes(document.activeElement)) {
      const all = controls(box), to = all.find(c => (c.id || c.getAttribute('aria-label')) === spot.name) || all[Math.min(spot.at, all.length - 1)];
      if (to) to.focus({ preventScroll: true }); else { host.tabIndex = -1; host.focus({ preventScroll: true }); }
    }
    return failed ? null : data;
  }

  const word = (btn, html) => {
    let s = btn.querySelector(':scope > .l-go-say');
    if (!s) { s = document.createElement('span'); s.className = 'l-go-say'; s.setAttribute('aria-hidden', 'true'); btn.append(s); }
    s.innerHTML = html;
  };
  function reset(btn) {
    btn._lGo = null; btn.dataset.state = 'idle'; btn.removeAttribute('aria-disabled'); btn.style.minWidth = '';
    setTimeout(() => { const s = btn.querySelector(':scope > .l-go-say'); if (s && btn.dataset.state === 'idle') s.textContent = ''; }, 400);
  }
  async function progress(btn, task, { reset: back = 1800, hold = 0 } = {}) {
    if (btn._lHeld || btn.dataset.state === 'busy') return { ok: false, skipped: true };
    const stamp = btn._lGo = {}, mine = () => btn._lGo === stamp;
    btn.style.minWidth = btn.offsetWidth + 'px';
    btn.style.setProperty('--p', 0); btn.dataset.unknown = ''; btn.dataset.state = 'busy'; btn.setAttribute('aria-disabled', 'true');
    const busy = btn.dataset.busy || 'Working'; word(btn, esc(busy)); say(busy);
    const t0 = performance.now(); let ok = true, error;
    try { await task(v => { if (mine()) { delete btn.dataset.unknown; btn.style.setProperty('--p', Math.min(1, Math.max(0, v))); } }); }
    catch (err) { ok = false; error = err; console.error(err); }
    await wait(Math.max(0, 600 - (performance.now() - t0)));
    if (!mine()) return { ok, error };
    if (ok) { delete btn.dataset.unknown; btn.style.setProperty('--p', 1); await wait(280); }
    btn.removeAttribute('aria-disabled');
    const end = ok ? btn.dataset.done || 'Done' : btn.dataset.fail || 'Try again';
    word(btn, (ok ? CHECK : '') + esc(end)); btn.dataset.state = ok ? 'done' : 'failed'; say(ok ? end : `Failed. ${end}`);
    if (ok && hold) { btn._lHeld = true; await wait(hold); btn._lHeld = false; }
    if (ok && back) setTimeout(() => { if (mine()) reset(btn); }, Math.max(0, back - hold));
    return { ok, error };
  }

  let open = null;
  const items = m => [...m.querySelectorAll('[role^=menuitem]')].filter(i => !i.hidden && !i.disabled);
  function place(menu, trigger, side) {
    const r = trigger.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight, gap = 6, edge = 8;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const below = side ?? (r.bottom + gap + h <= innerHeight - edge || r.top < innerHeight - r.bottom);
    const x = Math.max(edge, Math.min(cx > innerWidth / 2 ? r.right - w : r.left, innerWidth - w - edge));
    const y = Math.max(edge, Math.min(below ? r.bottom + gap : r.top - gap - h, innerHeight - h - edge));
    menu.style.left = x + 'px'; menu.style.top = y + 'px';
    menu.style.setProperty('--ox', cx - x + 'px'); menu.style.setProperty('--oy', cy - y + 'px');
    return below;
  }
  function openMenu(trigger, last) {
    const menu = trigger.getRootNode().getElementById?.(trigger.dataset.lMenu) || document.getElementById(trigger.dataset.lMenu);
    if (!menu) return console.warn(`Lido: no menu with id "${trigger.dataset.lMenu}"`);
    closeMenu(false); clearTimeout(menu._lOff);
    fire(menu, 'l-open', { trigger });
    if (!menu.hasAttribute('popover')) menu.setAttribute('popover', 'manual');
    if (menu.showPopover && !menu.matches(':popover-open')) menu.showPopover();
    const below = place(menu, trigger);
    void menu.offsetWidth; menu.dataset.open = ''; trigger.setAttribute('aria-expanded', 'true');
    open = { menu, trigger, below };
    const it = items(menu); it[last ? it.length - 1 : 0]?.focus({ preventScroll: true });
  }
  function closeMenu(refocus = true) {
    if (!open) return;
    const { menu, trigger } = open; open = null;
    delete menu.dataset.open; trigger.setAttribute('aria-expanded', 'false');
    menu._lOff = setTimeout(() => { if (menu.isConnected && menu.matches(':popover-open')) menu.hidePopover(); }, 150);
    if (refocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  }

  function openDialog(d, from) {
    d = typeof d === 'string' ? from?.getRootNode().getElementById?.(d) || document.getElementById(d) : d; if (!d || d.open) return;
    delete d.dataset.closing; d.showModal();
    if (from) { const a = from.getBoundingClientRect(), b = d.getBoundingClientRect(); d.style.setProperty('--ox', a.left + a.width / 2 - b.left + 'px'); d.style.setProperty('--oy', a.top + a.height / 2 - b.top + 'px'); }
    if (!d._l) { d._l = true;
      d.addEventListener('cancel', e => { e.preventDefault(); closeDialog(d, ''); });
      d.addEventListener('pointerdown', e => { d._down = e.target === d; });
      d.addEventListener('click', e => { if (e.target === d && d._down) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(d, ''); } });
    }
  }
  function closeDialog(d, value) {
    if (!d.open || 'closing' in d.dataset) return; d.dataset.closing = '';
    setTimeout(() => { d.close(value); delete d.dataset.closing; fire(d, 'l-close', { value }); }, 140);
  }

  document.addEventListener('click', e => {
    const opens = hit(e, '[data-l-dialog]'); if (opens) openDialog(opens.dataset.lDialog, opens);
    const shuts = hit(e, '[data-l-close]'); if (shuts?.closest('dialog')) closeDialog(shuts.closest('dialog'), shuts.dataset.lClose);
    const trigger = hit(e, '[data-l-menu]');
    if (trigger) return open?.trigger === trigger ? closeMenu() : openMenu(trigger);
    if (!open) return;
    const item = hit(e, '[role^=menuitem]');
    if (item && open.menu.contains(item)) {
      const { menu, trigger: from } = open; closeMenu(!item.hasAttribute('data-l-dialog'));
      fire(menu, 'l-select', { item, trigger: from });
    }
  });
  document.addEventListener('pointerdown', e => { if (open && !e.composedPath().some(n => n === open.menu || n === open.trigger)) closeMenu(false); }, true);
  document.addEventListener('keydown', e => {
    if (!open) {
      const t = hit(e, '[data-l-menu]');
      if (t && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openMenu(t, e.key === 'ArrowUp'); }
      return;
    }
    const it = items(open.menu), i = it.indexOf(open.menu.getRootNode().activeElement), n = it.length;
    const to = { ArrowDown: (i + 1) % n, ArrowUp: (i + n - 1 + (i < 0)) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); it[to]?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'Tab') closeMenu();
    else if (/^\S$/.test(e.key)) [...it.slice(i + 1), ...it].find(x => x.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
  }, true);
  addEventListener('scroll', e => {
    if (!open || open.menu.contains(e.target)) return;
    const r = open.trigger.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return closeMenu(false);
    place(open.menu, open.trigger, open.below);
  }, true);
  addEventListener('resize', () => closeMenu(false));

  function search(box) {
    if (box._lSearch) return; box._lSearch = true;
    const btn = box.querySelector('.l-search-btn'), input = box.querySelector('input'), x = box.querySelector('.l-icon');
    if (!btn || !input) return console.warn('Lido: a .l-search needs a .l-search-btn and an input', box);
    const tell = () => fire(box, 'l-search', { value: input.value.trim() });
    const set = on => { box.toggleAttribute('data-open', on); btn.setAttribute('aria-expanded', on); btn.tabIndex = on ? -1 : 0; };
    const shut = refocus => { if (input.value) { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); } set(false); if (refocus) btn.focus({ preventScroll: true }); };
    btn.addEventListener('click', () => { set(true); void input.offsetWidth; input.focus({ preventScroll: true }); });
    x?.addEventListener('click', () => shut(true));
    input.addEventListener('input', tell);
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); shut(true); } });
    box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget) && !input.value) set(false); });
    if (box.hasAttribute('data-l-slash')) document.addEventListener('keydown', e => {
      if (e.key === '/' && box.isConnected && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]')) { e.preventDefault(); btn.click(); }
    });
    set(!!input.value);
  }

  let toastEl, toastOff;
  function toast(text, { action, onAction, status, ms = 5000, close = 'Close' } = {}) {
    toastEl?.remove(); clearTimeout(toastOff);
    const t = toastEl = document.createElement('div'); t.className = 'l-toast'; if (status) { t.dataset.status = status; t.innerHTML = status === 'ok' ? CHECK : WARN; }
    const s = document.createElement('span'); s.textContent = text; t.append(s);
    const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { t.remove(); fn?.(); }; t.append(b); };
    if (action) add(action, onAction); else if (status === 'bad') add(close); else t.style.paddingInlineEnd = '22px';
    home().append(t); say(text);
    if (status !== 'bad') toastOff = setTimeout(() => t.remove(), ms);
  }

  function fit(table) {
    const box = table.parentElement; if (!box || !box.clientWidth) return;
    const c = getComputedStyle(box), room = box.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
    delete table.dataset.cards; if (innerWidth <= 640) return;
    const was = table.style.width; table.style.width = 'min-content'; const need = table.offsetWidth; table.style.width = was;
    if (need * 1.15 > room && need > 320) table.dataset.cards = '';
  }
  function label(table) {
    const heads = [...table.querySelectorAll('thead tr:last-child > *')].map(h => h.querySelector('.l-sr') ? '' : h.textContent.trim()); if (!heads.length) return;
    for (const row of table.querySelectorAll('tbody tr')) [...row.children].forEach((c, i) => { if (heads[i] && c.colSpan === 1 && !c.hasAttribute('data-label')) c.setAttribute('data-label', heads[i]); });
    if (!table._lWatch) {
      table._lWatch = true; let last = 0;
      new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== last) { last = w; fit(table); } }).observe(table.parentElement);
    } else if (!table._lSoon) {
      table._lSoon = true; requestAnimationFrame(() => { table._lSoon = false; fit(table); });
    }
  }

  function chart(svg) {
    if (svg._lWatch) return; svg._lWatch = true;
    new ResizeObserver(([e]) => { const w = e.contentRect.width, box = svg.viewBox?.baseVal; if (w && box?.width) svg.style.setProperty('--k', (box.width / w).toFixed(3)); }).observe(svg);
  }

  const JOBS = [['[data-l-tabs]', tabs], ['[data-l-search]', search], ['[data-l-menu]', b => { if (!b.hasAttribute('aria-haspopup')) { b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); } }], ['.l-table', label], ['svg.l-chart', chart]];
  const init = (root = document) => {
    for (const [sel, job] of JOBS) { if (root.nodeType === 1 && root.matches(sel)) job(root); root.querySelectorAll?.(sel).forEach(job); }
    const row = root.nodeType === 1 && root.closest('.l-table'); if (row) label(row);
  };
  const watch = root => new MutationObserver(ms => {
    for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest('.l-tabs-pill')) init(n);
  }).observe(root, { childList: true, subtree: true });
  const start = () => {
    if (!document.querySelector('.l-app') && getComputedStyle(document.documentElement).getPropertyValue('--ground')) document.body.classList.add('l-app');
    init();
  };

  window.Lido = { init: root => { init(root); if (root instanceof ShadowRoot && !root._l) { root._l = true; shadowApp = root.querySelector('.l-app') || root; watch(root); } }, handoff, progress, reset, toast, say, esc, openDialog, closeDialog, closeMenu };
  watch(document.documentElement);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
