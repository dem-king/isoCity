import * as THREE from 'three';

const layer = 1;
const span = 12;
const altitude = 16;

// Ordinary depth testing handles the view from above. At street level a
// second, vertical depth test keeps precipitation out of open rooms, tree
// canopies and the space underneath bridges. Cache it across frames.
export function createWeatherShelter(scene: THREE.Scene, buildings: THREE.Group, roads: THREE.Group, mobile: boolean) {
  const size = mobile ? 192 : 384;
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthTexture: new THREE.DepthTexture(size, size), minFilter: THREE.NearestFilter,
  });
  const camera = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0, altitude);
  camera.layers.set(layer);
  camera.rotation.x = -Math.PI / 2;
  const depth = new THREE.MeshDepthMaterial({ colorWrite: false });
  // centre XZ, inverse span (0 turns sampling off), vertical range
  const area = new THREE.Vector4(0, 0, 0, altitude);
  const uniforms = { roofMap: { value: target.depthTexture }, roofArea: { value: area } };
  function include(node: THREE.Object3D) {
    if (node instanceof THREE.Mesh && (node.castShadow || node.renderOrder === 5 || node.name === 'Street structures')) {
      node.layers.enable(layer);
    }
  }
  const add = ({ child }: THREE.Object3DEventMap['childadded']) => child.traverse(include);
  for (const root of [buildings, roads]) {
    root.traverse(include);
    root.addEventListener('childadded', add);
  }

  return {
    uniforms,
    update(renderer: THREE.WebGLRenderer, eye: THREE.Vector3, enabled: boolean, changed: boolean) {
      // The target allocates GPU storage only on the first street-level shower.
      if (!enabled || eye.y > 4) {
        area.z = 0;
        return;
      }
      if (area.z && !changed && Math.abs(eye.x - area.x) < 2 && Math.abs(eye.z - area.y) < 2) return;
      area.set(Math.round(eye.x), Math.round(eye.z), 1 / span, altitude);
      camera.position.set(area.x, altitude, area.y);
      const oldTarget = renderer.getRenderTarget();
      const oldMaterial = scene.overrideMaterial;
      const shadows = renderer.shadowMap.enabled;
      try {
        scene.overrideMaterial = depth;
        renderer.shadowMap.enabled = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(oldTarget);
        renderer.shadowMap.enabled = shadows;
        scene.overrideMaterial = oldMaterial;
      }
    },
    dispose() {
      for (const root of [buildings, roads]) root.removeEventListener('childadded', add);
      target.dispose();
      depth.dispose();
    },
  };
}

export type ShelterUniforms = ReturnType<typeof createWeatherShelter>['uniforms'];
