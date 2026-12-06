// Upload endpoints for staff photos and service images (ADMIN/MANAGER).
import type { NextFunction, Request, Response } from 'express'
import { ImageRejectedError, addServicePhoto, deleteService, listServicePhotos, removeServicePhoto, setServiceImage, setStaffPhoto } from './images.service.js'

function respond(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof ImageRejectedError) {
    res.status(400).json({ error: { code: 'IMAGE_REJECTED', message: error.message } })
    return
  }
  next(error)
}

function bodyBuffer(req: Request): Buffer {
  return Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
}

export async function uploadStaffPhotoController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await setStaffPhoto(String(req.params.id), bodyBuffer(req))
    res.status(200).json({ data: result })
  } catch (error) {
    respond(error, res, next)
  }
}

export async function uploadServiceImageController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await setServiceImage(String(req.params.id), bodyBuffer(req))
    res.status(200).json({ data: result })
  } catch (error) {
    respond(error, res, next)
  }
}

/** GET /services/:id/images — a service's uploaded photos, in order. */
export async function listServicePhotosController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const photos = await listServicePhotos(String(req.params.id))
    res.status(200).json({ data: { photos } })
  } catch (error) {
    next(error)
  }
}

/** POST /services/:id/images — append one photo (at most ten per service). */
export async function uploadServicePhotoController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const photo = await addServicePhoto(String(req.params.id), bodyBuffer(req))
    res.status(201).json({ data: { photo } })
  } catch (error) {
    respond(error, res, next)
  }
}

/** DELETE /services/:id — remove a whole service and its gallery files. */
export async function deleteServiceController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteService(String(req.params.id))
    res.status(200).json({ data: result })
  } catch (error) {
    respond(error, res, next)
  }
}

/** DELETE /services/:id/images/:photoId — remove one uploaded photo. */
export async function removeServicePhotoController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await removeServicePhoto(String(req.params.id), String(req.params.photoId))
    res.status(200).json({ data: result })
  } catch (error) {
    respond(error, res, next)
  }
}
