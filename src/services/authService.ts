// import type { UserDTO } from '@walkinwatch/common/types';
// import bcrypt from 'bcrypt';
// import jwt from 'jsonwebtoken';


// import type { UserRepository } from '../repositories/userRepository';

// class AuthService {
//   private readonly SALT_ROUNDS = 10;
//   private readonly SESSION_DURATION = 30 * 24 * 60 * 60 * 1000;

//   public constructor(
//     private readonly userRepository: UserRepository,
//     private readonly jwtSecret: string,
//     private readonly jwtExpiresIn: string,
//   ) {}

//   public async createPasswordHash(password: string): Promise<string> {
//     return await bcrypt.hash(password, this.SALT_ROUNDS);
//   }

//   public async authenticateUser(email: string, password: string): Promise<{ token: string; user: UserDTO } | null> {
//     const userDTO: UserDTO | null = await this.userRepository.findByEmail(email);
    

//     if (!userDTO || !userDTO.passwordHash || !(await bcrypt.compare(password, userDTO.passwordHash))) {
//       return null;
//     }

//     // const userWithoutId: Omit<UserDTO, 'id'> = {
//     //   email: userDTO.email,
//     //   name: userDTO.name,
//     // };
    
    
//     // const token = this.generateToken(userWithoutId);
//     // let updatedUser: UserDTO;
//     // updatedUser = await this.updateUserToken(userDTO.id, token);
//     // updatedUser = await this.updateUserSession(userDTO.id);
//     const token = this.generateToken(userDTO);

//     let updatedUser: UserDTO;
//     updatedUser = await this.updateUserToken(userDTO.id, token);
//     updatedUser = await this.updateUserSession(userDTO.id);

//     return {
//       token,
//       user: updatedUser,
//     };
//   }

//   public async authenticateWithToken(token: string): Promise<UserDTO | null> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findByEmail(decoded.email);

//       if (!user || user.token !== token) {
//         return null;
//       }

//       if (user.expiresAt && user.expiresAt < new Date()) {
//         await this.logoutUser(user.id);
//         return null;
//       }

//       const updatedUser = await this.updateUserSession(user.id);
//       return updatedUser;
//     } catch (err) {
//       return null;
//     }
//   }

//   private generateToken(user: Omit<UserDTO, 'id'> & { id?: string }): string {
//   const payload = {
//     email: user.email,
//     userId: user.id, // ✅ Add this line
//   };
//   return jwt.sign(payload, this.jwtSecret, {
//     expiresIn: this.jwtExpiresIn as any,
//   });
// }


//   public validateToken(token: string): boolean {
//     try {
//       jwt.verify(token, this.jwtSecret);
//       return true;
//     } catch (err) {
//       return false;
//     }
//   }

//   private async updateUserToken(userId: string, token: string): Promise<UserDTO> {
//     const updatedUser: Partial<UserDTO> = {
//       token,
//     };

//     const updateduserDTO = await this.userRepository.update(userId, updatedUser);
//     if (!updateduserDTO) {
//       throw new Error('Failed to update user token');
//     }
//     return updateduserDTO;
//   }

//   private async updateUserSession(userId: string): Promise<UserDTO> {
//     const updatedUser: Partial<UserDTO> = {
//       lastLogin: new Date(),
//       expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//     };

//     const updateduserDTO = await this.userRepository.update(userId, updatedUser);
//     if (!updateduserDTO) {
//       throw new Error('Failed to update user session');
//     }
//     return updateduserDTO;
//   }

//   public async validateSession(token: string): Promise<boolean> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);

//       if (!user || !user.expiresAt || user.expiresAt < new Date()) {
//         return false;
//       }

//       return true;
//     } catch (err) {
//       return false;
//     }
//   }

//   public async refreshSession(token: string): Promise<string | null> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);

//       if (!user) {
//         return null;
//       }

//       await this.userRepository.update(user.id, {
//         expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//       });

//       return this.generateToken(user);
//     } catch (err) {
//       return null;
//     }
//   }

//   public async logoutUser(userId: string): Promise<void> {
//     await this.userRepository.update(userId, {
//       token: undefined,
//       expiresAt: new Date(),
//     });
//   }

//   public async createSessionForUser(user: UserDTO): Promise<{ token: string; user: UserDTO }> {
//     if (!user.email || !user.name) {
//       throw new Error('User must have email and name to create a session');
//     }

//     const token = this.generateToken({
//       email: user.email,
//       name: user.name,
//     });

//     let updatedUser = await this.updateUserToken(user.id, token);
//     updatedUser = await this.updateUserSession(updatedUser.id);

//     return {
//       token,
//       user: updatedUser,
//     };
//   }
// }

// export default AuthService;

//Version #2 :


// import type { UserDTO } from '@walkinwatch/common/types';
// import bcrypt from 'bcrypt';
// import jwt from 'jsonwebtoken';
// import type { UserRepository } from '../repositories/userRepository';

// class AuthService {
//   private readonly SALT_ROUNDS = 10;
//   private readonly SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days

//   public constructor(
//     private readonly userRepository: UserRepository,
//     private readonly jwtSecret: string,
//     private readonly jwtExpiresIn: string,
//   ) {}

//   public async createPasswordHash(password: string): Promise<string> {
//     return await bcrypt.hash(password, this.SALT_ROUNDS);
//   }

//   /**
//    * Authenticate user by email + password
//    * Generates and persists JWT + session expiry
//    */
//   public async authenticateUser(email: string, password: string): Promise<{ token: string; user: UserDTO } | null> {
//     const userDTO: UserDTO | null = await this.userRepository.findByEmail(email);

//     if (!userDTO || !userDTO.passwordHash || !(await bcrypt.compare(password, userDTO.passwordHash))) {
//       return null;
//     }

//     // ✅ Generate token using the full user (includes ID)
//     const token = this.generateToken(userDTO);

//     // ✅ Update both token and session expiry
//     let updatedUser = await this.updateUserToken(userDTO.id, token);
//     updatedUser = await this.updateUserSession(userDTO.id);

//     return { token, user: updatedUser };
//   }

//   /**
//    * Authenticate using existing JWT
//    */
//   public async authenticateWithToken(token: string): Promise<UserDTO | null> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);

//       if (!user || user.token !== token) {
//         return null;
//       }

//       if (user.expiresAt && user.expiresAt < new Date()) {
//         await this.logoutUser(user.id);
//         return null;
//       }

//       const updatedUser = await this.updateUserSession(user.id);
//       return updatedUser;
//     } catch {
//       return null;
//     }
//   }

//   /**
//    * ✅ Include userId in JWT payload for consistent validation
//    */
//   private generateToken(user: UserDTO): string {
//     const payload = {
//       email: user.email,
//       userId: user.id, // ✅ Now tokens include ID
//     };
//     return jwt.sign(payload, this.jwtSecret, {
//       expiresIn: this.jwtExpiresIn,
//     });
//   }

//   public validateToken(token: string): boolean {
//     try {
//       jwt.verify(token, this.jwtSecret);
//       return true;
//     } catch {
//       return false;
//     }
//   }

//   private async updateUserToken(userId: string, token: string): Promise<UserDTO> {
//     const updatedUser = await this.userRepository.update(userId, { token });
//     if (!updatedUser) throw new Error('Failed to update user token');
//     return updatedUser;
//   }

//   private async updateUserSession(userId: string): Promise<UserDTO> {
//     const updatedUser = await this.userRepository.update(userId, {
//       lastLogin: new Date(),
//       expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//     });
//     if (!updatedUser) throw new Error('Failed to update user session');
//     return updatedUser;
//   }

//   public async validateSession(token: string): Promise<boolean> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId); // ✅ userId now exists

//       if (!user || !user.expiresAt || user.expiresAt < new Date()) {
//         return false;
//       }
//       return true;
//     } catch {
//       return false;
//     }
//   }

//   public async refreshSession(token: string): Promise<string | null> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);

//       if (!user) return null;

//       await this.userRepository.update(user.id, {
//         expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//       });

//       return this.generateToken(user);
//     } catch {
//       return null;
//     }
//   }

//   public async logoutUser(userId: string): Promise<void> {
//     await this.userRepository.update(userId, {
//       token: undefined,
//       expiresAt: new Date(),
//     });
//   }

//   public async createSessionForUser(user: UserDTO): Promise<{ token: string; user: UserDTO }> {
//     if (!user.email || !user.name) {
//       throw new Error('User must have email and name to create a session');
//     }

//     const token = this.generateToken(user);
//     let updatedUser = await this.updateUserToken(user.id, token);
//     updatedUser = await this.updateUserSession(updatedUser.id);

//     return { token, user: updatedUser };
//   }
// }

// export default AuthService;

//Version #3:

// import type { UserDTO } from '@walkinwatch/common/types';
// import bcrypt from 'bcrypt';
// import jwt from 'jsonwebtoken';
// import type { UserRepository } from '../repositories/userRepository';

// class AuthService {
//   private readonly SALT_ROUNDS = 10;
//   private readonly SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days

//   public constructor(
//     private readonly userRepository: UserRepository,
//     private readonly jwtSecret: string,
//     private readonly jwtExpiresIn: string,
//   ) {}

//   /** 🔒 Hash password before saving user */
//   public async createPasswordHash(password: string): Promise<string> {
//     return await bcrypt.hash(password, this.SALT_ROUNDS);
//   }

//   /** ✅ Authenticate with email + password (used by routes or login API) */
//   public async login(email: string, password: string): Promise<{ token: string; user: UserDTO }> {
//     const user = await this.userRepository.findByEmail(email);

//     if (!user) {
//       throw new Error('User not found');
//     }

//     // 🔍 Check password hash
//     const passwordMatches = await bcrypt.compare(password, user.passwordHash || '');
//     if (!passwordMatches) {
//       throw new Error('Invalid credentials');
//     }

//     // 🪄 Create JWT
//     const token = this.generateToken(user);

//     // 🧭 Update DB session and token
//     await this.updateUserToken(user.id, token);
//     await this.updateUserSession(user.id);

//     return { token, user };
//   }

//   /** ✅ Verify JWT token and decode user */
//   public verifyToken(token: string) {
//     try {
//       return jwt.verify(token, this.jwtSecret);
//     } catch {
//       throw new Error('Invalid token');
//     }
//   }

//   /** 🔐 Authenticate via existing JWT token */
//   public async authenticateWithToken(token: string): Promise<UserDTO | null> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);

//       if (!user || user.token !== token) return null;
//       if (user.expiresAt && user.expiresAt < new Date()) {
//         await this.logoutUser(user.id);
//         return null;
//       }

//       return this.updateUserSession(user.id);
//     } catch {
//       return null;
//     }
//   }

//   /** 🧩 Create JWT including ID for better session tracking */
//   private generateToken(user: UserDTO): string {
//     const payload = { email: user.email, userId: user.id };
//     return jwt.sign(payload, this.jwtSecret, { expiresIn: this.jwtExpiresIn });
//   }

//   /** ✅ Lightweight token validator */
//   public validateToken(token: string): boolean {
//     try {
//       jwt.verify(token, this.jwtSecret);
//       return true;
//     } catch {
//       return false;
//     }
//   }

//   private async updateUserToken(userId: string, token: string): Promise<UserDTO> {
//     const updatedUser = await this.userRepository.update(userId, { token });
//     if (!updatedUser) throw new Error('Failed to update user token');
//     return updatedUser;
//   }

//   private async updateUserSession(userId: string): Promise<UserDTO> {
//     const updatedUser = await this.userRepository.update(userId, {
//       lastLogin: new Date(),
//       expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//     });
//     if (!updatedUser) throw new Error('Failed to update user session');
//     return updatedUser;
//   }

//   public async validateSession(token: string): Promise<boolean> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);
//       return !!user && !!user.expiresAt && user.expiresAt > new Date();
//     } catch {
//       return false;
//     }
//   }

//   public async refreshSession(token: string): Promise<string | null> {
//     try {
//       const decoded = jwt.verify(token, this.jwtSecret) as jwt.JwtPayload;
//       const user = await this.userRepository.findById(decoded.userId);
//       if (!user) return null;

//       await this.userRepository.update(user.id, {
//         expiresAt: new Date(Date.now() + this.SESSION_DURATION),
//       });

//       return this.generateToken(user);
//     } catch {
//       return null;
//     }
//   }

//   public async logoutUser(userId: string): Promise<void> {
//     await this.userRepository.update(userId, {
//       token: undefined,
//       expiresAt: new Date(),
//     });
//   }

//   public async createSessionForUser(user: UserDTO): Promise<{ token: string; user: UserDTO }> {
//     if (!user.email || !user.name) {
//       throw new Error('User must have email and name to create a session');
//     }

//     const token = this.generateToken(user);
//     await this.updateUserToken(user.id, token);
//     await this.updateUserSession(user.id);

//     return { token, user };
//   }
// }

// export default AuthService;


//Version #4:



// import bcrypt from "bcryptjs";
// import jwt from "jsonwebtoken";
// import type { Db, Collection } from "mongodb";
// import { ObjectId } from "mongodb";
// import { envConfig } from "../config/env";
// import { logInfo, logWarn } from "../utils/logger";

// // User schema definition
// export interface UserDocument {
//   _id: ObjectId | string;
//   id: string;
//   name: string;
//   email: string;
//   passwordHash: string;
//   isAdmin?: boolean;
//   roles?: string[];
// }

// export default class AuthService {
//   private users: Collection<UserDocument>;
//   private jwtSecret = envConfig.jwt.secret || "dev-secret";
//   private jwtExpiresIn = envConfig.jwt.expiresIn || "1h";

//   constructor(db: Db) {
//     this.users = db.collection<UserDocument>("users");
//   }

//   // ✅ Create password hash
//   async createPasswordHash(password: string): Promise<string> {
//     const salt = await bcrypt.genSalt(10);
//     return bcrypt.hash(password, salt);
//   }

//   // ✅ Compare password with hash
//   async comparePassword(password: string, hash: string): Promise<boolean> {
//     return bcrypt.compare(password, hash);
//   }

//   // ✅ Create JWT session token for user
//   createSessionForUser(user: { id: string; email: string; role?: string }) {
//     const token = jwt.sign(
//       { userId: user.id, email: user.email, role: user.role || "user" },
//       this.jwtSecret,
//       { expiresIn: this.jwtExpiresIn }
//     );
//     return { token };
//   }

//   // ✅ Verify JWT token
//   verifyToken(token: string): { userId: string; email: string } | null {
//     try {
//       return jwt.verify(token, this.jwtSecret) as { userId: string; email: string };
//     } catch (error) {
//       logWarn("Invalid token", { error: error instanceof Error ? error.message : error });
//       return null;
//     }
//   }

//   // ✅ Authenticate user via JWT token
//   async authenticateWithToken(token: string): Promise<UserDocument | null> {
//     const decoded = this.verifyToken(token);
//     if (!decoded) return null;

//     const user = await this.users.findOne({
//       $or: [
//         { _id: new ObjectId(decoded.userId) },
//         { _id: decoded.userId },
//         { email: decoded.email },
//       ],
//     });

//     if (!user) return null;
//     return { ...user, id: user._id.toString() };
//   }

//   // ✅ Login user (validate credentials)
//   async login(email: string, password: string) {
//     const user = await this.users.findOne({ email });
//     if (!user) throw new Error("Invalid credentials");

//     const valid = await bcrypt.compare(password, user.passwordHash);
//     if (!valid) throw new Error("Invalid credentials");

//     const token = this.createSessionForUser({ id: user._id.toString(), email });
//     const { passwordHash, ...safeUser } = user;
//     const withId = { ...safeUser, id: user._id.toString() };
//     return { ...token, user: withId };
//   }

//   // ✅ Register new user
//   async register(
//     name: string,
//     email: string,
//     password: string,
//     roles: string[] = ["staff"],
//     isAdmin = false
//   ) {
//     const passwordHash = await this.createPasswordHash(password);
//     const newUser: UserDocument = {
//       _id: new ObjectId(),
//       id: "",
//       name,
//       email,
//       passwordHash,
//       roles,
//       isAdmin,
//     };

//     await this.users.insertOne(newUser);
//     newUser.id = newUser._id.toString();

//     const token = this.createSessionForUser({
//       id: newUser._id.toString(),
//       email,
//       role: isAdmin ? "admin" : "staff",
//     });

//     const { passwordHash: _, ...safeUser } = newUser;
//     return { ...token, user: safeUser };
//   }

//   // ✅ Logout user (stateless JWT)
//   logoutUser(): void {
//     logInfo("User logged out (stateless JWT)");
//   }
// }


//version #5 :


// // import jwt from "jsonwebtoken";

// import jwt, { SignOptions } from 'jsonwebtoken';

// import bcrypt from "bcryptjs";
// import type { Db, Collection } from "mongodb";
// import { ObjectId } from "mongodb";
// import { envConfig } from "../config/env";

// import { logInfo, logWarn } from "../utils/logger";

// export interface UserDocument {
//   _id: ObjectId | string;
//   id: string;
//   name: string;
//   email: string;
//   passwordHash: string;
//   isAdmin?: boolean;
//   roles?: string[];
// }

// export default class AuthService {
//   private users: Collection<UserDocument>;

//   constructor(db: Db) {
//     this.users = db.collection<UserDocument>("users");
//   }

//   async createPasswordHash(password: string): Promise<string> {
//     const salt = await bcrypt.genSalt(10);
//     return bcrypt.hash(password, salt);
//   }

//   async comparePassword(password: string, hash: string): Promise<boolean> {
//     return bcrypt.compare(password, hash);
//   }

//   generateToken(payload: { userId: string; email: string }): string {
//     return jwt.sign(payload, envConfig.jwt.secret, {
//       expiresIn: envConfig.jwt.expiresIn,
//     });
//   }

//   verifyToken(token: string): { userId: string; email: string } | null {
//     try {
//       return jwt.verify(token, envConfig.jwt.secret) as {
//         userId: string;
//         email: string;
//       };
//     } catch (error) {
//       logWarn("Invalid token", {
//         error: error instanceof Error ? error.message : error,
//       });
//       return null;
//     }
//   }

//   async authenticateWithToken(token: string): Promise<UserDocument | null> {
//     const decoded = this.verifyToken(token);
//     if (!decoded) return null;

//     const user = await this.users.findOne({
//       $or: [
//         { _id: new ObjectId(decoded.userId) },
//         { _id: decoded.userId },
//         { email: decoded.email },
//       ],
//     });

//     if (!user) return null;
//     return { ...user, id: user._id.toString() };
//   }

//   /**
//    * ✅ Creates a session for a given user (used by DevtoolsController)
//    */
//   createSessionForUser(user: any): { token: string; user: any } {
//   const userId = user.id || user._id?.toString();
//   const token = this.generateToken({ userId, email: user.email });

//   const safeUser = {
//     id: userId,
//     name: user.name,
//     email: user.email,
//     roles: user.roles ?? [],
//     isAdmin: user.isAdmin ?? false,
//   };

//   return { token, user: safeUser };
// }


//   /**
//    * ✅ Standard login with email/password
//    */
//   async login(email: string, password: string) {
//     const user = await this.users.findOne({ email });
//     if (!user) throw new Error("Invalid credentials");

//     const valid = await bcrypt.compare(password, user.passwordHash);
//     if (!valid) throw new Error("Invalid credentials");

//     const token = this.generateToken({
//       userId: user._id.toString(),
//       email,
//     });

//     const { passwordHash, ...safeUser } = user;
//     const withId = { ...safeUser, id: user._id.toString() };
//     return { token, user: withId };
//   }

//   /**
//    * ✅ Registration handler
//    */
//   async register(
//     name: string,
//     email: string,
//     password: string,
//     roles: string[] = ["staff"],
//     isAdmin = false
//   ) {
//     const passwordHash = await bcrypt.hash(password, 10);
//     const newUser: UserDocument = {
//       _id: new ObjectId(),
//       id: "",
//       name,
//       email,
//       passwordHash,
//       roles,
//       isAdmin,
//     };

//     await this.users.insertOne(newUser);
//     newUser.id = newUser._id.toString();

//     const token = this.generateToken({
//       userId: newUser._id.toString(),
//       email,
//     });
//     const { passwordHash: _, ...safeUser } = newUser;
//     return { token, user: safeUser };
//   }

//   logoutUser(): void {
//     logInfo("User logged out (stateless JWT)");
//   }
// }


//Version #6 :


import jwt, { SignOptions } from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { Db, Collection } from "mongodb";
import { ObjectId } from "mongodb";
import { envConfig } from "../config/env";
import { logInfo, logWarn } from "../utils/logger";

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
    this.users = db.collection<UserDocument>("users");

    // Explicit typing solves all JWT overload errors
    this.jwtSecret = envConfig.jwt.secret as string;
    this.jwtExpiresIn = envConfig.jwt.expiresIn as string;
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
    token: string
  ): { userId: string; email: string } | null {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as {
        userId: string;
        email: string;
      };
      return decoded;
    } catch (error) {
      logWarn("Invalid token", {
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
    if (!user) throw new Error("Invalid credentials");

    const valid = await this.comparePassword(password, user.passwordHash);
    if (!valid) throw new Error("Invalid credentials");

    const token = this.generateToken({
      userId: user._id.toString(),
      email,
    });

    const { passwordHash, ...safeUser } = user;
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
    roles: string[] = ["staff"],
    isAdmin = false
  ) {
    const passwordHash = await this.createPasswordHash(password);

    const newUser: UserDocument = {
      _id: new ObjectId(),
      id: "",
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
    return { token, user: safeUser };
  }

  logoutUser(): void {
    logInfo("User logged out (stateless JWT)");
  }
}
