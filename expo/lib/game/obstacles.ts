import * as THREE from "three";

import type { Kind } from "./sim";

/** Garis miring (tongkat permen) atau pusaran (lolipop) dibuat di kode. */
function pattern(color: string, swirl: boolean) {
  const size = 256;
  const a = new THREE.Color(color).convertLinearToSRGB(), b = new THREE.Color("#fffaf2").convertLinearToSRGB();
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x / size - 0.5, dy = y / size - 0.5;
      const phase = swirl ? Math.atan2(dy, dx) / (Math.PI * 2) * 4 + Math.hypot(dx, dy) * 6 : (x + y) / size * 4;
      const c = phase - Math.floor(phase) < 0.5 ? a : b;
      data.set([c.r * 255, c.g * 255, c.b * 255, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Peta warna, normal, atau kekasaran yang dibuat di kode (tanpa unduhan). */
function surface(paint: (u: number, v: number) => number[], color: boolean) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data.set([...paint(x / size, y / size), 255], (y * size + x) * 4);
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

type Sample = (u: number, v: number) => number;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const blend = (a: number[], b: number[], t: number) => a.map((c, i) => c + (b[i] - c) * t);
const frac = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => frac(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);

/** Noise halus yang menyambung di tepi; `cells` = jumlah kotak per tekstur. */
const noise = (cells: number): Sample => (u, v) => {
  const x = frac(u) * cells, y = frac(v) * cells, ix = Math.floor(x), iy = Math.floor(y);
  const at = (i: number, j: number) => hash((ix + i) % cells, (iy + j) % cells);
  const sx = smooth(0, 1, x - ix), sy = smooth(0, 1, y - iy);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * sx, bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
  return top + (bottom - top) * sy;
};

/** Jarak ke titik acak terdekat: dipakai untuk gelembung jeli dan kerutan foil. */
const cellular = (cells: number) => (u: number, v: number) => {
  const x = frac(u) * cells, y = frac(v) * cells;
  let best = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = Math.floor(x) + i, cy = Math.floor(y) + j;
    const wx = (cx + cells) % cells, wy = (cy + cells) % cells;
    const d = Math.hypot(x - cx - hash(wx, wy), y - cy - hash(wy + 17, wx + 5));
    if (d < best) { best = d; id = hash(wx + 3, wy + 9); }
  }
  return { d: best, id };
};

const normalFrom = (height: Sample, strength: number) =>
  surface((u, v) => {
    const e = 1 / 256;
    const n = new THREE.Vector3((height(u - e, v) - height(u + e, v)) * strength, (height(u, v - e) - height(u, v + e)) * strength, 1).normalize();
    return [n.x, n.y, n.z].map((c) => (c * 0.5 + 0.5) * 255);
  }, false);

const paint = (color: (u: number, v: number) => number[]) => surface(color, true);
/** three membaca kekasaran dari kanal hijau. */
const roughFrom = (value: Sample) => surface((u, v) => { const c = clamp(value(u, v)) * 255; return [c, c, c]; }, false);

/** Jeli kenyal: gelembung udara, serat warna di dalam, permukaan basah. */
function jellyTheme() {
  const soft = noise(5), fine = noise(32), big = cellular(6), small = cellular(14);
  const bubble: Sample = (u, v) => {
    const a = big(u, v), b = small(u, v);
    return Math.max(a.id > 0.55 ? 1 - smooth(0.1, 0.19, a.d) : 0, b.id > 0.7 ? 1 - smooth(0.12, 0.22, b.d) : 0);
  };
  const normalMap = normalFrom((u, v) => soft(u, v) * 1.6 + bubble(u, v) * 0.35 + fine(u, v) * 0.08, 5);
  const roughnessMap = roughFrom((u, v) => 0.04 + fine(u, v) * 0.1);
  const gummy = (deep: number[], light: number[], stripe?: number[]) => paint((u, v) => {
    let c = blend(deep, light, smooth(0.25, 0.8, soft(u + soft(v, u) * 0.3, v)));
    if (stripe) c = blend(c, stripe, smooth(0.42, 0.5, frac(u + v * 2)) - smooth(0.9, 0.98, frac(u + v * 2)));
    return blend(c, [255, 245, 250], bubble(u, v) * 0.6);
  });
  const striped = gummy([196, 20, 92], [255, 92, 150], [255, 214, 228]);
  const swirled = gummy([210, 60, 130], [255, 200, 225], [150, 50, 205]);
  const solid = gummy([88, 24, 160], [165, 85, 235]);
  const white = gummy([240, 190, 212], [255, 244, 248]);
  const jelly = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({
    map, normalMap, roughnessMap, roughness: 1, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.35,
    transparent: true, opacity: 0.92, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.14,
  });
  return {
    textures: [normalMap, roughnessMap, striped, swirled, solid, white],
    materials: { striped: jelly(striped), swirled: jelly(swirled), solid: jelly(solid), white: jelly(white) },
  };
}

/** Cokelat batangan berpetak, cokelat susu dengan siraman, dan foil emas berkerut. */
function chocolateTheme() {
  const grain = noise(64), mottle = noise(6), crease = cellular(7), crumb = cellular(16);
  // Alur antar-petak dengan tepi miring, seperti cetakan cokelat.
  const block: Sample = (u, v) => smooth(0.02, 0.14, Math.min(frac(u * 2), 1 - frac(u * 2), frac(v * 2), 1 - frac(v * 2)));
  const drip: Sample = (u, v) => 1 - smooth(0.07, 0.11, Math.abs(frac(v * 3 + Math.sin(u * Math.PI * 4) * 0.22) - 0.5));
  const barNormal = normalFrom((u, v) => block(u, v) * 1.5 + grain(u, v) * 0.06 + mottle(u, v) * 0.15, 5);
  const dripNormal = normalFrom((u, v) => drip(u, v) * 0.9 + grain(u, v) * 0.08, 5);
  const barRough = roughFrom((u, v) => 0.34 + mottle(u, v) * 0.22 + (1 - block(u, v)) * 0.15);
  const dripRough = roughFrom((u, v) => (drip(u, v) > 0.5 ? 0.18 : 0.42) + grain(u, v) * 0.08);
  const darkMap = paint((u, v) => blend([62, 29, 14], [112, 60, 32], clamp(mottle(u, v) * 0.7 + grain(u, v) * 0.3)));
  const milkMap = paint((u, v) => blend(blend([214, 178, 134], [248, 228, 196], mottle(u, v)), [78, 36, 16], drip(u, v)));
  const facet: Sample = (u, v) => crease(u, v).d * 0.8 + crumb(u, v).d * 0.3;
  const foilNormal = normalFrom(facet, 4);
  const foilMap = paint((u, v) => blend([205, 142, 35], [255, 218, 112], crease(u, v).id));
  const bar = (map: THREE.Texture, normalMap: THREE.Texture, roughnessMap: THREE.Texture) =>
    new THREE.MeshPhysicalMaterial({ map, normalMap, roughnessMap, roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.3, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.12 });
  const foil = new THREE.MeshStandardMaterial({ map: foilMap, normalMap: foilNormal, metalness: 0.9, roughness: 0.26, emissive: "#5a3500", emissiveIntensity: 0.35 });
  const milk = bar(milkMap, dripNormal, dripRough);
  return {
    textures: [barNormal, dripNormal, barRough, dripRough, darkMap, milkMap, foilNormal, foilMap],
    materials: { striped: bar(darkMap, barNormal, barRough), swirled: milk, solid: foil, white: milk },
  };
}

function themed(arena: string) {
  return arena === "jelly" ? jellyTheme() : arena === "night" ? chocolateTheme() : null;
}

/** Rintangan bulat bertema permen. Ukurannya mengikuti batas tabrakan di sim.ts. */
export function obstacleKit(color: string, arena = "candy") {
  const stripes = pattern(color, false), swirl = pattern(color, true);
  const glossy = (options: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.18, ...options });
  const theme = themed(arena);
  const { striped, swirled, solid, white } = theme?.materials ?? {
    striped: glossy({ map: stripes }), swirled: glossy({ map: swirl }), solid: glossy({ color }), white: glossy({ color: "#fffaf2" }),
  };
  const rod = new THREE.CapsuleGeometry(0.16, 1.05, 8, 24);
  const post = new THREE.CapsuleGeometry(0.09, 2.4, 6, 16);
  const ball = new THREE.SphereGeometry(0.5, 32, 20);
  const drop = new THREE.LatheGeometry([[0, 0], [0.22, 0], [0.23, 0.12], [0.17, 0.3], [0.08, 0.43], [0, 0.47]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  const roll = new THREE.CapsuleGeometry(0.48, 0.45, 12, 32);
  const beam = new THREE.CapsuleGeometry(0.42, 0.65, 12, 32);
  const disc = new THREE.CylinderGeometry(0.58, 0.58, 0.28, 40);
  const rim = new THREE.TorusGeometry(0.58, 0.14, 16, 48);
  // Ulang tekstur sesuai ukuran bentuk agar petak dan gelembung tidak melar. Candy Land tetap.
  if (theme) {
    const tiling: [THREE.BufferGeometry, number, number][] = [[rod, 2, 2], [post, 1, 4], [drop, 2, 1], [roll, 4, 2], [beam, 3, 2], [rim, 5, 1]];
    for (const [geometry, ru, rv] of tiling) {
      const uv = geometry.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
    }
  }

  const build = (kind: Kind) => {
    const group = new THREE.Group();
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z = 0, parent: THREE.Object3D = group) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    if (kind === "barrier") {
      add(rod, striped, 0, 0.55).rotation.z = Math.PI / 2;
      for (const x of [-0.5, 0.5]) add(ball, white, x, 0.2).scale.set(0.36, 0.5, 0.36);
    } else if (kind === "trap") {
      for (const x of [-0.42, 0, 0.42]) add(drop, solid, x, 0);
    } else if (kind === "roller") {
      const spin = new THREE.Group();
      spin.position.y = 0.5;
      group.add(spin);
      group.userData.spin = spin;
      add(roll, striped, 0, 0, 0, spin).rotation.z = Math.PI / 2;
    } else if (kind === "gate") {
      for (const x of [-0.74, 0.74]) add(post, striped, x, 1.29);
      add(beam, striped, 0, 2.02).rotation.z = Math.PI / 2;
    } else {
      add(post, white, 0, 0.6).scale.set(1, 0.45, 1);
      add(disc, swirled, 0, 0.98).rotation.x = Math.PI / 2;
      add(rim, solid, 0, 0.98);
    }
    return group;
  };
  const dispose = () => {
    for (const item of [stripes, swirl, striped, swirled, solid, white, rod, post, ball, drop, roll, beam, disc, rim, ...(theme?.textures ?? [])]) item.dispose();
  };
  return { build, dispose };
}
