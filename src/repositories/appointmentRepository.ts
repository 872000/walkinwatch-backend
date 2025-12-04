import type { AppointmentDTO, AppointmentStatus, UpdateAppointmentDTO } from '@walkinwatch/common/types';
import type {
  Collection,
  Db,
  Document,
  Filter,
  WithId,
} from 'mongodb';
import { ObjectId } from 'mongodb';

type AppointmentDocument = {
  clinicId: string;
  startTime: Date;
  durationMinutes: number;
  createdBy: string;
  patientId: string | null;
  providerId: string | null;
  reasonCode: string | null;
  notes: string | null;
  contactInfo: string | null;
  patientName?: string;
  providerName?: string | null;
  status: AppointmentStatus;
  waitTime: number;
  createdAt: Date;
  updatedAt: Date;
  checkInTime?: Date;
  serviceStartTime?: Date;
  bookingOwnerId: string;
};

const ACTIVE_STATUSES: AppointmentStatus[] = ['SCHEDULED', 'CHECKED_IN', 'IN_SESSION'];

const mapAppointment = (appointment: WithId<Document>): AppointmentDTO => {
  const { _id, bookingOwnerId: _bookingOwnerId, ...rest } = appointment as WithId<AppointmentDocument> & Omit<AppointmentDTO, 'id'> & { bookingOwnerId?: string };
  void _bookingOwnerId;
  return {
    id: _id.toString(),
    ...rest,
  };
};

export class AppointmentRepository {
  private collection: Collection;

  constructor(db: Db) {
    this.collection = db.collection('appointments');
    this.collection.createIndex({ clinicId: 1, startTime: 1 }).catch(() => {
      // index creation failure should not crash app; logged elsewhere if needed
    });
    this.collection.createIndex(
      { clinicId: 1, startTime: 1, bookingOwnerId: 1 },
      {
        name: 'unique_active_slot_per_owner',
        unique: true,
        partialFilterExpression: { bookingOwnerId: { $exists: true } },
      },
    ).catch(() => {
      // unique index conflicts are logged upstream; don't crash startup
    });
  }

  private buildOwnerConditions(userId: string): Document[] {
    const normalized = userId.trim();
    if (!normalized) {
      return [];
    }

    const conditions: Document[] = [
      { patientId: normalized },
      { createdBy: normalized },
      { bookingOwnerId: normalized },
    ];

    if (ObjectId.isValid(normalized)) {
      const objectId = new ObjectId(normalized);
      conditions.push({ patientId: objectId });
      conditions.push({ createdBy: objectId });
      conditions.push({ bookingOwnerId: objectId });
    }

    return conditions;
  }

  public async create(
    appointmentData: {
      clinicId: string;
      startTime: string;
      durationMinutes: number;
      createdBy: string;
      patientId: string | null;
      providerId: string | null;
      reasonCode: string | null;
      notes: string | null;
      contactInfo: string | null;
      patientName: string | null;
      providerName: string | null;
    },
  ): Promise<AppointmentDTO> {
    const bookingOwnerId = appointmentData.patientId ?? appointmentData.createdBy;

    const document: AppointmentDocument = {
      clinicId: appointmentData.clinicId,
      startTime: new Date(appointmentData.startTime),
      durationMinutes: appointmentData.durationMinutes,
      createdBy: appointmentData.createdBy,
      patientId: appointmentData.patientId,
      providerId: appointmentData.providerId,
      reasonCode: appointmentData.reasonCode,
      notes: appointmentData.notes,
      contactInfo: appointmentData.contactInfo,
      patientName: appointmentData.patientName ?? undefined,
      providerName: appointmentData.providerName ?? undefined,
      status: 'SCHEDULED' as AppointmentStatus,
      waitTime: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      checkInTime: undefined,
      serviceStartTime: undefined,
      bookingOwnerId,
    };

    const result = await this.collection.insertOne(document);
    return mapAppointment({ _id: result.insertedId, ...document });
  }

  public async findById(id: string): Promise<AppointmentDTO | null> {
    const appointment = await this.collection.findOne({ _id: new ObjectId(id) });
    return appointment ? mapAppointment(appointment) : null;
  }

  public async findByClinicId(clinicId: string): Promise<AppointmentDTO[]> {
    const appointments = await this.collection
      .find({ clinicId })
      .sort({ startTime: 1 })
      .toArray();
    return appointments.map(mapAppointment);
  }

  public async findByClinicIdForUser(clinicId: string, userId: string): Promise<AppointmentDTO[]> {
    const orConditions = this.buildOwnerConditions(userId);
    const appointments = await this.collection
      .find({
        clinicId,
        $or: orConditions,
      })
      .sort({ startTime: 1 })
      .toArray();

    return appointments.map(mapAppointment);
  }

  public async findByUserId(userId: string): Promise<AppointmentDTO[]> {
    const orConditions = this.buildOwnerConditions(userId);
    if (orConditions.length === 0) {
      return [];
    }

    const appointments = await this.collection
      .find({
        $or: orConditions,
      })
      .sort({ startTime: 1 })
      .toArray();

    return appointments.map(mapAppointment);
  }

  public async findAll(): Promise<AppointmentDTO[]> {
    const appointments = await this.collection
      .find({})
      .sort({ startTime: 1 })
      .toArray();

    return appointments.map(mapAppointment);
  }

  public async findByClinicIdAndDateRange(
    clinicId: string,
    start: Date,
    end: Date,
  ): Promise<AppointmentDTO[]> {
    const appointments = await this.collection
      .find({
        clinicId,
        startTime: {
          $gte: start,
          $lte: end,
        },
      })
      .sort({ startTime: 1 })
      .toArray();

    return appointments.map(mapAppointment);
  }

  public async findActiveByClinicAndStartTimeForOwners(
    clinicId: string,
    startTime: Date,
    ownerIds: string[],
    excludeAppointmentId?: string,
  ): Promise<AppointmentDTO | null> {
    const query: Filter<Document> = {
      clinicId,
      startTime,
      status: { $in: ACTIVE_STATUSES },
      $or: [
        { bookingOwnerId: { $in: ownerIds } },
        { patientId: { $in: ownerIds } },
        { createdBy: { $in: ownerIds } },
      ],
    };

    if (excludeAppointmentId) {
      query._id = { $ne: new ObjectId(excludeAppointmentId) };
    }

    const appointment = await this.collection.findOne(query);
    return appointment ? mapAppointment(appointment) : null;
  }

  public async hasActiveAppointment(
    clinicId: string,
    startTime: Date,
    excludeAppointmentId?: string,
  ): Promise<boolean> {
    const query: Filter<Document> = {
      clinicId,
      startTime,
      status: { $in: ACTIVE_STATUSES },
    };

    if (excludeAppointmentId) {
      query._id = { $ne: new ObjectId(excludeAppointmentId) };
    }

    const appointment = await this.collection.findOne(query, { projection: { _id: 1 } });
    return Boolean(appointment);
  }

  public async update(
    id: string,
    updateData: UpdateAppointmentDTO,
    bookingOwnerId?: string,
  ): Promise<AppointmentDTO | null> {
    const { startTime, ...rest } = updateData;
    const updatePayload: Partial<Omit<AppointmentDTO, 'id'>> = {
      ...rest,
      updatedAt: new Date(),
    };
    if (startTime) {
      updatePayload.startTime = new Date(startTime);
    }
    if (bookingOwnerId) {
      (updatePayload as Partial<AppointmentDocument>).bookingOwnerId = bookingOwnerId;
    }

    const result = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: updatePayload,
      },
      { returnDocument: 'after' },
    );

    return result ? mapAppointment(result) : null;
  }
    async markCheckedIn(id: string) {
    return this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "CHECKED_IN",
          checkedInAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );
  }

    public async findCheckedIn(clinicId: string) {
    const appointments = await this.collection
      .find({
        clinicId,
        status: "CHECKED_IN",
      })
      .sort({ startTime: 1 })
      .toArray();

    return appointments.map(mapAppointment);
  }



  public async delete(id: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }
}
