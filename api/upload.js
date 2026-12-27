// Receives one customer reference photo and returns a link the shop can open.
// Needs a public Vercel Blob store connected to the project. Without one it
// answers 503 and the page asks the customer to attach the photo in chat.
import { put } from '@vercel/blob';

const MAX = 3 * 1024 * 1024;
const say = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(request) {
  const origin = request.headers.get('origin');
  let from = ''; try { from = new URL(origin).host; } catch { /* rejected below */ }
  if (from !== (request.headers.get('x-forwarded-host') || request.headers.get('host'))) return say(403, { error: 'origin' });
  if (Number(request.headers.get('content-length')) > MAX) return say(413, { error: 'too_large' });
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return say(503, { error: 'not_configured' });

  const photo = Buffer.from(await request.arrayBuffer());
  if (photo.length > MAX) return say(413, { error: 'too_large' });
  // the page always sends JPEG; check the bytes, not the label
  if (photo.length < 100 || photo[0] !== 0xff || photo[1] !== 0xd8 || photo[2] !== 0xff) return say(415, { error: 'not_a_photo' });
  try {
    const { url } = await put('ideas/photo.jpg', photo, { access: 'public', addRandomSuffix: true, contentType: 'image/jpeg' });
    return say(200, { url });
  } catch (e) {
    console.error('Photo upload failed:', e);
    return say(502, { error: 'storage' });
  }
}
