
// import type {
//   UserDTO,
//   UserRegistrationDTO,
// } from '@walkinwatch/common/types';
// import bcrypt from 'bcrypt';

// import { ForbiddenError } from '../errors/forbiddenError';
// import { ValidationError } from '../errors/validationError';

// import type AuthService from './authService';

// import type { UserRepository } from '@/repositories/userRepository';

// export class UserService {
//   constructor(
//     private userRepository: UserRepository,
//     private authService: AuthService,
//   ) {
//     this.userRepository = userRepository;
//     this.authService = authService;
//   }

//   private validateUserDTO(registrationDto: UserRegistrationDTO): void {
//     if (!registrationDto.email || !this.isValidEmail(registrationDto.email)) {
//       throw new ValidationError('Invalid email format');
//     }
//     if (!registrationDto.name || registrationDto.name.trim().length < 2) {
//       throw new ValidationError('Name must be at least 2 characters long');
//     }
//   }

//   private isValidEmail(email: string): boolean {
//     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//     return emailRegex.test(email);
//   }

//   public async getAllUsers(): Promise<UserDTO[]> {
//     return this.userRepository.findAll();
//   }

//   public async getUserById(id: string, requestingUser: UserDTO): Promise<UserDTO | null> {
//     if (!requestingUser.roles?.includes('ADMIN') && id !== requestingUser.id) {
//       throw new ForbiddenError('Access denied');
//     }
//     return this.userRepository.findById(id);
//   }

//   public async createUser(registrationDto: UserRegistrationDTO): Promise<UserDTO> {
//     this.validateUserDTO(registrationDto);
//     return this.userRepository.create(registrationDto);
//   }

//   public async updateUser(userId: string, updateData: Partial<UserDTO>, requestUser: UserDTO): Promise<UserDTO | null> {
//     if (requestUser.roles?.includes('ADMIN') && requestUser.id !== userId) {
//       throw new ForbiddenError('You do not have permission to update this user');
//     }

//     return this.userRepository.update(userId, updateData);
//   }

//   public async deleteUser(userId: string, requestUser: UserDTO): Promise<boolean> {
//     if (requestUser.roles?.includes('ADMIN') && requestUser.id !== userId) {
//       throw new ForbiddenError('You do not have permission to delete this user');
//     }

//     return this.userRepository.delete(userId);
//   }

//   public async registerUser(registrationDto: UserRegistrationDTO): Promise<{ token: string; user: UserDTO } | null> {
//     this.validateUserDTO(registrationDto);
//     if (!registrationDto.password || registrationDto.password.length < 8) {
//       throw new ValidationError('Password must be at least 8 characters long');
//     }

//     const saltRounds = 10;
//     const passwordHash = await bcrypt.hash(registrationDto.password, saltRounds);

//     const newUserData = {
//       name: registrationDto.name,
//       email: registrationDto.email,
//       passwordHash,
//       roles: ['PATIENT'],
//       lastLogin: new Date(),
//     };

//     const savedUser = await this.userRepository.create(newUserData);
//     if (!savedUser) {
//       throw new Error('Failed to create user');
//     }

//     const loginResult = await this.loginUser(registrationDto.email, registrationDto.password);
//     if (!loginResult) {
//       throw new Error('Failed to login user');
//     }

//     return loginResult;
//   }

//   public async loginUser(email: string, password: string): Promise<{ token: string; user: UserDTO } | null> {
//     const loginResult = await this.authService.login(email, password);
//     if (!loginResult) {
//       return null;
//     }

//     return loginResult;
//   }

//   public async logoutUser(userId: string): Promise<void> {
//     await this.authService.logoutUser(userId);
//   }
// }



import type { UserRepository } from '../repositories/userRepository';

import type AuthService from './authService';

export default class UserService {
  private userRepository: UserRepository;
  private authService: AuthService;

  constructor(userRepository: UserRepository, authService: AuthService) {
    this.userRepository = userRepository;
    this.authService = authService;
  }

  // ✅ Get all users (adjusted for repository naming)
  async getAllUsers() {
    // Try common method names (customize based on your repo)
    if ('findAll' in this.userRepository) {
      return this.userRepository.findAll();
    }

    if ('find' in this.userRepository) {
      // @ts-expect-error find is not declared on the UserRepository type
      return this.userRepository.find();
    }

    throw new Error('UserRepository must implement findAll() or find()');
  }

  // ✅ Get a single user by ID
  async getUserById(id: string) {
    if (!id) throw new Error('User ID is required');
    return this.userRepository.findById(id);
  }

  // ✅ Update a user
  async updateUser(id: string, updateData: any) {
    if (!id) throw new Error('User ID is required');
    return this.userRepository.update(id, updateData);
  }

  // ✅ Delete a user
  async deleteUser(id: string) {
    if (!id) throw new Error('User ID is required');
    return this.userRepository.delete(id);
  }

  // ✅ Register a new user
  async registerUser(name: string, email: string, password: string) {
    if (!name || !email || !password) {
      throw new Error('Name, email, and password are required');
    }
    return this.authService.register(name, email, password);
  }
}
