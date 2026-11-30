/**
 * 把 Excalidraw 自带的左下角小地图按钮接到本插件的导航窗上。
 *
 * 做法：
 *   - 隐藏原生 .minimap 面板（CSS 由 styles.css 里的 .emm-replace-minimap 承担）；
 *   - 始终把 appState.minimapEnabled 压回 false，阻止原生小地图渲染；
 *   - 在视图容器上捕获点击，命中 [data-testid="button-minimap"] 就拦下来，
 *     改成开关本插件的面板，并把按钮的选中态同步成面板的显示状态。
 *
 * 生命周期由主插件按 leaf 管理：视图在就 attach，视图没了或关闭“替换”就 detach。
 */
export class NativeMinimapBridge {
  constructor(plugin, leaf) {
    this.plugin = plugin;
    this.leaf = leaf;
    this.view = leaf && leaf.view;
    this._click = null;
  }

  get container() {
    return this.view && this.view.containerEl;
  }

  button() {
    const el = this.container;
    if (!el) return null;
    return (
      el.querySelector('[data-testid="button-minimap"]') ||
      el.querySelector(".minimap-toggle-button")
    );
  }

  attach() {
    const el = this.container;
    if (!el) return;
    el.classList.add("emm-replace-minimap");
    if (!this._click) {
      this._click = (ev) => this._onClick(ev);
      el.addEventListener("click", this._click, true);
    }
    if (!this._observer && typeof MutationObserver === "function") {
      this._observer = new MutationObserver(() => this._scheduleButtonSync());
      this._observer.observe(el, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["class", "aria-pressed"],
      });
    }
    this.forceOff();
    this.sync();
  }

  detach() {
    const el = this.container;
    if (this._observer) {
      try { this._observer.disconnect(); } catch (err) { /* ignore */ }
      this._observer = null;
    }
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
    if (el) {
      el.classList.remove("emm-replace-minimap");
      if (this._click) {
        el.removeEventListener("click", this._click, true);
        this._click = null;
      }
    }
    const btn = this.button();
    if (btn) {
      btn.classList.remove("ToolIcon--checked");
      btn.setAttribute("aria-pressed", "false");
    }
  }

  /** React 重新渲染会重写按钮的 class，这里下一帧把选中态补回去。 */
  _scheduleButtonSync() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this.syncButton();
    });
  }

  syncButton() {
    const btn = this.button();
    if (!btn) return;
    const on = this.plugin.isPanelVisible(this.leaf);
    if (btn.classList.contains("ToolIcon--checked") !== on) {
      btn.classList.toggle("ToolIcon--checked", on);
    }
    const pressed = on ? "true" : "false";
    if (btn.getAttribute("aria-pressed") !== pressed) btn.setAttribute("aria-pressed", pressed);
  }

  /** 原生小地图不允许打开；即使通过命令面板/右键菜单打开，也立刻压回去。 */
  forceOff() {
    const api = this.view && this.view.excalidrawAPI;
    if (!api || typeof api.getAppState !== "function") return;
    try {
      const st = api.getAppState();
      if (st && st.minimapEnabled) {
        api.updateScene({ appState: { minimapEnabled: false }, captureUpdate: "NEVER" });
      }
    } catch (err) {
      /* ignore */
    }
  }

  _onClick(ev) {
    const target = ev.target;
    const btn = target && target.closest ? target.closest('[data-testid="button-minimap"]') : null;
    if (!btn) return;
    // 抢在 React 的 onClick 之前拦掉：只开关我们自己的面板，不改 appState。
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    this.plugin.toggleLeaf(this.leaf);
    this.forceOff();
    this.sync();
  }

  /** 按钮的选中态跟随本插件面板的显示状态。 */
  sync() {
    const el = this.container;
    if (!el || !el.isConnected) return;
    el.classList.add("emm-replace-minimap");
    this.forceOff();
    this.syncButton();
  }
}
