import { Router } from 'express';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth.js';
import { validateQuery, validateRequest } from '../middleware/validator.js';
import {
  appointmentAvailabilityQuerySchema,
  calendarAvailabilityQuerySchema,
  appointmentListQuerySchema,
  createAppointmentSchema,
  updateAppointmentStatusSchema,
} from '../modules/appointments/appointments.schemas.js';
import {
  createAppointmentController,
  getAppointmentAvailabilityController,
  getCalendarAvailabilityController,
  getAppointmentController,
  listCompletedMyAppointmentsController,
  listAppointmentsController,
  listMyAppointmentsController,
  listMyAppointmentsWithReviewController,
  listStaffAppointmentsController,
  updateAppointmentStatusController,
} from '../modules/appointments/appointments.controller.js';

export const appointmentsRouter = Router();

// Slot lookup is public (optional auth only) per the API contract.
appointmentsRouter.get('/availability', optionalAuthenticate, validateQuery(appointmentAvailabilityQuerySchema), getAppointmentAvailabilityController);

appointmentsRouter.use(authenticate);

appointmentsRouter.get('/availability/calendar', requireRole('CUSTOMER'), validateQuery(calendarAvailabilityQuerySchema), getCalendarAvailabilityController);
appointmentsRouter.get('/', requireRole('ADMIN', 'MANAGER'), validateQuery(appointmentListQuerySchema), listAppointmentsController);
appointmentsRouter.get('/me/completed', requireRole('CUSTOMER'), validateQuery(appointmentListQuerySchema), listCompletedMyAppointmentsController);
appointmentsRouter.get('/me', requireRole('CUSTOMER', 'ADMIN', 'MANAGER'), validateQuery(appointmentListQuerySchema), listMyAppointmentsController);
appointmentsRouter.get('/mine', requireRole('CUSTOMER', 'ADMIN', 'MANAGER'), validateQuery(appointmentListQuerySchema), listMyAppointmentsWithReviewController);
appointmentsRouter.get('/staff/me', requireRole('STAFF'), validateQuery(appointmentListQuerySchema), listStaffAppointmentsController);
appointmentsRouter.post('/', requireRole('CUSTOMER'), validateRequest(createAppointmentSchema), createAppointmentController);
appointmentsRouter.patch('/:id/status', validateRequest(updateAppointmentStatusSchema), updateAppointmentStatusController);
appointmentsRouter.get('/:id', getAppointmentController);