/**
 * 画布纸色。
 *
 * 唯一可靠来源是画布真实像素，而不是 appState.viewBackgroundColor：
 * 浅色模式下它可能只是“文件里存的纸色”，深色模式下会被主题色覆盖，
 * 还有 PDF/图片页、自定义 CSS 等情况。之前按主题分支猜颜色，怎么猜都会差一色。
 *
 * 现在统一：先采样静态 canvas 的 25 个点取众数；采不到才退回 viewBackgroundColor。
 */
const DARK_FALLBACK = "#1e1e1e";
const cache = new WeakMap();

function sampleCanvas(view) {
  const c = view && view.containerEl && view.containerEl.querySelector("canvas.excalidraw__canvas.static");
  if (!c || !c.width || !c.height) return null;
  let ctx;
  try { ctx = c.getContext("2d", { willReadFrequently: true }); } catch (err) { return null; }
  const xs = [2, Math.round(c.width / 4), Math.round(c.width / 2), Math.round((c.width * 3) / 4), c.width - 3];
  const ys = [2, Math.round(c.height / 4), Math.round(c.height / 2), Math.round((c.height * 3) / 4), c.height - 3];
  const counts = new Map();
  for (const x of xs) {
    for (const y of ys) {
      try {
        const d = ctx.getImageData(x, y, 1, 1).data;
        if (d[3] < 16) continue;
        const key = `${d[0]},${d[1]},${d[2]}`;
        counts.set(key, (counts.get(key) || 0) + 1);
      } catch (err) { /* ignore */ }
    }
  }
  let best = null;
  let bestN = 0;
  for (const [key, n] of counts) {
    if (n > bestN) { bestN = n; best = key; }
  }
  if (!best) return null;
  return `rgb(${best})`;
}

export function paperColor(appState, view) {
  const bg = appState && appState.viewBackgroundColor;
  const key = `${bg}|${appState && appState.theme}`;

  if (view) {
    const hit = cache.get(view);
    if (hit && hit.key === key && performance.now() - hit.at < 800) return hit.color;
  }

  let color = sampleCanvas(view);
  if (!color) {
    if (bg && bg !== "transparent" && bg !== "#transparent") color = bg;
    else color = appState && appState.theme === "dark" ? DARK_FALLBACK : "#ffffff";
  }

  if (view) cache.set(view, { key, color, at: performance.now() });
  return color;
}

/** 小地图面板要一个不透明的底色：画布纸色优先，其次视图实际计算背景。 */
export function panelColor(appState, view) {
  const paper = paperColor(appState, view);
  if (paper) return paper;
  try {
    const el = view && view.containerEl;
    const node = (el && el.querySelector(".excalidraw")) || el;
    const c = node && getComputedStyle(node).backgroundColor;
    if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c;
  } catch (err) { /* ignore */ }
  return DARK_FALLBACK;
}
