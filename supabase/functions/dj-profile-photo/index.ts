import jpeg from 'npm:jpeg-js@0.4.4';

const LIMIT = 4 * 1024 * 1024;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type, x-dj-id, x-photo-slot', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: object, status = 200) => Response.json(body, { status, headers: cors });

/** Re-encode pixels only. Neither EXIF nor arbitrary trailing bytes are stored. */
export function cleanJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes.length > LIMIT || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw Error('Expected JPEG.');
  const pixels = jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 2, maxMemoryUsageInMB: 64, tolerantDecoding: false });
  if (pixels.width > 1600 || pixels.height > 1600) throw Error('Image too large.');
  return new Uint8Array(jpeg.encode({ width: pixels.width, height: pixels.height, data: pixels.data }, 82).data);
}

export async function handlePhoto(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({error:'POST required.'}, 405);
  const id = req.headers.get('x-dj-id') ?? '', slot = req.headers.get('x-photo-slot') ?? '';
  const bearer = req.headers.get('authorization');
  if (!bearer?.startsWith('Bearer ')) return json({error:'Sign in to upload.'}, 401);
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) || !['cover','portrait'].includes(slot)) return json({error:'Invalid DJ or photo slot.'}, 400);
  const url = Deno.env.get('SUPABASE_URL')!, apikey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const auth = await fetch(`${url}/rest/v1/rpc/dj_photo_authorize`, { method:'POST', headers:{apikey, authorization:bearer, 'content-type':'application/json'}, body:JSON.stringify({p_id:id}) });
  if (!auth.ok) return json({error:'Only the DJ owner or an administrator can upload photos.'}, 403);
  if (req.headers.get('content-type') !== 'image/jpeg' || !req.body) return json({error:'Choose a supported photo.'}, 415);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = []; let length = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    length += value.length;
    if (length > LIMIT) { await reader.cancel(); return json({error:'Photo exceeds 4 MiB.'}, 413); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  let clean: Uint8Array;
  try { clean = cleanJpeg(bytes); } catch { return json({error:'Unreadable or oversized photo.'}, 422); }
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(clean))), x => x.toString(16).padStart(2,'0')).join('');
  const path = `dj-photos/${id}/${slot}/${hash}.jpg`;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const stored = await fetch(`${url}/storage/v1/object/${path}`, {method:'POST', headers:{apikey:service, authorization:`Bearer ${service}`, 'content-type':'image/jpeg', 'x-upsert':'true'}, body:new Uint8Array(clean)});
  if (!stored.ok) return json({error:'Photo storage failed. Try again.'}, 502);
  const photoUrl = `${url}/storage/v1/object/public/${path}`;
  const registered = await fetch(`${url}/rest/v1/dj_processed_photos`, { method:'POST', headers:{apikey:service,authorization:`Bearer ${service}`,'content-type':'application/json', Prefer:'resolution=ignore-duplicates'}, body:JSON.stringify({url:photoUrl,dj_id:id,slot}) });
  return registered.ok ? json({url:photoUrl}) : json({error:'Photo could not be registered. Try again.'}, 502);
}
if (import.meta.main) Deno.serve(handlePhoto);
