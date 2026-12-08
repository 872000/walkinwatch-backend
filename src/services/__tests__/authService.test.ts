// import type { UserDTO } from '@walkinwatch/common/types';
// import bcrypt from 'bcrypt';
// import jwt from 'jsonwebtoken';

// import { UserRepository } from '../../repositories/userRepository';
// import AuthService from '../authService';

// // Mock dependencies
// jest.mock('bcrypt');
// jest.mock('jsonwebtoken');
// jest.mock('../../repositories/userRepository');

// describe('AuthService', () => {
//   let authService: AuthService;
//   let mockUserRepository: jest.Mocked<UserRepository>;
//   const jwtSecret = 'test-secret';
//   const jwtExpiresIn = '7d';

//   beforeEach(() => {
//     mockUserRepository = new UserRepository({} as any) as jest.Mocked<UserRepository>;
//     authService = new AuthService(mockUserRepository, jwtSecret, jwtExpiresIn);
//     mockUserRepository.update.mockResolvedValue({} as any);
//     jest.clearAllMocks();
//   });

//   describe('createPasswordHash', () => {
//     it('should create a hashed password', async () => {
//       const password = 'Test123!@#';
//       const hashedPassword = 'hashed-password';

//       (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);

//       const result = await authService.createPasswordHash(password);

//       expect(bcrypt.hash).toHaveBeenCalledWith(password, 10);
//       expect(result).toBe(hashedPassword);
//     });

//     it('should throw error if bcrypt fails', async () => {
//       const password = 'Test123!@#';
//       const error = new Error('Hashing failed');

//       (bcrypt.hash as jest.Mock).mockRejectedValue(error);

//       await expect(authService.createPasswordHash(password)).rejects.toThrow(error);
//     });
//   });

//   describe('authenticateUser', () => {
//     const mockUser: UserDTO = {
//       id: '123',
//       email: 'test@example.com',
//       passwordHash: 'hashed-password',
//       name: 'Test User',
//     };

//     it('should authenticate valid user credentials', async () => {
//       const email = 'test@example.com';
//       const password = 'Test123!@#';
//       const token = 'generated-token';

//       mockUserRepository.findByEmail.mockResolvedValue(mockUser);
//       mockUserRepository.update.mockResolvedValue({ ...mockUser, token } as any);
//       (bcrypt.compare as jest.Mock).mockResolvedValue(true);
//       (jwt.sign as jest.Mock).mockReturnValue(token);

//       const result = await authService.authenticateUser(email, password);

//       expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(email);
//       expect(bcrypt.compare).toHaveBeenCalledWith(password, mockUser.passwordHash);
//       expect(jwt.sign).toHaveBeenCalledWith(
//         { email: mockUser.email },
//         jwtSecret,
//         { expiresIn: jwtExpiresIn as any },
//       );
//       expect(result).toEqual({
//         token,
//         user: expect.objectContaining({
//           email: mockUser.email,
//           name: mockUser.name,
//         }),
//       });
//     });

//     it('should return null for non-existent user', async () => {
//       const email = 'nonexistent@example.com';
//       const password = 'Test123!@#';

//       mockUserRepository.findByEmail.mockResolvedValue(null);

//       const result = await authService.authenticateUser(email, password);

//       expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(email);
//       expect(bcrypt.compare).not.toHaveBeenCalled();
//       expect(result).toBeNull();
//     });

//     it('should return null for invalid password', async () => {
//       const email = 'test@example.com';
//       const password = 'WrongPassword';

//       mockUserRepository.findByEmail.mockResolvedValue(mockUser);
//       (bcrypt.compare as jest.Mock).mockResolvedValue(false);

//       const result = await authService.authenticateUser(email, password);

//       expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(email);
//       expect(bcrypt.compare).toHaveBeenCalledWith(password, mockUser.passwordHash);
//       expect(result).toBeNull();
//     });

//     it('should return null if user has no password hash', async () => {
//       const email = 'test@example.com';
//       const password = 'Test123!@#';
//       const userWithoutPassword = { ...mockUser, passwordHash: undefined };

//       mockUserRepository.findByEmail.mockResolvedValue(userWithoutPassword);

//       const result = await authService.authenticateUser(email, password);

//       expect(result).toBeNull();
//     });
//   });

//   describe('validateToken', () => {
//     it('should return true for valid token', () => {
//       const token = 'valid-token';

//       (jwt.verify as jest.Mock).mockReturnValue({ email: 'test@example.com' });

//       const result = authService.validateToken(token);

//       expect(jwt.verify).toHaveBeenCalledWith(token, jwtSecret);
//       expect(result).toBe(true);
//     });

//     it('should return false for invalid token', () => {
//       const token = 'invalid-token';

//       (jwt.verify as jest.Mock).mockImplementation(() => {
//         throw new Error('Invalid token');
//       });

//       const result = authService.validateToken(token);

//       expect(jwt.verify).toHaveBeenCalledWith(token, jwtSecret);
//       expect(result).toBe(false);
//     });

//     it('should return false for expired token', () => {
//       const token = 'expired-token';

//       (jwt.verify as jest.Mock).mockImplementation(() => {
//         const error = new Error('Token expired');
//         error.name = 'TokenExpiredError';
//         throw error;
//       });

//       const result = authService.validateToken(token);

//       expect(jwt.verify).toHaveBeenCalledWith(token, jwtSecret);
//       expect(result).toBe(false);
//     });
//   });

//   describe('validateSession', () => {
//     it('should return true for valid session with non-expired user', async () => {
//       const token = 'valid-token';
//       const userId = '123';
//       const futureDate = new Date(Date.now() + 86400000); // Tomorrow
//       const mockUser = {
//         id: userId,
//         email: 'test@example.com',
//         expiresAt: futureDate,
//       };

//       (jwt.verify as jest.Mock).mockReturnValue({ userId });
//       mockUserRepository.findById.mockResolvedValue(mockUser as any);

//       const result = await authService.validateSession(token);

//       expect(jwt.verify).toHaveBeenCalledWith(token, jwtSecret);
//       expect(mockUserRepository.findById).toHaveBeenCalledWith(userId);
//       expect(result).toBe(true);
//     });

//     it('should return false for expired session', async () => {
//       const token = 'valid-token';
//       const userId = '123';
//       const pastDate = new Date(Date.now() - 86400000); // Yesterday
//       const mockUser = {
//         id: userId,
//         email: 'test@example.com',
//         expiresAt: pastDate,
//       };

//       (jwt.verify as jest.Mock).mockReturnValue({ userId });
//       mockUserRepository.findById.mockResolvedValue(mockUser as any);

//       const result = await authService.validateSession(token);

//       expect(result).toBe(false);
//     });

//     it('should return false for non-existent user', async () => {
//       const token = 'valid-token';
//       const userId = '123';

//       (jwt.verify as jest.Mock).mockReturnValue({ userId });
//       mockUserRepository.findById.mockResolvedValue(null);

//       const result = await authService.validateSession(token);

//       expect(result).toBe(false);
//     });

//     it('should return false for invalid token', async () => {
//       const token = 'invalid-token';

//       (jwt.verify as jest.Mock).mockImplementation(() => {
//         throw new Error('Invalid token');
//       });

//       const result = await authService.validateSession(token);

//       expect(result).toBe(false);
//     });
//   });

//   describe('refreshSession', () => {
//     it('should refresh valid session', async () => {
//       const token = 'valid-token';
//       const userId = '123';
//       const newToken = 'new-token';
//       const mockUser = {
//         id: userId,
//         email: 'test@example.com',
//       };

//       (jwt.verify as jest.Mock).mockReturnValue({ userId });
//       mockUserRepository.findById.mockResolvedValue(mockUser as any);
//       mockUserRepository.update.mockResolvedValue(mockUser as any);
//       (jwt.sign as jest.Mock).mockReturnValue(newToken);

//       const result = await authService.refreshSession(token);

//       expect(mockUserRepository.update).toHaveBeenCalledWith(
//         userId,
//         expect.objectContaining({
//           expiresAt: expect.any(Date),
//         }),
//       );
//       expect(result).toBe(newToken);
//     });

//     it('should return null for non-existent user', async () => {
//       const token = 'valid-token';
//       const userId = '123';

//       (jwt.verify as jest.Mock).mockReturnValue({ userId });
//       mockUserRepository.findById.mockResolvedValue(null);

//       const result = await authService.refreshSession(token);

//       expect(mockUserRepository.update).not.toHaveBeenCalled();
//       expect(result).toBeNull();
//     });

//     it('should return null for invalid token', async () => {
//       const token = 'invalid-token';

//       (jwt.verify as jest.Mock).mockImplementation(() => {
//         throw new Error('Invalid token');
//       });

//       const result = await authService.refreshSession(token);

//       expect(result).toBeNull();
//     });
//   });

//   describe('logoutUser', () => {
//     it('should clear user session', async () => {
//       const userId = '123';

//       mockUserRepository.update.mockResolvedValue({} as any);

//       await authService.logoutUser(userId);

//       expect(mockUserRepository.update).toHaveBeenCalledWith(userId, {
//         token: undefined,
//         expiresAt: expect.any(Date),
//       });
//     });
//   });
// });


import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

import AuthService from '../authService';

describe('AuthService', () => {
  let mongoServer: MongoMemoryServer;
  let client: MongoClient;
  let service: AuthService;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    client = new MongoClient(mongoServer.getUri());
    await client.connect();
    service = new AuthService(client.db());
  }, 180_000);

  afterAll(async () => {
    await client?.close();
    await mongoServer?.stop();
  }, 60_000);

  test('registers and logs in user successfully', async () => {
    const { token, user } = await service.register('John', 'john@test.com', '123456');
    expect(token).toBeDefined();
    expect(user.email).toBe('john@test.com');

    const loginResult = await service.login('john@test.com', '123456');
    expect(loginResult.token).toBeDefined();
    expect(loginResult.user.email).toBe('john@test.com');
  });

  test('rejects invalid login credentials', async () => {
    await expect(service.login('fake@test.com', 'wrongpass')).rejects.toThrow('Invalid credentials');
  });

  test('verifies and authenticates token', async () => {
    const { token } = await service.register('Jane', 'jane@test.com', 'password');
    const decoded = service.verifyToken(token);
    expect(decoded?.email).toBe('jane@test.com');
  });
});
