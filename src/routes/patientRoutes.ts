import { Router } from 'express';
import type { Db } from 'mongodb';

import { PatientTrackingController } from '../controllers/patientTrackingController';
import { AppointmentRepository } from '../repositories/appointmentRepository';
import { WalkInRepository } from '../repositories/walkInRepository';
import { QueueService } from '../services/queueService';

/**
 * /api/patient routes.
 * Mounted in app.ts as: this.expressApp.use("/api/patient", patientRoutes(this.db));
 */
export default function patientRoutes(db: Db) {
  const router = Router();

  const walkins = new WalkInRepository(db);
  const appts = new AppointmentRepository(db);

  const queue = new QueueService(walkins, appts);
  const controller = new PatientTrackingController(queue, walkins);

  // GET /api/patient/track/:publicId
  router.get('/track/:publicId', controller.getStatus.bind(controller));

  return router;
}
