import { Router } from 'express';

import { UserController } from '../controllers/userController';
import {
  authMiddleware,
  checkPermissions,
} from '../middleware/authMiddleware';
import type { UserRepository } from '../repositories/userRepository';
import type AuthService from '../services/authService';
import UserService from '../services/userService';

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User management and authentication
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     UserRegistration:
 *       type: object
 *       required:
 *         - email
 *         - password
 *         - name
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *         password:
 *           type: string
 *           format: password
 *         name:
 *           type: string
 *     UserResponse:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         email:
 *           type: string
 *         name:
 *           type: string
 *         isAdmin:
 *           type: boolean
 *         roles:
 *           type: array
 *           items:
 *             type: string
 */

/**
 * @swagger
 * /api/users/register:
 *   post:
 *     tags: [Users]
 *     summary: Register a new user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserRegistration'
 *     responses:
 *       201:
 *         description: User successfully registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserResponse'
 *       400:
 *         description: Invalid input
 *
 * /api/users/login:
 *   post:
 *     tags: [Users]
 *     summary: Login user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                 user:
 *                   $ref: '#/components/schemas/UserResponse'
 *
 * /api/users/me:
 *   get:
 *     tags: [Users]
 *     summary: Get current user profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserResponse'
 *   put:
 *     tags: [Users]
 *     summary: Update current user profile
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserRegistration'
 *     responses:
 *       200:
 *         description: User updated successfully
 *   delete:
 *     tags: [Users]
 *     summary: Delete current user
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204:
 *         description: User deleted successfully
 *
 * /api/users:
 *   get:
 *     tags: [Users]
 *     summary: Get all users (Admin only)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of users
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/UserResponse'
 */

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     tags: [Users]
 *     summary: Get user by ID (Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserResponse'
 *   put:
 *     tags: [Users]
 *     summary: Update user by ID (Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UserRegistration'
 *     responses:
 *       200:
 *         description: User updated successfully
 *   delete:
 *     tags: [Users]
 *     summary: Delete user by ID (Admin only)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: User deleted successfully
 */

export class UserRoutes {
  private router: Router;
  private userController: UserController;
  private authService: AuthService;

  constructor(userRepository: UserRepository, authService: AuthService) {
    this.router = Router();
    this.authService = authService;

    // ✅ Correctly initialize UserService with the repository
    const userService = new UserService(userRepository, authService);
    this.userController = new UserController(userService, authService);

    this.initializeRoutes();
  }

  private initializeRoutes(): void {
    this.router.post('/register', this.userController.registerUser.bind(this.userController));
    this.router.post('/login', this.userController.loginUser.bind(this.userController));

    this.router.use(authMiddleware(this.authService));

    this.router.post('/logout',
      this.userController.logoutUser.bind(this.userController),
    );

    this.router.get('/me',
      this.userController.getUserById.bind(this.userController),
    );
    this.router.put('/me',
      this.userController.updateUser.bind(this.userController),
    );
    this.router.delete('/me',
      this.userController.deleteUser.bind(this.userController),
    );

    this.router.get('/',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.getUsers.bind(this.userController),
    );
    this.router.get('/:id',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.getUserById.bind(this.userController),
    );
    this.router.put('/:id',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.updateUser.bind(this.userController),
    );
    this.router.delete('/:id',
      checkPermissions({ requiredRoles: ['ADMIN'] }),
      this.userController.deleteUser.bind(this.userController),
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
