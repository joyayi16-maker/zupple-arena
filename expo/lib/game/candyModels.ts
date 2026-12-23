// Model asli Candy Land (GLB dengan tekstur), dipakai sama di HP dan web.
export const CANDY_MODELS: Record<string, number> = {
  rumah: require("../../assets/3d/candy/rumah.glb"),
  santa: require("../../assets/3d/candy/santa.glb"),
  lolipop: require("../../assets/3d/candy/lolipop.glb"),
  tongkat: require("../../assets/3d/candy/tongkat.glb"),
  buket: require("../../assets/3d/candy/buket.glb"),
  kaus: require("../../assets/3d/candy/kaus.glb"),
  apel: require("../../assets/3d/candy/apel.glb"),
};

/**
 * [model, jarak dari tengah, z dalam segmen, tinggi, hadap, rotasi Z].
 * Sisi kanan dicerminkan dan digeser 3 satuan. z -18 sampai -30 adalah jembatan.
 */
export const PLACEMENTS: [string, number, number, number, number, number?][] = [
  ["rumah", 11, -9, 7.5, 0.7],
  ["lolipop", 5.8, -1, 4.2, 0.3],
  ["apel", 5.2, -5, 1.3, 1.2],
  ["santa", 4.1, -10, 2.3, 0.5],
  ["tongkat", 4.6, -14, 3, 0],
  ["buket", 7, -16, 3, 0.4],
  ["rumah", 12, -27, 6.5, 0.9],
  ["kaus", 4.4, -32, 1.9, 0.4],
  ["lolipop", 6.5, -34, 3.2, -0.2],
];
