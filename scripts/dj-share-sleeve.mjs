import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";

export const SLEEVE_WIDTH = 1200;
export const SLEEVE_HEIGHT = 630;

// The Sleeve export palette from DESIGN.md, reproduced in the raster artwork.
const cream = "#f4ecd8";
const ink = "#1b1b3a";
const deepInk = "#10102a";
const gold = "#f2b705";
const red = "#a8182c";
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

for (const [file, alias] of [
  ["@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2", "Sleeve Display"],
  ["@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2", "Sleeve Label"],
]) {
  if (!GlobalFonts.registerFromPath(fileURLToPath(import.meta.resolve(file)), alias)) {
    throw new Error(`Could not load DJ sleeve font ${file}.`);
  }
}

async function publicPhoto({ id, photos }, supabaseUrl) {
  const origin = new URL(supabaseUrl).origin;
  const prefix = `/storage/v1/object/public/dj-photos/${id}/`;
  for (const photo of photos) {
    const url = new URL(photo);
    // Only re-encode photos from this DJ's processed public bucket. Never follow redirects.
    if (url.origin !== origin || url.username || url.password || url.search ||
        !url.pathname.startsWith(prefix) || !/^(portrait|cover)\/[0-9a-f]{64}\.jpg$/.test(url.pathname.slice(prefix.length))) continue;
    try {
      const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
      if (!response.ok || response.headers.get("content-type") !== "image/jpeg") {
        await response.body?.cancel();
        continue;
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > MAX_PHOTO_BYTES) break;
        chunks.push(chunk);
      }
      if (size > MAX_PHOTO_BYTES) continue;
      const bytes = Buffer.concat(chunks, size);
      if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return await loadImage(bytes);
    } catch {
      // A missing, slow or unreadable portrait must not prevent the profile from shipping.
    }
  }
  return null;
}

function drawName(ctx, name) {
  const width = 504;
  const fits = (value) => ctx.measureText(value).width <= width;
  const words = name.normalize("NFC").split(/\s+/);
  let first = words.shift();
  while (words.length && fits(`${first} ${words[0]}`)) first += ` ${words.shift()}`;

  const crop = (line) => {
    if (fits(line)) return line;
    const letters = Array.from(line);
    let end = Math.min(letters.length, 48);
    while (end > 0 && !fits(`${letters.slice(0, end).join("")}…`)) end--;
    return `${letters.slice(0, end).join("")}…`;
  };
  ctx.fillText(crop(first), 72, words.length ? 284 : 326);
  if (words.length) ctx.fillText(crop(words.join(" ")), 72, 374);
}

export async function renderDjSleeve(sleeve, supabaseUrl) {
  const photo = await publicPhoto(sleeve, supabaseUrl);
  const canvas = createCanvas(SLEEVE_WIDTH, SLEEVE_HEIGHT);
  const ctx = canvas.getContext("2d");
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const circle = (color, x, y, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  };
  const grooves = (x, y, radii, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (const radius of radii) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }
  };

  rect(cream, 0, 0, 1200, 630);
  rect(red, 600, 0, 600, 630);
  circle(deepInk, 1007, 315, 254);
  grooves(1007, 315, [175, 193, 211, 229, 247], ink);
  rect(gold, 606, 105, 420, 420);
  rect(ink, 618, 117, 396, 396);
  if (photo) {
    const size = Math.min(photo.width, photo.height);
    ctx.drawImage(photo, (photo.width - size) / 2, (photo.height - size) / 2, size, size, 618, 117, 396, 396);
  } else {
    circle(red, 816, 315, 166);
    grooves(816, 315, [113, 134, 155], cream);
    circle(gold, 816, 315, 87);
    circle(ink, 816, 315, 11);
  }

  ctx.font = '800 36px "Sleeve Label"';
  ctx.letterSpacing = "4px";
  ctx.fillStyle = ink;
  ctx.fillText("SALSA SEGURA", 72, 122);
  rect(red, 72, 145, 504, 4);

  ctx.fillStyle = ink;
  ctx.font = '72px "Sleeve Display"';
  ctx.letterSpacing = "0px";
  drawName(ctx, sleeve.name);

  rect(red, 72, 465, 504, 4);
  ctx.fillStyle = red;
  ctx.font = '800 34px "Sleeve Label"';
  ctx.letterSpacing = "3px";
  ctx.fillText("DJ PROFILE", 72, 521);
  ctx.fillStyle = ink;
  ctx.font = '800 26px "Sleeve Label"';
  ctx.letterSpacing = "1px";
  ctx.fillText("SALSASEGURA.COM", 72, 561);
  return canvas.encode("jpeg", 88);
}
