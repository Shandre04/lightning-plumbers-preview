/* Service pages: whatever the visitor picks goes into one message they can read before sending. */
(() => {
  const box = document.querySelector('.send');
  if (!box) return;
  const out = box.querySelector('.send-msg'), link = box.querySelector('.send-wa'), bar = document.querySelector('.bar-wa');
  // one quiet live region, updated after a pause, so a screen reader isn't read the whole message on every tick
  const live = document.createElement('p'); live.className = 'sr-only'; live.setAttribute('role', 'status'); box.after(live);
  let wait;
  const tell = (t) => { clearTimeout(wait); wait = setTimeout(() => { live.textContent = t; }, 900); };
  const base = box.dataset.base;
  const say = (text) => {
    out.textContent = `Hi Lightning Plumbers. ${text}`;
    link.href = `https://wa.me/27725716179?text=${encodeURIComponent(out.textContent)}`;
    if (bar) bar.href = link.href;
    tell(`Your message: ${out.textContent}`);
  };
  const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

  // signs: opening one rings its number on the drawing and rewrites the message
  const signs = [...document.querySelectorAll('.signs details')];
  let note = ''; // the meter result, kept when a sign is picked as well
  let used = false; // the first one is open from the start: it only speaks for the visitor once they have picked
  const mark = () => {
    const on = signs.find((d) => d.open);
    document.querySelectorAll('.gp-cd').forEach((g) => g.classList.toggle('is-on', !!on && g.dataset.n === on.dataset.n && on.dataset.n !== '0'));
    if (used) say([on ? `${on.dataset.msg}.` : note ? '' : base, note].filter(Boolean).join(' '));
  };
  signs.forEach((d) => { const line = d.querySelector('summary'); line.addEventListener('click', (e) => {
    // the one above closes as this one opens: keep the tapped line under the thumb
    e.preventDefault(); used = true; const before = line.getBoundingClientRect().top, open = !d.open;
    signs.forEach((o) => { o.open = o === d && open; });
    const shift = line.getBoundingClientRect().top - before; if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' });
  }); });
  signs.forEach((d) => d.addEventListener('toggle', () => {
    if (d.open) signs.forEach((o) => { if (o !== d) o.open = false; }); // older browsers ignore details[name]
    mark();
  }));
  if (signs.length) mark();

  // the 15 minute meter test
  const m1 = document.getElementById('m1'), m2 = document.getElementById('m2');
  if (m1 && m2) {
    const res = document.querySelector('.meter-out'), start = res.textContent;
    document.querySelector('.meter-in').hidden = false;
    const send = document.querySelector('.meter-send'), go = send.querySelector('a');
    let measured = false;
    const check = () => {
      [m1, m2].forEach((m) => { m.value = m.value.replace(/[^\d ]/g, ''); });
      const a = m1.value.replace(/\D/g, ''), b = m2.value.replace(/\D/g, '');
      res.classList.remove('is-leak', 'is-ok');
      if (measured) { note = ''; measured = false; send.hidden = true; if (used) mark(); else say(base); }
      if (!a || !b) { res.textContent = start; return; }
      if (a.length !== b.length) { res.textContent = 'Those two have a different number of digits. Copy every number both times, zeros too.'; return; }
      const l = Number(b) - Number(a);
      if (l < 0) { res.textContent = 'The second reading should be the same or higher. Check the numbers again.'; return; }
      if (l === 0) { res.textContent = 'No change. If you copied the red numbers too, nothing obvious is leaking.'; res.classList.add('is-ok'); return; }
      if (l > 5000) { res.textContent = 'That is a very big jump for 15 minutes. Check that you copied every number both times.'; return; }
      res.textContent = `${l} ${l === 1 ? 'litre' : 'litres'} in 15 minutes. That's about ${(l * 96).toLocaleString('en-ZA').replace(/[,\u00a0]/g, ' ')} litres a day going somewhere.`;
      res.classList.add('is-leak');
      measured = true;
      note = `I did the meter test: ${m1.value.trim()}, then ${m2.value.trim()} after 15 minutes. That is ${l} ${l === 1 ? 'litre' : 'litres'} lost.`;
      if (used) mark(); else say(note);
      send.hidden = false; go.href = link.href;
    };
    m1.addEventListener('input', check); m2.addEventListener('input', check);
  }

  // the COC walk: what is left unticked goes into the message
  const walk = document.querySelector('.walk');
  if (walk) {
    const boxes = [...walk.querySelectorAll('input')], n = walk.querySelector('.walk-n');
    walk.addEventListener('submit', (e) => e.preventDefault());
    walk.addEventListener('change', () => {
      const left = boxes.filter((b) => !b.checked), done = boxes.length - left.length;
      n.textContent = !done ? 'Tick what looks fine' : left.length ? `${done} of 7 look fine` : 'All 7 look fine';
      say(!done ? 'I need a plumbing COC.' : left.length ? `I need a plumbing COC. Still to check: ${list(left.map((b) => b.dataset.say))}.` : 'I need a plumbing COC. I walked through all seven checks and they look fine.');
    });
  }

  // the renovation plan and the maintenance list
  const form = document.querySelector('.plan, .jobs');
  if (form) {
    form.addEventListener('submit', (e) => e.preventDefault());
    const fit = () => { const r = form.querySelector('input[type=radio]:checked'); if (r) form.querySelectorAll('[data-room]').forEach((c) => { c.hidden = r.value !== 'both' && c.dataset.room !== r.value; if (c.hidden) c.querySelector('input').checked = false; }); };
    fit();
    form.addEventListener('change', (e) => {
      fit();
      const all = form.querySelector('input[value=everything]'); // 'everything' and single items cancel each other out
      if (all && e.target.checked && e.target.type === 'checkbox') form.querySelectorAll('input[type=checkbox]').forEach((b) => { if ((e.target === all) !== (b === all)) b.checked = false; });
      const picked = [...form.querySelectorAll('input[type=checkbox]:checked')].map((b) => b.value);
      const room = form.querySelector('input[type=radio]:checked');
      if (room) say(`I am planning a ${room.value === 'both' ? 'bathroom and kitchen' : room.value} renovation.${picked.length ? (all?.checked ? " I'd like to change everything." : ` On my list: ${list(picked)}.`) : ''}`);
      else say(picked.length ? `Please could you look at ${list(picked)}.` : base);
    });
  }
})();
