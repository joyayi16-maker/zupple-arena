// Bentuk dekorasi Candy Land sebagai data murni (tanpa three), agar dipakai sama di HP dan web.
export type Part = { s: "box" | "ball" | "cyl" | "cone" | "ring" | "arch"; p: number[]; k: number[]; r?: number[]; c: string };

/** Panjang satu potongan dekorasi yang diulang di sepanjang lintasan. */
export const SEGMENT = 36;

const PINK = "#ff6fae", RED = "#e8344e", WHITE = "#fff8f0", MINT = "#5fdcbc", PURPLE = "#9b4fe0",
  YELLOW = "#ffd12e", ORANGE = "#ff9d2e", CHOCO = "#6b3a22", CHOCO_LIGHT = "#8d5230", WAFER = "#e8b66a";

function gumdrop(out: Part[], x: number, z: number, size: number, color: string) {
  out.push({ s: "ball", p: [x, -0.25, z], k: [size, size * 1.5, size], c: color });
  out.push({ s: "ball", p: [x, -0.25 + size * 0.76, z], k: [size * 0.22, size * 0.16, size * 0.22], c: WHITE });
}

function wrapped(out: Part[], x: number, z: number, color: string) {
  out.push({ s: "ball", p: [x, 0.25, z], k: [0.75, 0.6, 0.6], c: color });
  for (const side of [-1, 1]) out.push({ s: "cone", p: [x + side * 0.55, 0.25, z], k: [0.5, 0.45, 0.3], r: [0, 0, side * Math.PI / 2], c: WHITE });
}

/** Satu potongan sepanjang SEGMENT (z dari 0 ke -SEGMENT): permen di kiri-kanan dan satu jembatan cokelat. */
export function segmentParts(): Part[] {
  const out: Part[] = [];
  const colors = [PINK, MINT, PURPLE, ORANGE];
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const n = i * 2 + (side > 0 ? 1 : 0);
      const z = -i * 6 - (side > 0 ? 3 : 0.5);
      gumdrop(out, side * (7.6 + (n % 2)), z - 2, 1.3 + (n % 3) * 0.3, colors[(n + 2) % 4]);
      wrapped(out, side * 4.5, z - 3, colors[(n + 3) % 4]);
    }
  }
  // Jembatan cokelat di atas sungai cokelat, z -18 sampai -30.
  for (let i = 0; i < 10; i++) out.push({ s: "box", p: [0, 0.008, -18.6 - i * 1.2], k: [5.3, 0.014, 1.05], c: i % 2 ? CHOCO : CHOCO_LIGHT });
  for (const side of [-1, 1]) {
    out.push({ s: "box", p: [side * 6, -0.22, -24], k: [6.6, 0.05, 12], c: "#4a2616" });
    out.push({ s: "box", p: [side * 2.8, 1.15, -24], k: [0.24, 0.18, 12], c: CHOCO });
    for (let i = 0; i <= 4; i++) {
      out.push({ s: "box", p: [side * 2.8, 0.45, -18 - i * 3], k: [0.34, 1.5, 0.34], c: WAFER });
      out.push({ s: "ball", p: [side * 2.8, 1.35, -18 - i * 3], k: [0.46, 0.4, 0.46], c: WHITE });
    }
  }
  return out;
}

/** Kastil permen di ujung lintasan; lintasan lewat di bawah gerbangnya. */
export function castleParts(): Part[] {
  const out: Part[] = [];
  const tower = (x: number, height: number, width: number, wall: string, roof: string, base = -0.3) => {
    out.push({ s: "cyl", p: [x, base + height / 2, 0], k: [width, height, width], c: wall });
    for (let y = base + 1; y < base + height; y += 1.5) out.push({ s: "cyl", p: [x, y, 0], k: [width * 1.04, 0.22, width * 1.04], c: WHITE });
    out.push({ s: "cyl", p: [x, base + height, 0], k: [width * 1.2, 0.3, width * 1.2], c: WHITE });
    out.push({ s: "cone", p: [x, base + height + 1.2, 0], k: [width * 1.3, 2.3, width * 1.3], c: roof });
    out.push({ s: "ball", p: [x, base + height + 2.45, 0], k: [0.4, 0.4, 0.4], c: YELLOW });
    out.push({ s: "box", p: [x, base + height * 0.7, width / 2], k: [0.38, 0.6, 0.1], c: CHOCO });
  };
  for (const side of [-1, 1]) tower(side * 3.5, 6, 1.6, PINK, PURPLE);
  out.push({ s: "box", p: [0, 5, 0], k: [5.6, 1.4, 0.9], c: "#ffa8cc" });
  for (let x = -2.4; x <= 2.4; x += 0.8) {
    out.push({ s: "ball", p: [x, 5.8, 0.1], k: [0.55, 0.55, 0.55], c: x % 1.6 ? MINT : ORANGE });
    out.push({ s: "ball", p: [x, 4.32, 0.35], k: [0.7, 0.45, 0.4], c: WHITE });
  }
  tower(0, 2.8, 1.5, MINT, RED, 5.6);
  for (const side of [-1, 1]) tower(side * 1.8, 1.7, 0.9, ORANGE, PINK, 5.6);
  return out;
}
