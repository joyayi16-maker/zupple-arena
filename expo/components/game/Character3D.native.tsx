import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Image, StyleSheet, TurboModuleRegistry, View, type ImageSourcePropType, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";

import { GroundedStill } from "@/components/game/GroundedStill";
import { Scene3D, type Scene3DApi } from "@/components/three";
import { loadModel } from "@/lib/game/loadModel";
import { animate, isGreeting, MODELS, studioLights } from "@/lib/game/models";

type Props = { id: string; fallback: ImageSourcePropType; style?: StyleProp<ImageStyle>; greet?: boolean; color?: string; grounded?: boolean };

/** Karakter 3D untuk lobi dan Shop di HP; gambar tampil selama dimuat atau bila 3D tidak tersedia. */
export function Character3D({ id, fallback, style, greet, color = "asli", grounded }: Props) {
  // Scene hanya hidup saat layarnya sedang dibuka, agar hemat baterai.
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  const still = grounded ? <GroundedStill source={fallback} /> : <Image source={fallback} resizeMode="contain" style={styles.fill} accessibilityLabel="Karakter pemain" />;
  const live = focused && MODELS[id] && TurboModuleRegistry.get("WebGPUModule");
  return <View style={style as StyleProp<ViewStyle>}>{live ? <Model key={`${id}-${color}`} id={id} color={color} still={still} greet={greet} /> : still}</View>;
}

function Model({ id, color, still, greet }: { color: string; greet?: boolean; id: string; still: React.ReactElement }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const model = useRef<ReturnType<typeof animate> | null>(null);

  const setup = useCallback(async (api: Scene3DApi) => {
    try {
      const gltf = await loadModel(id);
      const character = animate(gltf, id);
      api.scene.add(character.object, ...studioLights());
      model.current = character;
      api.markReady();
      setState("ready");
    } catch {
      setState("failed");
    }
  }, [id, color]);

  const frame = useCallback((api: Scene3DApi, dt: number, elapsed: number) => {
    const character = model.current;
    if (!character) return;
    // Mundurkan kamera bila kotaknya sempit agar karakter tidak terpotong.
    api.camera.position.z = 4.8 * Math.max(1, 0.75 / api.camera.aspect);
    character.update(greet && isGreeting() ? "wave" : "idle", dt);
    character.object.rotation.y = 0.15; // sedikit serong; geraknya dari animasi
  }, [greet]);

  if (state === "failed") return still;
  return (
    <>
      <Scene3D
        setup={setup}
        frame={frame}
        background="transparent"
        environment="none"
        shadows="none"
        camera={{ fov: 30, near: 0.1, far: 50, position: [0, 1.15, 4.8], target: [0, 1.15, 0] }}
        onFail={() => setState("failed")}
        style={styles.fill}
      />
      {state === "loading" ? <View style={StyleSheet.absoluteFill}>{still}</View> : null}
    </>
  );
}

const styles = StyleSheet.create({ fill: { width: "100%", height: "100%" } });
