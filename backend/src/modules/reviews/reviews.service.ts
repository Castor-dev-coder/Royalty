import { db } from '../../prisma/db.js';
import { pgVarchar, staffIdOf } from '../../prisma/contract-compat.js';
import { deleteObject as defaultStorageDelete } from '../images/storage.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../errors/index.js';
import { fromPrismaDateString, fromPrismaTime } from '../../utils/date-time.js';
import { mapWithConcurrency } from '../../utils/concurrency.js';
import {
  categoryRatingsFromRows,
  computeOverallRating,
  getReviewEligibility,
  legacyOverallRating,
  REVIEW_CATEGORY_ENUM,
  REVIEW_CATEGORY_KEYS,
  type CategoryRatings,
} from './reviews.rules.js';
import type { CreateReviewInput, ReviewListQuery } from './reviews.schemas.js';

interface ReviewRecord {
  id: string;
  appointmentId: string | null;
  serviceId?: string | null;
  customerId?: string | null;
  rating: number;
  comment: string | null;
  reviewerName?: string | null;
  createdAt: Date;
}

export interface ReviewInfo {
  id: string;
  rating: number;
  /** Display overall: computed category average, or the grandfathered legacy rating. */
  overallRating: number;
  /** Four category ratings, or null for grandfathered reviews (overall-only). */
  ratings: CategoryRatings | null;
  comment: string | null;
  /**
   * Display name for the review: the name a manager/administrator typed for
   * a shop-side review, else the customer profile name, else null.
   */
  customerName: string | null;
  /** Visible photos only: { position, url }. Hidden photos never appear. */
  photos: Array<{ position: number; url: string }>;
  createdAt: Date;
  /** The reviewed appointment, or null for service-targeted reviews. */
  appointment: {
    id: string;
    appointmentCode: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    totalAmount: number;
    services: Array<{
      id: string;
      serviceId: string;
      serviceName: string;
      price: number;
      durationMinutes: number;
    }>;
    staff: { id: string; firstName: string; lastName: string; primaryRole: string } | null;
  } | null;
  /** The reviewed service for service-targeted reviews, else null. */
  service: { id: string; name: string } | null;
}

async function collect<T>(records: AsyncIterable<T> | Iterable<T>): Promise<T[]> {
  const result: T[] = [];
  for await (const record of records) result.push(record);
  return result;
}

function decimalNumber(value: unknown): number {
  const result = Number(value);
  if (!Number.isFinite(result)) throw new BadRequestError('A stored appointment amount is invalid');
  return result;
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false;
  return ['P2002', '23505'].includes(String(error.code));
}

import { ReviewPhotosService } from './photos.service.js'

export class ReviewsService {
  static async create(input: CreateReviewInput, requestingAccountId: string, role = 'CUSTOMER'): Promise<ReviewInfo> {
    // Shop-side reviews: ADMIN/MANAGER accounts have no customer profile, so
    // they review on behalf of the appointment's customer (or, for
    // service-targeted reviews, under the name they type). Customers keep
    // the ownership check below and can only review their own appointments.
    const isShopReview = role === 'ADMIN' || role === 'MANAGER';

    let appointmentId: string | null = null;
    let serviceId: string | null = null;
    let customerId: string | null = null;

    if (input.serviceId) {
      if (!isShopReview) {
        throw new ForbiddenError('Only administrators and managers can create service reviews');
      }
      const service = await db.orm.public.Service.where({ id: input.serviceId }).first();
      if (!service) throw new NotFoundError('Service not found');
      serviceId = String(service.id);
    } else {
      const appointment = await db.orm.public.Appointment.where({ id: input.appointmentId }).first();
      if (!appointment) throw new NotFoundError('Appointment not found');

      let callerCustomerId: string;
      if (isShopReview) {
        callerCustomerId = String(appointment.customerId);
      } else {
        const customer = await db.orm.public.Customer.where({ accountId: requestingAccountId }).first();
        if (!customer) throw new NotFoundError('No customer profile found for this account');
        callerCustomerId = String(customer.id);
      }

      const existing = await db.orm.public.Review.where({ appointmentId: appointment.id }).first();
      const eligibility = getReviewEligibility({
        appointmentStatus: appointment.status,
        callerCustomerId,
        appointmentOwnerId: appointment.customerId,
        existingReview: existing,
      });
      if (eligibility === 'NOT_OWNER') throw new ForbiddenError('You can only review your own appointments');
      if (eligibility === 'NOT_COMPLETED') throw new ConflictError('Only completed appointments can be reviewed');
      if (eligibility === 'ALREADY_REVIEWED') throw new ConflictError('This appointment has already been reviewed');

      appointmentId = String(appointment.id);
      customerId = String(appointment.customerId);
    }

    let review;
    try {
      // One transaction: the review row and its four category rating rows commit
      // or roll back together. The unique-violation mapping below runs OUTSIDE
      // this failed transaction so a race still becomes a clean 409.
      review = await db.transaction(async (tx) => {
        const created = await tx.orm.public.Review.create({
          appointmentId,
          serviceId,
          customerId,
          // Only shop-side reviews carry a typed name; customer-filed
          // reviews display their profile name at read time.
          reviewerName: isShopReview && input.reviewerName?.trim()
            ? pgVarchar<100>(input.reviewerName.trim())
            : null,
          // DEPRECATED (G-07): legacy overall kept for compatibility with the
          // non-null reviews.rating column — Math.round of the four-rating average.
          rating: legacyOverallRating(input.ratings),
          comment: input.comment ?? null,
        });
        for (const key of REVIEW_CATEGORY_KEYS) {
          await tx.orm.public.ReviewRating.create({
            reviewId: created.id,
            category: REVIEW_CATEGORY_ENUM[key],
            rating: input.ratings[key],
          });
        }
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError('This appointment has already been reviewed');
      throw error;
    }

    return this.mapReview(review);
  }

  static async list(query: ReviewListQuery): Promise<{ reviews: ReviewInfo[]; total: number; ratingCounts: Record<1 | 2 | 3 | 4 | 5, number> }> {
    const totalResult = await (query.rating === undefined
      ? db.orm.public.Review.where({})
      : db.orm.public.Review.where({ rating: query.rating }))
      .aggregate((aggregate) => ({ total: aggregate.count() }));
    const total = typeof totalResult.total === 'number' ? totalResult.total : 0;
    // Full-dataset star distribution (every review, not the current page):
    // five bounded count queries over the integer star column.
    const starEntries = await Promise.all(
      ([5, 4, 3, 2, 1] as const).map(async (star) => {
        const result = await db.orm.public.Review.where({ rating: star })
          .aggregate((aggregate) => ({ total: aggregate.count() }));
        return [star, typeof result.total === 'number' ? result.total : 0] as const;
      }),
    );
    const ratingCounts = Object.fromEntries(starEntries) as Record<1 | 2 | 3 | 4 | 5, number>;
    const ordered = (query.rating === undefined
      ? db.orm.public.Review.where({})
      : db.orm.public.Review.where({ rating: query.rating }))
      .orderBy((review) => review.createdAt.desc());
    const queryRecords = ordered.offset((query.page - 1) * query.limit).limit(query.limit).all() as
      Iterable<ReviewRecord> | AsyncIterable<ReviewRecord>;
    const records = await collect(queryRecords);
    // Bounded fan-out: each mapReview runs ~5 queries, so N parallel rows
    // would exhaust the shared connection pool (hard cap: 15 sessions).
    const reviews = await mapWithConcurrency(records, 2, (review) => this.mapReview(review));
    return { reviews, total, ratingCounts };
  }

  /**
   * DELETE /reviews/:id — ADMIN/MANAGER remove a review with its ratings
   * and its photo files. Photo and rating rows cascade from the review row;
   * the stored objects are deleted after the row goes.
   */
  static async destroy(
    reviewId: string,
    deleteObject: (path: string) => Promise<void> = defaultStorageDelete,
  ): Promise<void> {
    const review = await db.orm.public.Review.where({ id: reviewId }).first();
    if (!review) throw new NotFoundError('Review not found');
    const photos = await db.orm.public.ReviewPhoto.where({ reviewId }).all();
    await db.orm.public.ReviewPhoto.where({ reviewId }).delete();
    await db.orm.public.Review.where({ id: reviewId }).delete();
    for (const photo of photos) {
      const storagePath = String((photo as Record<string, unknown>).storagePath ?? '');
      if (storagePath) await deleteObject(storagePath);
    }
  }

  private static async mapReview(review: {
    id: string;
    appointmentId: string | null;
    serviceId?: string | null;
    customerId?: string | null;
    rating: number;
    comment: string | null;
    reviewerName?: string | null;
    createdAt: Date;
  }): Promise<ReviewInfo> {
    const appointment = review.appointmentId
      ? await db.orm.public.Appointment.where({ id: review.appointmentId }).first()
      : null;
    if (review.appointmentId && !appointment) throw new NotFoundError('Review appointment not found');
    const appointmentStaffId = appointment ? staffIdOf(appointment) : null;
    const customerLookupId = appointment ? appointment.customerId : review.customerId;
    const [serviceRows, staff, ratingRows, customer, reviewedService] = await Promise.all([
      appointment
        ? db.orm.public.AppointmentService.where({ appointmentId: appointment.id }).all()
        : Promise.resolve([]),
      appointmentStaffId ? db.orm.public.Staff.where({ id: appointmentStaffId }).first() : Promise.resolve(null),
      db.orm.public.ReviewRating.where({ reviewId: review.id }).all(),
      customerLookupId ? db.orm.public.Customer.where({ id: customerLookupId }).first() : Promise.resolve(null),
      review.serviceId
        ? db.orm.public.Service.where({ id: review.serviceId }).first()
        : Promise.resolve(null),
    ]);
    const ratings = categoryRatingsFromRows(ratingRows.map((row) => ({ category: row.category, rating: row.rating })));
    const photos = await ReviewPhotosService.visiblePhotos(String(review.id));
    const profileName = customer
      ? `${customer.firstName ?? ''} ${customer.lastName ?? ''}`.trim()
      : '';
    const customerName = (review.reviewerName ?? '').trim() || profileName || null;

    return {
      id: review.id,
      rating: review.rating,
      overallRating: ratings ? computeOverallRating(ratings) : review.rating,
      ratings,
      comment: review.comment,
      customerName,
      photos,
      createdAt: review.createdAt,
      appointment: appointment ? {
        id: appointment.id,
        appointmentCode: appointment.appointmentCode,
        appointmentDate: fromPrismaDateString(appointment.appointmentDate),
        startTime: fromPrismaTime(appointment.startTime),
        endTime: fromPrismaTime(appointment.endTime),
        totalAmount: decimalNumber(appointment.totalAmount),
        services: serviceRows.map((service) => ({
          id: service.id,
          serviceId: service.serviceId,
          serviceName: service.serviceName,
          price: decimalNumber(service.price),
          durationMinutes: service.durationMinutes,
        })),
        staff: staff ? {
          id: staff.id,
          firstName: staff.firstName,
          lastName: staff.lastName,
          primaryRole: staff.primaryRole,
        } : null,
      } : null,
      service: reviewedService
        ? { id: String(reviewedService.id), name: String(reviewedService.name) }
        : null,
    };
  }
}