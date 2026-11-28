    }
    // 6. Update OpticalPostPass uniforms (dormant fast-path when idle)
    if (this.shockTime < this.shockDuration && !this.reducedMotion) {
      this.shockTime += dt;
      const k = clamp(this.shockTime / this.shockDuration, 0, 1);
      _proj.copy(this.shockWorldPos).project(this.camera);
      if (_proj.z <= 1.0) {
        this.opticalPass.uniforms.uTargetUV.value.set(_proj.x * 0.5 + 0.5, _proj.y * 0.5 + 0.5);
        this.opticalPass.uniforms.uShockProgress.value = easeOutCubic(k);
        this.opticalPass.uniforms.uShockStrength.value = (1 - k) * this.shockPeak;
      } else {
        this.opticalPass.uniforms.uShockStrength.value = 0;
      }
    } else {
      this.opticalPass.uniforms.uShockStrength.value = 0;
    }
    if (this.penaltyTime < 0.36 && !this.reducedMotion) {
      this.penaltyTime += dt;
      const pk = clamp(this.penaltyTime / 0.36, 0, 1);
      this.opticalPass.uniforms.uPenaltyPulse.value = (1 - pk) * (1 - pk);
    } else {
      this.opticalPass.uniforms.uPenaltyPulse.value = 0;
    }
  }
  render() {
    if (this.useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
  dispose() {
    this.clearStageVfx();
    if (this.ambientMesh) {
      this.ambientMesh.geometry.dispose();
      this.ambientMesh.material.dispose();
    }
    this.shardMesh.geometry.dispose();
    this.shardMesh.material.dispose();
    this.starTex.dispose();
    this.hdrTarget.dispose();
    this.composer.dispose();
  }
}
