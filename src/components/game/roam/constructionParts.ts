import * as THREE from 'three';

export interface ConstructionParts {
  // Centre coordinates in tiles, with +Z facing the access gate.
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw?: number, roll?: number): void;
  beam(x: number, y: number, z: number, u: number, v: number, t: number, thickness: number, color: number): void;
}

// One dynamic batch per occupied region. Keep transforms in the lot frame so
// inclined braces, rigging and their endpoints also align on diagonal streets.
export function constructionParts(capacity: number) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), capacity);
  mesh.name = 'Construction sites';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const local = new THREE.Matrix4(), root = new THREE.Matrix4();
  const pos = new THREE.Vector3(), scale = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion(), angles = new THREE.Euler(), color = new THREE.Color();
  mesh.count = 0;
  let sign = 1;

  function place(tint: number) {
    if (mesh.count === mesh.instanceMatrix.count) {
      // A dense block can gain many braces when zooming in. Release the old
      // GPU attributes before replacing them, keeping the weather material.
      mesh.dispose();
      const grow = (old: THREE.InstancedBufferAttribute) => {
        const array = new Float32Array(old.array.length * 2);
        array.set(old.array);
        return new THREE.InstancedBufferAttribute(array, old.itemSize).setUsage(THREE.DynamicDrawUsage);
      };
      mesh.instanceMatrix = grow(mesh.instanceMatrix);
      mesh.instanceColor = grow(mesh.instanceColor!);
    }
    mesh.setMatrixAt(mesh.count, local.compose(pos, q, scale).premultiply(root));
    mesh.setColorAt(mesh.count++, color.setHex(tint));
  }

  const parts: ConstructionParts = {
    box(x, y, z, w, h, d, tint, yaw = 0, roll = 0) {
      if (w <= .0001 || h <= .0001 || d <= .0001) return;
      pos.set(x * sign, y, z);
      scale.set(w, h, d);
      if (roll) q.setFromEuler(angles.set(0, sign * yaw, sign * roll, 'YXZ'));
      else q.setFromAxisAngle(up, sign * yaw);
      place(tint);
    },
    beam(x, y, z, u, v, t, thickness, tint) {
      pos.set((u - x) * sign, v - y, t - z);
      const length = pos.length();
      if (length <= .0001) return;
      q.setFromUnitVectors(up, pos.multiplyScalar(1 / length));
      pos.set((x + u) * sign / 2, (y + v) / 2, (z + t) / 2);
      scale.set(thickness, length, thickness);
      place(tint);
    },
  };
  return {
    mesh, parts,
    origin(x: number, y: number, z: number, yaw: number, mirror: number) {
      root.makeRotationY(yaw).setPosition(x, y, z);
      sign = mirror;
    },
    upload() {
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    },
  };
}
