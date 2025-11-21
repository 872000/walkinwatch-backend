// import { Router } from 'express';


// import { WalkInController } from '../controllers/walkInController';
// import { authMiddleware } from '../middleware/authMiddleware';
// import type { WalkInService } from '../services/walkInService';

// import type AuthService from '@/services/authService';

// export class WalkInRoutes {
//   private router: Router;
//   private walkInController: WalkInController;

//   constructor(walkInService: WalkInService, authService: AuthService) {
//     this.router = Router();
//     this.walkInController = new WalkInController(walkInService);
//     this.initializeRoutes(authService);
//   }

//   private initializeRoutes(authService: AuthService): void {
//     this.router.use(authMiddleware(authService));

//     this.router.get('/', this.walkInController.list.bind(this.walkInController));
//     this.router.post('/', this.walkInController.create.bind(this.walkInController));
//     this.router.patch('/:id', this.walkInController.update.bind(this.walkInController));
//     this.router.delete('/:id', this.walkInController.remove.bind(this.walkInController));
//     this.router.post('/next', this.walkInController.callNext.bind(this.walkInController));
//   }

//   public getRouter(): Router {
//     return this.router;
//   }
// }


import { Router } from 'express';
import { WalkInController } from '../controllers/walkInController';
import { authMiddleware } from '../middleware/authMiddleware';
import type { WalkInService } from '../services/walkInService';
import type AuthService from '@/services/authService';

export class WalkInRoutes {
  private router: Router;
  private walkInController: WalkInController;

  constructor(walkInService: WalkInService, authService: AuthService) {
    this.router = Router();
    this.walkInController = new WalkInController(walkInService);
    this.initializeRoutes(authService);
  }

  private initializeRoutes(authService: AuthService): void {
    // ✅ Auth must come first
    this.router.use(authMiddleware(authService));

    // ✅ Standardized REST API paths
    this.router.get('/', this.walkInController.list.bind(this.walkInController));
    this.router.post('/', this.walkInController.create.bind(this.walkInController));
    this.router.patch('/:id', this.walkInController.update.bind(this.walkInController));
    this.router.delete('/:id', this.walkInController.remove.bind(this.walkInController));
    this.router.post('/next', this.walkInController.callNext.bind(this.walkInController));
  }

  public getRouter(): Router {
    return this.router;
  }
}
