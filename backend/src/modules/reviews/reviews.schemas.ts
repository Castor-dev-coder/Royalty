import { z } from 'zod';

export const categoryRatingsSchema = z
  .object({
    service: z.number().int().min(1).max(5),
    products: z.number().int().min(1).max(5),
    staff: z.number().int().min(1).max(5),
    timeManagement: z.number().int().min(1).max(5),
  })
  .strict();

export const createReviewSchema = z
  .object({
    // Exactly one target: a completed appointment, or a service directly
    // (shop-side reviews recorded by ADMIN/MANAGER without an appointment).
    appointmentId: z.string().uuid().optional(),
    serviceId: z.string().uuid().optional(),
    ratings: categoryRatingsSchema,
    comment: z.string().max(2000).optional(),
    // Shop-side reviews only: the name the administrator/manager types for
    // the customer. Customer-filed reviews ignore it (their profile name is
    // displayed instead).
    reviewerName: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .refine(
    (data) => Boolean(data.appointmentId) !== Boolean(data.serviceId),
    { message: 'Provide exactly one of appointmentId or serviceId.' },
  );

export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const setReviewPhotoHiddenSchema = z.object({
  hidden: z.boolean(),
});

export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;