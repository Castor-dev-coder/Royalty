// Service-photo gallery rules: at most ten photos per service, lowest free
// position, the legacy image_url column mirrors position 1, and every upload
// runs through the real compression pipeline. Storage and the database are
// fakes, so nothing external is touched.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import sharp from 'sharp';

process.env.DATABASE_URL = 'postgres://route-test:***@127.0.0.1:5/route-test';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= randomBytes(32).toString('hex');
process.env.JWT_REFRESH_SECRET ??= randomBytes(32).toString('hex');

const [{ db }, { addServicePhoto, listServicePhotos, removeServicePhoto, MAX_SERVICE_PHOTOS }] = await Promise.all([
  import('../../prisma/db.js'),
  import('./images.service.js'),
]);

interface Row extends Record<string, unknown> { id?: string }
const world: Record<string, Row[]> = { Service: [], ServicePhoto: [] };
let seq = 1;
let failNextCreate = false;

function table(name: string) {
  return {
    where: (filter: Record<string, unknown>) => ({
      first: async () => world[name].find((row) => Object.entries(filter).every(([k, v]) => row[k] === v)) ?? null,
      all: async () => world[name].filter((row) => Object.entries(filter).every(([k, v]) => row[k] === v)),
      update: async (patch: Record<string, unknown>) => {
        const row = world[name].find((candidate) => Object.entries(filter).every(([k, v]) => candidate[k] === v));
        if (!row) return null;
        Object.assign(row, patch);
        return row;
      },
      delete: async () => {
        const index = world[name].findIndex((candidate) => Object.entries(filter).every(([k, v]) => candidate[k] === v));
        if (index >= 0) world[name].splice(index, 1);
      },
    }),
    create: async (data: Record<string, unknown>) => {
      if (failNextCreate) { failNextCreate = false; throw new Error('injected insert failure'); }
      const row = { ...data, id: `sphoto-${seq++}` } as Row;
      world[name].push(row);
      return row;
    },
    all: async () => world[name],
  };
}
(db as unknown as { orm: unknown }).orm = {
  public: { Service: table('Service'), ServicePhoto: table('ServicePhoto') },
};

const uploads: string[] = [];
const deletes: string[] = [];
const fakeStorage = {
  uploadImage: async (_kind: 'services', format: 'png' | 'jpeg', _buffer: Buffer) => {
    const path = `services/${seq++}.${format === 'jpeg' ? 'jpg' : 'png'}`;
    uploads.push(path);
    return path;
  },
  deleteObject: async (path: string) => { deletes.push(path); },
  publicUrlFor: (path: string) => `https://cdn.example/salon-media/${path}`,
};

const SERVICE = 'svc-1';

function seed(): void {
  world.Service = [{ id: SERVICE, name: 'Haircut', imageUrl: null }];
  world.ServicePhoto = [];
  uploads.length = 0;
  deletes.length = 0;
  failNextCreate = false;
}

const pngBytes = () => sharp({ create: { width: 48, height: 48, channels: 3, background: { r: 10, g: 20, b: 30 } } }).png().toBuffer();
const webpBytes = () => sharp({ create: { width: 48, height: 48, channels: 3, background: { r: 90, g: 60, b: 20 } } }).webp().toBuffer();

test('photos are appended at the lowest free position and the first syncs image_url', async () => {
  seed();
  const first = await addServicePhoto(SERVICE, await pngBytes(), fakeStorage);
  assert.equal(first.position, 1);
  assert.equal(world.Service[0]!.imageUrl, first.url);
  const second = await addServicePhoto(SERVICE, await webpBytes(), fakeStorage);
  assert.equal(second.position, 2);
  assert.match(uploads[1]!, /\.jpg$/, 'WebP uploads are stored re-encoded as JPEG');
  assert.equal((await listServicePhotos(SERVICE)).length, 2);
});

test('an eleventh photo is rejected and nothing is stored', async () => {
  seed();
  for (let i = 0; i < MAX_SERVICE_PHOTOS; i += 1) {
    await addServicePhoto(SERVICE, await pngBytes(), fakeStorage);
  }
  const before = uploads.length;
  const extra = await pngBytes();
  await assert.rejects(
    () => addServicePhoto(SERVICE, extra, fakeStorage),
    /at most 10 photos/,
  );
  assert.equal(uploads.length, before, 'nothing uploaded for the rejected eleventh photo');
});

test('a missing service is a 404 and a video is rejected', async () => {
  seed();
  const bytes = await pngBytes();
  await assert.rejects(() => addServicePhoto('nope', bytes, fakeStorage), /Service not found/);
  const mp4 = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom'), Buffer.alloc(128, 0x41)]);
  await assert.rejects(() => addServicePhoto(SERVICE, mp4, fakeStorage), /Videos and unsupported files are not allowed/);
});

test('removing the first photo promotes the next one to the primary image', async () => {
  seed();
  const first = await addServicePhoto(SERVICE, await pngBytes(), fakeStorage);
  const second = await addServicePhoto(SERVICE, await pngBytes(), fakeStorage);
  const { photos } = await removeServicePhoto(SERVICE, first.id, fakeStorage);
  assert.deepEqual(photos.map((p) => p.id), [second.id]);
  assert.equal(world.Service[0]!.imageUrl, second.url);
  assert.equal(deletes.length, 1, 'the removed photo storage object was deleted');
  assert.ok(String(deletes[0]).startsWith('services/'));
});

test('a failed DB insert deletes the stored file by exact key', async () => {
  seed();
  failNextCreate = true;
  const bytes = await pngBytes();
  await assert.rejects(() => addServicePhoto(SERVICE, bytes, fakeStorage), /injected insert failure/);
  assert.equal(uploads.length, 1);
  assert.deepEqual(deletes, uploads);
});
