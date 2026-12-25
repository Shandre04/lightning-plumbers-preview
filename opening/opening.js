// The opening on the home page: the short drawn film, moved by the visitor's own scrolling.
// The head script in index.html decides whether it shows (html.is-opening). opening.css holds its layout.
//
// Nothing here takes over the scroll. The page has a tall empty stretch at the top (.opening); how far down it
// someone is decides which moment of the film is drawn. At the end the film's logo becomes the page's own and
// lands in the top bar, while the hero scrolls up into place underneath. Scrolling up runs it backwards.
import { LETTERS, HALVES } from "./letters.js";
import { Pen } from "./pen.js";
import { createFilm, T } from "./film.js";
import { createWords } from "./words.js";

// How scrolling turns into film: [screens scrolled, seconds into the film]. More screens between two moments
// makes that part slower under the finger. Every turn of the wheel should change the picture, so parts that play by
// themselves (the water falling, up to SETTLED) get little. The total has to match the height of .opening in opening.css.
const PACE = [[0, 0.55], [0.55, 1.5], [0.72, 1.68], [1.05, 3.3], [1.4, 4.4], [1.75, 5.4], [1.87, 5.6], [2.45, 6.8], [2.8, 7.4], [3.2, 8.2], [3.6, 9.1], [3.85, 10.3], [4.25, 11.15], [4.41, 11.58], [4.66, 12.35], [4.9, T.still], [5, T.still]];
const FILM = PACE[PACE.length - 1][0], LANDING = 0.7, TOTAL = FILM + LANDING, LANDING_MS = 1000;
const FOLLOW = 95; // milliseconds: the film eases after the scroll, so a clicky mouse wheel still looks smooth
const WAKE = 1100; // milliseconds: on arrival the water comes up to pressure by itself
const SETTLED = 3.3; // seconds into the film: once the bolt has struck, the water falls and "Water off." arrives by themselves, up to here
const LAG = 1.2; // seconds of film: someone who scrolls on while the water still falls sees it catch up smoothly, never further behind than this
const PATIENCE = 20000; // milliseconds: with nobody touching anything, the water and the crew come to rest

// Where the logo sits in the last frame, in the film's own units: middle, centre of the mark, its size.
const LOGO = { wide: { cx: 960, cy: 385 }, tall: { cx: 540, cy: 805 } }, MARK = 47 * 7.2;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const timeAt = (screens) => { let i = 1; while (i < PACE.length - 1 && screens > PACE[i][0]) i++; const [a, s] = PACE[i - 1], [b, e] = PACE[i]; return s + (e - s) * clamp((screens - a) / (b - a)); };

export function start() {
  const html = document.documentElement, get = (s) => document.querySelector(s);
  const track = get(".opening"), stage = get(".op-stage"), canvas = get(".op-canvas"), frame = get(".op-frame"), cover = get(".op-cover"), skipper = get(".op-skip"), call = get(".op-call");
  const top = get(".top"), concept = get(".concept"), mark = get(".op-logo .mark"), word = get(".op-logo .word"), flying = get(".op-fly"), number = get(".op-num");
  const upright = matchMedia("(max-aspect-ratio: 4/5)");

  const pen = new Pen(canvas); // throws when the browser can't: the page then opens without the film
  const words = createWords(frame, T);
  let film, tall = null, k = 1, x = 0, y = 0, below = 0;
  let length = 1, at = 0, moment = -1, shown = 0, live = 0, running = false, before = 0, born = 0, touched = 0, behind = false, landed = false, skipping = false, landing = [];

  function layout() {
    if (tall !== upright.matches) { tall = upright.matches; film = createFilm(pen, LETTERS, HALVES, tall); }
    const W = stage.clientWidth, H = stage.clientHeight, box = frame.getBoundingClientRect(), css = box.width / film.W;
    const sharp = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(3.4e6 / (W * H))); // plenty for the eye, kind to the battery
    canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp);
    k = css * sharp; x = box.left * sharp; y = box.top * sharp; below = Math.max(0, (H - box.bottom) / css);
    film.makeTags(getComputedStyle(document.body).fontFamily, k);
    film.setLanding(0, (number.offsetTop + number.offsetHeight * 0.3) / css); // where the last drop lands: on the number
    html.style.setProperty("--concept", `${concept.offsetHeight}px`); html.style.setProperty("--above", `${concept.offsetHeight + top.offsetHeight}px`);
    if (!landed) { // a new window size keeps its place in the film
      const kept = at / length; track.style.height = ""; length = track.offsetHeight; track.style.height = `${length}px`;
      if (before) { at = kept * length; scrollTo({ top: at, behavior: "instant" }); }
    }
    landing.forEach((a) => a.cancel()); landing = []; moment = -1;
  }

  // The last stretch: the film's logo, as page elements, on its way to the top bar. Built once per window size;
  // the scroll then sets how far along it is.
  function buildLanding() {
    const cut = tall ? LOGO.tall : LOGO.wide, box = frame.getBoundingClientRect(), css = box.width / film.W, size = MARK * css, name = get(".op-name");
    Object.assign(mark.style, { width: `${size}px`, height: `${size}px`, left: `${box.left + cut.cx * css - size / 2}px`, top: `${box.top + cut.cy * css - size / 2}px` });
    const n = name.getBoundingClientRect(), s = getComputedStyle(name);
    Object.assign(word.style, { fontSize: s.fontSize, lineHeight: `${n.height}px`, top: `${n.top}px`, left: "0px" });
    word.style.left = `${box.left + cut.cx * css - word.getBoundingClientRect().width / 2}px`;
    const curve = "cubic-bezier(0.77, 0, 0.175, 1)";
    const run = (el, frames, delay, duration, easing = "ease-out") => { const a = el.animate(frames, { delay, duration, easing, fill: "both" }); a.pause(); landing.push(a); };
    const carry = (piece, home, delay) => { const a = piece.getBoundingClientRect(), b = top.querySelector(home).getBoundingClientRect(), z = b.width / a.width; run(piece, [{ transform: "none" }, { transform: `translate(${b.left - a.left}px, ${b.top + b.height / 2 - (a.top + (a.height * z) / 2)}px) scale(${z})` }], delay, 560, curve); };
    carry(mark, ".brand .mark", 40); carry(word, ".brand .word", 110); // the mark leads, so the word never crosses it
    { // the number the last drop left goes into the Call button, which is there already, before the page shows through
      const a = number.getBoundingClientRect(), b = call.getBoundingClientRect(), f = parseFloat(getComputedStyle(number).fontSize), z = 17 / f;
      Object.assign(flying.style, { left: `${a.left}px`, width: `${a.width}px`, top: `${a.top}px`, fontSize: `${f}px` });
      run(flying, [{ transform: "none" }, { transform: `translate(${b.left + b.width / 2 - (a.left + (a.width * z) / 2)}px, ${b.top + b.height / 2 - (a.top + (a.height * z) / 2)}px) scale(${z})` }], 0, 330, curve);
      run(flying, [{ opacity: 1 }, { opacity: 0 }], 270, 60);
    }
    run(skipper, [{ opacity: 1 }, { opacity: 0 }], 0, 160); run(frame, [{ opacity: 1 }, { opacity: 0 }], 0, 220); run(cover, [{ opacity: 1 }, { opacity: 0 }], 290, 330);
    run(call, [{ opacity: 1 }, { opacity: 0 }], 620, 120); // there is a way to call at every moment: this one stays until the page's own works
  }

  function paint(now, dt) {
    const screens = (at / length) * TOTAL, p = clamp((screens - FILM) / LANDING), done = at >= length - 0.5;
    if (done && landed) return false;
    if (done !== landed) { landed = done; html.classList.toggle("is-landed", done); dispatchEvent(new Event("opening")); }
    html.classList.toggle("is-landing", p > 0); stage.classList.toggle("is-clear", p > 0.62); stage.classList.toggle("is-moving", screens > 0.08);
    if (p > 0.5 || done) html.classList.add("is-revealed"); // the hero makes its own entrance, once
    if (p > 0 && !landing.length) buildLanding();
    landing.forEach((a) => (a.currentTime = p * LANDING_MS));
    if (p > 0) return false;
    const want = timeAt(screens) - PACE[0][1] * (1 - clamp((now - born) / WAKE)) ** 3;
    behind = want >= T.cut && shown < want && (behind || shown < SETTLED);
    if (behind) { shown = Math.max(shown, want - LAG); shown = Math.min(Math.max(want, SETTLED), shown + (dt / 1000) * (1 + 4 * (want - shown))); behind = shown < want; }
    else if (want >= T.cut && want < SETTLED) shown = Math.min(SETTLED, shown + dt / 1000); // water can't hang in the air
    else shown = want < T.cut && shown > T.cut ? Math.max(want, Math.min(SETTLED, shown) - dt / 200) : want;
    const t = shown, falling = behind || (t !== want && t < SETTLED), alive = film.alive(t);
    if (alive) live += (dt / 1000) * clamp((touched + PATIENCE - now) / 1500);
    const moving = falling || (alive && now < touched + PATIENCE);
    if (t === moment && !moving) return false;
    if (t !== moment) words(t, below);
    moment = t; film.draw(t, k, x, y, live); return moving;
  }

  function tick(now) {
    if (skipping) { running = false; return; }
    const goal = clamp(scrollY, 0, length), dt = Math.min(64, Math.max(0, now - before)); before = now;
    at += (goal - at) * (1 - Math.exp(-dt / FOLLOW)); if (Math.abs(goal - at) < 0.4) at = goal;
    const moving = paint(now, dt);
    if (moving || at !== goal || now - born < WAKE) requestAnimationFrame(tick); else running = false;
  }
  const wake = () => { if (!running) { running = true; before = performance.now(); requestAnimationFrame(tick); } };
  const touch = () => { touched = performance.now(); wake(); };

  // Straight to the page: the Skip button, Escape, or anything that jumps past the film.
  function skip(jumped) {
    if (landed || skipping) return;
    skipping = true;
    // Someone who pressed Tab is on one of our buttons, which are about to go: hand them the page's first link.
    const here = document.activeElement, keyboard = stage.contains(here) && here.matches(":focus-visible");
    html.classList.add("is-landed", "is-revealed"); stage.classList.add("is-leaving");
    if (!jumped) scrollTo({ top: length, behavior: "instant" });
    if (keyboard) get(".brand").focus({ preventScroll: true });
    const fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-out", fill: "forwards" });
    fade.finished.then(() => { stage.classList.remove("is-leaving"); skipping = false; landed = true; at = length; fade.cancel(); dispatchEvent(new Event("opening")); wake(); }, () => {});
  }
  skipper.addEventListener("click", () => skip());
  addEventListener("keydown", (e) => { if (e.key === "Escape") skip(); });
  document.addEventListener("focusin", (e) => { if (!stage.contains(e.target)) skip(); }); // tabbing on into the page: let them see where they are
  addEventListener("scroll", () => { if (!landed && !skipping && scrollY > length + innerHeight * 0.6) skip(true); touch(); }, { passive: true });
  addEventListener("pointermove", touch, { passive: true });
  document.addEventListener("visibilitychange", touch);

  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { pen.setup(); moment = -1; if (!landed) touch(); });

  // The words and tags need the real font before anything is measured or drawn.
  const fonts = [300, 600, 800].map((w) => document.fonts.load(`${w} 100px Figtree`));
  return Promise.race([Promise.all(fonts), new Promise((ok) => setTimeout(ok, 1500))]).then(() => {
    if (!html.classList.contains("is-opening")) return; // too late: the page has already opened
    layout(); born = touched = performance.now(); html.classList.add("is-ready"); dispatchEvent(new Event("opening")); wake();
    const size = () => `${stage.clientWidth} ${stage.clientHeight} ${frame.clientWidth} ${upright.matches}`; let sizes = size();
    new ResizeObserver(() => { if (size() === sizes) return; sizes = size(); layout(); if (!landed) touch(); }).observe(stage);
  });
}
