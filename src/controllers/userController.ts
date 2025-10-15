import type {
  Request,
  Response,
} from 'express';

import {
  getSessionCookieClearOptions,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '../config/authConfig';
import type { UserService } from '../services/userService';

import { BaseController } from './baseController';

export class UserController extends BaseController {
  constructor(private userService: UserService) {
    super();
  }

  public async getUsers(req: Request, res: Response): Promise<Response> {
    try {
      const users = await this.userService.getAllUsers();
      return this.sendSuccess(res, users);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async getUserById(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const userId = req.path === '/me' ? req.user.id : req.params.id;
      const user = await this.userService.getUserById(userId, req.user);
      
      if (!user) {
        return this.sendNotFound(res, 'User not found');
      }

      return this.sendSuccess(res, user);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async registerUser(req: Request, res: Response): Promise<Response> {
    try {
      const registrationDto = req.body;
      const newUser = await this.userService.registerUser(registrationDto);
      
      if (!newUser) {
        return this.sendBadRequest(res, 'Failed to register user');
      }

      return this.sendSuccess(res, {
        token: newUser.token,
        user: {
          id: newUser.user.id,
          name: newUser.user.name,
          email: newUser.user.email,
          roles: newUser.user.roles ?? [],
          isAdmin: newUser.user.isAdmin ?? false,
        },
      }, 201);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async updateUser(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const userId = req.path === '/me' ? req.user.id : req.params.id;
      const updateData = req.body;
      
      const updatedUser = await this.userService.updateUser(userId, updateData, req.user);
      
      if (!updatedUser) {
        return this.sendNotFound(res, 'User not found');
      }

      return this.sendSuccess(res, updatedUser);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async deleteUser(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const userId = req.path === '/me' ? req.user.id : req.params.id;
      
      const deleted = await this.userService.deleteUser(userId, req.user);
      
      if (!deleted) {
        return this.sendNotFound(res, 'User not found');
      }

      return this.sendSuccess(res, { message: 'User successfully deleted' });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async loginUser(req: Request, res: Response): Promise<Response> {
    try {
      const { email, password } = req.body;
      
      if (!email || !password) {
        return this.sendBadRequest(res, 'Email and password are required');
      }

      const loginResult = await this.userService.loginUser(email, password);
      
      if (!loginResult) {
        return this.sendUnauthorized(res, 'Invalid email or password');
      }

      res.cookie(SESSION_COOKIE_NAME, loginResult.token, getSessionCookieOptions());

      return this.sendSuccess(res, {
        token: loginResult.token,
        user: {
          id: loginResult.user.id,
          name: loginResult.user.name,
          email: loginResult.user.email,
          roles: loginResult.user.roles ?? [],
          isAdmin: loginResult.user.isAdmin ?? false,
        },
      });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async logoutUser(req: Request, res: Response): Promise<Response> {
    try {
      const currentUser = req.user;

      res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieClearOptions());

      if (currentUser) {
        await this.userService.logoutUser(currentUser.id);
      }

      return this.sendSuccess(res, { success: true });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
}
