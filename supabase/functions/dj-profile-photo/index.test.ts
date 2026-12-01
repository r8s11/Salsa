import assert from 'node:assert/strict';
import jpeg from 'npm:jpeg-js@0.4.4';
import {cleanJpeg,handlePhoto} from './index.ts';

Deno.test('stores a decodable JPEG without attached metadata or trailing bytes', () => {
  const source = jpeg.encode({data:new Uint8Array([127,0,127,255]),height:1,width:1}).data;
  const marker = new TextEncoder().encode('private-camera-location');
  const clean = cleanJpeg(new Uint8Array([...source,...marker]));
  assert.equal(jpeg.decode(clean).width,1);
  assert.ok(!new TextDecoder().decode(clean).includes('private-camera-location'));
});
Deno.test('rejects spoofed, unreadable and oversized pictures', () => {
  for (const bytes of [new TextEncoder().encode('<svg/>'),new Uint8Array([255,216,0]), new Uint8Array(4194305),jpeg.encode({height:1,width:1601,data:new Uint8Array(1601*4)}).data]) assert.throws(()=>cleanJpeg(bytes));
});
Deno.test('refuses unauthenticated photos before storage', async () => {
  assert.equal((await handlePhoto(new Request('https://example.test',{method:'POST'}))).status,401);
});
