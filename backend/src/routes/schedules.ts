import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validator.js';
import { publicCacheMiddleware } from '../utils/http.js';
import {
  getBusinessHoursController,
  replaceBusinessHoursController,
  getAllStaffSchedulesController,
  getStaffSchedulesByIdController,
  getMySchedulesController,
  createStaffScheduleController,
  updateStaffScheduleController,
  deleteStaffScheduleController,
  getAllScheduleRequestsController,
  getScheduleRequestByIdController,
  getMyScheduleRequestsController,
  createScheduleRequestController,
  approveScheduleRequestController,
  rejectScheduleRequestController,
} from '../modules/schedules/schedules.controller.js';
import {
  businessHoursWeekSchema,
  createStaffScheduleSchema,
  updateStaffScheduleSchema,
  createScheduleRequestSchema,
} from '../modules/schedules/schedules.schemas.js';

export const schedulesRouter = Router();

// All routes require authentication
// Public: the customer-facing slot picker reads the shop hours (display data).
// Public opening hours: safe to cache and revalidate.
schedulesRouter.get('/business-hours', publicCacheMiddleware, getBusinessHoursController);

schedulesRouter.use(authenticate);

// ============================================================
// Business Hours
// ============================================================

schedulesRouter.patch('/business-hours', requireRole('ADMIN', 'MANAGER'), validateRequest(businessHoursWeekSchema), replaceBusinessHoursController);

// ============================================================
// Staff Schedules
// ============================================================

schedulesRouter.get('/staff', requireRole('ADMIN', 'MANAGER'), getAllStaffSchedulesController);
schedulesRouter.get('/staff/me', getMySchedulesController);
schedulesRouter.get('/staff/:id', requireRole('ADMIN', 'MANAGER'), getStaffSchedulesByIdController);
schedulesRouter.post('/staff', requireRole('ADMIN', 'MANAGER'), validateRequest(createStaffScheduleSchema), createStaffScheduleController);
schedulesRouter.patch('/staff/:id', requireRole('ADMIN', 'MANAGER'), validateRequest(updateStaffScheduleSchema), updateStaffScheduleController);
schedulesRouter.delete('/staff/:id', requireRole('ADMIN', 'MANAGER'), deleteStaffScheduleController);

// ============================================================
// Schedule Requests
// ============================================================

schedulesRouter.get('/requests', requireRole('ADMIN', 'MANAGER'), getAllScheduleRequestsController);
schedulesRouter.get('/requests/me', getMyScheduleRequestsController);
schedulesRouter.get('/requests/:id', requireRole('ADMIN', 'MANAGER', 'STAFF'), getScheduleRequestByIdController);
schedulesRouter.post('/requests', validateRequest(createScheduleRequestSchema), createScheduleRequestController);
schedulesRouter.patch('/requests/:id/approve', requireRole('ADMIN', 'MANAGER'), approveScheduleRequestController);
schedulesRouter.patch('/requests/:id/reject', requireRole('ADMIN', 'MANAGER'), rejectScheduleRequestController);
