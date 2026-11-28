    occluderBoxes,
    targets,
    crowdSystem,
    animalSystem,
    animatedObjects,
    boundsRadius: stage.gridHalf * 2.0 + 1.5,
    cameraDefaults: {
      target: new THREE.Vector3(0, 1.4, 0),
      yaw: 0.62,
      pitch: 0.66,
      distance: stage.gridHalf >= 10 ? 27.5 : 24.5,
    },
    update(t, dt) {
      if (skyDome.userData.skyUniforms) {
        skyDome.userData.skyUniforms.uTime.value = t;
      }
      if (materialKit.foliage.userData.windShader) {
        materialKit.foliage.userData.windShader.uniforms.uWindTime.value = t;
      }
      if (materialKit.banner.userData.windShader) {
        materialKit.banner.userData.windShader.uniforms.uWindTime.value = t;
      }
      if (materialKit.water.map) {
        materialKit.water.map.offset.x = t * 0.018;
        materialKit.water.map.offset.y = Math.sin(t * 0.35) * 0.04;
      }
      for (const anim of animatedObjects) {
        if (anim.type === 'boat') {
          anim.mesh.position.y = anim.baseY + Math.sin(t * 1.9 + anim.phase) * 0.045;
          anim.mesh.rotation.z = Math.sin(t * 1.5 + anim.phase) * 0.04;
        } else if (anim.type === 'fountain') {
          anim.mesh.rotation.y = t * 0.35;
        }
      }
      crowdSystem.update(t, dt);
      animalSystem.update(t);
      for (const target of targets) {
        target.update(t, dt, target.found);
      }
    },
  };
}
