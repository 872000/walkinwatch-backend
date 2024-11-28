import { Router } from 'express';

import { UserController } from '../controllers/userController';
import {
  authMiddleware,
  checkPermissions,
} from '../middleware/authMiddleware';
import { UserRepository } from '../repositories/userRepository';
import AuthService from '../services/authService';
import { UserService } from '../services/userService';

export class UserRoutes {
  private router: Router;
  private userController: UserController;
  private authService: AuthService;

  constructor(userRepository: UserRepository, authService: AuthService) {
    this.router = Router();
    this.authService = authService;
    
    const userService = new UserService(userRepository, authService);
    this.userController = new UserController(userService);
    
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.post('/register', this.userController.registerUser.bind(this.userController));
    this.router.post('/login', this.userController.loginUser.bind(this.userController));

    this.router.use(authMiddleware(this.authService));

    this.router.get('/me',
      this.userController.getUserById.bind(this.userController)
    );
    this.router.put('/me',
      this.userController.updateUser.bind(this.userController)
    );
    this.router.delete('/me',
      this.userController.deleteUser.bind(this.userController)
    );

    this.router.get('/',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.getUsers.bind(this.userController)
    );
    this.router.get('/:id',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.getUserById.bind(this.userController)
    );
    this.router.put('/:id',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.updateUser.bind(this.userController)
    );
    this.router.delete('/:id',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.deleteUser.bind(this.userController)
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
