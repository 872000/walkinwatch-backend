import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import { UserDTO } from '@walkinwatch/common/types';

import { UserRepository } from '../repositories/userRepository';

class AuthService {
  private readonly SALT_ROUNDS = 10;
  private readonly SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds

  public constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string
  ) {}

  public async createUser(email: string, password: string): Promise<UserDTO> {
    const existingUser: UserDTO | null = await this.userRepository.findByEmail(email);
    if (existingUser) {
      throw new Error('Username already exists');
    }

    const passwordHash = await bcrypt.hash(password, this.SALT_ROUNDS);
    const newUser: UserDTO = {
      id: '',
      name: '',
      email,
    };

    await this.userRepository.create(newUser);
    return newUser;
  }

  public async authenticateUser(email: string, password: string): Promise<string | null> {
    const userData: UserDTO | null = await this.userRepository.findByEmail(email);

    if (!userData || !userData.passwordHash || !(await bcrypt.compare(password, userData.passwordHash))) {
      return null;
    }

    const updatedUser = await this.updateUserSession(userData.id, userData);
    return this.generateToken(updatedUser);
  }

//   public async authenticateWithChrome(code: string): Promise<ServerResponse<UserData | null>> {
//     const result = await this.chromeIdentityService.getUserDataInternal(code);
//     if (!result.success || !result.data) {
//       return {
//         success: false,
//         message: 'Failed to authenticate with Chrome',
//         data: null,
//       };
//     }

//     const chromeUser = result.data;
//     let userDataInternal: UserDataInternal | null = await this.userRepository.findByEmail(chromeUser.email);

//     if (!userDataInternal) {
//       userDataInternal = {
//         _id: '',
//         token: '',
//         username: chromeUser.username,
//         email: chromeUser.email,
//         emailVerified: true,
//         passwordHash: undefined,
//         chromeId: chromeUser.chromeId,
//         photoURL: chromeUser.photoURL,
//         exchangeData: undefined,
//         tradingViewData: undefined,
//         createdAt: new Date(),
//         lastLogin: new Date(),
//         expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//       };
//       userDataInternal = await this.userRepository.create(userDataInternal);
//     } else if (!userDataInternal.chromeId) {
//       userDataInternal.chromeId = chromeUser.chromeId;
//       userDataInternal = await this.userRepository.update(userDataInternal._id, { chromeId: chromeUser.chromeId });
//     }

//     userDataInternal = await this.updateUserToken(userDataInternal._id, userDataInternal);
//     userDataInternal = await this.updateUserSession(userDataInternal._id, userDataInternal);
    
//     const userData: UserData = UserMapper.mapToUserData(userDataInternal);

//     return {
//       success: true,
//       data: userData,
//       message: 'User authenticated successfully',
//     };
//   }

  public async authenticateWithToken(token: string): Promise<UserDTO | null> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
      const user = await this.userRepository.findByEmail(decoded.email);

      if (!user) {
        return null;
      }

      const updatedUser = await this.updateUserSession(user.id, user);
      return updatedUser;
    } catch (err) {
      return null;
    }
  }

  private generateToken(user: UserDTO): string {
    const payload = {
      email: user.email,
    };
    return jwt.sign(payload, this.jwtSecret, { expiresIn: this.jwtExpiresIn });
  }

  public validateToken(token: string): boolean {
    try {
      jwt.verify(token, this.jwtSecret);
      return true;
    } catch (err) {
      return false;
    }
  }

  private async updateUserToken(userId: string, user: UserDTO): Promise<UserDTO> {
    const updatedUser: Partial<UserDTO> = {
      token: this.generateToken(user),
    };

    const updatedUserData = await this.userRepository.update(userId, updatedUser);
    if (!updatedUserData) {
      throw new Error('Failed to update user token');
    }
    return updatedUserData;
  }

  private async updateUserSession(userId: string, user: UserDTO): Promise<UserDTO> {
    const updatedUser: Partial<UserDTO> = {
      lastLogin: new Date(),
      expiresAt: new Date(Date.now() + this.SESSION_DURATION),
    };

    const updatedUserData = await this.userRepository.update(userId, updatedUser);
    if (!updatedUserData) {
      throw new Error('Failed to update user session');
    }
    return updatedUserData;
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

  // public async deleteExpiredUsers(): Promise<void> {
  //   await this.userRepository.deleteExpired();
  // }
}

export default AuthService;