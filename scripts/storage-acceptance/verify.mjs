import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { signLocalJwt } from "./jwt.mjs";
import { startStorageServer } from "./server.mjs";

const secret = "local-storage-acceptance-secret-at-least-32-bytes";
const root = await mkdtemp(join(tmpdir(), "salsa-storage-"));
const ownerId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";
const passed = [];

function client(url, token) {
  return createClient(url, token, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function check(name, run) {
  await run();
  passed.push(name);
}

// Who holds which role on which listing, for the entity-images policy.
const adminId = "33333333-3333-4333-8333-333333333333";
const editorId = "44444444-4444-4444-8444-444444444444";
const strangerId = "55555555-5555-4555-8555-555555555555";
const listingRoles = new Map([
  ["school:school-1", [[ownerId, "owner"], [editorId, "editor"]]],
  ["venue:venue-1", [[otherId, "manager"]]],
]);

let server;
try {
  server = await startStorageServer({ root, jwtSecret: secret, port: 0, roles: listingRoles });
  const now = Math.floor(Date.now() / 1000);
  const anonToken = await signLocalJwt({ role: "anon", exp: now + 300 }, secret);
  const ownerToken = await signLocalJwt(
    { role: "authenticated", sub: ownerId, exp: now + 300 },
    secret
  );
  const otherToken = await signLocalJwt(
    { role: "authenticated", sub: otherId, exp: now + 300 },
    secret
  );
  const anon = client(server.url, anonToken);
  const owner = client(server.url, ownerToken);
  const other = client(server.url, otherToken);
  const admin = client(
    server.url,
    await signLocalJwt(
      { role: "authenticated", sub: adminId, app_metadata: { role: "admin" }, exp: now + 300 },
      secret
    )
  );
  const editor = client(
    server.url,
    await signLocalJwt({ role: "authenticated", sub: editorId, exp: now + 300 }, secret)
  );
  const stranger = client(
    server.url,
    await signLocalJwt({ role: "authenticated", sub: strangerId, exp: now + 300 }, secret)
  );
  const png = new File([new Uint8Array([137, 80, 78, 71])], "flyer.png", {
    type: "image/png",
  });
  const webp = new File([new Uint8Array([82, 73, 70, 70])], "photo.webp", {
    type: "image/webp",
  });

  await check("anonymous flyer upload and public read", async () => {
    const path = "anonymous/submission-abc/flyer.png";
    const { error } = await anon.storage
      .from("event-flyers")
      .upload(path, png, { contentType: png.type });
    assert.equal(error, null);
    const publicUrl = anon.storage.from("event-flyers").getPublicUrl(path).data.publicUrl;
    const response = await fetch(publicUrl);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), new Uint8Array([137, 80, 78, 71]));
  });

  await check("anonymous profile upload denied", async () => {
    const { error } = await anon.storage
      .from("profile-media")
      .upload("anonymous/avatar.webp", png, { contentType: png.type });
    assert.ok(error);
    assert.equal(Number(error.statusCode), 403);
  });

  await check("authenticated owner profile upload", async () => {
    const { error } = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/avatar.webp`, png, { contentType: png.type });
    assert.equal(error, null);
    assert.deepEqual(
      new Uint8Array(await readFile(join(root, "profile-media", ownerId, "avatar.webp"))),
      new Uint8Array([137, 80, 78, 71])
    );
  });

  await check("cross-owner upload and delete denied", async () => {
    const upload = await other.storage
      .from("profile-media")
      .upload(`${ownerId}/cover.webp`, png, { contentType: png.type });
    assert.equal(Number(upload.error?.statusCode), 403);
    const remove = await other.storage.from("profile-media").remove([`${ownerId}/avatar.webp`]);
    assert.equal(Number(remove.error?.statusCode), 403);
  });

  await check("invalid MIME denied", async () => {
    const file = new File(["not-image"], "notes.txt", { type: "text/plain" });
    const { error } = await anon.storage
      .from("event-flyers")
      .upload("anonymous/submission-def/notes.txt", file, { contentType: file.type });
    assert.equal(Number(error?.statusCode), 400);
  });

  await check("oversized image denied", async () => {
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    });
    const { error } = await anon.storage
      .from("event-flyers")
      .upload("anonymous/submission-ghi/large.png", file, { contentType: file.type });
    assert.equal(Number(error?.statusCode), 413);
  });

  await check("owners clean up their objects", async () => {
    const ownerRemove = await owner.storage.from("profile-media").remove([`${ownerId}/avatar.webp`]);
    assert.equal(ownerRemove.error, null);
    const anonRemove = await anon.storage
      .from("event-flyers")
      .remove(["anonymous/submission-abc/flyer.png"]);
    assert.equal(anonRemove.error, null);
  });

  // Session 427: media-contract cases the existing harness can run. Each is
  // deterministic (fixed ids, no clock), states a negative assertion, and uses
  // the same fake storage server as the cases above.
  const publicObjectUrl = (owner, path) =>
    owner.storage.from("profile-media").getPublicUrl(path).data.publicUrl;

  await check("public read needs no actor, missing path is not listed", async () => {
    const upload = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/private.webp`, png, { contentType: png.type });
    assert.equal(upload.error, null);
    assert.equal((await fetch(publicObjectUrl(owner, `${ownerId}/private.webp`))).status, 200);
    // A path that was never written is a plain 404, not a redirect to a listing.
    const response = await fetch(publicObjectUrl(owner, `${ownerId}/missing.webp`));
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("location"), null);
  });

  await check("shared placement: other owner cannot overwrite the same path", async () => {
    // Same key, different actor: the second upload is denied, so the first stays.
    const upload = await other.storage
      .from("profile-media")
      .upload(`${ownerId}/private.webp`, png, { contentType: png.type, upsert: true });
    assert.equal(Number(upload.error?.statusCode), 403);
    const bytes = new Uint8Array(await readFile(join(root, "profile-media", ownerId, "private.webp")));
    assert.deepEqual(bytes, new Uint8Array([137, 80, 78, 71]));
  });

  await check("repeated upload without upsert is rejected, with upsert succeeds", async () => {
    const again = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/private.webp`, png, { contentType: png.type });
    assert.equal(Number(again.error?.statusCode), 400);
    const upsert = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/private.webp`, png, { contentType: png.type, upsert: true });
    assert.equal(upsert.error, null);
  });

  await check("order: reverse deletes leave no object behind", async () => {
    const first = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/order-a.webp`, png, { contentType: png.type });
    const second = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/order-b.webp`, png, { contentType: png.type });
    assert.equal(first.error, null);
    assert.equal(second.error, null);
    await owner.storage.from("profile-media").remove([`${ownerId}/order-b.webp`]);
    await owner.storage.from("profile-media").remove([`${ownerId}/order-a.webp`]);
    for (const name of ["order-a.webp", "order-b.webp"]) {
      assert.equal((await fetch(publicObjectUrl(owner, `${ownerId}/${name}`))).status, 404);
    }
  });

  await check("removal by an unrelated actor is denied and the object stays", async () => {
    const remove = await other.storage.from("profile-media").remove([`${ownerId}/private.webp`]);
    assert.equal(Number(remove.error?.statusCode), 403);
    assert.equal((await fetch(publicObjectUrl(owner, `${ownerId}/private.webp`))).status, 200);
  });

  await check("path traversal is rejected", async () => {
    const { error } = await owner.storage
      .from("profile-media")
      .upload(`${ownerId}/../../event-flyers/evil.png`, png, { contentType: png.type });
    assert.ok(error, "a traversal path must fail");
  });

  // entity-images allows WebP only (the picker encodes WebP before upload),
  // so every case uploads WebP: a refusal below is the policy, never the type.
  const webpAt = (client, path) =>
    client.storage.from("entity-images").upload(path, webp, { contentType: webp.type });

  await check("entity image: a listing owner uploads under their listing and the photo reads publicly", async () => {
    const path = "school/school-1/image_url/portrait.webp";
    const { error } = await webpAt(owner, path);
    assert.equal(error, null);
    const url = owner.storage.from("entity-images").getPublicUrl(path).data.publicUrl;
    assert.equal((await fetch(url)).status, 200);
  });

  await check("entity image: an editor of the listing may upload, a stranger may not", async () => {
    const editorUpload = await webpAt(editor, "school/school-1/cover/cover.webp");
    assert.equal(editorUpload.error, null);
    const strangerUpload = await webpAt(stranger, "school/school-1/cover/other.webp");
    assert.equal(Number(strangerUpload.error?.statusCode), 403);
  });

  await check("entity image: authority comes from the path, not the caller", async () => {
    // A manager of venue-1 has no role on school-1.
    const wrongListing = await webpAt(other, "school/school-1/cover/wrong.webp");
    assert.equal(Number(wrongListing.error?.statusCode), 403);
    // Anonymous callers are always refused.
    const anonymous = await webpAt(anon, "school/school-1/cover/anon.webp");
    assert.equal(Number(anonymous.error?.statusCode), 403);
  });

  await check("entity image: an admin uploads to any listing", async () => {
    const { error } = await webpAt(admin, "venue/venue-1/image_url/admin.webp");
    assert.equal(error, null);
  });

  await check("entity image cleanup", async () => {
    const remove = await owner.storage.from("entity-images").remove([
      "school/school-1/image_url/portrait.webp",
      "school/school-1/cover/cover.webp",
    ]);
    assert.equal(remove.error, null);
  });

  await check("final cleanup", async () => {
    const remove = await owner.storage.from("profile-media").remove([`${ownerId}/private.webp`]);
    assert.equal(remove.error, null);
  });

  console.log(`${passed.length}/${passed.length} no-Docker Storage checks passed`);
} finally {
  server?.close();
  await rm(root, { recursive: true, force: true });
}
