// Versi web: lintasan 3D asli (three.js, backend WebGL2). HP native memakai RunnerScene.native.tsx.
import { Asset } from "expo-asset";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { COLORS, LANE_W, arenaById, characterById } from "@/lib/game/config";
import { hammerX, type Entity } from "@/lib/game/sim";
import { sugarNormal } from "@/lib/game/candyMaterials";
import { obstacleKit } from "@/lib/game/obstacles";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { candyScenery } from "@/lib/game/candyScenery";
import { jellyScenery } from "@/lib/game/jellyScenery";
import { animate, clipFor, costume, MODELS, pose } from "@/lib/game/models";
import type { RunnerSceneProps } from "./RunnerScene.types";

export type { RunnerSceneProps } from "./RunnerScene.types";

declare const window: any;
declare const document: any;

export function RunnerScene({ runRef, pausedRef, arenaId, characterId, colorId, skinId, style, onFail }: RunnerSceneProps) {
  const host = useRef<any>(null);
  const failed = useRef(onFail);
  failed.current = onFail;

  useEffect(() => {
    const node = host.current;
    let alive = true;
    let frameId = 0;
    let renderer: any;
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";

    const start = async () => {
      const arena = arenaById(arenaId);
      const who = characterById(characterId);
      const outfit = COLORS.find((c) => c.id === colorId)?.hex ?? who.outfit;

      renderer = new (THREE as any).WebGPURenderer({ canvas, antialias: true, forceWebGL: true });
      await renderer.init();
      if (!alive) return renderer.dispose();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      node.appendChild(canvas);

      const scene = new THREE.Scene();
      const sky = arena.look.horizon ?? "#cfeaff";
      scene.background = new THREE.Color(sky);
      scene.fog = new THREE.Fog(sky, 30, 75);
      const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);
      camera.position.set(0, 4.4, 7.4);
      camera.lookAt(0, 0.8, -8);
      // Pantulan studio dan tone mapping agar material mengilap terlihat nyata.
      renderer.toneMapping = THREE.NeutralToneMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.55;
      pmrem.dispose();
      scene.add(new THREE.HemisphereLight("#ffffff", "#6b5a9a", 0.9));
      const sun = new THREE.DirectionalLight("#fff1d6", 2.4);
      sun.position.set(5, 10, 4);
      scene.add(sun);

      const cube = new RoundedBoxGeometry(1, 1, 1, 3, 0.12);
      const ball = new THREE.SphereGeometry(0.5, 20, 14);
      const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
      const cone = new THREE.ConeGeometry(0.5, 1, 12);
      const gem = new THREE.OctahedronGeometry(0.5);
      const mats = new Map<string, any>();
      const mat = (color: string) => mats.get(color) ?? mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.4 })).get(color);
      const mesh = (parent: any, geo: any, color: string, size: number[], pos: number[]) => {
        const m = new THREE.Mesh(geo, mat(color));
        m.scale.set(size[0], size[1], size[2]);
        m.position.set(pos[0], pos[1], pos[2]);
        parent.add(m);
        return m;
      };

      // Tanah, jalan, pagar, dan bangunan di sisi lintasan.
      mesh(scene, cube, arena.look.ground ?? "#9ed98a", [90, 0.2, 160], [0, -0.45, -60]);
      if (arena.id === "candy") {
        mat(arena.look.ground ?? "#9ed98a").normalMap = sugarNormal(60, 100, 1.5);
        for (const color of [arena.tileA, arena.tileB]) Object.assign(mat(color), { roughness: 0.2, normalMap: sugarNormal(1, 2, 0.5) });
      }
      const road = new THREE.Group();
      const sides = new THREE.Group();
      scene.add(road, sides);
      for (let row = 0; row < 32; row++) {
        const z = 8 - row * 3;
        for (let lane = -1; lane <= 1; lane++) mesh(road, cube, (row + lane) % 2 === 0 ? arena.tileA : arena.tileB, [LANE_W - 0.05, 0.3, 2.95], [lane * LANE_W, -0.17, z]);
        for (const s of [-1, 1]) mesh(road, cube, row % 2 ? arena.railA : arena.railB, [0.3, 0.45, 3], [s * LANE_W * 1.65, 0.2, z]);
      }
      // Candy Land: kastil, lolipop, jembatan cokelat, dan permen. Arena lain memakai hiasan biasa.
      const candy = arena.id === "candy" ? candyScenery((m) => new GLTFLoader().loadAsync(Asset.fromModule(m).uri)) : null;
      if (candy) scene.add(candy.group);
      const jellyfish = arena.id === "jelly" ? jellyScenery((m) => new GLTFLoader().loadAsync(Asset.fromModule(m).uri)) : null;
      if (jellyfish) scene.add(jellyfish.group);
      for (let i = 0; !candy && i < 16; i++) {
        for (const s of [-1, 1]) {
          const h = 2 + ((i * 7 + (s > 0 ? 3 : 0)) % 5);
          const x = s * (5 + (i % 3));
          const z = 6 - i * 6;
          mesh(sides, tube, i % 2 ? arena.sceneryA : arena.railB, [1.8, h, 1.8], [x, h / 2 - 0.3, z]);
          mesh(sides, cone, i % 2 ? arena.sceneryB : arena.sceneryA, [2.4, 1.8, 2.4], [x, h + 0.6, z]);
        }
      }

      // Karakter kartun.
      const player = new THREE.Group();
      scene.add(player);
      const legs = [-0.2, 0.2].map((x) => {
        const leg = new THREE.Group();
        leg.position.set(x, 0.55, 0);
        mesh(leg, cube, "#33333d", [0.24, 0.45, 0.26], [0, -0.22, 0]);
        mesh(leg, cube, outfit, [0.28, 0.16, 0.4], [0, -0.47, -0.05]);
        player.add(leg);
        return leg;
      });
      mesh(player, tube, outfit, [0.75, 0.7, 0.6], [0, 0.9, 0]);
      mesh(player, ball, who.skinTone, [0.85, 0.82, 0.82], [0, 1.6, 0]);
      mesh(player, ball, who.headColor, [0.92, 0.55, 0.9], [0, 1.82, 0.04]);
      if (who.head === "cat" || who.head === "bunny") for (const s of [-1, 1]) mesh(player, cone, who.headColor, [0.25, who.head === "bunny" ? 0.8 : 0.35, 0.2], [s * 0.25, who.head === "bunny" ? 2.35 : 2.12, 0]);
      if (who.head === "antenna") mesh(player, ball, "#ff4d5e", [0.2, 0.2, 0.2], [0, 2.25, 0]);

      // Model koin; bila gagal dimuat, pakai koin silinder.
      let coinModel: any = null;
      new GLTFLoader().loadAsync(Asset.fromModule(require("../../assets/3d/coin.glb")).uri)
        .then(({ scene: model }) => { model.scale.setScalar(0.75); coinModel = model; })
        .catch(() => {});

      let model: ReturnType<typeof animate> | null = null;
      let last = window.performance.now();
      if (MODELS[who.id]) {
        new GLTFLoader().loadAsync(Asset.fromModule(MODELS[who.id]).uri).then((gltf) => {
          model = animate(gltf, who.id);
          model.object.rotation.y = Math.PI;
          // Sembunyikan semua bentuk sederhana (termasuk kostumnya), lalu pasang kostum seukuran model.
          for (const shape of player.children) shape.visible = false;
          player.add(model.object, costume(skinId, who.id));
        }).catch(() => {});
      }

      // Skin kostum.
      if (skinId === "syal") {
        mesh(player, tube, "#ffd12e", [0.8, 0.16, 0.68], [0, 1.25, 0]);
        mesh(player, cube, "#ffd12e", [0.22, 0.12, 0.8], [0.22, 1.2, 0.6]);
      }
      if (skinId === "jubah") mesh(player, cube, "#d92b4b", [0.8, 0.95, 0.08], [0, 0.85, 0.42]).rotation.x = -0.2;
      if (skinId === "mahkota") {
        mesh(player, tube, "#ffc400", [0.55, 0.18, 0.55], [0, 2.14, 0]);
        for (const x of [-0.18, 0, 0.18]) mesh(player, cone, "#ffc400", [0.16, 0.26, 0.16], [x, 2.35, 0]);
      }

      const build = (e: Entity) => {
        const g = new THREE.Group();
        if (e.kind === "coin" && coinModel) g.add(coinModel.clone());
        else if (e.kind === "coin") mesh(g, tube, "#ffc400", [0.55, 0.1, 0.55], [0, 0, 0]).rotation.x = Math.PI / 2;
        else if (e.kind === "star") mesh(g, gem, "#fff04a", [0.8, 0.9, 0.8], [0, 0, 0]);
        else {
          const shape = obstacles.build(e.kind);
          g.userData.spin = shape.userData.spin;
          g.add(shape);
        }
        scene.add(g);
        return g;
      };
      const obstacles = obstacleKit(arena.hazard, arena.id);
      const views = new Map<number, any>();
      let width = 0;
      let height = 0;

      const draw = () => {
        const run = runRef.current;
        if (node.clientWidth !== width || node.clientHeight !== height) {
          width = node.clientWidth;
          height = node.clientHeight;
          renderer.setSize(width, height, false);
          camera.aspect = width / Math.max(1, height);
          camera.updateProjectionMatrix();
        }
        road.position.z = run.distance % 6;
        sides.position.z = run.distance % 12;
        candy?.update(run.distance);
        jellyfish?.update(run.distance, run.t);
        const running = run.status === "running";
        const stride = running ? Math.sin(run.t * 11) * 0.7 : 0;
        legs[0].rotation.x = stride;
        legs[1].rotation.x = -stride;
        player.position.set(run.x, run.status === "won" ? Math.abs(Math.sin(run.endT * 8)) * 0.8 : run.y + pose(run).lift, 0);
        const tilt = pose(run);
        player.rotation.set(run.status === "lost" ? Math.min(1.4, run.endT * 3) : tilt.x, tilt.y, tilt.z);
        if (!run.grounded) {
          legs[0].rotation.x = 1;
          legs[1].rotation.x = -0.6;
        } else if (run.slide > 0) legs[0].rotation.x = legs[1].rotation.x = 0.3;

        const now = window.performance.now();
        // Saat dijeda, animasi dibekukan.
        model?.update(clipFor(run), pausedRef.current && run.status === "running" ? 0 : Math.min(0.05, (now - last) / 1000));
        last = now;

        const seen = new Set<number>();
        for (const e of run.entities) {
          if (e.gone) continue;
          seen.add(e.id);
          const view = views.get(e.id) ?? views.set(e.id, build(e)).get(e.id);
          view.position.set(e.kind === "hammer" ? hammerX(e, run.t) : e.lane * LANE_W, e.kind === "coin" || e.kind === "star" ? e.y : 0, run.distance - e.z);
          if (e.kind === "coin" || e.kind === "star") view.rotation.y = run.t * 4;
          if (view.userData.spin) view.userData.spin.rotation.x = run.t * 2.4;
          if (e.kind === "hammer") view.rotation.z = Math.sin(run.t * 2.2 + e.phase) * 0.22;
        }
        for (const [id, view] of views) if (!seen.has(id)) { scene.remove(view); views.delete(id); }
        renderer.render(scene, camera);
        frameId = window.requestAnimationFrame(draw);
      };
      draw();
    };
    start().catch((error) => { if (alive) failed.current?.(error); });

    return () => {
      alive = false;
      window.cancelAnimationFrame(frameId);
      renderer?.dispose();
      canvas.remove();
    };
  }, [arenaId, characterId, colorId, skinId, runRef]);

  return <View ref={host} style={style} />;
}
