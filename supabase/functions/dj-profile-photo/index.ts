import { cleanJpeg, readPhoto, photoHash } from '../_shared/profilePhoto.ts';
export { cleanJpeg };

const LIMIT = 4 * 1024 * 1024;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type, x-dj-id, x-photo-slot', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: object, status = 200) => Response.json(body, { status, headers: cors });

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
  let bytes: Uint8Array;
  try { bytes = await readPhoto(req); } catch (e) { return json({error: e instanceof Error ? e.message : 'Choose a supported photo.'}, 415); }
  let clean: Uint8Array;
  try { clean = cleanJpeg(bytes); } catch { return json({error:'Unreadable or oversized photo.'}, 422); }
  const hash = await photoHash(clean);
  const path = `dj-photos/${id}/${slot}/${hash}.jpg`;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const stored = await fetch(`${url}/storage/v1/object/${path}`, {method:'POST', headers:{apikey:service, authorization:`Bearer ${service}`, 'content-type':'image/jpeg', 'x-upsert':'true'}, body:new Uint8Array(clean)});
  if (!stored.ok) return json({error:'Photo storage failed. Try again.'}, 502);
  const photoUrl = `${url}/storage/v1/object/public/${path}`;
  const registered = await fetch(`${url}/rest/v1/dj_processed_photos`, { method:'POST', headers:{apikey:service,authorization:`Bearer ${service}`,'content-type':'application/json', Prefer:'resolution=ignore-duplicates'}, body:JSON.stringify({url:photoUrl,dj_id:id,slot}) });
  return registered.ok ? json({url:photoUrl}) : json({error:'Photo could not be registered. Try again.'}, 502);
}
if (import.meta.main) Deno.serve(handlePhoto);
