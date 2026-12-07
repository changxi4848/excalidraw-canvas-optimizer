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

export function paperColor(appState, view) {
  const bg = appState && appState.viewBackgroundColor;
  if (bg && bg !== "transparent" && bg !== "#transparent") return bg;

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
