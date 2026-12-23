import { useState } from "react";
import { Image, View, type ImageSourcePropType } from "react-native";

import { framing } from "@/lib/game/stage";

/** Gambar pengganti model 3D: ukuran dan telapaknya disamakan dengan model, jadi tidak melayang. */
export function GroundedStill({ source }: { source: ImageSourcePropType }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const { foot, height } = framing(box.w, box.h);
  return (
    <View style={{ width: "100%", height: "100%" }} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox({ w, h }); }}>
      {box.h > 0 ? (
        <Image source={source} resizeMode="contain" accessibilityLabel="Karakter pemain" style={{ position: "absolute", left: 0, width: box.w, top: foot - height, height }} />
      ) : null}
    </View>
  );
}
