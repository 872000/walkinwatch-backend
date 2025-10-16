import type { AppointmentDTO, ClinicDTO, UserDTO } from '@walkinwatch/common/types';
import type { Db } from 'mongodb';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer: MongoMemoryServer;
let mongoClient: MongoClient;
let db: Db;

/**
 * Setup in-memory MongoDB for testing
 */
export async function setupTestDb(): Promise<Db> {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  mongoClient = await MongoClient.connect(uri);
  db = mongoClient.db('test');
  return db;
}

/**
 * Teardown test database
 */
export async function teardownTestDb(): Promise<void> {
  if (mongoClient) {
    await mongoClient.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
}

/**
 * Clear all collections in test database
 */
export async function clearTestDb(): Promise<void> {
  if (db) {
    const collections = await db.collections();
    await Promise.all(collections.map(collection => collection.deleteMany({})));
  }
}

/**
 * Create test user data
 */
export function createTestUser(overrides?: Partial<UserDTO>): UserDTO {
  return {
    id: '507f1f77bcf86cd799439011',
    email: 'test@example.com',
    passwordHash: '$2b$10$YourHashedPasswordHere',
    name: 'Test User',
    isAdmin: false,
    roles: ['staff'],
    ...overrides,
  };
}

/**
 * Create test appointment data
 */
export function createTestAppointment(overrides?: Partial<AppointmentDTO>): AppointmentDTO {
  const now = new Date();
  const startTime = new Date(now.getTime() + 3600000); // 1 hour from now

  return {
    id: '507f1f77bcf86cd799439012',
    clinicId: 'clinic-1',
    createdBy: 'patient-1',
    patientId: 'patient-1',
    startTime,
    durationMinutes: 30,
    status: 'SCHEDULED',
    waitTime: 0,
    providerId: null,
    providerName: null,
    patientName: 'John Doe',
    reasonCode: 'ROUTINE',
    contactInfo: 'john@example.com',
    notes: 'Regular checkup',
    checkInTime: undefined,
    serviceStartTime: undefined,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  } as AppointmentDTO;
}

export function createTestClinic(overrides?: Partial<ClinicDTO>): ClinicDTO {
  return {
    id: 'clinic-1',
    code: 'clinic-1',
    name: 'Downtown Clinic',
    timezone: 'America/Toronto',
    phoneNumber: '555-555-0100',
    addressLine1: '123 Main Street',
    addressLine2: null,
    city: 'Toronto',
    province: 'ON',
    postalCode: 'M5J 2N8',
    country: 'Canada',
    isActive: true,
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/**
 * Create test walk-in data
 */
export function createTestWalkIn(overrides?: any): any {
  const now = new Date();

  return {
    id: '507f1f77bcf86cd799439013',
    token: 'W001',
    patientName: 'Jane Smith',
    reason: 'Urgent care',
    priority: 'STANDARD',
    status: 'WAITING',
    issuedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/**
 * Create test wait time data
 */
export function createTestWaitTime(overrides?: any): any {
  const now = new Date();

  return {
    id: '507f1f77bcf86cd799439014',
    averageMinutes: 15,
    lastUpdated: now,
    clinicId: 'clinic-1',
    ...overrides,
  };
}

/**
 * Mock Express Request object
 */
export function mockRequest(options?: any): any {
  return {
    body: {},
    query: {},
    params: {},
    headers: {},
    user: null,
    ...options,
  };
}

/**
 * Mock Express Response object
 */
export function mockResponse(): any {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.setHeader = jest.fn().mockReturnValue(res);
  return res;
}

/**
 * Mock Express Next function
 */
export function mockNext(): jest.Mock {
  return jest.fn();
}

/**
 * Wait for async operations to complete
 */
export function waitFor(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create authenticated request
 */
export function createAuthenticatedRequest(user: UserDTO, token: string): any {
  return mockRequest({
    user,
    headers: {
      authorization: `Bearer ${token}`,
    },
  });
}

/**
 * Assert error response
 */
export function assertErrorResponse(
  res: any,
  statusCode: number,
  errorCode?: string,
  messagePattern?: string | RegExp,
): void {
  expect(res.status).toHaveBeenCalledWith(statusCode);
  expect(res.json).toHaveBeenCalledWith(
    expect.objectContaining({
      error: expect.objectContaining({
        statusCode,
        ...(errorCode && { code: errorCode }),
        ...(messagePattern && {
          message: expect.stringMatching(messagePattern),
        }),
      }),
    }),
  );
}

/**
 * Assert success response
 */
export function assertSuccessResponse(
  res: any,
  statusCode: number = 200,
  data?: any,
): void {
  expect(res.status).toHaveBeenCalledWith(statusCode);

  if (data !== undefined) {
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining(data),
    );
  }
}

/**
 * Generate random email
 */
export function randomEmail(): string {
  return `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}@example.com`;
}

/**
 * Generate random MongoDB ObjectId
 */
export function randomObjectId(): string {
  const timestamp = Math.floor(Date.now() / 1000).toString(16);
  const randomHex = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
  return timestamp + randomHex;
}
