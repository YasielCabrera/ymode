// Proof overlay: annotations drawn on top of a page while it is recorded.
// It never changes the page under it: pointer-events are off and it only listens to input.
(() => {
  if (window.__proof) return;

  const NS = "http://www.w3.org/2000/svg";
  const ACCENT = "#e5195f";
  const OK = "#0f8a4c";
  const FAIL = "#c62828";
  const FONT = "600 16px/1.35 system-ui, -apple-system, 'Segoe UI', sans-serif";
  const GAP = 10;

  const root = document.createElement("div");
  root.setAttribute("data-proof-overlay", "");
  root.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:2147483647;font:${FONT};color:#fff`;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.style.cssText = "position:absolute;inset:0;overflow:visible";
  const dim = document.createElementNS(NS, "path");
  dim.setAttribute("fill", "rgba(10,12,20,.32)");
  dim.setAttribute("fill-rule", "evenodd");
  const marks = document.createElementNS(NS, "g");
  svg.append(dim, marks);
  const layer = document.createElement("div");
  layer.style.cssText = "position:absolute;inset:0";
  root.append(svg, layer);

  // Init scripts can run before <html> exists; mount as soon as it does and remount if the page replaces it.
  const mount = () => {
    if (!document.documentElement) return void setTimeout(mount, 16);
    if (!root.isConnected) document.documentElement.append(root);
  };
  mount();
  const watch = () => new MutationObserver(mount).observe(document, { childList: true, subtree: false });
  watch();
  document.addEventListener("DOMContentLoaded", () => { mount(); new MutationObserver(mount).observe(document.documentElement, { childList: true }); });

  const state = { rings: [], boxes: [], bar: null, note: null, verdict: null };

  const viewport = () => ({ width: innerWidth, height: innerHeight - (state.bar ? state.bar.offsetHeight : 0) });

  function toRect(target) {
    if (target && typeof target === "object" && "width" in target) return { x: target.x, y: target.y, width: target.width, height: target.height };
    const element = typeof target === "string" ? document.querySelector(target) : target;
    if (!element) throw new Error(`proof overlay: no element for ${String(target)}`);
    const r = element.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }

  const pad = (r, p) => ({ x: r.x - p, y: r.y - p, width: r.width + 2 * p, height: r.height + 2 * p });
  const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const outside = (r) => {
    const v = viewport();
    return Math.max(0, -r.x) + Math.max(0, -r.y) + Math.max(0, r.x + r.width - v.width) + Math.max(0, r.y + r.height - v.height);
  };

  function chip(text, background, color = "#fff") {
    const el = document.createElement("div");
    el.textContent = text;
    el.style.cssText = `position:absolute;left:0;top:0;max-width:340px;padding:6px 11px;border-radius:8px;background:${background};color:${color};box-shadow:0 4px 18px rgba(0,0,0,.28);white-space:normal`;
    layer.append(el);
    return el;
  }

  // Place a box next to an anchor rect: the first side that stays on screen and clear of
  // other rings and labels wins; otherwise the side with the least overlap.
  function place(el, anchor, sides = ["right", "left", "below", "above"]) {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const spots = {
      right: { x: anchor.x + anchor.width + GAP * 1.6, y: anchor.y + anchor.height / 2 - h / 2 },
      left: { x: anchor.x - GAP * 1.6 - w, y: anchor.y + anchor.height / 2 - h / 2 },
      below: { x: anchor.x, y: anchor.y + anchor.height + GAP },
      above: { x: anchor.x, y: anchor.y - GAP - h },
    };
    let best = null;
    for (const side of sides) {
      const r = { ...spots[side], width: w, height: h };
      const v = viewport();
      r.x = Math.min(Math.max(r.x, 8), Math.max(8, v.width - w - 8));
      const blocked = [...state.rings, ...state.boxes].reduce((sum, o) => sum + overlap(pad(r, 4), o), 0);
      const score = blocked * 4 + outside(r) * 1000;
      if (!best || score < best.score) best = { r, score };
      if (score === 0) break;
    }
    el.style.left = `${best.r.x}px`;
    el.style.top = `${best.r.y}px`;
    state.boxes.push(best.r);
    return best.r;
  }

  function redrawDim() {
    if (state.rings.length === 0) return dim.setAttribute("d", "");
    const { innerWidth: w, innerHeight: h } = window;
    const holes = state.rings.map((r) => {
      const k = 10;
      const { x, y, width, height } = r;
      return `M${x + k} ${y}H${x + width - k}Q${x + width} ${y} ${x + width} ${y + k}V${y + height - k}Q${x + width} ${y + height} ${x + width - k} ${y + height}H${x + k}Q${x} ${y + height} ${x} ${y + height - k}V${y + k}Q${x} ${y} ${x + k} ${y}Z`;
    });
    dim.setAttribute("d", `M0 0H${w}V${h}H0Z${holes.join("")}`);
  }

  function fadeIn(el) {
    el.animate([{ opacity: 0, transform: "scale(1.04)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
  }

  function highlight(target, label, padding = 6) {
    const r = pad(toRect(target), padding);
    state.rings.push(r);
    const ring = document.createElementNS(NS, "rect");
    for (const [k, v] of Object.entries({ x: r.x, y: r.y, width: r.width, height: r.height, rx: 10, fill: "none", stroke: ACCENT, "stroke-width": 3 })) ring.setAttribute(k, String(v));
    marks.append(ring);
    fadeIn(ring);
    redrawDim();
    if (!label) return;
    const el = chip(label, ACCENT);
    place(el, r);
    fadeIn(el);
  }

  function arrow(target, label) {
    const t = pad(toRect(target), 6);
    const el = chip(label, "#fff", "#14161f");
    el.style.border = `2px solid ${ACCENT}`;
    const cx = t.x + t.width / 2;
    const cy = t.y + t.height / 2;
    const away = { x: t.x - 150, y: t.y - 110, width: t.width + 300, height: t.height + 220 };
    const box = place(el, away, ["right", "left", "above", "below"]);
    const bx = box.x + box.width / 2;
    const by = box.y + box.height / 2;
    const from = { x: Math.min(Math.max(cx, box.x), box.x + box.width), y: by < cy ? box.y + box.height : box.y };
    if (Math.abs(by - cy) < box.height) from.y = by;
    if (Math.abs(by - cy) < box.height) from.x = bx < cx ? box.x + box.width : box.x;
    const end = { x: Math.min(Math.max(from.x, t.x), t.x + t.width), y: Math.min(Math.max(from.y, t.y), t.y + t.height) };
    const head = 12;
    const angle = Math.atan2(end.y - from.y, end.x - from.x);
    const tip = { x: end.x - Math.cos(angle) * 4, y: end.y - Math.sin(angle) * 4 };
    const ctrl = { x: (from.x + tip.x) / 2 + Math.sin(angle) * 30, y: (from.y + tip.y) / 2 - Math.cos(angle) * 30 };
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", `M${from.x} ${from.y}Q${ctrl.x} ${ctrl.y} ${tip.x} ${tip.y}`);
    path.setAttribute("stroke", ACCENT);
    path.setAttribute("stroke-width", "4");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke-linecap", "round");
    const a2 = Math.atan2(tip.y - ctrl.y, tip.x - ctrl.x);
    const tri = document.createElementNS(NS, "path");
    tri.setAttribute("d", `M${tip.x} ${tip.y}L${tip.x - head * Math.cos(a2 - 0.45)} ${tip.y - head * Math.sin(a2 - 0.45)}L${tip.x - head * Math.cos(a2 + 0.45)} ${tip.y - head * Math.sin(a2 + 0.45)}Z`);
    tri.setAttribute("fill", ACCENT);
    marks.append(path, tri);
    const length = path.getTotalLength();
    path.animate([{ strokeDasharray: `${length}`, strokeDashoffset: `${length}` }, { strokeDasharray: `${length}`, strokeDashoffset: "0" }], { duration: 380, easing: "ease-out" });
    fadeIn(el);
  }

  function verdict(ok, text) {
    state.verdict?.remove();
    const el = chip(`${ok ? "✓" : "✗"}  ${text}`, ok ? OK : FAIL);
    el.style.left = "auto";
    el.style.right = "16px";
    el.style.top = "16px";
    el.style.fontSize = "17px";
    el.style.padding = "8px 14px";
    state.verdict = el;
    const r = el.getBoundingClientRect();
    state.boxes.push({ x: r.left, y: r.top, width: r.width, height: r.height });
    fadeIn(el);
  }

  function bar(index, total, title) {
    state.bar?.remove();
    state.bar = null;
    if (title == null) return;
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;left:0;right:0;bottom:0;display:flex;gap:12px;align-items:center;padding:11px 18px;background:rgba(14,16,26,.92)";
    const tag = document.createElement("span");
    tag.textContent = index == null ? "Proof" : `Case ${index}/${total}`;
    tag.style.cssText = `flex:none;padding:2px 10px;border-radius:999px;background:${ACCENT};font-size:13px`;
    const text = document.createElement("span");
    text.textContent = title;
    el.append(tag, text);
    layer.append(el);
    state.bar = el;
  }

  function note(text) {
    state.note?.remove();
    state.note = null;
    if (!text) return;
    const el = chip(text, "rgba(14,16,26,.88)");
    el.style.left = "50%";
    el.style.transform = "translateX(-50%)";
    el.style.maxWidth = "760px";
    el.style.textAlign = "center";
    el.style.top = "auto";
    el.style.bottom = `${(state.bar?.offsetHeight ?? 0) + 14}px`;
    state.note = el;
    fadeIn(el);
  }

  function clear() {
    marks.replaceChildren();
    for (const el of [...layer.children]) if (el !== state.bar && el !== state.note) el.remove();
    state.rings = [];
    state.boxes = [];
    state.verdict = null;
    redrawDim();
  }

  // The cursor and click ripple follow real input events only. A script that calls
  // element.click() moves nothing here, so a cursor on screen means real input drove the page.
  const cursor = document.createElement("div");
  cursor.style.cssText = "position:absolute;left:0;top:0;width:22px;height:22px;display:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))";
  const pointer = document.createElementNS(NS, "svg");
  pointer.setAttribute("viewBox", "0 0 22 22");
  pointer.setAttribute("width", "22");
  pointer.setAttribute("height", "22");
  const pointerPath = document.createElementNS(NS, "path");
  pointerPath.setAttribute("d", "M2 1L2 18L6.5 13.8L9.6 20.5L12.6 19.1L9.6 12.6L15.6 12.6Z");
  pointerPath.setAttribute("fill", "#fff");
  pointerPath.setAttribute("stroke", "#111");
  pointerPath.setAttribute("stroke-width", "1.4");
  pointer.append(pointerPath);
  cursor.append(pointer);
  root.append(cursor);
  addEventListener("mousemove", (e) => {
    if (!e.isTrusted) return;
    cursor.style.display = "block";
    cursor.style.transform = `translate(${e.clientX - 2}px, ${e.clientY - 1}px)`;
  }, { capture: true, passive: true });
  addEventListener("mousedown", (e) => {
    if (!e.isTrusted) return;
    const ripple = document.createElement("div");
    ripple.style.cssText = `position:absolute;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;border:3px solid ${ACCENT}`;
    layer.append(ripple);
    ripple.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 650, easing: "ease-out" }).onfinish = () => ripple.remove();
  }, { capture: true, passive: true });

  window.__proof = { highlight, arrow, verdict, bar, note, clear };
})();
