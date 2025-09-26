/**
 * Database seeding script for development
 * Run with: npm run seed
 */

import { MongoClient, Db, ObjectId } from 'mongodb';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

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
  patientName: string;
  provider: string;
  reason: string;
  startTime: Date;
  durationMinutes: number;
  status: string;
  contactInfo?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

class DatabaseSeeder {
  private db: Db | null = null;
  private client: MongoClient | null = null;

  async connect(): Promise<void> {
    // Build MongoDB URL - use authentication only if credentials are provided
    const mongoUrl = process.env.MONGO_URL ||
      (process.env.MONGO_USER && process.env.MONGO_PASSWORD
        ? `mongodb://${process.env.MONGO_USER}:${process.env.MONGO_PASSWORD}@${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DATABASE}`
        : `mongodb://${process.env.MONGO_HOST || 'localhost'}:${process.env.MONGO_PORT || '27017'}/${process.env.MONGO_DATABASE || 'walkinwatch'}`);

    console.log('🔗 Connecting to MongoDB...');
    this.client = new MongoClient(mongoUrl);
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
      this.db.collection('walkIns').deleteMany({}),
      this.db.collection('sessions').deleteMany({}),
      this.db.collection('auditLogs').deleteMany({})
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
        updatedAt: new Date()
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439012'),
        email: 'staff@walkinwatch.test',
        passwordHash,
        name: 'Staff Member',
        isAdmin: false,
        roles: ['staff'],
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439013'),
        email: 'viewer@walkinwatch.test',
        passwordHash,
        name: 'Viewer User',
        isAdmin: false,
        roles: ['viewer'],
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439014'),
        email: 'demo@walkinwatch.test',
        passwordHash,
        name: 'Demo User',
        isAdmin: false,
        roles: ['staff'],
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId('507f1f77bcf86cd799439015'),
        email: 'doctor@walkinwatch.test',
        passwordHash,
        name: 'Dr. Jane Smith',
        isAdmin: false,
        roles: ['provider', 'staff'],
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    await this.db.collection('users').insertMany(users);
    console.log(`✅ Created ${users.length} test users`);
  }

  async seedAppointments(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    console.log('📅 Creating sample appointments...');

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);

    const appointments: SeedAppointment[] = [
      {
        _id: new ObjectId(),
        patientName: 'John Doe',
        provider: 'Dr. Jane Smith',
        reason: 'Annual Checkup',
        startTime: new Date(today.getTime() + 0 * 60 * 60 * 1000), // 9:00 AM
        durationMinutes: 30,
        status: 'SCHEDULED',
        contactInfo: 'john.doe@example.com',
        notes: 'First time patient',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        patientName: 'Jane Wilson',
        provider: 'Dr. Jane Smith',
        reason: 'Follow-up Visit',
        startTime: new Date(today.getTime() + 1 * 60 * 60 * 1000), // 10:00 AM
        durationMinutes: 15,
        status: 'SCHEDULED',
        contactInfo: '555-0101',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        patientName: 'Robert Johnson',
        provider: 'Dr. Jane Smith',
        reason: 'Vaccination',
        startTime: new Date(today.getTime() + 2 * 60 * 60 * 1000), // 11:00 AM
        durationMinutes: 15,
        status: 'CHECKED_IN',
        contactInfo: 'robert.j@example.com',
        notes: 'Flu shot',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        patientName: 'Emily Chen',
        provider: 'Dr. Jane Smith',
        reason: 'Consultation',
        startTime: new Date(today.getTime() + 3 * 60 * 60 * 1000), // 12:00 PM
        durationMinutes: 45,
        status: 'SCHEDULED',
        contactInfo: '555-0102',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        _id: new ObjectId(),
        patientName: 'Michael Brown',
        provider: 'Dr. Jane Smith',
        reason: 'Blood Work Review',
        startTime: new Date(today.getTime() - 2 * 60 * 60 * 1000), // 7:00 AM (past)
        durationMinutes: 20,
        status: 'COMPLETED',
        contactInfo: 'mbrown@example.com',
        notes: 'Results discussed',
        createdAt: new Date(),
        updatedAt: new Date()
      }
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

    // Appointment indexes
    await this.db.collection('appointments').createIndex({ startTime: 1 });
    await this.db.collection('appointments').createIndex({ status: 1 });
    await this.db.collection('appointments').createIndex(
      { patientName: 'text', provider: 'text' }
    );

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
seeder.seed();