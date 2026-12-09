import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";

const run = promisify(execFile);

it("publishes readable JPEG metadata for public DJs with and without a portrait", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "dj-sleeve-"));
  const portrait = await readFile("public/og-image.jpg");
  const id = "123e4567-e89b-12d3-a456-426614174000";
  const photoPath = `/storage/v1/object/public/dj-photos/${id}/portrait/${"a".repeat(64)}.jpg`;
  const requests = [];
  const server = createServer(async (req, res) => {
    requests.push(req.url);
    if (req.url === photoPath) {
      res.writeHead(200, { "content-type": "image/jpeg" }).end(portrait);
      return;
    }
    const path = req.url.split("?")[0];
    const body = req.method === "POST" ? JSON.parse(await new Response(req).text()) : {};
    const entities = [
      { kind: "dj", id, slug: "dj-luz", name: "Luz", image_url: new URL(photoPath, origin).href },
      { kind: "dj", id: "223e4567-e89b-12d3-a456-426614174000", slug: "dj-mambo", name: "DJ Mambo", image_url: null },
    ];
    let result = [];
    if (path.endsWith("/public_entity_directory") && body.p_kind === "dj") result = entities;
    if (path.endsWith("/public_entity_detail")) {
      const entity = entities.find(({ slug }) => slug === body.p_slug);
      result = { entity, upcoming: [], past: [], related: [], dj_profile: entity.id === id ? { display_name: "DJ Lúz & Son" } : { cover_image_url: `${origin}/untrusted.jpg` } };
    }
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(result));
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const origin = `http://127.0.0.1:${server.address().port}`;

  try {
    await mkdir(join(cwd, "dist"));
    await symlink(resolve("src"), join(cwd, "src"));
    await writeFile(join(cwd, "dist/index.html"), await readFile("index.html"));
    await run(process.execPath, [resolve("scripts/public-routes/prerender-routes.mjs")], {
      cwd,
      env: { ...process.env, VITE_SUPABASE_URL: origin, VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY: "fixture" },
    });

    const getPreview = async (slug, name) => {
      const url = `https://www.salsasegura.com/dj/${slug}`;
      const html = await readFile(join(cwd, "dist/dj", slug, "index.html"), "utf8");
      const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
      expect(image).toBe(`${url}/share.jpg`);
      expect(html).toContain(`<link rel="canonical" href="${url}" />`);
      expect(html).toContain(`<meta property="og:url" content="${url}" />`);
      expect(html).toContain(`<meta name="twitter:image" content="${image}" />`);
      expect(html).toContain('property="og:image:width" content="1200"');
      expect(html).toContain('property="og:image:height" content="630"');
      expect(html).toContain(`property="og:image:alt" content="Vinyl sleeve for ${name} on Salsa Segura"`);
      const { loadImage } = await import("@napi-rs/canvas");
      const bytes = await readFile(join(cwd, "dist/dj", slug, "share.jpg"));
      expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
      const decoded = await loadImage(bytes);
      expect([decoded.width, decoded.height]).toEqual([1200, 630]);
      return decoded;
    };
    const withPhoto = await getPreview("dj-luz", "DJ Lúz &amp; Son");
    const withoutPhoto = await getPreview("dj-mambo", "DJ Mambo");
    const { createCanvas } = await import("@napi-rs/canvas");
    const ctx = createCanvas(1200, 630).getContext("2d");
    ctx.drawImage(withPhoto, 0, 0);
    const portraitPixel = ctx.getImageData(800, 310, 1, 1).data;
    ctx.drawImage(withoutPhoto, 0, 0);
    expect(ctx.getImageData(800, 310, 1, 1).data).not.toEqual(portraitPixel);
    expect(requests).toContain(photoPath);
    expect(requests).not.toContain("/untrusted.jpg");
  } finally {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
    await rm(cwd, { recursive: true, force: true });
  }
});
