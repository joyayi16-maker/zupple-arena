import * as THREE from "three/webgpu";
import { useCallback, useMemo, useRef } from "react";

import { sugarNormal } from "@/lib/game/candyMaterials";
import { obstacleKit } from "@/lib/game/obstacles";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { candyScenery } from "@/lib/game/candyScenery";
import { jellyScenery } from "@/lib/game/jellyScenery";
import { animate, clipFor, costume, MODELS, pose } from "@/lib/game/models";
import { loadGLB, Scene3D, type Scene3DApi } from "@/components/three";
import type { RunnerSceneProps } from "./RunnerScene.types";
import { COLORS, LANE_W, arenaById, characterById } from "@/lib/game/config";
import { hammerX, step, type Entity, type Kind } from "@/lib/game/sim";

type Props = RunnerSceneProps;

type VisualEntity = { group: THREE.Group; kind: Kind; active: boolean };

export function RunnerScene({ runRef, pausedRef, arenaId, characterId, colorId, skinId, poster, style, onFail }: Props) {
  const arena = useMemo(() => arenaById(arenaId), [arenaId]);
  const character = useMemo(() => characterById(characterId), [characterId]);
  const outfit = useMemo(() => COLORS.find((item) => item.id === colorId)?.hex ?? character.outfit, [colorId, character.outfit]);
  const drawRef = useRef<((api: Scene3DApi, dt: number) => void) | null>(null);

  const setup = useCallback((api: Scene3DApi) => {
    const world = new THREE.Group();
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const geo = <T extends THREE.BufferGeometry>(value: T) => { geometries.push(value); return value; };
    const mat = (color: string, roughness = 0.52, metalness = 0.02) => {
      const value = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      materials.push(value);
      return value;
    };
    // Meshes go to `parent`: the world for scenery, the player's own group while the character is built.
    let parent: THREE.Object3D = world;
    const addMesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };

    const floor = addMesh(geo(new THREE.PlaneGeometry(180, 180)), mat(arena.look.ground ?? "#91ce82", 0.92), 0, -0.3, -44);
    floor.rotation.x = -Math.PI / 2;

    const tileGeometry = geo(new RoundedBoxGeometry(1.47, 0.16, 3.9, 3, 0.064));
    const tileMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.38, metalness: 0.03, vertexColors: true });
    materials.push(tileMaterial);
    if (arena.id === "candy") {
      tileMaterial.roughness = 0.2;
      tileMaterial.normalMap = sugarNormal(2, 5, 0.5);
      (floor.material as THREE.MeshStandardMaterial).normalMap = sugarNormal(90, 90, 1.5);
    }
    const tileRows = 30;
    const road = new THREE.InstancedMesh(tileGeometry, tileMaterial, tileRows * 3);
    road.frustumCulled = false;
    const tile = new THREE.Object3D();
    const tileColors = [arena.tileA, arena.tileB, "#b8b8ff"];
    for (let row = 0; row < tileRows; row++) {
      for (let lane = 0; lane < 3; lane++) {
        const index = row * 3 + lane;
        tile.position.set((lane - 1) * LANE_W, -0.08, 2 - row * 3.9);
        tile.updateMatrix();
        road.setMatrixAt(index, tile.matrix);
        road.setColorAt(index, new THREE.Color((row + lane) % 2 === 0 ? tileColors[lane] : arena.tileB));
      }
    }
    road.instanceMatrix.needsUpdate = true;
    if (road.instanceColor) road.instanceColor.needsUpdate = true;
    world.add(road);

    const railMaterial = mat(arena.railA, 0.34, 0.04);
    const railTrim = mat(arena.railB, 0.46, 0.02);
    for (const side of [-1, 1]) {
      addMesh(geo(new RoundedBoxGeometry(0.18, 0.42, 116, 3, 0.072)), railMaterial, side * 2.45, 0.11, -52);
      addMesh(geo(new RoundedBoxGeometry(0.24, 0.1, 116, 3, 0.04)), railTrim, side * 2.45, 0.38, -52);
    }

    const postCount = 32;
    const postGeometry = geo(new THREE.CylinderGeometry(0.09, 0.12, 1.8, 8));
    const postHeads = geo(new THREE.SphereGeometry(0.58, 12, 10));
    const postMaterial = mat(arena.sceneryA, 0.32);
    const headMaterial = mat(arena.sceneryB, 0.27, 0.04);
    const posts = new THREE.InstancedMesh(postGeometry, postMaterial, postCount);
    const heads = new THREE.InstancedMesh(postHeads, headMaterial, postCount);
    const prop = new THREE.Object3D();
    for (let index = 0; index < postCount; index++) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      const z = -4 - row * 7.5;
      prop.position.set(side * (4.25 + (row % 2) * 0.35), 0.92, z);
      prop.rotation.set(0, 0, 0);
      prop.scale.set(1, 1, 1);
      prop.updateMatrix();
      posts.setMatrixAt(index, prop.matrix);
      prop.position.y = 2.25 + (row % 3) * 0.2;
      prop.scale.set(1, 0.8, 0.28);
      prop.updateMatrix();
      heads.setMatrixAt(index, prop.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    // Candy Land: dekorasi permen menggantikan tiang biasa.
    const candy = arena.id === "candy" ? candyScenery(loadGLB) : null;
    if (candy) world.add(candy.group);
    else world.add(posts, heads);
    const jellyfish = arena.id === "jelly" ? jellyScenery(loadGLB) : null;
    if (jellyfish) world.add(jellyfish.group);

    const player = new THREE.Group();
    // The built-from-shapes character; hidden once a bundled model for this character has loaded.
    const shapes = new THREE.Group();
    player.add(shapes);
    parent = shapes;
    const suit = mat(outfit, 0.42);
    const darkSuit = mat("#223255", 0.58);
    const skin = mat(character.skinTone, 0.48);
    const hair = mat(character.id === "bobo" ? "#263341" : "#543429", 0.7);
    const faceInk = mat("#321d31", 0.4);
    const white = mat("#fff4e6", 0.34);
    const gold = mat("#ffd12e", 0.26, 0.22);
    const boot = mat("#f4f4ff", 0.36);
    addMesh(geo(new THREE.CapsuleGeometry(0.38, 0.52, 4, 8)), suit, 0, 1.12, 0);
    addMesh(geo(new THREE.SphereGeometry(0.4, 16, 14)), skin, 0, 1.94, 0);
    addMesh(geo(new THREE.SphereGeometry(0.42, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)), hair, 0, 2.08, 0.05);
    for (const side of [-1, 1]) {
      addMesh(geo(new THREE.SphereGeometry(0.09, 10, 8)), white, side * 0.15, 1.97, 0.36);
      addMesh(geo(new THREE.SphereGeometry(0.047, 8, 8)), faceInk, side * 0.15, 1.97, 0.438);
    }
    const smile = addMesh(geo(new THREE.SphereGeometry(0.095, 10, 8)), faceInk, 0, 1.76, 0.36);
    smile.scale.set(1.05, 0.42, 0.45);
    addMesh(geo(new RoundedBoxGeometry(0.44, 0.08, 0.28, 3, 0.032)), white, 0, 0.82, 0.02);

    const legGeometry = geo(new THREE.CapsuleGeometry(0.13, 0.42, 3, 7));
    const legLeft = new THREE.Group();
    const legRight = new THREE.Group();
    legLeft.position.set(-0.2, 0.62, 0);
    legRight.position.set(0.2, 0.62, 0);
    const leftLeg = new THREE.Mesh(legGeometry, darkSuit);
    const rightLeg = new THREE.Mesh(legGeometry, darkSuit);
    leftLeg.position.y = -0.23;
    rightLeg.position.y = -0.23;
    legLeft.add(leftLeg);
    legRight.add(rightLeg);
    const bootGeometry = geo(new RoundedBoxGeometry(0.3, 0.15, 0.47, 3, 0.06));
    const leftBoot = new THREE.Mesh(bootGeometry, boot);
    const rightBoot = new THREE.Mesh(bootGeometry, boot);
    leftBoot.position.set(0, -0.5, 0.1);
    rightBoot.position.set(0, -0.5, 0.1);
    legLeft.add(leftBoot);
    legRight.add(rightBoot);
    shapes.add(legLeft, legRight);

    const armGeometry = geo(new THREE.CapsuleGeometry(0.11, 0.4, 3, 7));
    const armLeft = new THREE.Group();
    const armRight = new THREE.Group();
    armLeft.position.set(-0.46, 1.38, 0);
    armRight.position.set(0.46, 1.38, 0);
    const leftArm = new THREE.Mesh(armGeometry, suit);
    const rightArm = new THREE.Mesh(armGeometry, suit);
    leftArm.position.y = -0.21;
    rightArm.position.y = -0.21;
    armLeft.add(leftArm, new THREE.Mesh(geo(new THREE.SphereGeometry(0.12, 9, 8)), skin));
    armRight.add(rightArm, new THREE.Mesh(geo(new THREE.SphereGeometry(0.12, 9, 8)), skin));
    shapes.add(armLeft, armRight);

    if (character.head === "cap") {
      addMesh(geo(new THREE.CylinderGeometry(0.43, 0.44, 0.16, 14)), suit, 0, 2.32, 0);
      addMesh(geo(new RoundedBoxGeometry(0.55, 0.06, 0.34, 3, 0.024)), suit, 0, 2.27, -0.23);
    } else if (character.head === "cat" || character.head === "bunny") {
      const earGeometry = character.head === "bunny"
        ? geo(new THREE.CapsuleGeometry(0.12, 0.46, 3, 7))
        : geo(new THREE.ConeGeometry(0.16, 0.5, 8));
      const earLeft = new THREE.Mesh(earGeometry, mat(character.headColor, 0.44));
      const earRight = new THREE.Mesh(earGeometry, mat(character.headColor, 0.44));
      earLeft.position.set(-0.22, 2.45, 0);
      earRight.position.set(0.22, 2.45, 0);
      if (character.head === "bunny") { earLeft.rotation.z = -0.12; earRight.rotation.z = 0.12; }
      shapes.add(earLeft, earRight);
    } else {
      addMesh(geo(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8)), gold, 0, 2.45, 0);
      addMesh(geo(new THREE.SphereGeometry(0.12, 10, 8)), gold, 0, 2.66, 0);
    }

    if (skinId === "syal") {
      addMesh(geo(new RoundedBoxGeometry(0.64, 0.18, 0.12, 3, 0.048)), mat("#ffcf3a", 0.4), 0, 1.48, 0.3);
      const tail = addMesh(geo(new RoundedBoxGeometry(0.14, 0.54, 0.1, 3, 0.04)), mat("#ffcf3a", 0.4), 0.22, 1.23, 0.28);
      tail.rotation.x = -0.16;
    } else if (skinId === "jubah") {
      const cape = addMesh(geo(new THREE.ConeGeometry(0.52, 0.84, 4)), mat("#8d35ef", 0.42), 0, 1.16, 0.36);
      cape.rotation.x = Math.PI;
      cape.rotation.y = Math.PI / 4;
    } else if (skinId === "mahkota") {
      addMesh(geo(new THREE.CylinderGeometry(0.25, 0.3, 0.16, 5)), gold, 0, 2.35, 0);
      for (const side of [-1, 0, 1]) addMesh(geo(new THREE.ConeGeometry(0.09, 0.26, 5)), gold, side * 0.17, 2.52, 0);
    }
    parent = world;
    player.position.set(0, 0, 0);
    world.add(player);

    // Karakter bertulang dari GLB; bentuk sederhana dipakai bila tidak ada model.
    let model: ReturnType<typeof animate> | null = null;
    let alive = true;
    if (MODELS[character.id]) {
      loadGLB(MODELS[character.id]).then((gltf) => {
        if (!alive) return;
        model = animate(gltf, character.id);
        for (const g of model.geometries) geometries.push(g);
        model.object.rotation.y = Math.PI; // model menghadap +Z, lintasan menuju -Z
        shapes.visible = false;
        player.add(model.object);
        const outfitExtra = costume(skinId, character.id);
        outfitExtra.traverse((o: any) => { if (o.isMesh) { geometries.push(o.geometry); materials.push(o.material); } });
        player.add(outfitExtra);
      }).catch(() => {});
    }
    api.shadow(player, { radius: 0.8, opacity: 0.28, groundY: 0, fadeHeight: 2.6 });

    let coinModel: any = null;
    loadGLB(require("../../assets/3d/coin.glb")).then(({ scene: model }) => { model.scale.setScalar(0.75); coinModel = model; }).catch(() => {});
    const coinGeometry = geo(new THREE.TorusGeometry(0.34, 0.1, 8, 16));
    const coinMaterial = mat("#ffd12e", 0.2, 0.62);
    const starGeometry = geo(new THREE.IcosahedronGeometry(0.38, 0));
    const starMaterial = mat("#fff26f", 0.24, 0.12);
    const obstacles = obstacleKit(arena.hazard, arena.id);
    const entityViews = new Map<number, VisualEntity>();

    // Hidden visuals are kept per kind and reused, so a spawn costs no allocation or model clone.
    const spare = new Map<Kind, VisualEntity[]>();
    const makeEntity = (entity: Entity) => {
      let visual = spare.get(entity.kind)?.pop();
      if (visual) {
        visual.group.visible = true;
      } else {
        const group = new THREE.Group();
        if (entity.kind === "coin") {
          group.add(coinModel ? coinModel.clone() : new THREE.Mesh(coinGeometry, coinMaterial));
        } else if (entity.kind === "star") {
          group.add(new THREE.Mesh(starGeometry, starMaterial));
        } else {
          group.add(obstacles.build(entity.kind));
        }
        world.add(group);
        visual = { group, kind: entity.kind, active: true };
      }
      visual.active = true;
      entityViews.set(entity.id, visual);
      return visual;
    };

    api.scene.add(world);
    let built = true;
    const cameraTarget = new THREE.Vector3(0, 1.1, -10);
    const frame = (_frameApi: Scene3DApi, dt: number) => {
      const run = runRef.current;
      if (!built || !run) return;
      if (run.status !== "running" || !pausedRef.current) step(run, dt);

      player.position.x = run.x;
      player.position.y = run.y + pose(run).lift;
      // Kalah: jatuh ke belakang. Menang: lompat gembira.
      const tilt = pose(run);
      player.rotation.x = run.status === "lost" ? Math.min(1.4, run.endT * 3) : tilt.x;
      player.rotation.y = tilt.y;
      if (run.status === "won") player.position.y = Math.abs(Math.sin(run.endT * 8)) * 0.8;
      const stride = pausedRef.current ? 0 : Math.sin(run.t * 12.5) * 0.46;
      legLeft.rotation.x = stride;
      legRight.rotation.x = -stride;
      armLeft.rotation.x = -stride * 0.72;
      armRight.rotation.x = stride * 0.72;
      // Bentuk cadangan saat model belum termuat: pose lompat dan meluncur.
      if (!run.grounded) {
        legLeft.rotation.x = 1;
        legRight.rotation.x = -0.6;
        armLeft.rotation.x = armRight.rotation.x = 2.4;
      } else if (run.slide > 0) {
        legLeft.rotation.x = legRight.rotation.x = 0.3;
        armLeft.rotation.x = armRight.rotation.x = -0.9;
      }
      player.rotation.z = pausedRef.current ? tilt.z : tilt.z + Math.sin(run.t * 8) * 0.025;
      model?.update(clipFor(run), pausedRef.current && run.status === "running" ? 0 : dt);

      candy?.update(run.distance);
      jellyfish?.update(run.distance, run.t);
      // Tile rows sit at fixed spacing; scrolling is just moving the whole instanced mesh.
      road.position.z = -(run.distance % 3.9);

      for (const visual of entityViews.values()) visual.active = false;
      for (const entity of run.entities) {
        const visual = entityViews.get(entity.id) ?? makeEntity(entity);
        visual.active = true;
        const relative = entity.z - run.distance;
        visual.group.position.set(entity.kind === "hammer" ? hammerX(entity, run.t) : entity.lane * LANE_W, entity.y, -relative);
        visual.group.visible = !entity.gone && relative < 72 && relative > -6;
        if (entity.kind === "coin") visual.group.rotation.y = run.t * 2.1;
        if (entity.kind === "star") visual.group.rotation.y = run.t * 1.7;
        if (entity.kind === "roller") visual.group.children[0].userData.spin.rotation.x = run.t * 2.4;
        if (entity.kind === "hammer") visual.group.rotation.z = Math.sin(run.t * 2.2 + entity.phase) * 0.22;
      }
      for (const [id, visual] of entityViews) {
        if (visual.active) continue;
        visual.group.visible = false;
        const list = spare.get(visual.kind) ?? [];
        list.push(visual);
        spare.set(visual.kind, list);
        entityViews.delete(id);
      }

      cameraTarget.x += (run.x * 0.28 - cameraTarget.x) * Math.min(1, dt * 3.5);
      api.camera.position.x += (run.x * 0.22 - api.camera.position.x) * Math.min(1, dt * 3.1);
      api.camera.lookAt(cameraTarget);
    };
    drawRef.current = frame;
    api.markReady();
    return () => {
      built = false;
      alive = false;
      drawRef.current = null;
      api.scene.remove(world);
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      candy?.dispose();
      jellyfish?.dispose();
      obstacles.dispose();
    };
  }, [arena, character, outfit, runRef, pausedRef, skinId, colorId]);

  const frame = useCallback((api: Scene3DApi, dt: number) => drawRef.current?.(api, dt), []);

  return (
    <Scene3D
      label={`${character.name} berlari di ${arena.name}`}
      poster={poster}
      look={arena.look}
      camera={{ fov: 48, near: 0.1, far: 120, position: [0, 4.1, 8.2], target: [0, 1, -10] }}
      setup={setup}
      frame={frame}
      shadows="blob"
      maxPixelRatio={1.25}
      style={style}
      onFail={onFail}
    />
  );
}