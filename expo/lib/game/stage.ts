/** Geometri panggung karakter, mengikuti kamera Character3D (fov 30, tinggi pandang 1.15, model 2.2). */
const TAN = Math.tan((15 * Math.PI) / 180);

/** Posisi telapak dan tinggi karakter (piksel) di dalam kotak selebar `w` dan setinggi `h`. */
export function framing(w: number, h: number) {
  const distance = 4.8 * Math.max(1, (0.75 * Math.max(1, h)) / Math.max(1, w));
  const view = 2 * distance * TAN; // tinggi dunia yang terlihat
  return { foot: (0.5 + 1.15 / view) * h, height: (2.2 / view) * h };
}

/** Titik pijak di jalan pada lobby-road.jpg (864x1152, resizeMode cover), dalam piksel layar. */
export function roadY(screenW: number, screenH: number) {
  const scale = Math.max(screenW / 864, screenH / 1152);
  return screenH / 2 + (950 - 576) * scale;
}
