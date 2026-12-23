import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

import { RUN_PERIOD, runPose } from "./runCycle";
import { DODGE_TIME, SLIDE_TIME, type RunState } from "./sim";

export const MODELS: Record<string, number> = {
  dash: require("../../assets/3d/char-dash.glb"),
  lala: require("../../assets/3d/char-lala.glb"),
  mimi: require("../../assets/3d/char-mimi.glb"),
  kiko: require("../../assets/3d/char-kiko.glb"),
};

/** Cahaya studio untuk lobi dan Shop: langit lembut, lampu utama hangat, dan cahaya tepi dari belakang. */
export function studioLights() {
  const key = new THREE.DirectionalLight("#fff1dd", 2.2);
  key.position.set(2.5, 4, 3);
  const rim = new THREE.DirectionalLight("#9fd0ff", 2);
  rim.position.set(-3, 2.5, -3);
  return [new THREE.HemisphereLight("#eaf4ff", "#7a6a90", 1.4), key, rim];
}

/** Kostum untuk karakter bermodel. Ukuran mengikuti tinggi 2.2; punggung menghadap +Z (ke kamera). */
export function costume(skinId: string, characterId: string) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.45, side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  // Tinggi leher tiap model; geometri di bawah dibuat untuk leher di 1.22.
  const neck: Record<string, number> = { dash: 1.6, mimi: 1.05, lala: 1.1, kiko: 1.37 };
  if (skinId === "syal" || skinId === "jubah") group.position.y = (neck[characterId] ?? 1.22) - 1.22;
  if (skinId === "syal") {
    add(new THREE.TorusGeometry(0.4, 0.1, 8, 24), "#ffcf3a", 0, 1.22, 0).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.18, 0.6, 0.08), "#ffcf3a", 0.2, 0.98, 0.56).rotation.x = -0.3;
  } else if (skinId === "jubah") {
    // Sepertiga silinder yang melebar ke bawah, membungkus punggung.
    add(new THREE.CylinderGeometry(0.45, 0.8, 0.95, 20, 1, true, -Math.PI / 3, (Math.PI * 2) / 3), "#8d35ef", 0, 0.8, 0.05);
  } else if (skinId === "mahkota") {
    const top = 2.2; // semua model setinggi ini
    add(new THREE.CylinderGeometry(0.27, 0.24, 0.14, 12), "#ffc400", 0, top, 0);
    for (const x of [-0.17, 0, 0.17]) add(new THREE.ConeGeometry(0.08, 0.24, 8), "#ffc400", x, top + 0.18, 0);
  }
  return group;
}

/** Lobi menyapa 1,8 detik setiap 6 detik; model dan balon teks memakai jam yang sama. */
export const isGreeting = () => Date.now() % 6000 < 1800;

/** Kemiringan seluruh badan untuk meluncur dan pindah jalur; dipakai semua karakter. */
export function pose(run: RunState) {
  const running = run.status === "running";
  const sliding = running && run.grounded && run.slide > 0;
  const down = sliding ? Math.max(0, Math.min(1, (SLIDE_TIME - run.slide) / 0.1, run.slide / 0.12)) : 0;
  const side = running && run.dodge > 0 ? Math.sin(Math.PI * (1 - run.dodge / DODGE_TIME)) * run.dodgeDir : 0;
  return { lift: down * 0.22, x: down * 1.25, y: -side * 0.35, z: -side * 0.3 };
}

/** Letak sendi tiap model, dalam satuan tinggi model (0 = telapak, 1 = puncak kepala). */
type Joints = { neck: number; hip: number; knee: number; legX: number; minZ?: number; arm?: { x: number; xLow?: number; low: number; elbow: number; shoulder: number; smooth?: number } };
const JOINTS: Record<string, Joints> = {
  dash: { neck: 0.72, hip: 0.3, knee: 0.16, legX: 0.15, arm: { x: 0.115, xLow: 0.145, low: 0.35, elbow: 0.47, shoulder: 0.6, smooth: 30 } },
  lala: { neck: 0.5, hip: 0.23, knee: 0.12, legX: 0.16 }, // telinga dan tas menutupi lengan
  mimi: { neck: 0.48, hip: 0.23, knee: 0.12, legX: 0.18, arm: { x: 0.13, low: 0.25, elbow: 0.33, shoulder: 0.42 } },
};

/** 0 sebelum `from`, 1 sesudah `to`, halus di antaranya (boleh terbalik). */
const ramp = (from: number, to: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Gerak saat diam, berulang tiap 10 detik: menengok kiri-kanan, pindah tumpuan dan mengetuk kaki,
 * regangan tangan, lalu ancang-ancang dan melompat kecil. Napas berjalan terus.
 */
function idlePose(clock: number) {
  const t = clock % 10;
  /** 0..1: naik halus di awal jendela waktu, turun halus di akhirnya. */
  const during = (a: number, b: number) => ramp(a, a + 0.35, t) * ramp(b, b - 0.35, t);
  const look = during(0.3, 3), tap = during(3, 5.4), stretch = during(5.4, 7.6);
  const crouch = during(7.7, 8.4), air = t > 8.3 && t < 9.1 ? Math.sin(((t - 8.3) / 0.8) * Math.PI) : 0;
  const land = during(8.95, 9.7);
  const bend = Math.min(1, crouch + land * 0.7) * 0.6;
  const beat = Math.max(0, Math.sin(t * 12)) * tap;
  const breath = Math.sin(clock * 2.6);
  return {
    joints: [
      -bend - air * 0.4, bend * 2 + air * 0.9,
      -bend - beat * 0.45 - air * 0.4, bend * 2 + beat * 0.8 + air * 0.9,
      0, 0, // lengan diam: mesh menyatu dengan baju
      Math.sin((t - 0.3) * 2.4) * 0.65 * look + tap * 0.25, // kepala menoleh
      breath * 0.03 - stretch * 0.22 + beat * 0.12 + crouch * 0.15, // kepala mengangguk / mendongak
      0, 0, // siku diam
    ],
    shift: Math.sin(clock * 0.9) * 0.025,
    // Turun sebanyak kaki memendek agar telapak tetap di lantai.
    y: air * 0.32 - (1 - Math.cos(bend)) * 0.55,
    breath,
    turn: Math.sin((t - 0.3) * 2.4) * 0.14 * look,
    roll: tap * 0.07,
  };
}

/** Sudut sendi: [pinggul kiri, lutut kiri, pinggul kanan, lutut kanan, lengan kiri, lengan kanan, toleh, angguk, siku kiri, siku kanan]. Negatif = ke depan. */
function targetPose(name: string, time: number) {
  if (name === "run") return runPose(time);
  if (name === "jump") {
    const up = ramp(0, 0.14, time), fall = ramp(0.25, 0.55, time); // tolak, lalu siap mendarat
    return [-1.15 * up + 0.7 * fall, 1.6 * up - 1.0 * fall, 0.5 * up - 0.6 * fall, 1.1 * up - 0.6 * fall,
      -1.3 * up + 0.5 * fall, -1.1 * up + 0.4 * fall, 0, -0.15 * up + 0.3 * fall, -0.6, -0.8];
  }
  if (name === "slide") {
    const w = Math.sin(time * 14) * 0.05;
    return [-0.6 + w, 0.1, -0.2 - w, 1.55, 1.0 + w, 0.55 - w, 0, -0.35, -0.3, -1.0];
  }
  if (name === "fall") {
    const f = Math.sin(time * 13) * Math.max(0, 1 - time);
    return [-0.8 - f * 0.4, 0.9, -0.3 + f * 0.4, 0.6, -1.4 + f * 0.6, -1.4 - f * 0.6, 0, -0.35, -0.5, -0.5];
  }
  if (name === "win") {
    const w = Math.sin(time * 12);
    return [-0.25 * Math.max(0, w), 0.5 * Math.max(0, w), -0.25 * Math.max(0, -w), 0.5 * Math.max(0, -w),
      -1.25 - w * 0.2, -1.25 + w * 0.2, w * 0.12, -0.2, -0.6 - w * 0.3, -0.6 + w * 0.3];
  }
  if (name === "wave") {
    const w = Math.sin(time * 9);
    return [0, 0.08, 0, 0.08, 0, 0, w * 0.18, -0.08 + w * 0.06, 0, 0];
  }
  return [];
}

/**
 * Bobot lengan yang dihaluskan mengikuti permukaan model, supaya baju di sekitar ketiak
 * meregang merata dan tidak tertarik seperti lembaran saat tangan diangkat.
 */
function smoothArmWeights(geo: THREE.BufferGeometry, arm: NonNullable<Joints["arm"]>, min: THREE.Vector3, h: number, mid: number) {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const n = pos.count, q = h * 1e-4;
  const uid = new Int32Array(n), keys = new Map<string, number>();
  const base: number[] = [], cnt: number[] = [], ax: number[] = [], ay: number[] = [];
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) / q)},${Math.round(pos.getY(i) / q)},${Math.round(pos.getZ(i) / q)}`;
    let u = keys.get(k);
    if (u === undefined) { u = base.length; keys.set(k, u); base.push(0); cnt.push(0); ax.push(0); ay.push(0); }
    uid[i] = u;
    const x = Math.abs((pos.getX(i) - mid) / h), y = (pos.getY(i) - min.y) / h;
    const edge = arm.x + ((arm.xLow ?? arm.x) - arm.x) * ramp(arm.shoulder, arm.elbow - 0.03, y);
    base[u] += ramp(edge - 0.008, edge + 0.012, x) * ramp(arm.low - 0.04, arm.low, y) * ramp(arm.shoulder + 0.05, arm.shoulder - 0.03, y);
    cnt[u]++; ax[u] += x; ay[u] += y;
  }
  const U = base.length, nb: Set<number>[] = Array.from({ length: U }, () => new Set<number>());
  const idx = geo.getIndex();
  const tri = idx ? idx.count : n;
  for (let t = 0; t < tri; t += 3) {
    const a = uid[idx ? idx.getX(t) : t], b = uid[idx ? idx.getX(t + 1) : t + 1], c = uid[idx ? idx.getX(t + 2) : t + 2];
    nb[a].add(b); nb[a].add(c); nb[b].add(a); nb[b].add(c); nb[c].add(a); nb[c].add(b);
  }
  let w = new Float32Array(U);
  const lock = new Uint8Array(U);
  for (let u = 0; u < U; u++) {
    w[u] = base[u] / cnt[u];
    const x = ax[u] / cnt[u], y = ay[u] / cnt[u];
    lock[u] = x < arm.x - 0.025 || y > arm.shoulder + 0.08 || y < arm.low - 0.05 || (y < arm.low + 0.07 && x > arm.xLow! - 0.005) ? 1 : 0;
  }
  for (let it = 0; it < (arm.smooth ?? 0); it++) {
    const next = new Float32Array(U);
    for (let u = 0; u < U; u++) {
      if (lock[u] || !nb[u].size) { next[u] = w[u]; continue; }
      let s = 0; for (const v of nb[u]) s += w[v];
      next[u] = s / nb[u].size;
    }
    w = next;
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = w[uid[i]];
  return out;
}

/**
 * Model tanpa tulang: tiap vertex diberi bobot sendi lalu ditekuk di CPU. Bobot yang halus
 * membuat sambungan pinggul, lutut, dan bahu tidak robek.
 */
function rig(body: any, joints: Joints) {
  let mesh: any = null;
  body.traverse((o: any) => { if (o.isMesh && !mesh) mesh = o; });
  if (!mesh) return null;
  body.updateMatrixWorld(true);
  const toBody = new THREE.Matrix4().copy(body.matrixWorld).invert().multiply(mesh.matrixWorld);
  const geo: THREE.BufferGeometry = mesh.geometry.clone().applyMatrix4(toBody);
  mesh.removeFromParent();
  body.add(new THREE.Mesh(geo, mesh.material));

  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const nor = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const h = max.y - min.y, mid = (min.x + max.x) / 2;
  const { neck, hip, knee, legX, minZ, arm } = joints;
  const parts = [];
  const handW = arm?.smooth ? smoothArmWeights(geo, arm, min, h, mid) : null;
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const n = nor ? [nor.getX(i), nor.getY(i), nor.getZ(i)] : [0, 1, 0];
    const x = (p[0] - mid) / h, y = (p[1] - min.y) / h, z = p[2] / h;
    const side = x < 0 ? 0 : 1;
    const solid = minZ === undefined ? 1 : ramp(minZ - 0.03, minZ + 0.02, z);
    const leg = ramp(hip + 0.04, hip - 0.06, y) * ramp(legX + 0.03, legX - 0.01, Math.abs(x)) * ramp(0, 0.02, Math.abs(x)) * solid;
    const shin = ramp(knee + 0.035, knee - 0.035, y);
    // Batas dalam lengan melebar ke bawah, melewati kantong celana.
    const edge = arm ? arm.x + ((arm.xLow ?? arm.x) - arm.x) * ramp(arm.shoulder, arm.elbow - 0.03, y) : 0;
    const hand = handW ? handW[i] : arm ? ramp(edge - 0.008, edge + 0.012, Math.abs(x)) * ramp(arm.low - 0.04, arm.low, y) * ramp(arm.shoulder + 0.05, arm.shoulder - 0.03, y) * solid : 0;
    const head = ramp(neck - 0.03, neck + 0.04, y) * solid * (1 - hand);
    if (leg > 0.001 || hand > 0.001 || head > 0.001) {
      const fore = arm ? ramp(arm.elbow + 0.025, arm.elbow - 0.025, y) : 0;
      parts.push({ i, p, n, side, leg, shin, hand, fore, head });
    }
  }

  const current = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  /** Putar titik (y, z) mengelilingi sendi pada sumbu X, beserta normalnya. */
  const turn = (v: number[], n: number[], angle: number, py: number) => {
    if (!angle) return;
    const c = Math.cos(angle), s = Math.sin(angle), y = v[1] - py, z = v[2], ny = n[1], nz = n[2];
    v[1] = py + y * c - z * s; v[2] = y * s + z * c;
    n[1] = ny * c - nz * s; n[2] = ny * s + nz * c;
  };
  return {
    geometry: geo,
    apply(target: number[], dt: number) {
      if (dt <= 0) return; // dijeda
      const k = 1 - Math.exp(-dt * 22); // peralihan antar pose dibuat halus
      for (let j = 0; j < 10; j++) current[j] += ((target[j] ?? 0) - current[j]) * k;
      for (const { i, p, n, side, leg, shin, hand, fore, head } of parts) {
        const v = [p[0], p[1], p[2]], m = [n[0], n[1], n[2]];
        turn(v, m, current[side * 2 + 1] * shin * leg, min.y + knee * h);
        turn(v, m, current[side * 2] * leg, min.y + hip * h);
        if (arm) turn(v, m, current[8 + side] * fore * hand, min.y + arm.elbow * h);
        if (arm) turn(v, m, current[4 + side] * hand, min.y + arm.shoulder * h);
        if (head) {
          turn(v, m, current[7] * head, min.y + neck * h);
          // Menoleh: putar pada sumbu tegak.
          const c = Math.cos(current[6] * head), s = Math.sin(current[6] * head);
          const vx = v[0] - mid, mx = m[0];
          v[0] = mid + vx * c + v[2] * s; v[2] = v[2] * c - vx * s;
          m[0] = mx * c + m[2] * s; m[2] = m[2] * c - mx * s;
        }
        pos.setXYZ(i, v[0], v[1], v[2]);
        nor?.setXYZ(i, m[0], m[1], m[2]);
      }
      pos.needsUpdate = true;
      if (nor) nor.needsUpdate = true;
    },
  };
}

/** Model bertulang: memainkan klip animasi bawaan file GLB. */
function animateRigged(scene: any, clips: THREE.AnimationClip[]) {
  const body = cloneSkinned(scene);
  const box = new THREE.Box3().setFromObject(body);
  body.scale.setScalar(2.2 / (box.max.y - box.min.y)); // tinggi disamakan dengan model lain
  body.traverse((o: any) => { o.frustumCulled = false; });
  const object = new THREE.Group();
  object.add(body);
  const mixer = new THREE.AnimationMixer(body);
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)]));
  // Status tanpa klip sendiri memakai klip terdekat, ditambah kemiringan badan.
  const CLIP: Record<string, string> = { idle: "idle", run: "run", jump: "jump", wave: "wave", win: "wave", slide: "jump", fall: "idle" };
  let current = "";
  let action: THREE.AnimationAction | undefined;
  let time = 0;
  return {
    object,
    geometries: [] as THREE.BufferGeometry[],
    update(name: string, dt: number) {
      if (name !== current) {
        current = name; time = 0;
        const next = actions.get(CLIP[name] ?? "idle");
        if (next && next !== action) {
          next.reset();
          next.timeScale = CLIP[name] === "run" ? 1.2 : 1;
          if (CLIP[name] === "jump") { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; }
          if (action) next.crossFadeFrom(action, 0.15, false);
          next.play();
          action = next;
        }
      }
      time += dt;
      mixer.update(dt);
      body.rotation.x = name === "run" ? 0.08 : 0; // kemiringan meluncur/jatuh sudah diatur lintasan
      body.position.y = name === "win" ? Math.abs(Math.sin(time * 6)) * 0.3 : 0;
    },
  };
}

/** Menyiapkan model (tinggi 2.2, kaki di y=0) beserta animasi sendi dan gerak badannya. */
export function animate(gltf: { scene: any; animations?: THREE.AnimationClip[] }, id: string) {
  if (gltf.animations?.length) return animateRigged(gltf.scene, gltf.animations);
  // Salinan, agar pemuatan ulang model yang tersimpan tetap mulai dari bentuk asli.
  const body = gltf.scene.clone(true);
  const skeleton = JOINTS[id] ? rig(body, JOINTS[id]) : null;
  body.scale.setScalar(2.2);
  body.traverse((o: any) => { o.frustumCulled = false; });
  const object = new THREE.Group();
  object.add(body);
  let current = "";
  let time = 0;
  let clock = 0; // jam gerak diam; tidak diulang saat menyapa
  let land = 1; // detik sejak mendarat
  return {
    object,
    geometries: skeleton ? [skeleton.geometry] : [],
    update(name: string, dt: number) {
      if (name !== current) {
        if (current === "jump" && name !== "fall") land = 0;
        current = name; time = 0;
      }
      if (dt > 0) land += dt;
      time += dt;
      clock += dt;
      const idle = name === "idle" ? idlePose(clock) : null;
      let y = 0, lean = 0, roll = 0, turn = 0;
      if (name === "run") {
        const q = runPose(time), step = (time / RUN_PERIOD) * Math.PI * 2;
        y = Math.abs(q[0] - q[2]) * 0.07; // melayang saat langkah terbuka
        turn = Math.sin(step) * 0.12;
        roll = Math.sin(step) * 0.03;
        lean = 0.26;
      } else if (name === "jump") {
        lean = 0.22 * ramp(0, 0.15, time) - 0.14 * ramp(0.3, 0.6, time);
      } else if (name === "slide") {
        lean = -0.08;
      } else if (name === "wave") {
        y = Math.abs(Math.sin(time * 7)) * 0.08;
        roll = Math.sin(time * 7) * 0.06;
      } else if (name === "win") {
        y = Math.abs(Math.sin(time * 6)) * 0.3;
        turn = Math.sin(time * 3) * 0.5;
      } else if (idle) {
        ({ y, turn, roll } = idle);
      }
      // Napas: dada mengembang halus.
      const puff = idle ? idle.breath * 0.012 : 0;
      // Pegas: memanjang saat menolak, memipih sebentar saat mendarat.
      const squash = land < 0.22 ? Math.sin((land / 0.22) * Math.PI) * 0.09 : 0;
      const stretchUp = name === "jump" && time < 0.25 ? Math.sin((time / 0.25) * Math.PI) * 0.07 : 0;
      const tall = 1 + puff + stretchUp - squash, wide = 1 - puff * 0.5 - stretchUp * 0.5 + squash * 0.6;
      body.scale.set(2.2 * wide, 2.2 * tall, 2.2 * wide);
      body.position.y = y;
      body.position.x = idle ? idle.shift : 0;
      // Model menghadap +Z: condong ke depan berarti rotasi X positif.
      const k = 1 - Math.exp(-dt * 16);
      body.rotation.set(body.rotation.x + (lean - body.rotation.x) * k, turn, roll);
      skeleton?.apply(idle ? idle.joints : targetPose(name, time), dt);
    },
  };
}

export function clipFor(run: { status: string; grounded: boolean; slide: number }) {
  return run.status === "lost" ? "fall" : run.status === "won" ? "win" : !run.grounded ? "jump" : run.slide > 0 ? "slide" : "run";
}
