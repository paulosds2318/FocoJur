import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Arquivos do sistema (páginas salvas pelo robô, anexos). Driver local no desenvolvimento, S3 na AWS (STORAGE_DRIVER=s3), Vercel Blob privado na Vercel (STORAGE_DRIVER=blob). */
export interface StorageDriver {
  put(key: string, data: Buffer | string, contentType?: string): Promise<void>;
  get(key: string): Promise<Buffer>;
}

/** Chave sem `..`, barra inicial ou caracteres fora do padrão (vale para os dois drivers). */
export function safeKey(key: string) {
  const clean = key.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!clean || clean.split('/').some((p) => p === '..' || p === '.' || p === '') || !/^[\w./\-]+$/.test(clean)) throw new Error('Chave de arquivo inválida.');
  return clean;
}

export function localDriverAt(root: string): StorageDriver {
  const base = path.resolve(root);
  const full = (key: string) => path.join(base, ...safeKey(key).split('/'));
  return {
    async put(key, data) {
      const file = full(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, data);
    },
    get: (key) => readFile(full(key)),
  };
}

type S3Like = Pick<S3Client, 'send'>;

/** Driver S3: bucket em S3_BUCKET, região em AWS_REGION; credenciais pela função do container (IAM role). */
export function s3Driver(bucket: string, client: S3Like = new S3Client({ region: process.env.AWS_REGION })): StorageDriver {
  return {
    async put(key, data, contentType) {
      await client.send(new PutObjectCommand({
        Bucket: bucket, Key: safeKey(key), Body: typeof data === 'string' ? Buffer.from(data) : data,
        ContentType: contentType ?? (key.endsWith('.html') ? 'text/html' : key.endsWith('.png') ? 'image/png' : undefined),
        ServerSideEncryption: 'AES256',
      }));
    },
    async get(key) {
      const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: safeKey(key) }));
      if (!out.Body) throw new Error('Arquivo vazio.');
      return Buffer.from(await out.Body.transformToByteArray());
    },
  };
}

/** Driver Vercel Blob (loja privada; credencial BLOB_READ_WRITE_TOKEN, criada pela integração da Vercel). */
export function blobDriver(): StorageDriver {
  return {
    async put(key, data, contentType) {
      const { put } = await import('@vercel/blob');
      await put(safeKey(key), typeof data === 'string' ? Buffer.from(data) : data, {
        access: 'private', addRandomSuffix: false, allowOverwrite: true,
        contentType: contentType ?? (key.endsWith('.html') ? 'text/html' : key.endsWith('.png') ? 'image/png' : undefined),
      });
    },
    async get(key) {
      const { get } = await import('@vercel/blob');
      const out = await get(safeKey(key), { access: 'private', useCache: false });
      if (!out || out.statusCode !== 200) throw new Error('Arquivo não encontrado.');
      return Buffer.from(await new Response(out.stream).arrayBuffer());
    },
  };
}

export function storage(): StorageDriver {
  if ((process.env.STORAGE_DRIVER ?? 'local') === 'blob') return blobDriver();
  if ((process.env.STORAGE_DRIVER ?? 'local') === 's3') {
    if (!process.env.S3_BUCKET) throw new Error('STORAGE_DRIVER=s3 exige S3_BUCKET.');
    return s3Driver(process.env.S3_BUCKET);
  }
  return localDriverAt(process.env.STORAGE_DIR ?? 'storage');
}
