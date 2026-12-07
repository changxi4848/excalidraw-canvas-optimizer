/**
 * 画布纸色。
 *
 * 浅色：保持原方案，直接用 viewBackgroundColor（之前能跑，不动）。
 * 深色：不能用 viewBackgroundColor（会被主题色覆盖），也不采样画布像素
 *       （可能采到 PDF/图片页），直接读 Excalidraw 容器的计算背景色。
 */
const DARK_FALLBACK = "#090402";

function isOpaque(color) {
  return Boolean(color) && color !== "transparent" && color !== "rgba(0, 0, 0, 0)";
}

/** 深色主题下，把近黑的灰阶描边提亮、近白的填充压暗；彩色保持不动。 */
export function mapDarkColor(color) {
  if (!color || color === "transparent") return color;
  let r, g, b, a = 1;
  const hex = String(color).trim();
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16);
  } else if (/^#[0-9a-f]{6}$/i.test(hex)) {
    r = parseInt(hex.slice(1, 3), 16); g = parseInt(hex.slice(3, 5), 16); b = parseInt(hex.slice(5, 7), 16);
  } else {
    const m = hex.match(/rgba?\(([^)]+)\)/i);
    if (!m) return color;
    const p = m[1].split(",").map((v) => parseFloat(v));
    r = p[0]; g = p[1]; b = p[2]; if (p.length > 3) a = p[3];
  }
  if (![r, g, b].every(Number.isFinite)) return color;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (max - min <= 20 && lum < 110) return `rgba(233,236,239,${a})`; // #e9ecef
  if (max - min <= 20 && lum > 235) return `rgba(18,18,18,${a})`; // #121212
  return color;
}

export function paperColor(appState, view) {
  const bg = appState && appState.viewBackgroundColor;
  const dark = Boolean(appState && appState.theme === "dark");

  if (!dark) {
    return bg && bg !== "transparent" && bg !== "#transparent" ? bg : "#ffffff";
  }

  try {
    const el = view && view.containerEl;
    const node = (el && el.querySelector(".excalidraw")) || el;
    const c = node && getComputedStyle(node).backgroundColor;
    if (isOpaque(c)) return c;
  } catch (err) { /* ignore */ }

  return DARK_FALLBACK;
}

/** 小地图面板要一个不透明的底色：画布纸色优先，其次视图实际计算背景。 */
export function panelColor(appState, view) {
  const paper = paperColor(appState, view);
  if (isOpaque(paper)) return paper;
  try {
    const el = view && view.containerEl;
    const node = (el && el.querySelector(".excalidraw")) || el;
    const c = node && getComputedStyle(node).backgroundColor;
    if (isOpaque(c)) return c;
  } catch (err) { /* ignore */ }
  return DARK_FALLBACK;
}
