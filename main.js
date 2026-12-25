(() => {
  const root = document.documentElement;
  const motion = root.classList.contains('motion');
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const io = 'IntersectionObserver' in window;

  /* ---------- header shadow ---------- */
  const header = document.querySelector('.top');

  /* ---------- phone menu (disclosure: button + panel) ---------- */
  const menuBtn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu');
  if (menuBtn && menu) {
    const setMenu = (open, returnFocus) => {
      menu.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      root.classList.toggle('menu-open', open);
      if (!open && returnFocus) menuBtn.focus();
    };
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false, true);
    });
    document.addEventListener('click', (e) => {
      if (menu.classList.contains('is-open') && !e.target.closest('.top')) setMenu(false);
    });
    // close when tabbing out of the header, and when the screen grows past phone width
    header.addEventListener('focusout', (e) => {
      if (menu.classList.contains('is-open') && e.relatedTarget && !header.contains(e.relatedTarget)) setMenu(false);
    });
    matchMedia('(min-width: 900px)').addEventListener?.('change', (m) => { if (m.matches) setMenu(false); });
  }

  /* ---------- one-shot reveals: add .in when an element comes into view ---------- */
  const once = (els, threshold, cb) => {
    if (!io) { els.forEach((el) => el.classList.add('in')); return; }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        if (cb) cb(e.target);
        obs.unobserve(e.target);
      });
    }, { threshold, rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => obs.observe(el));
  };
  once([...document.querySelectorAll('.coc, .map')], 0.4);
  once([...document.querySelectorAll('.gp, .report')], 0.25);
  once([...document.querySelectorAll('.onjob figure, .team > .wrap, .say-shut, .close-num')], 0.2); // each of these sections has one arrival of its own (end of styles.css)

  /* ---------- what's happening: one case open at a time, and a message that writes itself ---------- */
  const cases = [...document.querySelectorAll('.case')];
  const compose = document.querySelector('.compose');
  if (cases.length && compose) {
    const list = document.querySelector('.cases');
    const barWa = document.querySelector('.bar-wa');
    const area = compose.querySelector('select'), msg = compose.querySelector('.compose-msg'), wa = compose.querySelector('.compose-wa');
    const write = () => {
      const open = cases.find((c) => c.classList.contains('is-open'));
      msg.textContent = `Hi Lightning Plumbers. ${open.dataset.msg}.${area.value ? ` I'm in ${area.value}.` : ''}`;
      wa.href = `https://wa.me/27725716179?text=${encodeURIComponent(msg.textContent)}`;
      // once a problem is picked, the bar at the bottom of a phone sends the same message
      if (barWa && list.classList.contains('is-used')) {
        const small = barWa.querySelector('small');
        barWa.href = wa.href; small.hidden = false; small.textContent = open.querySelector('button').textContent;
      }
    };
    const openCase = (el) => {
      const btn = el.querySelector('button'), before = btn.getBoundingClientRect().top;
      cases.forEach((c) => { const on = c === el; c.classList.toggle('is-open', on); c.querySelector('button').setAttribute('aria-expanded', String(on)); });
      el.querySelector('.door').before(compose); // calling comes first, the way to the full page after it
      write();
      // on phones the panel above closes as this one opens: keep the tapped line under the thumb
      const shift = btn.getBoundingClientRect().top - before;
      if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' });
    };
    compose.hidden = false;
    openCase(cases[0]);
    cases.forEach((c) => c.querySelector('button').addEventListener('click', () => { list.classList.add('is-used'); if (c.classList.contains('is-open')) write(); else openCase(c); }));
    area.addEventListener('change', () => { list.classList.add('is-used'); write(); });
  }

  /* ---------- WhatsApp chat plays once it is on screen ---------- */
  const chat = document.querySelector('.chat');
  if (chat && io) {
    chat.classList.add('is-armed');
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { chat.classList.add('is-playing'); obs.disconnect(); }
    }, { threshold: 0.35 });
    obs.observe(chat);
  }

  /* ---------- phone contact bar hides while the page's own call buttons are visible ---------- */
  const bar = document.querySelector('.bar');
  const heroActions = document.querySelector('.hero .actions');
  if (bar && heroActions && io) {
    const seen = new Set();
    const obs = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      bar.classList.toggle('is-hidden', seen.size > 0); bar.inert = seen.size > 0;
    }, { rootMargin: '-96px 0px 0px' }); // what is under the top bar can't be tapped, so it doesn't count
    [heroActions, document.querySelector('.compose .actions')].forEach((el) => el && obs.observe(el));
  }

  /* ---------- scroll-driven pieces ---------- */
  const lifts = [...document.querySelectorAll('.photo.lift img')];
  const nightImg = document.querySelector('.night-img');
  const mainFill = document.querySelector('.mainline-fill');
  const valves = [...document.querySelectorAll('.valve')].map((v) => ({ el: v, target: document.getElementById(v.dataset.for) }));

  let vh = window.innerHeight;
  let ticking = false;

  // the opening film sits above the page while it shows (index.html): its stretch of scroll doesn't count
  const film = document.querySelector('.opening');
  let lead = 0, docH = 1;
  const placeValves = () => {
    valves.forEach(({ el, target }) => {
      if (!target) return;
      // a valve sits where the scroll position will be when its section reaches mid-screen
      const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - vh * 0.5);
      el.style.top = `${clamp01((y - lead) / docH) * 100}%`;
      el._y = y;
    });
  };

  // sizes that only change on resize or load are cached, so a scrolled frame reads nothing but scroll positions
  const measure = () => {
    lead = film ? film.offsetHeight : 0;
    docH = Math.max(1, document.documentElement.scrollHeight - vh - lead);
  };
  measure();

  const frame = () => {
    ticking = false;
    const y = window.scrollY;
    // read every box first, then write: a read after a write would force the browser to lay the page out mid-frame
    const liftBoxes = motion ? lifts.map((img) => img.parentElement.getBoundingClientRect()) : null;
    const nightBox = motion && nightImg ? nightImg.parentElement.getBoundingClientRect() : null;

    header.classList.toggle('is-scrolled', y > lead + 8);
    if (motion) {
      // photos drift slightly inside their frames so they read as lifted off the page
      lifts.forEach((img, i) => {
        const b = liftBoxes[i];
        if (b.bottom < 0 || b.top > vh) return;
        const t = ((b.top + b.height / 2) - vh / 2) / vh; // -1..1 around centre
        img.style.transform = `translateY(${(t * -5).toFixed(2)}%) scale(1.1)`;
      });
      if (nightBox) {
        const b = nightBox;
        if (b.bottom > 0 && b.top < vh) nightImg.style.transform = `translateY(${(((b.top + b.height / 2) - vh / 2) / vh * -6).toFixed(2)}%)`;
      }
    }

    if (mainFill) {
      mainFill.style.transform = `scaleY(${clamp01((y - lead) / docH).toFixed(4)})`;
      valves.forEach(({ el }) => el.classList.toggle('on', el._y !== undefined && y >= el._y - 1));
    }
  };

  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  const onResize = () => { vh = window.innerHeight; measure(); placeValves(); onScroll(); };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  // the page grows as the opening film, images and fonts arrive: measure again then
  if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); placeValves(); onScroll(); }).observe(document.body);
  window.addEventListener('load', onResize);
  window.addEventListener('opening', onResize);
  placeValves();
  frame();

  /* if the visitor switches reduced motion on mid-visit, drop to the still version */
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener?.('change', () => location.reload());
})();
