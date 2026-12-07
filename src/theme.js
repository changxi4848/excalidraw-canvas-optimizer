/**
 * 深色模式下的画布纸色。
 *
 * Excalidraw 的 viewBackgroundColor 在“没有显式设置背景”时可能是 transparent，
 * 真实深色来自 appState.theme === "dark"（画布 #121212）或 Obsidian 的 theme-dark。
 * 之前底图/小地图一律回退 #ffffff，深色模式下就会拖出一块白。
 */
const DARK_CANVAS = "#121212";

export function paperColor(appState, view) {
  const bg = appState && appState.viewBackgroundColor;
  if (bg && bg !== "transparent" && bg !== "#transparent") return bg;

  if (appState && appState.theme === "dark") return DARK_CANVAS;

  try {
    const el = view && view.containerEl;
    if (el) {
      const c = getComputedStyle(el).backgroundColor;
      if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c;
    }
  } catch (err) { /* ignore */ }

  try {
    if (document.body && document.body.classList.contains("theme-dark")) return DARK_CANVAS;
  } catch (err) { /* ignore */ }

  return "#ffffff";
}
