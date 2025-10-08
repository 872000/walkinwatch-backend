import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import { UserDTO } from '@walkinwatch/common/types';

import { UserRepository } from '../repositories/userRepository';

class AuthService {
  private readonly SALT_ROUNDS = 10;
  private readonly SESSION_DURATION = 30 * 24 * 60 * 60 * 1000;

  public constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string
  ) {}

  public async createPasswordHash(password: string): Promise<string> {
    return await bcrypt.hash(password, this.SALT_ROUNDS);
  }

  public async authenticateUser(email: string, password: string): Promise<{ token: string; user: UserDTO } | null> {
    const userDTO: UserDTO | null = await this.userRepository.findByEmail(email);

    if (!userDTO || !userDTO.passwordHash || !(await bcrypt.compare(password, userDTO.passwordHash))) {
      return null;
    }

    const userWithoutId: Omit<UserDTO, 'id'> = {
      email: userDTO.email,
      name: userDTO.name,
    };
    
    const token = this.generateToken(userWithoutId);
    let updatedUser: UserDTO;
    updatedUser = await this.updateUserToken(userDTO.id, token);
    updatedUser = await this.updateUserSession(userDTO.id, userDTO);

    return {
      token,
      user: updatedUser,
    };
  }

  public async authenticateWithToken(token: string): Promise<UserDTO | null> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
      const user = await this.userRepository.findByEmail(decoded.email);

      if (!user || user.token !== token) {
        return null;
      }

      if (user.expiresAt && user.expiresAt < new Date()) {
        await this.logoutUser(user.id);
        return null;
      }

      const updatedUser = await this.updateUserSession(user.id, user);
      return updatedUser;
    } catch (err) {
      return null;
    }
  }

  private generateToken(user: Omit<UserDTO, 'id'>): string {
    const payload = {
      email: user.email,
    };
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn as any,
    });
  }

  public validateToken(token: string): boolean {
    try {
      jwt.verify(token, this.jwtSecret);
      return true;
    } catch (err) {
      return false;
    }
  }

  private async updateUserToken(userId: string, token: string): Promise<UserDTO> {
    const updatedUser: Partial<UserDTO> = {
      token,
    };

    const updateduserDTO = await this.userRepository.update(userId, updatedUser);
    if (!updateduserDTO) {
      throw new Error('Failed to update user token');
    }
    return updateduserDTO;
  }

  private async updateUserSession(userId: string, user: UserDTO): Promise<UserDTO> {
    const updatedUser: Partial<UserDTO> = {
      lastLogin: new Date(),
      expiresAt: new Date(Date.now() + this.SESSION_DURATION),
    };

    const updateduserDTO = await this.userRepository.update(userId, updatedUser);
    if (!updateduserDTO) {
      throw new Error('Failed to update user session');
    }
    return updateduserDTO;
  }

  public async validateSession(token: string): Promise<boolean> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
      const user = await this.userRepository.findById(decoded.userId);

      if (!user || !user.expiresAt || user.expiresAt < new Date()) {
        return false;
      }

      return true;
    } catch (err) {
      return false;
    }
  }

  public async refreshSession(token: string): Promise<string | null> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
      const user = await this.userRepository.findById(decoded.userId);

      if (!user) {
        return null;
      }

      await this.userRepository.update(user.id, {
        expiresAt: new Date(Date.now() + this.SESSION_DURATION),
      });

      return this.generateToken(user);
    } catch (err) {
      return null;
    }
  }

  public async logoutUser(userId: string): Promise<void> {
    await this.userRepository.update(userId, {
      token: undefined,
      expiresAt: new Date(),
    });
  }

  public async createSessionForUser(user: UserDTO): Promise<{ token: string; user: UserDTO }> {
    if (!user.email || !user.name) {
      throw new Error('User must have email and name to create a session');
    }

    const token = this.generateToken({
      email: user.email,
      name: user.name,
    });

    let updatedUser = await this.updateUserToken(user.id, token);
    updatedUser = await this.updateUserSession(updatedUser.id, updatedUser);

    return {
      token,
      user: updatedUser,
    };
  }
}

export default AuthService;
