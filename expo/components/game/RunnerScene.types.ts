import type { Scene3DProps } from "@/components/three";
import type { MutableRefObject } from "react";
import type { StyleProp, ViewStyle } from "react-native";

import type { RunState } from "@/lib/game/sim";

export type RunnerSceneProps = {
  runRef: MutableRefObject<RunState>;
  pausedRef: MutableRefObject<boolean>;
  arenaId: string;
  characterId: string;
  colorId: string;
  skinId: string;
  poster: Scene3DProps["poster"];
  style?: StyleProp<ViewStyle>;
  onFail?: (error: unknown) => void;
};