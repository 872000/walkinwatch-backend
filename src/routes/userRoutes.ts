import { Router } from 'express';
import { Db } from 'mongodb';

import { UserController } from '../controllers/userController';
import { UserRepository } from '../repositories/userRepository';
import { UserService } from '../services/userService';

export class UserRoutes {
  private router: Router;
  private userController: UserController;

  constructor(db: Db) {
    this.router = Router();
    
    const userRepository = new UserRepository(db);
    const userService = new UserService(userRepository);
    this.userController = new UserController(userService);
    
    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.get('/', this.userController.getUsers.bind(this.userController));
    this.router.get('/:id', this.userController.getUserById.bind(this.userController));
    this.router.post('/', this.userController.createUser.bind(this.userController));
    this.router.put('/:id', this.userController.updateUser.bind(this.userController));
    this.router.delete('/:id', this.userController.deleteUser.bind(this.userController));
  }

  public getRouter(): Router {
    return this.router;
  }
}
