      const right = pressed(15) || (lx > 0.55 && this.padNavCooldown <= 0);
      if (up) { this.cb.onMenuNav?.('up'); this.padNavCooldown = 0.2; }
      else if (down) { this.cb.onMenuNav?.('down'); this.padNavCooldown = 0.2; }
      else if (left) { this.cb.onMenuNav?.('left'); this.padNavCooldown = 0.2; }
      else if (right) { this.cb.onMenuNav?.('right'); this.padNavCooldown = 0.2; }
      if (pressed(0)) this.cb.onMenuConfirm?.(); // A / Cross
      if (pressed(1) || pressed(9)) this.cb.onMenuBack?.(); // B / Start
    } else {
      // Gameplay controls
      const dpadX = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
      const dpadY = (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0);
      const px = clamp(lx + dpadX * 0.85, -1, 1);
      const py = clamp(-ly + dpadY * 0.85, -1, 1);
      if (px !== 0 || py !== 0) this.rig.panScreen(px * dt * 1.05, py * dt * 1.05);
      if (rx !== 0 || ry !== 0) this.rig.orbit(-rx * dt * 2.15, ry * dt * 1.45);
      const zoomIn = (pad.buttons[7]?.value || 0) + (btn(5) ? 0.8 : 0);
      const zoomOut = (pad.buttons[6]?.value || 0) + (btn(4) ? 0.8 : 0);
      if (zoomIn > 0.1) this.rig.zoomBy(1 - zoomIn * dt * 1.45);
      if (zoomOut > 0.1) this.rig.zoomBy(1 + zoomOut * dt * 1.45);
      if (pressed(0)) {
        // A / Cross: Inspect at center spyglass reticle!
        this.cb.onInspectPoint?.(0, 0, window.innerWidth * 0.5, window.innerHeight * 0.5);
      }
      if (pressed(2)) this.rig.resetView(); // X / Square
      if (pressed(3)) this.cb.onToggleDossier?.(); // Y / Triangle
      if (pressed(9) || pressed(1)) this.cb.onPauseToggle?.(); // Start / B
    }
    this.prevPadButtons = pad.buttons.map((b) => Boolean(b && b.pressed));
  }
}
