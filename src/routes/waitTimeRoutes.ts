// import { Router } from 'express';

// import { WaitTimeController } from "../controllers/waitTimeController";
// import type AuthService from "../services/authService";
// import type { WaitTimeService } from "../services/waitTimeService";



// export class WaitTimeRoutes {
//   private router: Router;
//   private waitTimeController: WaitTimeController;

//   constructor(waitTimeService: WaitTimeService, authService: AuthService) {
//   this.router = Router();

//   // CHANGE: WaitTimeController now takes QueueService (not WaitTimeService)
//   const queueService = (waitTimeService as any).queueService;
//   this.waitTimeController = new WaitTimeController(queueService);

//   this.initializeRoutes(authService);
// }

//   private initializeRoutes(authService: AuthService): void {
//     this.router.use(authMiddleware(authService));

//     this.router.get('/:clinicId', this.waitTimeController.getSnapshot.bind(this.waitTimeController));
//     this.router.put('/:clinicId', this.waitTimeController.updateSnapshot.bind(this.waitTimeController));
//   }

//   public getRouter(): Router {
//     return this.router;
//   }
// }


//Version #2:

// src/routes/waitTimeRoutes.ts

import { Router } from "express";

import { WaitTimeController } from "../controllers/waitTimeController";
import { authMiddleware } from "../middleware/authMiddleware";  // ✅ FIXED
import type AuthService from "../services/authService";
import type { WaitTimeService } from "../services/waitTimeService";

export class WaitTimeRoutes {
  private router: Router;
  private waitTimeController: WaitTimeController;

  constructor(waitTimeService: WaitTimeService, authService: AuthService) {
    this.router = Router();

    // WaitTimeService contains queueService reference
    const queueService = (waitTimeService as any).queueService;

    this.waitTimeController = new WaitTimeController(queueService);

    this.initializeRoutes(authService);
  }

  private initializeRoutes(authService: AuthService): void {
    // 🔒 protect routes
    this.router.use(authMiddleware(authService));

    this.router.get(
      "/:clinicId",
      this.waitTimeController.getSnapshot.bind(this.waitTimeController)
    );

    this.router.put(
      "/:clinicId",
      this.waitTimeController.updateSnapshot.bind(this.waitTimeController)
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
