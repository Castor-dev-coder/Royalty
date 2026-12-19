import { db } from '../../prisma/db.js';
import { pgVarchar } from '../../prisma/contract-compat.js';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../../errors/index.js';
import { generateAuditLog } from '../../utils/audit.js';
import {
  dateTimeInputToDateOnly,
  fromPrismaDate,
  fromPrismaDateString,
  fromPrismaTime,
  isoWeekdayToPostgres,
  normalizeDateOnly,
  postgresWeekdayToIso,
  toPlainDate,
  toPlainTime,
  toTemporalInstant,
} from '../../utils/date-time.js';

interface TxContext {
  orm: typeof db.orm;
}

// Time validation helper
function validateTimeFormat(time: string): void {
  if (!/^\d{2}:\d{2}$/.test(time)) {
    throw new BadRequestError('Time must be in HH:MM format (e.g., 09:00, 17:30)');
  }
  const [hours, minutes] = time.split(':').map(Number);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new BadRequestError('Invalid time value');
  }
}

function validateDayOfWeek(day: number): void {
  if (day < 1 || day > 7) {
    throw new BadRequestError('dayOfWeek must be between 1 (Monday) and 7 (Sunday)');
  }
}

function parseDatetime(str: string): Date {
  const date = new Date(str);
  if (isNaN(date.getTime())) {
    throw new BadRequestError('Invalid datetime format');
  }
  return date;
}

// Check if two time ranges overlap
function timeRangesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
  // Convert to minutes since midnight for comparison
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };

  const s1 = toMinutes(start1);
  const e1 = toMinutes(end1);
  const s2 = toMinutes(start2);
  const e2 = toMinutes(end2);

  // Ranges overlap if one starts before the other ends
  return s1 < e2 && s2 < e1;
}

// Check if two date ranges overlap
function dateRangesOverlap(
  effectiveFrom1: Date,
  effectiveUntil1: Date | null,
  effectiveFrom2: Date,
  effectiveUntil2: Date | null
): boolean {
  const start1 = normalizeDateOnly(effectiveFrom1);
  const end1 = effectiveUntil1 ? normalizeDateOnly(effectiveUntil1) : '9999-12-31';
  const start2 = normalizeDateOnly(effectiveFrom2);
  const end2 = effectiveUntil2 ? normalizeDateOnly(effectiveUntil2) : '9999-12-31';

  return start1 <= end2 && start2 <= end1;
}

function mapBusinessHour(hour: {
  id: string;
  dayOfWeek: number;
  openTime: string | null;
  closeTime: string | null;
  isOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
}): BusinessHoursInfo {
  return {
    id: hour.id,
    dayOfWeek: postgresWeekdayToIso(hour.dayOfWeek),
    openTime: hour.openTime,
    closeTime: hour.closeTime,
    isOpen: hour.isOpen,
    createdAt: hour.createdAt,
    updatedAt: hour.updatedAt,
  };
}

function mapStaffSchedule(schedule: {
  id: string;
  staffId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): StaffScheduleInfo {
  return {
    id: schedule.id,
    staffId: schedule.staffId,
    dayOfWeek: postgresWeekdayToIso(schedule.dayOfWeek),
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    effectiveFrom: schedule.effectiveFrom instanceof Date ? schedule.effectiveFrom : new Date(`${normalizeDateOnly(schedule.effectiveFrom)}T00:00:00.000Z`),
    effectiveUntil: schedule.effectiveUntil === null ? null : schedule.effectiveUntil instanceof Date ? schedule.effectiveUntil : new Date(`${normalizeDateOnly(schedule.effectiveUntil)}T00:00:00.000Z`),
    isActive: schedule.isActive,
    createdAt: schedule.createdAt,
    updatedAt: schedule.updatedAt,
  };
}

function mapBusinessHourFromPrisma(hour: {
  id: string;
  dayOfWeek: number;
  openTime: string | Temporal.PlainTime | null;
  closeTime: string | Temporal.PlainTime | null;
  isOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
}): BusinessHoursInfo {
  return mapBusinessHour({
    ...hour,
    openTime: hour.openTime === null ? null : fromPrismaTime(hour.openTime),
    closeTime: hour.closeTime === null ? null : fromPrismaTime(hour.closeTime),
  });
}

function mapStaffScheduleFromPrisma(schedule: {
  id: string;
  staffId: string;
  dayOfWeek: number;
  startTime: string | Temporal.PlainTime;
  endTime: string | Temporal.PlainTime;
  effectiveFrom: Date | string | Temporal.PlainDate;
  effectiveUntil: Date | string | Temporal.PlainDate | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): StaffScheduleInfo {
  return mapStaffSchedule({
    ...schedule,
    startTime: fromPrismaTime(schedule.startTime),
    endTime: fromPrismaTime(schedule.endTime),
    effectiveFrom: fromPrismaDate(schedule.effectiveFrom),
    effectiveUntil: schedule.effectiveUntil === null ? null : fromPrismaDate(schedule.effectiveUntil),
  });
}

export interface BusinessHoursInfo {
  id: string;
  dayOfWeek: number;
  openTime: string | null;
  closeTime: string | null;
  isOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffScheduleInfo {
  id: string;
  staffId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScheduleRequestInfo {
  id: string;
  staffId: string;
  /**
   * Who sent the request.
   *
   * The identity is resolved on the server from the staff profile the
   * request belongs to, so an administrator can see who asked for the
   * change without having to look the staff member up by hand. It is null
   * when the staff profile or its account has since been removed.
   */
  requesterName: string | null;
  requesterEmail: string | null;
  requestedDate: Date;
  requestedStartTime: string | null;
  requestedEndTime: string | null;
  requestType: string;
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
}

/** Who sent a schedule request, as the server resolved it. */
export interface RequesterIdentity {
  /** The staff member's display name. */
  name: string;
  /** The email on the account the staff profile belongs to. */
  email: string;
}

export class SchedulesService {
  // ============================================================
  // Requester identity
  // ============================================================

  /**
   * Resolve the staff member behind a set of schedule requests.
   *
   * The request stores the staff profile ID, which is the account's link
   * to the salon. The name and email are read from that profile and its
   * account on the server, so the administrator never has to be trusted
   * with a staff ID chosen by the client.
   *
   * A request whose staff profile or account has been removed resolves to
   * null rather than failing the whole list, so one deleted record cannot
   * hide every other request.
   */
  private static async resolveRequesters(
    staffIds: string[]
  ): Promise<Map<string, RequesterIdentity | null>> {
    const resolved = new Map<string, RequesterIdentity | null>();
    const distinct = Array.from(new Set(staffIds));
    for (const staffId of distinct) {
      const staff = await db.orm.public.Staff.where({ id: staffId }).first();
      if (!staff) {
        resolved.set(staffId, null);
        continue;
      }
      const account = staff.accountId
        ? await db.orm.public.Account.where({ id: staff.accountId }).first()
        : null;
      const name = `${staff.firstName ?? ''} ${staff.lastName ?? ''}`.trim();
      resolved.set(staffId, {
        name: name || staff.firstName || 'Staff member',
        email: account?.email ?? '',
      });
    }
    return resolved;
  }

  // ============================================================
  // Business Hours
  // ============================================================

  /** Get all business hours. Public display data: the customer slot picker needs it. */
  static async getBusinessHours(_requestingRole: string): Promise<BusinessHoursInfo[]> {
    const hours = await db.orm.public.BusinessHour.orderBy((b) => b.dayOfWeek.asc()).all();
    return hours.map(mapBusinessHourFromPrisma).sort((left, right) => left.dayOfWeek - right.dayOfWeek);
  }

  /** Replace entire business hours configuration atomically */
  static async replaceBusinessHours(
    days: { dayOfWeek: number; openTime: string; closeTime: string; isOpen: boolean }[],
    requestingUserId: string
  ): Promise<BusinessHoursInfo[]> {
    if (requestingUserId === '') {
      throw new ForbiddenError('Business hours management requires an administrator or manager account');
    }

    const requester = await db.orm.public.Account.where({ id: requestingUserId }).first();
    if (!requester || (requester.role !== 'ADMIN' && requester.role !== 'MANAGER')) {
      throw new ForbiddenError('Business hours management requires an administrator or manager account');
    }

    // Validate input
    if (days.length !== 7) {
      throw new BadRequestError('Exactly 7 days of business hours are required');
    }

    const dayNumbers = days.map((d) => d.dayOfWeek);
    const uniqueDays = new Set(dayNumbers);
    if (uniqueDays.size !== 7) {
      throw new BadRequestError('Duplicate dayOfWeek values are not allowed');
    }

    for (const day of days) {
      validateDayOfWeek(day.dayOfWeek);
      validateTimeFormat(day.openTime);
      validateTimeFormat(day.closeTime);

      if (day.isOpen) {
        // Validate open < close when open
        if (day.openTime >= day.closeTime) {
          throw new BadRequestError('openTime must be before closeTime when isOpen is true');
        }
      }
    }

    // Use transaction for atomic replacement
    let result: BusinessHoursInfo[];
    try {
      await db.transaction(async (tx: TxContext) => {
        // Update existing day rows and create any missing ones. An empty-where
        // delete does not remove rows in this ORM, so the old delete+insert
        // flow hit unique_business_day on the second save.
        const existing = await tx.orm.public.BusinessHour.where({}).all();
        const byDay = new Map(existing.map((row) => [Number(row.dayOfWeek), row]));
        for (const day of days) {
          const pgDay = isoWeekdayToPostgres(day.dayOfWeek);
          const values = {
            openTime: toPlainTime(day.openTime),
            closeTime: toPlainTime(day.closeTime),
            isOpen: day.isOpen,
          };
          const current = byDay.get(pgDay);
          if (current) {
            await tx.orm.public.BusinessHour.where({ id: current.id }).update(values);
          } else {
            await tx.orm.public.BusinessHour.create({ dayOfWeek: pgDay, ...values });
          }
        }
      });

      // Fetch and return the updated business hours
      result = await this.getBusinessHours(requester.role);
    } catch (error) {
      throw new BadRequestError(`Failed to replace business hours: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'REPLACE_BUSINESS_HOURS',
      entityType: 'BusinessHour',
      newData: days as unknown as Record<string, unknown>,
    });

    return result;
  }

  // ============================================================
  // Staff Schedules
  // ============================================================

  /** Check for schedule conflicts for a staff member on a specific day */
  static async checkScheduleConflict(
    staffId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    effectiveFrom: Date,
    effectiveUntil: Date | null,
    excludeScheduleId?: string
  ): Promise<void> {
    const existingSchedules = await db.orm.public.StaffSchedule
      .where({
        staffId,
        dayOfWeek: isoWeekdayToPostgres(dayOfWeek),
        isActive: true,
      })
      .all();

    for (const schedule of existingSchedules) {
      // Skip the schedule being updated
      if (excludeScheduleId && schedule.id === excludeScheduleId) {
        continue;
      }

      // Check time overlap
      if (timeRangesOverlap(startTime, endTime, fromPrismaTime(schedule.startTime), fromPrismaTime(schedule.endTime))) {
        // Check effective date overlap
        if (dateRangesOverlap(
          effectiveFrom,
          effectiveUntil,
          fromPrismaDate(schedule.effectiveFrom),
          schedule.effectiveUntil === null ? null : fromPrismaDate(schedule.effectiveUntil)
        )) {
          throw new ConflictError('Schedule conflict: overlapping time range for this staff member on this day');
        }
      }
    }
  }

  /** Get all staff schedules */
  static async getAllStaffSchedules(requestingRole: string): Promise<StaffScheduleInfo[]> {
    if (requestingRole !== 'ADMIN' && requestingRole !== 'MANAGER') {
      throw new ForbiddenError('Viewing all staff schedules requires an administrator or manager account');
    }

    const schedules = await db.orm.public.StaffSchedule.orderBy((s) => s.dayOfWeek.asc()).all();
    return schedules.map(mapStaffScheduleFromPrisma).sort((left, right) => left.dayOfWeek - right.dayOfWeek);
  }

  /** Get staff schedules by staff ID */
  static async getStaffSchedulesById(
    staffId: string,
    requestingUserId: string,
    requestingRole: string
  ): Promise<StaffScheduleInfo[]> {
    if (requestingRole === 'STAFF') {
      const ownStaff = await db.orm.public.Staff.where({ accountId: requestingUserId }).first();
      if (!ownStaff || staffId !== ownStaff.id) {
        throw new ForbiddenError('You can only view your own schedules');
      }
    }

    // Verify staff exists
    const staff = await db.orm.public.Staff.where({ id: staffId }).first();
    if (!staff) {
      throw new NotFoundError('Staff member not found');
    }

    const schedules = await db.orm.public.StaffSchedule
      .where({ staffId })
      .orderBy((s) => s.dayOfWeek.asc())
      .all();

    return schedules.map(mapStaffScheduleFromPrisma).sort((left, right) => left.dayOfWeek - right.dayOfWeek);
  }

  /** Get own schedules (for STAFF) */
  static async getMySchedules(userId: string): Promise<StaffScheduleInfo[]> {
    const staff = await db.orm.public.Staff.where({ accountId: userId }).first();
    if (!staff) throw new NotFoundError('No staff profile found for this account');

    const schedules = await db.orm.public.StaffSchedule
      .where({ staffId: staff.id })
      .orderBy((s) => s.dayOfWeek.asc())
      .all();

    return schedules.map(mapStaffScheduleFromPrisma).sort((left, right) => left.dayOfWeek - right.dayOfWeek);
  }

  /** Create a staff schedule */
  static async createStaffSchedule(
    data: {
      staffId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      effectiveFrom: string;
      effectiveUntil?: string;
      isActive: boolean;
    },
    requestingUserId: string
  ): Promise<StaffScheduleInfo> {
    if (requestingUserId === '') {
      throw new ForbiddenError('Creating staff schedules requires an administrator or manager account');
    }

    const requester = await db.orm.public.Account.where({ id: requestingUserId }).first();
    if (!requester || (requester.role !== 'ADMIN' && requester.role !== 'MANAGER')) {
      throw new ForbiddenError('Creating staff schedules requires an administrator or manager account');
    }

    // Validate input
    validateDayOfWeek(data.dayOfWeek);
    validateTimeFormat(data.startTime);
    validateTimeFormat(data.endTime);

    if (data.startTime >= data.endTime) {
      throw new BadRequestError('startTime must be before endTime');
    }

    const effectiveFromInstant = parseDatetime(data.effectiveFrom);
    if (effectiveFromInstant <= new Date()) {
      throw new BadRequestError('effectiveFrom must be in the future');
    }
    const effectiveFromDate = dateTimeInputToDateOnly(data.effectiveFrom);

    let effectiveUntilDate: Date | null = null;
    if (data.effectiveUntil) {
      const effectiveUntilInstant = parseDatetime(data.effectiveUntil);
      if (effectiveUntilInstant <= effectiveFromInstant) {
        throw new BadRequestError('effectiveUntil must be after effectiveFrom');
      }
      effectiveUntilDate = dateTimeInputToDateOnly(data.effectiveUntil);
    }

    // Verify staff exists and check DAY_OFF status
    const staff = await db.orm.public.Staff.where({ id: data.staffId }).first();
    if (!staff) {
      throw new NotFoundError('Staff member not found');
    }

    // DAY_OFF check: Don't allow active schedules when staff is DAY_OFF
    // Note: The existing schema has no DAY_OFF expiry mechanism.
    // We can only check the current workStatus at the time of schedule creation.
    // If the staff member is currently DAY_OFF, we reject.
    // There is no way to represent an "expiry" for DAY_OFF in the current schema.
    if (staff.workStatus === 'DAY_OFF' && data.isActive) {
      throw new BadRequestError('Cannot create an active schedule for a staff member who is currently on DAY_OFF. The staff member\'s work status must be ON_DUTY or UNAVAILABLE.');
    }

    // Check for schedule conflicts
    await this.checkScheduleConflict(
      data.staffId,
      data.dayOfWeek,
      data.startTime,
      data.endTime,
      effectiveFromDate,
      effectiveUntilDate
    );

    const schedule = await db.orm.public.StaffSchedule.create({
      staffId: data.staffId,
      dayOfWeek: isoWeekdayToPostgres(data.dayOfWeek),
      startTime: toPlainTime(data.startTime),
      endTime: toPlainTime(data.endTime),
      effectiveFrom: toPlainDate(effectiveFromDate),
      effectiveUntil: effectiveUntilDate ? toPlainDate(effectiveUntilDate) : null,
      isActive: data.isActive,
    });

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'CREATE_STAFF_SCHEDULE',
      entityType: 'StaffSchedule',
      entityId: schedule.id,
      newData: {
        staffId: schedule.staffId,
        dayOfWeek: data.dayOfWeek,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        effectiveFrom: schedule.effectiveFrom,
        effectiveUntil: schedule.effectiveUntil,
        isActive: schedule.isActive,
      },
    });

    return mapStaffScheduleFromPrisma(schedule);
  }

  /** Update a staff schedule */
  static async updateStaffSchedule(
    scheduleId: string,
    data: {
      dayOfWeek?: number;
      startTime?: string;
      endTime?: string;
      effectiveFrom?: string;
      effectiveUntil?: string | null;
      isActive?: boolean;
    },
    requestingUserId: string
  ): Promise<StaffScheduleInfo> {
    if (requestingUserId === '') {
      throw new ForbiddenError('Updating staff schedules requires an administrator or manager account');
    }

    const requester = await db.orm.public.Account.where({ id: requestingUserId }).first();
    if (!requester || (requester.role !== 'ADMIN' && requester.role !== 'MANAGER')) {
      throw new ForbiddenError('Updating staff schedules requires an administrator or manager account');
    }

    const schedule = await db.orm.public.StaffSchedule.where({ id: scheduleId }).first();
    if (!schedule) {
      throw new NotFoundError('Staff schedule not found');
    }

    // Determine the effective values (use existing if not provided)
    const dayOfWeek = data.dayOfWeek ?? postgresWeekdayToIso(schedule.dayOfWeek);
    const startTime = data.startTime ?? fromPrismaTime(schedule.startTime);
    const endTime = data.endTime ?? fromPrismaTime(schedule.endTime);
    const effectiveFromDate = data.effectiveFrom
      ? dateTimeInputToDateOnly(data.effectiveFrom)
      : fromPrismaDate(schedule.effectiveFrom);
    const effectiveUntilDate = data.effectiveUntil !== undefined
      ? data.effectiveUntil === null ? null : dateTimeInputToDateOnly(data.effectiveUntil)
      : schedule.effectiveUntil === null ? null : fromPrismaDate(schedule.effectiveUntil);
    const isActive = data.isActive ?? schedule.isActive;

    // Validate
    validateDayOfWeek(dayOfWeek);
    validateTimeFormat(startTime);
    validateTimeFormat(endTime);

    if (startTime >= endTime) {
      throw new BadRequestError('startTime must be before endTime');
    }

    if (data.effectiveFrom !== undefined && parseDatetime(data.effectiveFrom) <= new Date()) {
      throw new BadRequestError('effectiveFrom must be in the future');
    }

    if (data.effectiveUntil && data.effectiveFrom &&
      parseDatetime(data.effectiveUntil) <= parseDatetime(data.effectiveFrom)) {
      throw new BadRequestError('effectiveUntil must be after effectiveFrom');
    }
    if (effectiveUntilDate && normalizeDateOnly(effectiveUntilDate) < normalizeDateOnly(effectiveFromDate)) {
      throw new BadRequestError('effectiveUntil must be on or after effectiveFrom');
    }

    // Check DAY_OFF status for active schedules
    if (isActive) {
      const staff = await db.orm.public.Staff.where({ id: schedule.staffId }).first();
      if (staff && staff.workStatus === 'DAY_OFF') {
        throw new BadRequestError('Cannot activate a schedule for a staff member who is currently on DAY_OFF.');
      }
    }

    // Check for conflicts (excluding current schedule)
    await this.checkScheduleConflict(
      schedule.staffId,
      dayOfWeek,
      startTime,
      endTime,
      effectiveFromDate,
      effectiveUntilDate,
      scheduleId
    );

    const updated = await db.orm.public.StaffSchedule.where({ id: scheduleId }).update({
      dayOfWeek: isoWeekdayToPostgres(dayOfWeek),
      startTime: toPlainTime(startTime),
      endTime: toPlainTime(endTime),
      effectiveFrom: toPlainDate(effectiveFromDate),
      effectiveUntil: effectiveUntilDate ? toPlainDate(effectiveUntilDate) : null,
      isActive,
    });

    if (!updated) {
      throw new NotFoundError('Staff schedule not found');
    }

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'UPDATE_STAFF_SCHEDULE',
      entityType: 'StaffSchedule',
      entityId: scheduleId,
      oldData: {
        staffId: schedule.staffId,
        dayOfWeek: postgresWeekdayToIso(schedule.dayOfWeek),
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        effectiveFrom: schedule.effectiveFrom,
        effectiveUntil: schedule.effectiveUntil,
        isActive: schedule.isActive,
      },
      newData: {
        staffId: schedule.staffId,
        dayOfWeek,
        startTime,
        endTime,
        effectiveFrom: effectiveFromDate,
        effectiveUntil: effectiveUntilDate,
        isActive,
      },
    });

    return mapStaffScheduleFromPrisma(updated);
  }

  /** Delete a staff schedule */
  static async deleteStaffSchedule(
    scheduleId: string,
    requestingUserId: string
  ): Promise<void> {
    if (requestingUserId === '') {
      throw new ForbiddenError('Deleting staff schedules requires an administrator or manager account');
    }

    const requester = await db.orm.public.Account.where({ id: requestingUserId }).first();
    if (!requester || (requester.role !== 'ADMIN' && requester.role !== 'MANAGER')) {
      throw new ForbiddenError('Deleting staff schedules requires an administrator or manager account');
    }

    const schedule = await db.orm.public.StaffSchedule.where({ id: scheduleId }).first();
    if (!schedule) {
      throw new NotFoundError('Staff schedule not found');
    }

    await db.orm.public.StaffSchedule.where({ id: scheduleId }).delete();

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'DELETE_STAFF_SCHEDULE',
      entityType: 'StaffSchedule',
      entityId: scheduleId,
      oldData: {
        staffId: schedule.staffId,
        dayOfWeek: schedule.dayOfWeek,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
      },
    });
  }

  // ============================================================
  // Schedule Requests
  // ============================================================

  /** Get all schedule requests */
  static async getAllScheduleRequests(requestingRole: string): Promise<ScheduleRequestInfo[]> {
    if (requestingRole !== 'ADMIN' && requestingRole !== 'MANAGER') {
      throw new ForbiddenError('Viewing schedule requests requires an administrator or manager account');
    }

    const requests = await db.orm.public.ScheduleRequest
      .orderBy((r) => r.createdAt.desc())
      .all();

    const requesters = await this.resolveRequesters(requests.map((r) => r.staffId));
    return requests.map((r) => this.mapPrismaScheduleRequest(r, requesters.get(r.staffId) ?? null));
  }

  /** Get schedule request by ID */
  static async getScheduleRequestById(
    requestId: string,
    requestingUserId: string,
    requestingRole: string
  ): Promise<ScheduleRequestInfo> {
    const request = await db.orm.public.ScheduleRequest.where({ id: requestId }).first();
    if (!request) {
      throw new NotFoundError('Schedule request not found');
    }

    // Validate access
    if (requestingRole === 'STAFF') {
      const ownStaff = await db.orm.public.Staff.where({ accountId: requestingUserId }).first();
      if (!ownStaff || request.staffId !== ownStaff.id) {
        throw new ForbiddenError('You can only view your own schedule requests');
      }
    }

    const requesters = await this.resolveRequesters([request.staffId]);
    return this.mapPrismaScheduleRequest(request, requesters.get(request.staffId) ?? null);
  }

  /** Get own schedule requests (for STAFF) */
  static async getMyScheduleRequests(userId: string): Promise<ScheduleRequestInfo[]> {
    const staff = await db.orm.public.Staff.where({ accountId: userId }).first();
    if (!staff) throw new NotFoundError('No staff profile found for this account');

    const requests = await db.orm.public.ScheduleRequest
      .where({ staffId: staff.id })
      .orderBy((r) => r.createdAt.desc())
      .all();

    const requesters = await this.resolveRequesters(requests.map((r) => r.staffId));
    return requests.map((r) => this.mapPrismaScheduleRequest(r, requesters.get(r.staffId) ?? null));
  }

  /** Create a schedule request (STAFF only) */
  static async createScheduleRequest(
    data: {
      requestedDate: string;
      requestedStartTime?: string;
      requestedEndTime?: string;
      requestType: string;
      reason?: string;
    },
    requestingUserId: string
  ): Promise<ScheduleRequestInfo> {
    // Verify the user is a staff member
    const staff = await db.orm.public.Staff.where({ accountId: requestingUserId }).first();
    if (!staff) {
      throw new NotFoundError('No staff profile found for this account');
    }

    // Validate input
    const requestedDateInstant = parseDatetime(data.requestedDate);
    if (requestedDateInstant <= new Date()) {
      throw new BadRequestError('requestedDate must be in the future');
    }
    const requestedDate = dateTimeInputToDateOnly(data.requestedDate);

    const requestedStartTime = data.requestedStartTime;
    const requestedEndTime = data.requestedEndTime;
    if (data.requestedStartTime) {
      validateTimeFormat(requestedStartTime!);
    }
    if (data.requestedEndTime) {
      validateTimeFormat(requestedEndTime!);
    }

    if (requestedStartTime && requestedEndTime && requestedStartTime >= requestedEndTime) {
      throw new BadRequestError('requestedStartTime must be before requestedEndTime');
    }

    const request = await db.orm.public.ScheduleRequest.create({
      staffId: staff.id,
      requestedDate: toPlainDate(requestedDate),
      requestedStartTime: requestedStartTime ? toPlainTime(requestedStartTime) : null,
      requestedEndTime: requestedEndTime ? toPlainTime(requestedEndTime) : null,
      requestType: pgVarchar<50>(data.requestType),
      reason: data.reason ?? null,
      status: 'PENDING',
    });

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'CREATE_SCHEDULE_REQUEST',
      entityType: 'ScheduleRequest',
      entityId: request.id,
      newData: {
        staffId: request.staffId,
        requestedDate: request.requestedDate,
        requestType: request.requestType,
        status: request.status,
      },
    });

    const requesters = await this.resolveRequesters([request.staffId]);
    return this.mapPrismaScheduleRequest(request, requesters.get(request.staffId) ?? null);
  }

  /** Approve a schedule request */
  static async approveScheduleRequest(
    requestId: string,
    requestingUserId: string
  ): Promise<ScheduleRequestInfo> {
    if (requestingUserId === '') {
      throw new ForbiddenError('Approving schedule requests requires an administrator or manager account');
    }

    const requester = await db.orm.public.Account.where({ id: requestingUserId }).first();
    if (!requester || (requester.role !== 'ADMIN' && requester.role !== 'MANAGER')) {
      throw new ForbiddenError('Approving schedule requests requires an administrator or manager account');
    }

    const request = await db.orm.public.ScheduleRequest.where({ id: requestId }).first();
    if (!request) {
      throw new NotFoundError('Schedule request not found');
    }

    // Only PENDING requests can be approved
    if (request.status !== 'PENDING') {
      throw new ConflictError('Only PENDING requests can be approved');
    }

    // Cannot approve own request
    const requestOwner = await db.orm.public.Staff.where({ accountId: requestingUserId }).first();
    if (requestOwner?.id === request.staffId) {
      throw new ForbiddenError('You cannot approve your own schedule request');
    }

    const now = new Date();
    const updated = await db.orm.public.ScheduleRequest.where({ id: requestId }).update({
      status: 'APPROVED',
      reviewedBy: requestingUserId,
      reviewedAt: toTemporalInstant(now),
    });

    if (!updated) {
      throw new NotFoundError('Schedule request not found');
    }

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'APPROVE_SCHEDULE_REQUEST',
      entityType: 'ScheduleRequest',
      entityId: requestId,
      oldData: { status: request.status },
      newData: { status: 'APPROVED', reviewedBy: requestingUserId, reviewedAt: now },
    });

    const requesters = await this.resolveRequesters([updated.staffId]);
    return this.mapPrismaScheduleRequest(updated, requesters.get(updated.staffId) ?? null);
  }

  /** Reject a schedule request */
  static async rejectScheduleRequest(
    requestId: string,
    requestingUserId: string
  ): Promise<ScheduleRequestInfo> {
    if (requestingUserId === '') {
      throw new ForbiddenError('Rejecting schedule requests requires an administrator or manager account');
    }

    const requester = await db.orm.public.Account.where({ id: requestingUserId }).first();
    if (!requester || (requester.role !== 'ADMIN' && requester.role !== 'MANAGER')) {
      throw new ForbiddenError('Rejecting schedule requests requires an administrator or manager account');
    }

    const request = await db.orm.public.ScheduleRequest.where({ id: requestId }).first();
    if (!request) {
      throw new NotFoundError('Schedule request not found');
    }

    // Only PENDING requests can be rejected
    if (request.status !== 'PENDING') {
      throw new ConflictError('Only PENDING requests can be rejected');
    }

    // Cannot reject own request
    const requestOwner = await db.orm.public.Staff.where({ accountId: requestingUserId }).first();
    if (requestOwner?.id === request.staffId) {
      throw new ForbiddenError('You cannot reject your own schedule request');
    }

    const now = new Date();
    const updated = await db.orm.public.ScheduleRequest.where({ id: requestId }).update({
      status: 'REJECTED',
      reviewedBy: requestingUserId,
      reviewedAt: toTemporalInstant(now),
    });

    if (!updated) {
      throw new NotFoundError('Schedule request not found');
    }

    await generateAuditLog({
      actorAccountId: requestingUserId,
      action: 'REJECT_SCHEDULE_REQUEST',
      entityType: 'ScheduleRequest',
      entityId: requestId,
      oldData: { status: request.status },
      newData: { status: 'REJECTED', reviewedBy: requestingUserId, reviewedAt: now },
    });

    const requesters = await this.resolveRequesters([updated.staffId]);
    return this.mapPrismaScheduleRequest(updated, requesters.get(updated.staffId) ?? null);
  }

  // ============================================================
  // Mapping helpers
  // ============================================================

  private static mapPrismaScheduleRequest(request: {
    id: string;
    staffId: string;
    requestedDate: Date | string | Temporal.PlainDate;
    requestedStartTime: Date | string | Temporal.PlainTime | null;
    requestedEndTime: Date | string | Temporal.PlainTime | null;
    requestType: string;
    reason: string | null;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedBy: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
  }, requester?: RequesterIdentity | null): ScheduleRequestInfo {
    return this.mapScheduleRequest({
      ...request,
      requestedDate: fromPrismaDate(request.requestedDate),
      requestedStartTime: request.requestedStartTime === null ? null : fromPrismaTime(request.requestedStartTime),
      requestedEndTime: request.requestedEndTime === null ? null : fromPrismaTime(request.requestedEndTime),
    }, requester);
  }

  private static mapScheduleRequest(request: {
    id: string;
    staffId: string;
    requestedDate: Date;
    requestedStartTime: string | null;
    requestedEndTime: string | null;
    requestType: string;
    reason: string | null;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedBy: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
  }, requester?: RequesterIdentity | null): ScheduleRequestInfo {
    return {
      id: request.id,
      staffId: request.staffId,
      requesterName: requester?.name ?? null,
      requesterEmail: requester?.email ?? null,
      requestedDate: request.requestedDate,
      requestedStartTime: request.requestedStartTime,
      requestedEndTime: request.requestedEndTime,
      requestType: request.requestType,
      reason: request.reason,
      status: request.status,
      reviewedBy: request.reviewedBy,
      reviewedAt: request.reviewedAt,
      createdAt: request.createdAt,
    };
  }
}
