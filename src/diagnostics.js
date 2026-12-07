/**
 * 内置诊断：把各功能的运行状态、耗时、图片缓存情况汇总成一份 JSON。
 * 命令「诊断：检查功能状态（复制报告）」会把报告写到剪贴板并在控制台输出。
 */
import { Notice } from "obsidian";

function fpsSample(ms = 240) {
  return new Promise((resolve) => {
    let frames = 0;
    const t0 = performance.now();
    const loop = (t) => {
      frames += 1;
      if (t - t0 < ms) requestAnimationFrame(loop);
      else resolve(Math.round((frames * 1000) / Math.max(1, t - t0)));
    };
    requestAnimationFrame(loop);
  });
}

export async function collectDiagnostics(plugin) {
  const app = plugin.app;
  const view = (app.workspace.getLeavesOfType("excalidraw") || [])
    .map((l) => l.view)
    .find((v) => v && v.containerEl && v.containerEl.getBoundingClientRect().width > 200);
  const api = view && view.excalidrawAPI;
  const st = api ? api.getAppState() : null;
  const els = api ? api.getSceneElements() || [] : [];
  const images = els.filter((e) => e.type === "image");
  const fileIds = [...new Set(images.map((e) => e.fileId).filter(Boolean))];
  const cache = (plugin.smooth && plugin.smooth.imgCache) || new Map();
  const loadedIds = fileIds.filter((id) => cache.get(id) && cache.get(id).img);
  const missingIds = fileIds.filter((id) => !cache.get(id) || !cache.get(id).img);

  const panels = [];
  for (const [leaf, panel] of plugin.panels || new Map()) {
    try {
      panels.push({
        file: leaf && leaf.view && leaf.view.file && leaf.view.file.path,
        mounted: Boolean(panel.el),
        painted: Boolean(panel._painted),
        items: panel._items ? panel._items.length : 0,
        layer: panel._layer ? [panel._layer.width, panel._layer.height] : null,
        canvas: panel.canvas ? [panel.canvas.width, panel.canvas.height] : null,
        lastTickMs: panel._lastTickMs || null,
      });
    } catch (err) { /* ignore */ }
  }

  const fps = await fpsSample();
  return {
    at: new Date().toISOString(),
    plugin: {
      version: plugin.manifest && plugin.manifest.version,
      settings: {
        replaceMinimap: plugin.settings.replaceMinimap,
        smoothEnabled: plugin.settings.smoothEnabled,
        tickMs: plugin.settings.tickMs,
        suppressHints: plugin.settings.suppressHints,
        edgeSnap: plugin.settings.edgeSnap,
      },
    },
    host: {
      dpr: window.devicePixelRatio,
      theme: document.body.classList.contains("theme-dark") ? "dark" : "light",
      canvas: view ? [Math.round(view.containerEl.getBoundingClientRect().width), Math.round(view.containerEl.getBoundingClientRect().height)] : null,
    },
    excalidraw: {
      theme: st && st.theme,
      viewBackgroundColor: st && st.viewBackgroundColor,
      zoom: st && st.zoom && st.zoom.value,
      elements: els.length,
      images: images.length,
      imageFiles: fileIds.length,
      imageLoaded: loadedIds.length,
      imageMissing: missingIds,
    },
    smooth: {
      enabled: Boolean(plugin.smooth && plugin.smooth.enabled),
      session: Boolean(plugin.smooth && plugin.smooth.session),
      lastBeginMs: plugin.stats && plugin.stats.beginMs,
      lastSnapshotMs: plugin.stats && plugin.stats.snapshotMs,
      lastUnderlayMs: plugin.stats && plugin.stats.underlayMs,
      lastUnderlayAt: plugin.stats && plugin.stats.underlayAt,
      underlayCached: Boolean(plugin.smooth && plugin.smooth._underlay),
      commits: plugin.stats && plugin.stats.commits,
    },
    navigator: {
      enabled: plugin.settings.replaceMinimap !== false,
      panels,
      lastTickMs: plugin.stats && plugin.stats.tickMs,
    },
    perf: {
      fps,
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    },
  };
}

export async function showDiagnostics(plugin) {  let report;
  try {
    report = await collectDiagnostics(plugin);
  } catch (err) {
    console.error("[optimizer] 诊断失败", err);
    new Notice("诊断失败：" + (err && err.message ? err.message : err));
    return null;
  }
  console.info("[optimizer] 诊断报告", report);
  try {
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
  } catch (err) { /* ignore */ }
  const s = report.smooth;
  const nav = report.navigator;
  const lines = [
    `版本 ${report.plugin.version} · ${report.excalidraw.theme} · ${report.host.dpr}x`,
    `小地图：${nav.panels.length} 个面板，items ${nav.panels.map((p) => p.items).join("/") || "-"}，tick ${nav.lastTickMs || "-"}ms`,
    `顺滑：${s.enabled ? "开" : "关"}，起手 ${s.lastBeginMs || "-"}ms，快照 ${s.lastSnapshotMs || "-"}ms，底图 ${s.lastUnderlayMs || "-"}ms`,
    `图片：${report.excalidraw.imageLoaded}/${report.excalidraw.imageFiles} 已加载，缺 ${report.excalidraw.imageMissing.length} 张`,
    `性能：${report.perf.fps} fps`,
    "完整报告已复制到剪贴板（也打印在开发者控制台）",
  ];
  new Notice(lines.join("\n"), 12000);
  return report;
}

/** 自动诊断：启动后定时采集，状态栏显示 fps，点击可看完整报告。 */
export function startDiagnostics(plugin) {
  let running = false;
  const run = async () => {
    if (running || document.hidden) return;
    running = true;
    try {
      const report = await collectDiagnostics(plugin);
      plugin.lastDiagnostics = report;
      const item = plugin.diagStatus;
      if (item) {
        const fps = report.perf.fps;
        const missing = report.excalidraw.imageMissing.length;
        item.setText(`Excali ${fps}fps`);
        item.setAttribute("aria-label", `Excali Canvas Optimizer 诊断：${fps} fps，图片缺 ${missing} 张`);
        item.title = [
          `fps ${fps}`,
          `小地图 ${report.navigator.panels.length} 面板 / items ${report.navigator.panels.map((p) => p.items).join("/") || "-"}`,
          `起手 ${report.smooth.lastBeginMs || "-"}ms · 底图 ${report.smooth.lastUnderlayMs || "-"}ms`,
          `图片 ${report.excalidraw.imageLoaded}/${report.excalidraw.imageFiles}`,
          "点击查看/复制完整报告",
        ].join("\n");
      }
      if (missing && !plugin._warnedImages) {
        plugin._warnedImages = true;
        console.warn("[optimizer] 有图片没有进入底图缓存", report.excalidraw.imageMissing);
      }
    } catch (err) {
      console.warn("[optimizer] 自动诊断失败", err);
    } finally {
      running = false;
    }
  };

  try {
    const item = plugin.addStatusBarItem();
    item.addClass("excali-diag");
    item.setText("Excali …");
    item.onClickEvent(() => showDiagnostics(plugin));
    plugin.diagStatus = item;
  } catch (err) { /* ignore */ }

  setTimeout(run, 4000);
  const timer = setInterval(run, 60000);
  plugin.register(() => clearInterval(timer));
}
