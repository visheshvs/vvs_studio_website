// Server only: minimal signed upload to the private R2 bucket (S3 API, AWS SigV4).
import { createHash, createHmac } from 'node:crypto';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

function settings() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PRIVATE_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return null;
  return { account: R2_ACCOUNT_ID, key: R2_ACCESS_KEY_ID, secret: R2_SECRET_ACCESS_KEY, bucket: R2_PRIVATE_BUCKET || 'studia-medio-private' };
}

export const r2Ready = () => settings() !== null;

export async function putPrivate(objectKey: string, body: Buffer): Promise<void> {
  const cfg = settings();
  if (!cfg) throw new Error('R2 is not set up');
  const host = `${cfg.account}.r2.cloudflarestorage.com`;
  const path = `/${cfg.bucket}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = stamp.slice(0, 8);
  const hash = sha256(body);
  const signed = 'host;x-amz-content-sha256;x-amz-date';
  const canonical = ['PUT', path, '', `host:${host}`, `x-amz-content-sha256:${hash}`, `x-amz-date:${stamp}`, '', signed, hash].join('\n');
  const scope = `${day}/auto/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, sha256(canonical)].join('\n');
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${cfg.secret}`, day), 'auto'), 's3'), 'aws4_request');
  const signature = hmac(signingKey, toSign).toString('hex');

  const res = await fetch(`https://${host}${path}`, {
    method: 'PUT',
    headers: {
      'x-amz-content-sha256': hash,
      'x-amz-date': stamp,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.key}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
    },
    body: new Uint8Array(body),
  });
  if (!res.ok) throw new Error(`R2 upload failed (${res.status})`);
}
