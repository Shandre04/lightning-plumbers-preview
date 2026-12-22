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
    matchMedia('(min-width: 768px)').addEventListener?.('change', (m) => { if (m.matches) setMenu(false); });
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
  once([...document.querySelectorAll('.now-in, .svc-list li, .close-cta, .coc')], 0.4);
  once([...document.querySelectorAll('.gp')], 0.25);

  /* ---------- WhatsApp chat plays once it is on screen ---------- */
  const chat = document.querySelector('.chat');
  if (chat && io) {
    chat.classList.add('is-armed');
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { chat.classList.add('is-playing'); obs.disconnect(); }
    }, { threshold: 0.35 });
    obs.observe(chat);
  }

  /* ---------- phone contact bar hides while the hero buttons are visible ---------- */
  const bar = document.querySelector('.bar');
  const heroActions = document.querySelector('.hero .actions');
  const intro = document.querySelector('.intro');
  if (bar && heroActions && io) {
    // the bar stays up during the night scene so an emergency caller can tap straight away
    new IntersectionObserver(([e]) => { bar.classList.toggle('is-hidden', e.isIntersecting); bar.inert = e.isIntersecting; }).observe(heroActions);
  }

  /* ---------- scroll-driven pieces ---------- */
  const panel = document.querySelector('.intro-panel');
  const model = document.querySelector('.scene3d');
  const hh = document.querySelector('.clock .hh');
  const mm = document.querySelector('.clock .mm');
  const claimWrap = document.querySelector('.claim-wrap');
  const claimFill = document.querySelector('.claim-pipe i');
  const lifts = [...document.querySelectorAll('.photo.lift img')];
  const nightImg = document.querySelector('.night-img');
  const mainFill = document.querySelector('.mainline-fill');
  const valves = [...document.querySelectorAll('.valve')].map((v) => ({ el: v, target: document.getElementById(v.dataset.for) }));

  let vh = window.innerHeight;
  // the panel is pinned below the header, so progress is measured from where it sticks
  const readStickTop = () => (panel ? parseFloat(getComputedStyle(panel.parentElement).top) || 0 : 0);
  let stickTop = readStickTop();
  let lastMin = -1;
  let ticking = false;

  // The 3D house story (scene3d.js) runs the geyser chapter from 56% to 90% of the intro scroll.
  // Keep these in step with CH in scene3d.js. The flat fallback keeps the original timing.
  const GEYSER = [0.56, 0.9];
  const story = (p) => {
    if (!intro.classList.contains('has-3d')) return { clock: clamp01(p / 0.55), stop: p > 0.22, fixed: p > 0.5, card: clamp01((p - 0.66) / 0.34) };
    const u = clamp01((p - GEYSER[0]) / (GEYSER[1] - GEYSER[0]));
    // burst at 21:14; the crew climbs into the roof at 21:52; water off by the valve; the new geyser in
    const clock = u < 0.18 ? 0 : u < 0.34 ? ((u - 0.18) / 0.16) * (2 / 38) : (2 + clamp01((u - 0.34) / 0.1) * 36) / 38;
    return { clock, stop: u > 0.62, fixed: u > 0.44, done: u >= 0.93, card: clamp01((p - 0.9) / 0.1) };
  };

  const setClock = (f) => {
    const total = 14 + Math.round(f * 38);
    if (total === lastMin) return;
    lastMin = total;
    hh.textContent = String(21 + Math.floor(total / 60)).padStart(2, '0');
    mm.textContent = String(total % 60).padStart(2, '0');
  };

  const placeValves = () => {
    const docH = document.documentElement.scrollHeight - vh;
    valves.forEach(({ el, target }) => {
      if (!target) return;
      // a valve sits where the scroll position will be when its section reaches mid-screen
      const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - vh * 0.5);
      el.style.top = `${clamp01(y / docH) * 100}%`;
      el._y = y;
    });
  };

  // sizes that only change on resize or load are cached, so a scrolled frame reads nothing but scroll positions
  let introTop = 0, introH = 0, introRun = 0, docH = 1;
  const measure = () => {
    if (intro) { introTop = intro.getBoundingClientRect().top + window.scrollY; introH = intro.offsetHeight; introRun = panel ? introH - panel.offsetHeight : 0; }
    docH = Math.max(1, document.documentElement.scrollHeight - vh);
  };
  measure();

  const frame = () => {
    ticking = false;
    const y = window.scrollY;
    // read every box first, then write: a read after a write would force the browser to lay the page out mid-frame
    const rTop = introTop - y, rBottom = rTop + introH;
    const liftBoxes = motion ? lifts.map((img) => img.parentElement.getBoundingClientRect()) : null;
    const nightBox = motion && nightImg ? nightImg.parentElement.getBoundingClientRect() : null;
    const claimBox = motion && claimWrap && claimFill ? claimWrap.getBoundingClientRect() : null;

    header.classList.toggle('is-scrolled', y > 8);
    if (intro) root.classList.toggle('in-intro', rBottom > vh * 0.5);

    if (motion && intro && panel) {
      const r = { top: rTop, bottom: rBottom };
      const run = introRun;
      const p = run > 0 ? clamp01((stickTop - r.top) / run) : 1;
      const st = story(p);
      setClock(st.clock);
      intro.classList.toggle('is-scrolled', p > 0.02);
      intro.classList.toggle('s-stop', st.stop);
      intro.classList.toggle('s-fixed', st.fixed);
      intro.classList.toggle('s-done', !!st.done);
      intro.classList.toggle('is-paused', r.bottom < 0);
      // the hand-off: the model sits on the same paper as the site, so it simply drifts up a little
      // and settles back as the page carries on (transform only, on the canvas)
      const q = st.card;
      const e = 1 - Math.pow(1 - q, 3);
      if (model) model.style.transform = q ? `translate3d(0,${(-e * 28).toFixed(1)}px,0) scale(${(1 - e * 0.05).toFixed(4)})` : '';
    }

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
      // the claim pipe fills with water as the steps scroll past
      if (claimBox) {
        const b = claimBox;
        const f = clamp01((vh * 0.8 - b.top) / (b.height + vh * 0.3));
        claimFill.style.transform = `scaleY(${f.toFixed(3)})`;
      }
    }

    if (mainFill) {
      mainFill.style.transform = `scaleY(${clamp01(y / docH).toFixed(4)})`;
      valves.forEach(({ el }) => el.classList.toggle('on', el._y !== undefined && y >= el._y - 1));
    }
  };

  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  const onResize = () => { vh = window.innerHeight; stickTop = readStickTop(); measure(); placeValves(); onScroll(); };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  // the page grows when the 3D story takes over the intro, and as images and fonts arrive: measure again then
  if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); placeValves(); onScroll(); }).observe(document.body);
  window.addEventListener('load', onResize);
  placeValves();
  frame();

  /* if the visitor switches reduced motion on mid-visit, drop to the still version */
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener?.('change', () => location.reload());
})();
