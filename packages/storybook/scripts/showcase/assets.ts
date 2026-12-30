import type { SKRSContext2D } from "@napi-rs/canvas";
import { createCanvas } from "@napi-rs/canvas";

function artwork(width: number, height: number, draw: (ctx: SKRSContext2D) => void) {
  const canvas = createCanvas(width, height);
  draw(canvas.getContext("2d"));
  return canvas.toDataURL("image/png");
}

export const coast = artwork(1440, 900, (c) => {
  const sky = c.createLinearGradient(0, 0, 0, 900);
  ["#3760a2", "#ff987a", "#ffe59b", "#32bfc3", "#092751"].forEach((color, i) =>
    sky.addColorStop(i / 4, color),
  );
  c.fillStyle = sky;
  c.fillRect(0, 0, 1440, 900);
  c.fillStyle = "#fffaca";
  c.beginPath();
  c.arc(955, 330, 144, 0, 2 * Math.PI);
  c.fill();
  for (const [i, color] of ["#cc726c", "#874c69", "#433962", "#19486a"].entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 525);
    for (let x = 0; x <= 1440; x++) {
      const ridge =
        80 * Math.sin(x / 240 + i) + 30 * Math.cos(x / 76 + i) + 9 * Math.sin(x / 17 + i);
      c.lineTo(x, 296 + 57 * i + ridge * (1 - Math.exp(-(((x - 955) / 290) ** 2))));
    }
    c.lineTo(1440, 525);
    c.fill();
  }
  for (let i = 0; i < 3600; i++) {
    const x = 720 * (1 + Math.sin(i * 217.13));
    const y = 525 + 375 * ((i * 0.61803399) % 1);
    c.fillStyle = Math.abs(x - 950) < 130 + 60 * Math.sin(i * 12) ? "#ffedab95" : "#99f2ee65";
    c.fillRect(x, y, 9 + 25 * (1 + Math.sin(i)), 1 + (y - 525) / 170);
  }
  c.fillStyle = "#102944";
  c.beginPath();
  c.moveTo(0, 500);
  c.bezierCurveTo(340, 535, 350, 750, 670, 795);
  c.lineTo(820, 900);
  c.lineTo(0, 900);
  c.fill();
  c.fillStyle = "#fff9d6";
  c.fillRect(183, 344, 41, 240);
  c.fillStyle = "#152545";
  c.fillRect(170, 321, 67, 36);
  c.fillRect(178, 271, 51, 11);
  c.fillRect(183, 278, 6, 47);
  c.fillRect(218, 278, 6, 47);
  c.fillStyle = "#fff18f";
  c.fillRect(189, 282, 29, 39);
});

export const contours = artwork(960, 960, (c) => {
  c.fillStyle = "#07314b";
  c.fillRect(0, 0, 960, 960);
  for (let i = 0; i < 92; i++) {
    c.strokeStyle = `hsl(${160 + i * 0.7},82%,${72 - i * 0.27}%)`;
    c.lineWidth = i % 6 === 0 ? 6 : 2;
    c.beginPath();
    for (let j = 0; j <= 480; j++) {
      const a = (Math.PI * j) / 240;
      const r = 35 + i * 10 + Math.sin(4 * a + i / 12) * i * 1.6 + Math.cos(7 * a) * i * 0.45;
      c.lineTo(360 + Math.cos(a) * r, 420 + Math.sin(a) * r);
    }
    c.stroke();
  }
});

export const badge = artwork(800, 800, (c) => {
  c.fillStyle = "#f8ad73";
  c.fillRect(0, 0, 800, 800);
  c.translate(400, 400);
  for (let i = 0; i < 72; i++) {
    c.rotate(Math.PI / 36);
    c.fillStyle = "#903634";
    c.fillRect(-3, 278, 6, i % 3 === 0 ? 65 : 28);
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? "#092944" : "#fff4dd";
    c.beginPath();
    c.moveTo(0, -262);
    c.lineTo(68, 0);
    c.lineTo(-68, 0);
    c.fill();
  }
  c.fillStyle = "#0c8687";
  c.beginPath();
  c.arc(0, 0, 48, 0, 2 * Math.PI);
  c.fill();
});

export const waveform = artwork(1600, 400, (c) => {
  c.fillStyle = "#102941";
  c.fillRect(0, 0, 1600, 400);
  for (let i = 0; i < 200; i++) {
    const h = 12 + 150 * Math.abs(Math.sin(i * 0.19) * Math.cos(i * 0.047));
    c.fillStyle = i < 90 ? "#fbb381" : "#5ee9d8";
    c.fillRect(i * 8, 200 - h, 5, h * 2);
  }
});

export const formulaPreview = artwork(1300, 260, (c) => {
  c.fillStyle = "#123148";
  c.font = "italic 86px Georgia, serif";
  c.textAlign = "center";
  c.fillText("x =", 245, 160);
  c.fillText("−b ± √(b² − 4ac)", 778, 95);
  c.fillRect(390, 128, 776, 5);
  c.fillText("2a", 778, 223);
});

export function sineWave() {
  const rate = 44100;
  const bytes = rate * 2 * 2;
  const wav = Buffer.alloc(44 + bytes);
  wav.write("RIFF");
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(bytes, 40);
  for (let i = 0; i < bytes / 2; i++)
    wav.writeInt16LE(Math.round(7000 * Math.sin((2 * Math.PI * 440 * i) / rate)), 44 + i * 2);
  return wav;
}
