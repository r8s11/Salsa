import { supabase } from '../../../lib/supabase';

/** Bound input and output before uploading. The server separately decodes and re-encodes every image. */
export async function prepareDjPhoto(file: File): Promise<Blob> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024) throw Error('Choose a JPEG, PNG or WebP under 8 MiB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch { throw Error('This photo could not be read. Choose another image.'); }
    if (!img.naturalWidth || img.naturalWidth * img.naturalHeight > 40_000_000) throw Error('Choose an image under 40 megapixels.');
    const scale = Math.min(1, 1400 / Math.max(img.naturalWidth,img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(img.naturalWidth*scale)); canvas.height = Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx = canvas.getContext('2d'); if (!ctx) throw Error('This browser could not prepare the photo.');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return await new Promise<Blob>((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('This photo could not be prepared.')), 'image/jpeg', 0.86));
  } finally { URL.revokeObjectURL(url); }
}

export async function uploadDjPhoto(id:string, slot:'portrait'|'cover', photo:Blob): Promise<string> {
  const {data,error} = await supabase.functions.invoke('dj-profile-photo',{body:photo,headers:{'Content-Type':'image/jpeg','x-dj-id':id,'x-photo-slot':slot}});
  if (error || typeof data?.url !== 'string') throw Error('Photo upload failed. Check your access and try again.');
  return data.url;
}
