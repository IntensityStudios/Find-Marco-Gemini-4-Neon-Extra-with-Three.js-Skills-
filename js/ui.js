    const curRect = current.getBoundingClientRect();
    const cx = curRect.left + curRect.width * 0.5;
    const cy = curRect.top + curRect.height * 0.5;
    let best = null;
    let bestScore = Infinity;
    for (const candidate of items) {
      if (candidate === current) continue;
      const r = candidate.getBoundingClientRect();
      const tx = r.left + r.width * 0.5;
      const ty = r.top + r.height * 0.5;
      const dx = tx - cx;
      const dy = ty - cy;
      let primary = 0;
      let ortho = 0;
      if (dir === 'up' && dy < -8) { primary = -dy; ortho = Math.abs(dx); }
      else if (dir === 'down' && dy > 8) { primary = dy; ortho = Math.abs(dx); }
      else if (dir === 'left' && dx < -8) { primary = -dx; ortho = Math.abs(dy); }
      else if (dir === 'right' && dx > 8) { primary = dx; ortho = Math.abs(dy); }
      else continue;
      const score = primary + ortho * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    // Wrap fallback linearly so D-pad never gets stranded
    if (!best) {
      const idx = items.indexOf(current);
      const step = dir === 'down' || dir === 'right' ? 1 : -1;
      best = items[(idx + step + items.length) % items.length];
    }
    if (best && best !== current) {
      this._setFocus(best);
      this.cb.onUiMove?.();
    }
  }
  confirmMenu() {
    const container = this._getActiveMenuContainer();
    if (!container) return;
    const items = this._getFocusableList(container);
    const active = items.includes(document.activeElement) ? document.activeElement : this.focusedEl || items[0];
    if (active) {
      this.cb.onUiConfirm?.();
      active.click();
    }
  }
}
