import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { CANDY_MODELS, PLACEMENTS } from "./candyModels";
import { sugarNormal } from "./candyMaterials";
import { castleParts, SEGMENT, segmentParts, type Part } from "./candyParts";

/** Menggabungkan semua bagian menjadi satu geometri berwarna, supaya hanya satu draw call. */
function merge(parts: Part[]) {
  const shapes = {
    box: new RoundedBoxGeometry(1, 1, 1, 3, 0.2),
    ball: new THREE.SphereGeometry(0.5, 12, 8),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
    cone: new THREE.ConeGeometry(0.5, 1, 14),
    ring: new THREE.TorusGeometry(0.5, 0.05, 6, 24),
    arch: new THREE.TorusGeometry(0.5, 0.1, 8, 14, Math.PI),
  };
  const flat = Object.fromEntries(Object.entries(shapes).map(([name, g]) => [name, g.toNonIndexed()]));
  const position: number[] = [], normal: number[] = [], color: number[] = [], uv: number[] = [];
  const dummy = new THREE.Object3D();
  const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
  const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  // Transform each vertex in place; cloning the shape for every part allocated thousands of throwaway buffers.
  for (const part of parts) {
    dummy.position.set(part.p[0], part.p[1], part.p[2]);
    dummy.scale.set(part.k[0], part.k[1], part.k[2]);
    dummy.rotation.set(part.r?.[0] ?? 0, part.r?.[1] ?? 0, part.r?.[2] ?? 0);
    dummy.updateMatrix();
    matrix.copy(dummy.matrix);
    normalMatrix.getNormalMatrix(matrix);
    c.set(part.c);
    const src = flat[part.s];
    const p = src.getAttribute("position"), nAttr = src.getAttribute("normal"), uvAttr = src.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      n.fromBufferAttribute(nAttr, i).applyMatrix3(normalMatrix).normalize();
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      color.push(c.r, c.g, c.b);
      uv.push(uvAttr.getX(i), uvAttr.getY(i));
    }
  }
  for (const g of [...Object.values(shapes), ...Object.values(flat)]) g.dispose();
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  merged.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  merged.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return merged;
}

export function candyScenery(load: (module: number) => Promise<{ scene: THREE.Group }>) {
  const group = new THREE.Group();
  const geometry = merge(segmentParts());
  const castleGeometry = merge(castleParts());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, normalMap: sugarNormal(3, 3, 0.6) });
  // Kastil tidak ikut kabut agar tetap terlihat jelas dari jauh.
  const castleMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, normalMap: material.normalMap, fog: false });
  const segments = [0, 1, 2].map(() => new THREE.Mesh(geometry, material));
  const castle = new THREE.Mesh(castleGeometry, castleMaterial);
  castle.position.z = -52;
  group.add(...segments, castle);
  const update = (distance: number) => segments.forEach((mesh, i) => { mesh.position.z = 12 - i * SEGMENT + (distance % SEGMENT); });
  update(0);

  let disposed = false;
  const loaded: THREE.Object3D[] = [];
  const free = (root: THREE.Object3D) => root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) {
      for (const value of Object.values(m)) (value as any)?.isTexture && (value as any).dispose();
      m.dispose();
    }
  });
  // Tiap model dimuat sekali; salinannya berbagi geometri dan tekstur.
  for (const [name, module] of Object.entries(CANDY_MODELS)) {
    load(module).then(({ scene }) => {
      if (disposed) return free(scene);
      loaded.push(scene);
      // Lolipop dan tongkat permen dibuat mengilap seperti gula keras.
      if (name === "lolipop" || name === "tongkat") scene.traverse((o: any) => { if (o.isMesh) for (const m of [o.material].flat()) { m.roughness = 0.15; m.metalness = 0; } });
      for (const [id, x, z, height, turn, tilt] of PLACEMENTS) {
        if (id !== name) continue;
        for (const side of [-1, 1]) {
          const model = scene.clone();
          model.rotation.z = tilt ?? 0;
          const box = new THREE.Box3().setFromObject(model);
          const scale = height / (box.max.y - box.min.y);
          const center = box.getCenter(new THREE.Vector3());
          model.position.set(-center.x, -box.min.y, -center.z);
          const holder = new THREE.Group();
          holder.add(model);
          holder.scale.setScalar(scale);
          model.updateMatrix();
          holder.position.set(side * x, -0.35, z - (side > 0 ? 3 : 0));
          holder.rotation.y = -side * turn;
          for (const segment of segments) segment.add(holder.clone());
        }
      }
    }).catch((error) => console.warn(`Model permen ${name} gagal dimuat`, error));
  }
  return {
    group,
    update,
    dispose: () => { disposed = true; loaded.forEach(free); for (const item of [geometry, castleGeometry, material.normalMap!, material, castleMaterial]) item.dispose(); },
  };
}
