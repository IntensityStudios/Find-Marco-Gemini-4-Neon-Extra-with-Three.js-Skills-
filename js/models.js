        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.pBodyMesh.setMatrixAt(i, _tmpMat);
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        _tmpPos.set(p.x + sinY * 0.11, p.y + 0.25 - peck * 0.08, p.z + cosY * 0.11);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.pHeadMesh.setMatrixAt(i, _tmpMat);
      }
      this.pBodyMesh.instanceMatrix.needsUpdate = true;
      this.pHeadMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.cBodyMesh) {
      for (let i = 0; i < this.cats.length; i++) {
        const c = this.cats[i];
        const yaw = c.yaw + Math.sin(t * 0.8 + c.phase * 6) * 0.2;
        _tmpPos.set(c.x, c.y + 0.13, c.z);
        _tmpEuler.set(0, yaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.setScalar(1);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.cBodyMesh.setMatrixAt(i, _tmpMat);
        const hYaw = yaw + Math.sin(t * 1.3 + c.phase * 8) * 0.35;
        _tmpPos.set(c.x, c.y + 0.31, c.z);
        _tmpEuler.set(0, hYaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.cHeadMesh.setMatrixAt(i, _tmpMat);
        const sinH = Math.sin(hYaw);
        const cosH = Math.cos(hYaw);
        for (let s = 0; s < 2; s++) {
          const sgn = s === 0 ? -1 : 1;
          _tmpPos.set(c.x + cosH * (sgn * 0.055), c.y + 0.40, c.z - sinH * (sgn * 0.055));
          _tmpEuler.set(0, hYaw, -sgn * 0.2, 'YXZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          this.cEarMesh.setMatrixAt(i * 2 + s, _tmpMat);
        }
      }
      this.cBodyMesh.instanceMatrix.needsUpdate = true;
      this.cHeadMesh.instanceMatrix.needsUpdate = true;
      this.cEarMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
