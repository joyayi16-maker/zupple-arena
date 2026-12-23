import { useEffect, useRef, useState } from "react";
import { Image, View, type ImageSourcePropType, type ImageStyle, type StyleProp } from "react-native";
import * as THREE from "three";

import { GroundedStill } from "@/components/game/GroundedStill";
import { loadModel } from "@/lib/game/loadModel";
import { animate, isGreeting, MODELS, studioLights } from "@/lib/game/models";

declare const window: any;
declare const document: any;

/** Karakter 3D untuk lobi dan Shop (web); gambar tampil selama model dimuat. */
export function Character3D({ id, fallback, style, greet, color = "asli", grounded }: { grounded?: boolean; color?: string; greet?: boolean; id: string; fallback: ImageSourcePropType; style?: StyleProp<ImageStyle> }) {
  const host = useRef<any>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    setShown(false);
    if (!MODELS[id]) return;
    let alive = true;
    let frame = 0;
    let renderer: any;
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";
    (async () => {
      renderer = new (THREE as any).WebGPURenderer({ canvas, antialias: true, alpha: true, forceWebGL: true });
      const [gltf] = await Promise.all([loadModel(id), renderer.init()]);
      renderer.toneMapping = (THREE as any).NeutralToneMapping;
      const character = animate(gltf, id);
      if (!alive) return renderer.dispose();
      const node = host.current;
      node.appendChild(canvas);
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const scene = new THREE.Scene();
      scene.add(character.object, ...studioLights());
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      let last = window.performance.now();
      let width = 0;
      let height = 0;
      const draw = (now: number) => {
        if (node.clientWidth !== width || node.clientHeight !== height) {
          width = node.clientWidth;
          height = node.clientHeight;
          renderer.setSize(width, height, false);
          camera.aspect = width / Math.max(1, height);
          // Mundurkan kamera bila kotaknya sempit agar karakter tidak terpotong.
          camera.position.set(0, 1.15, 4.8 * Math.max(1, 0.75 / camera.aspect));
          camera.updateProjectionMatrix();
        }
        character.update(greet && isGreeting() ? "wave" : "idle", Math.min(0.05, (now - last) / 1000));
        last = now;
        character.object.rotation.y = 0.15; // sedikit serong; geraknya dari animasi
        renderer.render(scene, camera);
        frame = window.requestAnimationFrame(draw);
      };
      draw(last);
      setShown(true);
    })().catch(() => { /* tetap tampilkan gambar */ });
    return () => {
      alive = false;
      window.cancelAnimationFrame(frame);
      renderer?.dispose();
      canvas.remove();
    };
  }, [id, color]);

  return (
    <View ref={host} style={style as object}>
      {shown ? null : grounded ? <GroundedStill source={fallback} /> : <Image source={fallback} resizeMode="contain" style={{ width: "100%", height: "100%" }} />}
    </View>
  );
}
