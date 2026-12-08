import bcrypt from 'bcryptjs';
import type { SignOptions } from 'jsonwebtoken';
import jwt from 'jsonwebtoken';
import type { Db, Collection } from 'mongodb';
import { ObjectId } from 'mongodb';

import { envConfig } from '../config/env';
import { logInfo, logWarn } from '../utils/logger';

export interface UserDocument {
  _id: ObjectId | string;
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  isAdmin?: boolean;
  roles?: string[];
}

export default class AuthService {
  private users: Collection<UserDocument>;
  private jwtSecret: string;
  private jwtExpiresIn: string | number;

  constructor(db: Db) {
    this.users = db.collection<UserDocument>('users');

    // Explicit typing solves all JWT overload errors
    this.jwtSecret = envConfig.jwt.secret;
    this.jwtExpiresIn = envConfig.jwt.expiresIn;
  }

  async createPasswordHash(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /** ------------------------------------------------------------------
   *  ✅ Safe JWT Sign — fixes ALL TypeScript overload issues (TS2769)
   * ------------------------------------------------------------------ */
  generateToken(payload: object): string {
    const options: SignOptions = {
      expiresIn: this.jwtExpiresIn as any,
    };

    return jwt.sign(payload, this.jwtSecret, options);
  }

  /** ------------------------------------------------------------------
   *  ✅ JWT verify — safely typed + does not crash server
   * ------------------------------------------------------------------ */
  verifyToken(
    token: string,
  ): { userId: string; email: string } | null {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as {
        userId: string;
        email: string;
      };
      return decoded;
    } catch (error) {
      logWarn('Invalid token', {
        error: error instanceof Error ? error.message : error,
      });
      return null;
    }
  }

  /** ------------------------------------------------------------------
   *  ✅ Token-based authentication
   * ------------------------------------------------------------------ */
  async authenticateWithToken(token: string): Promise<UserDocument | null> {
    const decoded = this.verifyToken(token);
    if (!decoded) return null;

    const user = await this.users.findOne({
      $or: [
        { _id: new ObjectId(decoded.userId) },
        { _id: decoded.userId },
        { email: decoded.email },
      ],
    });

    if (!user) return null;
    return { ...user, id: user._id.toString() };
  }

  /** ------------------------------------------------------------------
   *  ✅ Used by DevTools to impersonate a user
   * ------------------------------------------------------------------ */
  createSessionForUser(user: any): { token: string; user: any } {
    const userId = user.id || user._id?.toString();
    const token = this.generateToken({ userId, email: user.email });

    const safeUser = {
      id: userId,
      name: user.name,
      email: user.email,
      roles: user.roles ?? [],
      isAdmin: user.isAdmin ?? false,
    };

    return { token, user: safeUser };
  }

  /** ------------------------------------------------------------------
   *  ✅ Standard Login
   * ------------------------------------------------------------------ */
  async login(email: string, password: string) {
    const user = await this.users.findOne({ email });
    if (!user) throw new Error('Invalid credentials');

    const valid = await this.comparePassword(password, user.passwordHash);
    if (!valid) throw new Error('Invalid credentials');

    const token = this.generateToken({
      userId: user._id.toString(),
      email,
    });

    const { passwordHash, ...safeUser } = user;
    void passwordHash;
    const withId = { ...safeUser, id: user._id.toString() };

    return { token, user: withId };
  }

  /** ------------------------------------------------------------------
   *  ✅ User Registration
   * ------------------------------------------------------------------ */
  async register(
    name: string,
    email: string,
    password: string,
    roles: string[] = ['staff'],
    isAdmin = false,
  ) {
    const passwordHash = await this.createPasswordHash(password);

    const newUser: UserDocument = {
      _id: new ObjectId(),
      id: '',
      name,
      email,
      passwordHash,
      roles,
      isAdmin,
    };

    await this.users.insertOne(newUser);
    newUser.id = newUser._id.toString();

    const token = this.generateToken({
      userId: newUser._id.toString(),
      email,
    });

    const { passwordHash: _, ...safeUser } = newUser;
    void _;
    return { token, user: safeUser };
  }

  logoutUser(): void {
    logInfo('User logged out (stateless JWT)');
  }
}
