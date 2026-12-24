// The words over the film. They are real page text, so they stay sharp at any size, and like the picture they
// are a pure function of time. Distances are in the film's own units; opening.css sets how big one unit is (--u).
import { E, prog } from "./core.js";

const expoOut = (k) => { const p = 1 - k; return 1 - (2 ** (10 * (p - 1)) * p + p ** 6 * (1 - p)); };
const u = (n) => `calc(${n.toFixed(2)} * var(--u))`;

export function createWords(root, T) {
  const all = (s) => [...root.querySelectorAll(s)], one = (s) => root.querySelector(s);
  const ask = one(".op-ask"), askParts = all(".op-ask > span"), off = one(".op-off"), halves = all(".op-half"), back = one(".op-back"), lines = all(".op-back > span");
  const end = one(".op-end"), name = all(".op-name .w > span"), number = one(".op-num"), foot = one(".op-foot");
  const last = new Map(); // only touch the page when something has really changed
  const put = (el, what, v) => { let m = last.get(el); if (!m) last.set(el, (m = {})); if (m[what] === v) return; m[what] = v; el.style[what] = v; };
  const show = (el, yes) => put(el, "visibility", yes ? "visible" : "hidden");

  // t: the film's time. below: how far the window reaches past the bottom of the film's frame.
  return function draw(t, below) {
    // the question. It is there from the first moment, white on the night, and the bolt knocks it down.
    put(ask, "color", t < T.cut - 0.02 ? "#fff" : "");
    const fall = prog(t, T.cut + 0.05, T.cut + 0.55) ** 3; show(ask, t < T.cut + 0.55);
    askParts.forEach((el, i) => put(el, "transform", fall ? i ? `translateY(${u(+el.dataset.fall * fall)})` : `translate(${u(-70 * fall)}, ${u((+el.dataset.fall + below) * fall)}) rotate(${(-12 * fall).toFixed(2)}deg)` : "none"));

    put(askParts[1], "opacity", (1 - prog(t, T.cut + 0.12, T.cut + 0.38)).toFixed(3)); // gone before it reaches the Call button

    // two halves, split along the bolt's own slant, close on each other and later part again
    show(off, t >= T.cut + 0.5 && t < T.crane + 0.4);
    const near = 1 - expoOut(prog(t, T.cut + 0.5, T.cut + 1)), away = prog(t, T.crane + 0.06, T.crane + 0.4) ** 4;
    halves.forEach((el, i) => { const s = i ? 1 : -1; put(el, "transform", near || away ? `translate(${u(s * (-34 * near + 60 * away))}, ${u(s * (120 * near + 760 * away))})` : "none"); put(el, "opacity", ((1 - near) * (1 - away)).toFixed(3)); });

    // one line for the geyser going down onto its stand, the next for the tap running hot
    show(back, t >= T.set && t < T.in + 0.4);
    lines.forEach((el, i) => { const e = 1 - expoOut(prog(t, [T.set, T.words][i], [T.set, T.words][i] + 0.6)); put(el, "opacity", (1 - e).toFixed(3)); put(el, "transform", e ? `translateY(${u(46 * e)})` : "none"); });
    const out = prog(t, T.in, T.in + 0.4) ** 2; put(back, "opacity", (1 - out).toFixed(3)); put(back, "transform", out ? `translateY(${u(-40 * out)})` : "none");

    // the name, then the number the last drop leaves behind
    show(end, t >= T.solid);
    name.forEach((el, i) => { const e = 1 - expoOut(prog(t, T.solid + 0.05 + i * 0.12, T.solid + 0.75 + i * 0.12)); put(el, "transform", e ? `translateY(${(112 * e).toFixed(2)}%)` : "none"); });
    const n = E.out5(prog(t, T.land - 0.02, T.land + 0.42)); put(number, "opacity", Math.min(1, n * 1.6).toFixed(3)); put(number, "transform", n < 1 ? `scale(${(0.86 + 0.14 * n).toFixed(4)})` : "none");
    const f = E.out3(prog(t, T.land + 0.35, T.land + 0.95)); put(foot, "opacity", f.toFixed(3)); put(foot, "transform", f < 1 ? `translateY(${u(12 * (1 - f))})` : "none");
  };
}
