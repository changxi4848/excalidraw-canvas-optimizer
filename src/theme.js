/**
 * 深色模式下的画布纸色。
 *
 * 关键：不要猜。viewBackgroundColor 是“画布里真正刷的颜色”；
 * 如果它是 transparent，说明画布本身是透明的，底下露出来的是 Obsidian 页面色。
 * 这时候底图也不该填任何颜色，透明即可——填 #121212/#ffffff 都会和真实页面差一色。
 */
export function paperColor(appState, view) {
  const bg = appState && appState.viewBackgroundColor;
  if (bg && bg !== "transparent" && bg !== "#transparent") return bg;
  return null;
}

/** 小地图面板需要不透明底色：优先画布色，其次取视图实际计算背景。 */
export function panelColor(appState, view) {
  const paper = paperColor(appState, view);
  if (paper) return paper;
  try {
    let node =
      (view && view.containerEl && view.containerEl.querySelector(".excalidraw")) ||
      (view && view.containerEl) ||
      null;
    while (node && node !== document.documentElement) {
      const c = getComputedStyle(node).backgroundColor;
      if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c;
      node = node.parentElement;
    }
  } catch (err) { /* ignore */ }
  try {
    const body = getComputedStyle(document.body).backgroundColor;
    if (body && body !== "rgba(0, 0, 0, 0)" && body !== "transparent") return body;
    if (document.body && document.body.classList.contains("theme-dark")) return "#1e1e1e";
  } catch (err) { /* ignore */ }
  return "#ffffff";
}
