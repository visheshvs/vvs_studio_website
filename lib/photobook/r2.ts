// Server only: minimal signed uploads, downloads and deletes on R2 (S3 API, AWS SigV4).
import { createHash, createHmac } from 'node:crypto';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

function settings() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PRIVATE_BUCKET, R2_PUBLIC_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return null;
  return { account: R2_ACCOUNT_ID, key: R2_ACCESS_KEY_ID, secret: R2_SECRET_ACCESS_KEY, private: R2_PRIVATE_BUCKET || 'studia-medio-private', public: R2_PUBLIC_BUCKET || 'studia-medio-public' };
}

export const r2Ready = () => settings() !== null;

export const putPrivate = (objectKey: string, body: Buffer) => send('PUT', 'private', objectKey, body);
export const putPublic = (objectKey: string, body: Buffer, type = 'image/jpeg') =>
  send('PUT', 'public', objectKey, body, { 'content-type': type, 'cache-control': 'public, max-age=31536000' });
export const deletePublic = (objectKey: string) => send('DELETE', 'public', objectKey, Buffer.alloc(0));

// Null when the file is not there. Any other trouble is an error, so it is never mistaken for "no backup".
export async function getPrivate(objectKey: string): Promise<Buffer | null> {
  const res = await send('GET', 'private', objectKey, Buffer.alloc(0));
  return res.status === 404 ? null : Buffer.from(await res.arrayBuffer());
}

async function send(method: 'GET' | 'PUT' | 'DELETE', bucket: 'private' | 'public', objectKey: string, body: Buffer, headers: Record<string, string> = {}): Promise<Response> {
  const cfg = settings();
  if (!cfg) throw new Error('R2 is not set up');
  const host = `${cfg.account}.r2.cloudflarestorage.com`;
  const path = `/${cfg[bucket]}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = stamp.slice(0, 8);
  const hash = sha256(body);
  const signed = 'host;x-amz-content-sha256;x-amz-date';
  const canonical = [method, path, '', `host:${host}`, `x-amz-content-sha256:${hash}`, `x-amz-date:${stamp}`, '', signed, hash].join('\n');
  const scope = `${day}/auto/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, sha256(canonical)].join('\n');
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${cfg.secret}`, day), 'auto'), 's3'), 'aws4_request');
  const signature = hmac(signingKey, toSign).toString('hex');

  const res = await fetch(`https://${host}${path}`, {
    method,
    headers: {
      ...headers,
      'x-amz-content-sha256': hash,
      'x-amz-date': stamp,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.key}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
    },
    body: method === 'PUT' ? new Uint8Array(body) : undefined,
  });
  if (res.status === 403) throw new Error(`The Cloudflare key is not allowed to ${method === 'GET' ? 'read' : 'change'} the ${bucket} bucket`);
  if (method === 'GET' && res.status === 404) return res;
  if (!res.ok) throw new Error(`Cloudflare refused the ${{ GET: 'download', PUT: 'upload', DELETE: 'removal' }[method]} (${res.status})`);
  return res;
}
