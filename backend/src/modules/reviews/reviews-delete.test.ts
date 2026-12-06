// Review deletion (admin-side cleanup): the row goes (ratings and photo
// rows cascade in the real schema) and every stored photo object is deleted
// by its exact storage path. Storage is faked; nothing external is touched.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';

process.env.DATABASE_URL = 'postgres://route-test:***@127.0.0.1:5/route-test';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= randomBytes(32).toString('hex');
process.env.JWT_REFRESH_SECRET ??= randomBytes(32).toString('hex');

const [{ db }, { ReviewsService }] = await Promise.all([
  import('../../prisma/db.js'),
  import('./reviews.service.js'),
]);

interface Row extends Record<string, unknown> { id?: string }
const world: Record<string, Row[]> = { Review: [], ReviewPhoto: [] };

function table(name: string) {
  return {
    where: (filter: Record<string, unknown>) => ({
      first: async () => world[name].find((row) => Object.entries(filter).every(([k, v]) => row[k] === v)) ?? null,
      all: async () => world[name].filter((row) => Object.entries(filter).every(([k, v]) => row[k] === v)),
      delete: async () => {
        world[name] = world[name].filter((row) => !Object.entries(filter).every(([k, v]) => row[k] === v));
      },
    }),
  };
}
(db as unknown as { orm: unknown }).orm = {
  public: { Review: table('Review'), ReviewPhoto: table('ReviewPhoto') },
};

const deletedObjects: string[] = [];
const fakeDelete = async (path: string) => { deletedObjects.push(path); };

function seed(): void {
  world.Review = [
    { id: 'rev-1', appointmentId: 'apt-1', customerId: 'cust-1', rating: 5, comment: 'x', createdAt: new Date() },
    { id: 'rev-2', appointmentId: 'apt-2', customerId: 'cust-1', rating: 4, comment: 'y', createdAt: new Date() },
  ];
  world.ReviewPhoto = [
    { id: 'p1', reviewId: 'rev-1', position: 1, storagePath: 'reviews/a.jpg', url: 'https://cdn/a.jpg' },
    { id: 'p2', reviewId: 'rev-1', position: 2, storagePath: 'reviews/b.jpg', url: 'https://cdn/b.jpg' },
    { id: 'p3', reviewId: 'rev-2', position: 1, storagePath: 'reviews/c.jpg', url: 'https://cdn/c.jpg' },
  ];
  deletedObjects.length = 0;
}

test('destroy deletes the review row and its stored photo objects only', async () => {
  seed();
  await ReviewsService.destroy('rev-1', fakeDelete);
  assert.deepEqual(world.Review.map((r) => r.id), ['rev-2']);
  assert.deepEqual(world.ReviewPhoto.map((p) => p.id), ['p3']);
  assert.deepEqual(deletedObjects.sort(), ['reviews/a.jpg', 'reviews/b.jpg']);
});

test('destroying a missing review is a 404 and deletes nothing', async () => {
  seed();
  await assert.rejects(() => ReviewsService.destroy('nope', fakeDelete), /Review not found/);
  assert.equal(world.Review.length, 2);
  assert.equal(deletedObjects.length, 0);
});
