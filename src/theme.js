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
