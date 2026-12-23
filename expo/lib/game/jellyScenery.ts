import * as THREE from "three";

const MODEL: number = require("../../assets/3d/jelly/ubur.glb");
const COUNT = 12;
/** Panjang lintasan yang dipakai berulang; sama dengan jarak antarpasang x jumlah pasang. */
const SPAN = 84;

/** Ubur-ubur melayang di kiri-kanan Jelly Lagoon. Hiasan saja, di luar lintasan. */
export function jellyScenery(load: (module: number) => Promise<{ scene: THREE.Group }>) {
  const group = new THREE.Group();
  const items = Array.from({ length: COUNT }, (_, i) => {
    const holder = new THREE.Group();
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    holder.position.x = side * (4.4 + (row % 3) * 1.1);
    holder.scale.setScalar(1.5 + ((i * 5) % 4) * 0.35);
    holder.rotation.y = -side * 0.35;
    group.add(holder);
    return { holder, z: row * (SPAN / (COUNT / 2)) + (side > 0 ? 7 : 0), height: 1.6 + ((i * 7) % 5) * 0.35, phase: i * 1.7 };
  });

  const update = (distance: number, time: number) => {
    for (const { holder, z, height, phase } of items) {
      holder.position.z = 8 - ((((z - distance) % SPAN) + SPAN) % SPAN);
      holder.position.y = height + Math.sin(time * 1.6 + phase) * 0.3;
      holder.rotation.z = Math.sin(time * 0.9 + phase) * 0.08;
    }
  };
  update(0, 0);

  let disposed = false;
  let source: THREE.Object3D | null = null;
  const free = (root: THREE.Object3D) => root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) {
      for (const value of Object.values(m)) (value as any)?.isTexture && (value as any).dispose();
      m.dispose();
    }
  });
  load(MODEL).then(({ scene }) => {
    if (disposed) return free(scene);
    source = scene;
    // Tubuh tembus pandang tetap menulis kedalaman agar sisi belakangnya tidak menimpa sisi depan.
    scene.traverse((o: any) => { if (o.isMesh && o.material.transparent) o.material.depthWrite = true; });
    for (const { holder } of items) holder.add(scene.clone());
  }).catch((error) => console.warn("Model ubur-ubur gagal dimuat", error));

  return { group, update, dispose: () => { disposed = true; if (source) free(source); } };
}
