/**
 * 画布纸色。
 *
 * 规则很简单：画布真的刷了 viewBackgroundColor 就用它；
 * 如果是 transparent，就沿 DOM 往上找第一个真正不透明的背景色——
 * 那才是屏幕上真实露出来的颜色。不做深色/浅色分支，也不映射元素颜色。
 */
function firstOpaqueBackground(start) {
  let node = start;
  while (node && node !== document.documentElement) {
    try {
      const c = getComputedStyle(node).backgroundColor;
      if (c && c !== "transparent" && c !== "rgba(0, 0, 0, 0)") return c;
    } catch (err) { /* ignore */ }
    node = node.parentElement;
  }
  return null;
}

const paperCache = new WeakMap();

export function paperColor(appState, view) {
  const bg = appState && appState.viewBackgroundColor;
  const dark = Boolean(appState && appState.theme === "dark");
  const key = `${bg}|${dark ? "dark" : "light"}`;
  if (view) {
    const hit = paperCache.get(view);
    if (hit && hit.key === key && performance.now() - hit.at < 800) return hit.color;
  }
  const color = resolvePaperColor(appState, view, dark);
  if (view) paperCache.set(view, { key, color, at: performance.now() });
  return color;
}

function resolvePaperColor(appState, view, dark) {
  const bg = appState && appState.viewBackgroundColor;

  // 和 Excalidraw renderer/helpers.ts 的 bootstrapCanvas 完全一致：
  // 非 transparent 时画布填充 applyDarkModeFilter(bg, dark)；
  // transparent 时画布被 clearRect，露出祖先真实底色。
  if (typeof bg === "string") {
    if (bg !== "transparent") return dark ? applyDarkFilter(bg) : bg;
  }

  try {
    const el = view && view.containerEl;
    const canvas = el && el.querySelector("canvas.excalidraw__canvas.static");
    const c = firstOpaqueBackground(canvas || el);
    if (c) return c;
  } catch (err) { /* ignore */ }

  try {
    if (document.body && document.body.classList.contains("theme-dark")) return "#1e1e1e";
  } catch (err) { /* ignore */ }
  return "#ffffff";
}

export function panelColor(appState, view) {
  return paperColor(appState, view);
}

/** Excalidraw 源码 applyDarkModeFilter：invert(93%) + hue-rotate(180)。 */
export function isDark(appState) {
  return Boolean(appState && appState.theme === "dark");
}

function parse(color) {
  if (!color) return null;
  const s = String(color).trim();
  if (/^#[0-9a-f]{3}$/i.test(s)) return { r: parseInt(s[1] + s[1], 16), g: parseInt(s[2] + s[2], 16), b: parseInt(s[3] + s[3], 16), a: 1 };
  if (/^#[0-9a-f]{6}$/i.test(s)) return { r: parseInt(s.slice(1, 3), 16), g: parseInt(s.slice(3, 5), 16), b: parseInt(s.slice(5, 7), 16), a: 1 };
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (!m) return null;
  const p = m[1].split(",").map(Number);
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}

export function applyDarkFilter(color, enable = true) {
  if (!enable) return color;
  const c = parse(color);
  if (!c) return color;
  const p = 0.93;
  const inv = (v) => Math.round(Math.max(0, Math.min(255, v * (1 - p) + (255 - v) * p))) / 255;
  const r = inv(c.r), g = inv(c.g), b = inv(c.b);
  const a = Math.PI;
  const cos = Math.cos(a), sin = Math.sin(a);
  const m = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  const out = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255);
  return `rgba(${out(r * m[0] + g * m[1] + b * m[2])},${out(r * m[3] + g * m[4] + b * m[5])},${out(r * m[6] + g * m[7] + b * m[8])},${c.a})`;
}
