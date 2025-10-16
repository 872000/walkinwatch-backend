import type { UserDTO } from '@walkinwatch/common/types';
import type {
  Request,
  Response,
} from 'express';
import Joi from 'joi';

import { BaseController } from './baseController';

import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '@/config/authConfig';
import { devtoolsConfig } from '@/config/env';
import { ValidationError } from '@/errors/validationError';
import type { UserRepository } from '@/repositories/userRepository';
import type AuthService from '@/services/authService';

const sessionPayloadSchema = Joi.object({
  email: Joi.string().email(),
  name: Joi.string().min(2),
  roles: Joi.array().items(Joi.string().trim().uppercase()).min(1),
  isAdmin: Joi.boolean(),
}).unknown(false);

export class DevtoolsController extends BaseController {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly authService: AuthService,
  ) {
    super();
  }

  public createSession = async (req: Request, res: Response): Promise<Response> => {
    try {
      if (!devtoolsConfig.enabled) {
        return this.sendNotFound(res, 'Devtools disabled');
      }

      const { error, value } = sessionPayloadSchema.validate(req.body ?? {});
      if (error) {
        throw new ValidationError(error.message);
      }

      const defaultUser = devtoolsConfig.defaultUser;
      const email = value.email ?? defaultUser.email;
      const name = value.name ?? defaultUser.name;
      const roles: string[] = (value.roles ?? defaultUser.roles)
        .map((role: string) => role.trim())
        .filter((role: string) => role.length > 0);
      const isAdmin = value.isAdmin ?? defaultUser.isAdmin;

      if (!email || !name) {
        throw new ValidationError('Email and name are required to mint a session');
      }

      let user = await this.userRepository.findByEmail(email);

      if (!user) {
        const passwordHash = await this.authService.createPasswordHash(defaultUser.password);
        user = await this.userRepository.create({
          email,
          name,
          roles,
          isAdmin,
          passwordHash,
          lastLogin: new Date(),
        });
      } else {
        const updates: Partial<UserDTO> = {};

        if (name && user.name !== name) {
          updates.name = name;
        }

        if (typeof isAdmin === 'boolean' && user.isAdmin !== isAdmin) {
          updates.isAdmin = isAdmin;
        }

        const normalizedExistingRoles = user.roles ?? [];
        const hasRoleChanges = roles.length > 0 &&
          (normalizedExistingRoles.length !== roles.length ||
            !roles.every(role => normalizedExistingRoles.includes(role)));

        if (hasRoleChanges) {
          updates.roles = roles;
        }

        if (Object.keys(updates).length > 0) {
          const updated = await this.userRepository.update(user.id, updates);
          if (updated) {
            user = updated;
          }
        }
      }

      const session = await this.authService.createSessionForUser(user);
      const responseUser = session.user;

      res.cookie(SESSION_COOKIE_NAME, session.token, getSessionCookieOptions());

      return this.sendSuccess(res, {
        token: session.token,
        user: {
          id: responseUser.id,
          email: responseUser.email,
          name: responseUser.name,
          roles: responseUser.roles ?? [],
          isAdmin: responseUser.isAdmin ?? false,
        },
      }, 201);
    } catch (err) {
      return this.sendError(res, err as Error);
    }
  };
}
