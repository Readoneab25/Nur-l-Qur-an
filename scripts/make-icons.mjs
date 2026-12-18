/* Builds the Android launcher icons from app-icon/icon.svg (full artwork on a square) and, optionally,
   app-icon/foreground.svg (just the symbol, transparent). To change the logo, replace those files and build again. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

export async function makeIcons() {
  const sharp = (await import("sharp")).default;
  const full = readFileSync("app-icon/icon.svg");
  const fgFile = existsSync("app-icon/foreground.svg") ? "app-icon/foreground.svg" : "app-icon/icon.svg";
  const bg = process.env.ICON_BG || "#0c0c0f";
  const res = "android/app/src/main/res";
  const dens = { mdpi: [48, 108], hdpi: [72, 162], xhdpi: [96, 216], xxhdpi: [144, 324], xxxhdpi: [192, 432] };
  for (const [d, [legacy, adaptive]] of Object.entries(dens)) {
    const dir = join(res, "mipmap-" + d); mkdirSync(dir, { recursive: true });
    const sq = await sharp(full, { density: 384 }).resize(legacy, legacy).png().toBuffer();
    const r = legacy / 2;
    const circle = Buffer.from(`<svg width="${legacy}" height="${legacy}"><circle cx="${r}" cy="${r}" r="${r}" fill="#fff"/></svg>`);
    writeFileSync(join(dir, "ic_launcher.png"), sq);
    writeFileSync(join(dir, "ic_launcher_round.png"), await sharp(sq).composite([{ input: circle, blend: "dest-in" }]).png().toBuffer());
    /* adaptive foreground: symbol at ~60% of the canvas so launchers can crop it into any shape */
    const inner = Math.round(adaptive * 0.62);
    const glyph = await sharp(readFileSync(fgFile), { density: 384 }).resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    writeFileSync(join(dir, "ic_launcher_foreground.png"), await sharp({ create: { width: adaptive, height: adaptive, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: glyph, gravity: "center" }]).png().toBuffer());
  }
  const any = join(res, "mipmap-anydpi-v26"); mkdirSync(any, { recursive: true });
  const xml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n`;
  writeFileSync(join(any, "ic_launcher.xml"), xml); writeFileSync(join(any, "ic_launcher_round.xml"), xml);
  mkdirSync(join(res, "values"), { recursive: true });
  writeFileSync(join(res, "values/ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${bg}</color>\n</resources>\n`);
  console.log("Launcher icons generated from " + fgFile);
}
