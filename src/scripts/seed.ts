/* eslint-disable max-lines */
/**
 * Database seeding script for development
 * Run with: npm run seed
 */

import { resolve } from 'path';

import { DEFAULT_CLINIC_BOOKING_HORIZON_DAYS, DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
import type {
  ClinicAvailabilitySlot,
  ClinicDTO,
} from '@walkinwatch/common/types';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import type { Db, MongoClientOptions } from 'mongodb';
import { MongoClient, ObjectId } from 'mongodb';

// Load environment variables
dotenv.config({ path: resolve(__dirname, '../../.env') });

interface SeedUser {
  _id: ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  isAdmin: boolean;
  roles: string[];
  createdAt: Date;
  updatedAt: Date;
}

interface SeedAppointment {
  _id: ObjectId;
  clinicId: string;
  createdBy: string;
  patientId: string;
  startTime: Date;
  durationMinutes: number;
  status: string;
  waitTime?: number;
  providerId?: string | null;
  providerName?: string | null;
  patientName?: string | null;
  reasonCode?: string | null;
  notes?: string | null;
  contactInfo?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface SeedClinic extends Omit<ClinicDTO, 'id'> {
  _id: string;
}

type SlotDefinition = {
  hour: number;
  minute: number;
  label: string;
};

type TimeZoneDateParts = {
  year: number;
  month: number;
  day: number;
};

const formatLabel = (hour: number, minute: number): string => {
  const period = hour >= 12 ? 'PM' : 'AM';
  const normalizedHour = ((hour + 11) % 12) + 1;
  const minuteLabel = minute.toString().padStart(2, '0');
  return `${normalizedHour}:${minuteLabel} ${period}`;
};

const parseInteger = (value: string | undefined | null): number | null => {
  if (!value) {
    return null;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const resolvedMaxDays = Math.max(
  1,
  parseInteger(process.env.APPOINTMENT_MAX_DAYS_IN_ADVANCE) ?? DEFAULT_CLINIC_BOOKING_HORIZON_DAYS,
);
const CLINIC_AVAILABILITY_DAYS = Math.max(
  1,
  parseInteger(process.env.SEED_CLINIC_DAYS) ?? resolvedMaxDays,
);

const createSlotTemplates = (startHour: number, endHour: number): SlotDefinition[] => {
  const templates: SlotDefinition[] = [];

  for (let hour = startHour; hour < endHour; hour += 1) {
    templates.push({ hour, minute: 0, label: formatLabel(hour, 0) });
    templates.push({ hour, minute: 30, label: formatLabel(hour, 30) });
  }

  templates.push({ hour: endHour, minute: 0, label: formatLabel(endHour, 0) });

  return templates;
};

const SLOT_TEMPLATES: SlotDefinition[] = createSlotTemplates(8, 20);

const getDatePartsForTimeZone = (date: Date, timeZone: string): TimeZoneDateParts => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const lookup: Record<string, string> = {};
  parts.forEach((part) => {
    if (part.type !== 'literal') {
      lookup[part.type] = part.value;
    }
  });

  const year = Number.parseInt(lookup.year ?? '', 10);
  const month = Number.parseInt(lookup.month ?? '', 10);
  const day = Number.parseInt(lookup.day ?? '', 10);

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new Error(`Unable to resolve timezone date parts for ${timeZone}`);
  }

  return { year, month, day };
};

const parseShortOffsetMinutes = (date: Date, timeZone: string): number => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'shortOffset',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const timeZoneName = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT+00:00';
  const match = timeZoneName.match(/(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?/i);

  if (!match) {
    return 0;
  }

  const [, sign, hours, minutes] = match;
  const offsetHours = Number.parseInt(hours, 10);
  const offsetMinutes = minutes ? Number.parseInt(minutes, 10) : 0;
  const multiplier = sign === '-' ? -1 : 1;

  if (!Number.isFinite(offsetHours) || !Number.isFinite(offsetMinutes)) {
    return 0;
  }

  return multiplier * ((offsetHours * 60) + offsetMinutes);
};

const createZonedDate = (
  timeZone: string,
  dateParts: TimeZoneDateParts,
  hour: number,
  minute: number,
): Date => {
  const localMillis = Date.UTC(
    dateParts.year,
    dateParts.month - 1,
    dateParts.day,
    hour,
    minute,
    0,
    0,
  );

  let candidateMillis = localMillis;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const offsetMinutes = parseShortOffsetMinutes(new Date(candidateMillis), timeZone);
    const adjustedMillis = localMillis - (offsetMinutes * 60 * 1000);
    if (adjustedMillis === candidateMillis) {
      break;
    }
    candidateMillis = adjustedMillis;
  }

  return new Date(candidateMillis);
};

const BUSY_SLOT_PATTERNS: number[][] = [
  [2, 6, 10, 15, 19, 23],
  [1, 5, 9, 13, 18, 22],
  [3, 7, 11, 16, 20, 24],
  [0, 4, 8, 12, 17, 21],
];

const hasMongoCredentials = (uri: string): boolean => {
  try {
    const parsed = new URL(uri);
    return Boolean(parsed.username || parsed.password);
  } catch {
    return /\/\/[^@]+@/.test(uri);
  }
};

const resolveMongoConnection = (): { uri: string; options: MongoClientOptions } => {
  const connectionString = (process.env.MONGO_CONNECTION_STRING || process.env.MONGO_URL || '').trim();
  const username = (process.env.MONGO_USERNAME || process.env.MONGO_USER || '').trim();
  const password = (process.env.MONGO_PASSWORD || process.env.MONGO_PASS || '').trim();
  const host = process.env.MONGO_HOST || 'localhost';
  const port = process.env.MONGO_PORT || '27017';
  const database = process.env.MONGO_DATABASE || 'walkinwatch';

  const options: MongoClientOptions = {};

  if (connectionString) {
    if (username && password && !hasMongoCredentials(connectionString)) {
      options.auth = { username, password };
    }

    return { uri: connectionString, options };
  }

  const credentials =
    username && password
      ? `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`
      : '';

  const uri = `mongodb://${credentials}${host}:${port}/${database}`;

  return { uri, options };
};

const generateClinicTimeSlots = (
  seedOffset: number,
  timeZone: string,
  totalDays: number = CLINIC_AVAILABILITY_DAYS,
): ClinicAvailabilitySlot[] => {
  const start = new Date();
  start.setUTCHours(12, 0, 0, 0);

  const slots: ClinicAvailabilitySlot[] = [];
  const totalSlots = SLOT_TEMPLATES.length;
  const daysToGenerate = Math.max(1, totalDays);

  for (let day = 0; day < daysToGenerate; day += 1) {
    const busyPattern = BUSY_SLOT_PATTERNS[(seedOffset + day) % BUSY_SLOT_PATTERNS.length];
    // Nudge the busy slot pattern per clinic and day so each clinic feels unique but repeatable.
    const patternShift = (seedOffset * 3 + day * 2) % totalSlots;
    const busyIndexes = new Set(
      busyPattern.map((index) => (index + patternShift) % totalSlots),
    );

    SLOT_TEMPLATES.forEach((template, index) => {
      const dayReference = new Date(start);
      dayReference.setUTCDate(start.getUTCDate() + day);
      const dateParts = getDatePartsForTimeZone(dayReference, timeZone);
      const slotDate = createZonedDate(timeZone, dateParts, template.hour, template.minute);

      const isAvailable = !busyIndexes.has(index);

      slots.push({
        date: slotDate.toISOString(),
        time: template.label,
        isAvailable,
      });
    });
  }

  return slots;
};

class DatabaseSeeder {
  private db: Db | null = null;
  private client: MongoClient | null = null;

  async connect(): Promise<void> {
    const { uri, options } = resolveMongoConnection();

    console.log('🔗 Connecting to MongoDB...');
    this.client = new MongoClient(uri, Object.keys(options).length ? options : undefined);
    await this.client.connect();
    this.db = this.client.db(process.env.MONGO_DATABASE || 'walkinwatch');
    console.log('✅ Connected to MongoDB');
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      console.log('🔌 Disconnected from MongoDB');
    }
  }

  async clearCollections(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    console.log('🧹 Clearing existing data...');
    await Promise.all([
      this.db.collection('users').deleteMany({}),
      this.db.collection('appointments').deleteMany({}),
      this.db.collection('clinics').deleteMany({}),
      this.db.collection('walkIns').deleteMany({}),
      this.db.collection('sessions').deleteMany({}),
      this.db.collection('auditLogs').deleteMany({}),
    ]);
    console.log('✅ Collections cleared');
  }

  async seedUsers(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    console.log('👤 Creating test users...');

    // Generate password hash for all test users
    const testPassword = 'Test123!@#';
    const passwordHash = await bcrypt.hash(testPassword, 10);

    const users: SeedUser[] = [
      {
        _id: new ObjectId('507f1f77bcf86cd799439011'),
        email: 'admin@walkinwatch.test',
        passwordHash,
        name: 'Admin User',
        isAdmin: true,
        roles: ['admin', 'staff'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439012'),
        email: 'staff@walkinwatch.test',
        passwordHash,
        name: 'Staff Member',
        isAdmin: false,
        roles: ['staff'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439013'),
        email: 'viewer@walkinwatch.test',
        passwordHash,
        name: 'Viewer User',
        isAdmin: false,
        roles: ['viewer'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439014'),
        email: 'demo@walkinwatch.test',
        passwordHash,
        name: 'Demo User',
        isAdmin: false,
        roles: ['staff'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439015'),
        email: 'doctor@walkinwatch.test',
        passwordHash,
        name: 'Dr. Jane Smith',
        isAdmin: false,
        roles: ['provider', 'staff'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const userOperations = users.map((user) => ({
      replaceOne: {
        filter: { _id: user._id },
        replacement: user,
        upsert: true,
      },
    }));

    await this.db.collection('users').bulkWrite(userOperations, { ordered: false });
    console.log(`✅ Seeded ${users.length} test users`);
  }

  async seedClinics(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    console.log('🏥 Creating clinic directory...');

    const now = new Date();
    const clinics: SeedClinic[] = [
      {
        _id: DEFAULT_CLINIC_ID,
        code: DEFAULT_CLINIC_ID,
        name: "Queen's Medical & Pharmacy",
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-0123',
        addressLine1: '123 Queen Street',
        city: 'Oakville',
        province: 'ON',
        postalCode: 'L6H 2A1',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.4690,
            longitude: -79.7000,
          },
          waitTimeMinutes: 20,
          rating: 4.5,
          numberOfRatings: 128,
          imageUrl: 'https://lh3.googleusercontent.com/p/AF1QipPv3IZfZYJYWw7fZvXl5IkkBs1kP_DV7v6_wj7h=s680-w680-h510',
          services: ['Walk-in Clinic', 'Pharmacy', 'Lab Services', 'Vaccinations'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(1, 'America/Toronto'),
        },
      },
      {
        _id: 'oakville-trafalgar-memorial-hospital',
        code: 'oakville-trafalgar-memorial-hospital',
        name: 'Oakville Trafalgar Memorial Hospital',
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-0456',
        addressLine1: '3001 Hospital Gate',
        city: 'Oakville',
        province: 'ON',
        postalCode: 'L6M 0L8',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.4670,
            longitude: -79.6900,
          },
          waitTimeMinutes: 45,
          rating: 4.2,
          numberOfRatings: 356,
          imageUrl: 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=800',
          services: ['Emergency', 'Urgent Care', 'Diagnostics', 'Surgery'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(2, 'America/Toronto'),
        },
      },
      {
        _id: 'trafalgar-medical-clinic',
        code: 'trafalgar-medical-clinic',
        name: 'Trafalgar Medical Clinic',
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-0789',
        addressLine1: '1235 Trafalgar Road',
        city: 'Oakville',
        province: 'ON',
        postalCode: 'L6H 3P1',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.4700,
            longitude: -79.6800,
          },
          waitTimeMinutes: 75,
          rating: 4.0,
          numberOfRatings: 89,
          imageUrl: 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?w=800',
          services: ['Family Practice', 'Walk-in Clinic', 'Pediatrics'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(3, 'America/Toronto'),
        },
      },
      {
        _id: 'oakville-walk-in-clinic',
        code: 'oakville-walk-in-clinic',
        name: 'Oakville Walk-In Clinic',
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-0321',
        addressLine1: '789 Kerr Street',
        city: 'Oakville',
        province: 'ON',
        postalCode: 'L6K 3C6',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.4650,
            longitude: -79.7100,
          },
          waitTimeMinutes: 30,
          rating: 3.8,
          numberOfRatings: 167,
          imageUrl: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=800',
          services: ['Walk-in Clinic', 'Minor Procedures', 'Vaccinations'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(4, 'America/Toronto'),
        },
      },
      {
        _id: 'burlington-medical-centre',
        code: 'burlington-medical-centre',
        name: 'Burlington Medical Centre',
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-9876',
        addressLine1: '456 Guelph Line',
        city: 'Burlington',
        province: 'ON',
        postalCode: 'L7R 3M4',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.3800,
            longitude: -79.7650,
          },
          waitTimeMinutes: 25,
          rating: 4.3,
          numberOfRatings: 234,
          imageUrl: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=800',
          services: ['Walk-in Clinic', 'Family Practice', 'Lab Services', 'X-Ray'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(5, 'America/Toronto'),
        },
      },
      {
        _id: 'mississauga-urgent-care',
        code: 'mississauga-urgent-care',
        name: 'Mississauga Urgent Care',
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-6543',
        addressLine1: '2345 Hurontario Street',
        city: 'Mississauga',
        province: 'ON',
        postalCode: 'L5B 2E6',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.5900,
            longitude: -79.6500,
          },
          waitTimeMinutes: 35,
          rating: 4.1,
          numberOfRatings: 412,
          imageUrl: 'https://images.unsplash.com/photo-1519494080410-f9aa76cb4283?w=800',
          services: ['Urgent Care', 'X-Ray', 'Lab Services', 'Minor Surgery'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(6, 'America/Toronto'),
        },
      },
      {
        _id: 'hamilton-health-clinic',
        code: 'hamilton-health-clinic',
        name: 'Hamilton Health Clinic',
        timezone: 'America/Toronto',
        phoneNumber: '(905) 555-8765',
        addressLine1: '567 Main Street West',
        city: 'Hamilton',
        province: 'ON',
        postalCode: 'L8P 1K6',
        country: 'CA',
        isActive: true,
        createdAt: now,
        updatedAt: now,
        metadata: {
          location: {
            latitude: 43.2500,
            longitude: -79.8700,
          },
          waitTimeMinutes: 50,
          rating: 3.9,
          numberOfRatings: 178,
          imageUrl: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800',
          services: ['Walk-in Clinic', 'Family Practice', 'Pediatrics', 'Mental Health'],
          isOpen: true,
          availableTimeSlots: generateClinicTimeSlots(7, 'America/Toronto'),
        },
      },
    ];

    const clinicOperations = clinics.map((clinic) => ({
      replaceOne: {
        filter: { _id: clinic._id },
        replacement: clinic,
        upsert: true,
      },
    }));

    await this.db.collection<SeedClinic>('clinics').bulkWrite(clinicOperations, { ordered: false });
    console.log(`✅ Seeded ${clinics.length} clinics`);
  }

  async seedAppointments(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    console.log('📅 Creating sample appointments...');

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);

    const demoPatientId = '507f1f77bcf86cd799439011';
    const demoStaffId = '507f1f77bcf86cd799439012';
    const demoProviderId = '507f1f77bcf86cd799439015';
    const clinicId = DEFAULT_CLINIC_ID ?? 'clinic-1';

    const appointments: SeedAppointment[] = [
      {
        _id: new ObjectId(),
        clinicId,
        createdBy: demoStaffId,
        patientId: demoPatientId,
        startTime: new Date(today.getTime() + 0 * 60 * 60 * 1000), // 9:00 AM
        durationMinutes: 30,
        status: 'SCHEDULED',
        waitTime: 0,
        providerId: demoProviderId,
        providerName: 'Dr. Jane Smith',
        patientName: 'John Doe',
        reasonCode: 'ANNUAL',
        contactInfo: 'john.doe@example.com',
        notes: 'First time patient',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId(),
        clinicId,
        createdBy: demoStaffId,
        patientId: demoPatientId,
        startTime: new Date(today.getTime() + 1 * 60 * 60 * 1000), // 10:00 AM
        durationMinutes: 15,
        status: 'SCHEDULED',
        waitTime: 0,
        providerId: demoProviderId,
        providerName: 'Dr. Jane Smith',
        patientName: 'Jane Wilson',
        reasonCode: 'FOLLOW_UP',
        contactInfo: '555-0101',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId(),
        clinicId,
        createdBy: demoStaffId,
        patientId: demoPatientId,
        startTime: new Date(today.getTime() + 2 * 60 * 60 * 1000), // 11:00 AM
        durationMinutes: 15,
        status: 'CHECKED_IN',
        waitTime: 5,
        providerId: demoProviderId,
        providerName: 'Dr. Jane Smith',
        patientName: 'Robert Johnson',
        reasonCode: 'IMMUNIZATION',
        contactInfo: 'robert.j@example.com',
        notes: 'Flu shot',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId(),
        clinicId,
        createdBy: demoStaffId,
        patientId: demoPatientId,
        startTime: new Date(today.getTime() + 3 * 60 * 60 * 1000), // 12:00 PM
        durationMinutes: 45,
        status: 'SCHEDULED',
        waitTime: 0,
        providerId: demoProviderId,
        providerName: 'Dr. Jane Smith',
        patientName: 'Emily Chen',
        reasonCode: 'CONSULT',
        contactInfo: '555-0102',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new ObjectId(),
        clinicId,
        createdBy: demoStaffId,
        patientId: demoPatientId,
        startTime: new Date(today.getTime() - 2 * 60 * 60 * 1000), // 7:00 AM (past)
        durationMinutes: 20,
        status: 'COMPLETED',
        waitTime: 8,
        providerId: demoProviderId,
        providerName: 'Dr. Jane Smith',
        patientName: 'Michael Brown',
        reasonCode: 'LAB_REVIEW',
        contactInfo: 'mbrown@example.com',
        notes: 'Results discussed',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    await this.db.collection('appointments').insertMany(appointments);
    console.log(`✅ Created ${appointments.length} sample appointments`);
  }

  async createIndexes(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    console.log('📇 Creating database indexes...');

    // User indexes
    await this.db.collection('users').createIndex({ email: 1 }, { unique: true });
    await this.db.collection('users').createIndex({ createdAt: -1 });

    // Clinic indexes
    await this.db.collection('clinics').createIndex({ code: 1 }, { unique: true });
    await this.db.collection('clinics').createIndex({ isActive: 1, name: 1 });

    // Appointment indexes
    await this.db.collection('appointments').createIndex({ startTime: 1 });
    await this.db.collection('appointments').createIndex({ status: 1 });
    await this.db.collection('appointments').createIndex({
      patientName: 'text',
      providerName: 'text',
      reasonCode: 'text',
      notes: 'text',
    });

    // Walk-in indexes
    await this.db.collection('walkIns').createIndex({ status: 1, priority: -1, issuedAt: 1 });
    await this.db.collection('walkIns').createIndex({ token: 1 }, { unique: true, sparse: true });

    // Session indexes
    await this.db.collection('sessions').createIndex({ userId: 1 });
    await this.db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

    // Audit log indexes
    await this.db.collection('auditLogs').createIndex({ userId: 1, timestamp: -1 });
    await this.db.collection('auditLogs').createIndex({ event: 1 });

    console.log('✅ Indexes created');
  }

  async seed(): Promise<void> {
    try {
      await this.connect();

      if (process.env.NODE_ENV === 'production') {
        console.log('⚠️  Production environment detected. Seeding skipped.');
        return;
      }

      const shouldClear = process.argv.includes('--clear') || process.argv.includes('-c');

      if (shouldClear) {
        await this.clearCollections();
      }

      await this.seedUsers();
      await this.seedClinics();
      await this.seedAppointments();
      await this.createIndexes();

      console.log('\n🎉 Database seeding completed!');
      console.log('\n📝 Test Credentials:');
      console.log('═══════════════════════════════════════');
      console.log('Email                        | Password');
      console.log('────────────────────────────────────────');
      console.log('admin@walkinwatch.test      | Test123!@#');
      console.log('staff@walkinwatch.test      | Test123!@#');
      console.log('viewer@walkinwatch.test     | Test123!@#');
      console.log('demo@walkinwatch.test       | Test123!@#');
      console.log('doctor@walkinwatch.test     | Test123!@#');
      console.log('═══════════════════════════════════════');
      console.log('\n💡 All test emails use .test TLD to prevent accidental emails');

    } catch (error) {
      console.error('❌ Seeding failed:', error);
      process.exit(1);
    } finally {
      await this.disconnect();
    }
  }
}

// Run the seeder
const seeder = new DatabaseSeeder();
void seeder.seed();
