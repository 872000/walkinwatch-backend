// import { Router } from "express";
// import { QueueController } from "../controllers/queueController";

// const router = Router();
// const controller = new QueueController();

// // router.get("/:clinicId/merged", controller.getMergedQueue);

// // src/routes/queueRoutes.ts
// router.get("/clinics/:clinicId/queue-with-eta", getClinicQueueWithEta);


// export default router;


//Version #2:

import { Router } from "express";
import { QueueController } from "../controllers/queueController";
import { getClinicQueueWithEta } from "../controllers/queueController";

const router = Router();
const controller = new QueueController();

// Legacy merged queue without ETA if you still want it
router.get("/:clinicId/merged", controller.getMergedQueue);

// Step 6 — merged queue with ETA
router.get("/clinics/:clinicId/queue-with-eta", getClinicQueueWithEta);

export default router;
