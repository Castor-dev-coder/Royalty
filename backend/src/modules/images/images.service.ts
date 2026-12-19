// Image use-cases for staff photos and service images: validate, normalize,
// upload to salon-media, delete the replaced file, then persist the public URL.
// ADMIN/MANAGER only (enforced at the route). Data-access stays in the ORM
// layer; storage I/O lives in ./storage.js.
import { db } from '../../prisma/db.js'
import { pgVarchar } from '../../prisma/contract-compat.js'
import { ConflictError, NotFoundError } from '../../errors/index.js'
import { ImageRejectedError, MAX_UPLOAD_BYTES, processUpload } from './image-pipeline.js'
import * as defaultStorage from './storage.js'
import { deletePreviousByUrl, publicUrlFor, uploadImage, type MediaKind } from './storage.js'

/** At most ten uploaded photos per service (positions 1–10 in the database). */
export const MAX_SERVICE_PHOTOS = 10

export interface ServicePhotoInfo {
  id: string
  position: number
  url: string
}

/** Storage port for service photos: real by default, injectable for tests. */
export interface ServicePhotoStorage {
  uploadImage: (kind: 'services', format: 'png' | 'jpeg', buffer: Buffer) => Promise<string>
  deleteObject: (path: string) => Promise<void>
  publicUrlFor: (path: string) => string
}

function toServicePhotoInfo(row: Record<string, unknown>): ServicePhotoInfo {
  return {
    id: String(row.id),
    position: Number(row.position),
    url: String(row.url),
  }
}

/** Group raw service-photo rows by service, each list ordered by position. */
export function groupServicePhotos(rows: Array<Record<string, unknown>>): Map<string, ServicePhotoInfo[]> {
  const grouped = new Map<string, ServicePhotoInfo[]>();
  for (const row of rows) {
    const serviceId = String(row.serviceId);
    const list = grouped.get(serviceId) ?? [];
    list.push(toServicePhotoInfo(row));
    grouped.set(serviceId, list);
  }
  for (const list of grouped.values()) list.sort((a, b) => a.position - b.position);
  return grouped;
}

/** The service's uploaded photos, lowest position first. */
export async function listServicePhotos(serviceId: string): Promise<ServicePhotoInfo[]> {
  const model = (db.orm.public as unknown as Record<string, unknown>).ServicePhoto as
    | { where: (filter: Record<string, unknown>) => { all: () => Promise<Array<Record<string, unknown>>> } }
    | undefined;
  if (!model || typeof model.where !== 'function') return [];
  const rows = await model.where({ serviceId }).all();
  return rows.map(toServicePhotoInfo).sort((a, b) => a.position - b.position);
}

/** Keep the legacy single image_url column mirroring the first photo. */
async function syncServicePrimaryImage(serviceId: string, url: string | null): Promise<void> {
  await db.orm.public.Service.where({ id: serviceId }).update({ imageUrl: url ? pgVarchar<500>(url) : null });
}

/**
 * POST /services/:id/images — append one photo (ADMIN/MANAGER, enforced at
 * the route). Runs through the shared image pipeline (any raster format is
 * compressed/re-encoded; videos are rejected) and takes the lowest free
 * position. A service holds at most ten photos; the eleventh is a 409.
 */
export async function addServicePhoto(
  serviceId: string,
  input: Buffer,
  storage: ServicePhotoStorage = defaultStorage as unknown as ServicePhotoStorage,
): Promise<ServicePhotoInfo> {
  const service = await db.orm.public.Service.where({ id: serviceId }).first();
  if (!service) throw new NotFoundError('Service not found');

  const existing = await listServicePhotos(serviceId);
  if (existing.length >= MAX_SERVICE_PHOTOS) {
    throw new ConflictError('A service can have at most 10 photos');
  }
  if (!Buffer.isBuffer(input) || input.length === 0) {
    throw new ImageRejectedError('Only image files are allowed (JPG, PNG, WebP, AVIF, GIF or TIFF; the file type is checked from its content). Videos are not allowed.');
  }
  if (input.length > MAX_UPLOAD_BYTES) {
    throw new ImageRejectedError('The image is larger than the 10 MB upload limit.');
  }
  // Throws ImageRejectedError for anything that is not a supported raster image.
  const processed = await processUpload(input);

  const taken = new Set(existing.map((photo) => photo.position));
  const position =
    Array.from({ length: MAX_SERVICE_PHOTOS }, (_, index) => index + 1).find((candidate) => !taken.has(candidate)) ??
    MAX_SERVICE_PHOTOS;

  const path = await storage.uploadImage('services', processed.format, processed.buffer);
  try {
    const row = await db.orm.public.ServicePhoto.create({
      serviceId,
      position,
      storagePath: pgVarchar<500>(path),
      url: pgVarchar<500>(storage.publicUrlFor(path)),
    });
    if (position === 1) await syncServicePrimaryImage(serviceId, String((row as Record<string, unknown>).url));
    return toServicePhotoInfo(row as Record<string, unknown>);
  } catch (error) {
    // Never leave an orphaned object behind when the insert fails.
    await storage.deleteObject(path);
    throw error;
  }
}

/** DELETE /services/:id/images/:photoId — remove one photo (ADMIN/MANAGER). */
export async function removeServicePhoto(
  serviceId: string,
  photoId: string,
  storage: Pick<ServicePhotoStorage, 'deleteObject'> = defaultStorage as unknown as ServicePhotoStorage,
): Promise<{ photos: ServicePhotoInfo[] }> {
  const service = await db.orm.public.Service.where({ id: serviceId }).first();
  if (!service) throw new NotFoundError('Service not found');
  const photo = await db.orm.public.ServicePhoto.where({ id: photoId, serviceId }).first();
  if (!photo) throw new NotFoundError('Service photo not found');

  await db.orm.public.ServicePhoto.where({ id: photoId }).delete();
  const remaining = await listServicePhotos(serviceId);
  await syncServicePrimaryImage(serviceId, remaining[0]?.url ?? null);
  const storagePath = String((photo as Record<string, unknown>).storagePath ?? '');
  if (storagePath) await storage.deleteObject(storagePath);
  return { photos: remaining };
}

export { ImageRejectedError }

async function replaceStoredImage(
  kind: MediaKind,
  input: Buffer,
  previousUrl: string | null,
): Promise<string> {
  const processed = await processUpload(input)
  const path = await uploadImage(kind, processed.format, processed.buffer)
  await deletePreviousByUrl(previousUrl)
  return publicUrlFor(path)
}

/** POST /staff/:id/photo — replace a staff member's photo. */
export async function setStaffPhoto(staffId: string, input: Buffer): Promise<{ photoUrl: string }> {
  const staff = await db.orm.public.Staff.where({ id: staffId }).first()
  if (!staff) throw new NotFoundError('Staff member not found')
  const photoUrl = await replaceStoredImage('staff', input, staff.photoUrl ?? null)
  await db.orm.public.Staff.where({ id: staffId }).update({ photoUrl: pgVarchar<500>(photoUrl) })
  return { photoUrl }
}

/** POST /services/:id/image — replace a service's image. */
export async function setServiceImage(serviceId: string, input: Buffer): Promise<{ imageUrl: string }> {
  const service = await db.orm.public.Service.where({ id: serviceId }).first()
  if (!service) throw new NotFoundError('Service not found')
  // service.imageUrl mirrors the first gallery photo when one exists; do not
  // delete that shared object while its ServicePhoto row still references it.
  const galleryPhotos = await listServicePhotos(serviceId)
  const previousUrl = service.imageUrl ?? null
  const sharedWithGallery = previousUrl !== null && galleryPhotos.some((photo) => photo.url === previousUrl)
  const imageUrl = await replaceStoredImage('services', input, sharedWithGallery ? null : previousUrl)
  await db.orm.public.Service.where({ id: serviceId }).update({ imageUrl: pgVarchar<500>(imageUrl) })
  return { imageUrl }
}

/**
 * DELETE /services/:id — remove a whole service (ADMIN/MANAGER, enforced at
 * the route) with its gallery files. Refused with 409 while existing
 * appointments or staff assignments reference the service; deactivate it
 * instead in that case.
 */
export async function deleteService(
  serviceId: string,
  storage: Pick<ServicePhotoStorage, 'deleteObject'> = defaultStorage as unknown as ServicePhotoStorage,
): Promise<{ deleted: true }> {
  const service = await db.orm.public.Service.where({ id: serviceId }).first();
  if (!service) throw new NotFoundError('Service not found');

  const reviewModel = (db.orm.public as unknown as Record<string, unknown>).Review as
    | { where: (filter: Record<string, unknown>) => { all: () => Promise<unknown[]> } }
    | undefined;
  const [appointmentsForService, staffForService, reviewsForService] = await Promise.all([
    db.orm.public.AppointmentService.where({ serviceId }).all(),
    db.orm.public.StaffService.where({ serviceId }).all(),
    reviewModel && typeof reviewModel.where === 'function'
      ? reviewModel.where({ serviceId }).all()
      : Promise.resolve([]),
  ]);
  if (appointmentsForService.length > 0 || staffForService.length > 0 || reviewsForService.length > 0) {
    throw new ConflictError('This service is used by existing appointments, staff assignments, or reviews and cannot be deleted. Deactivate it instead.');
  }

  const photoRows = await db.orm.public.ServicePhoto.where({ serviceId }).all();
  const storagePaths = new Set<string>();
  for (const row of photoRows) {
    const path = String((row as Record<string, unknown>).storagePath ?? '');
    if (path) storagePaths.add(path);
  }
  const legacyUrl = (service as { imageUrl?: string | null }).imageUrl;
  if (legacyUrl) {
    const legacyPath = defaultStorage.objectPathFromUrl(legacyUrl);
    if (legacyPath) storagePaths.add(legacyPath);
  }

  // Gallery rows cascade with the service; objects are deleted afterwards.
  await db.orm.public.Service.where({ id: serviceId }).delete();
  for (const path of storagePaths) {
    await storage.deleteObject(path);
  }
  return { deleted: true };
}
