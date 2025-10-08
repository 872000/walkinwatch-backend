import {
  Collection,
  Db,
  Document,
  ObjectId,
  WithId,
} from 'mongodb';

import {
  AppointmentDTO,
  AppointmentStatus,
  CreateAppointmentDTO,
  UpdateAppointmentDTO,
} from '@walkinwatch/common/types';

const mapAppointment = (appointment: WithId<Document>): AppointmentDTO => {
  const { _id, ...rest } = appointment as WithId<Document> & Omit<AppointmentDTO, 'id'>;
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
  }

  public async create(
    appointmentData: CreateAppointmentDTO & { createdBy: string },
  ): Promise<AppointmentDTO> {
    const document = {
      ...appointmentData,
      startTime: new Date(appointmentData.startTime),
      durationMinutes: appointmentData.durationMinutes ?? 30,
      status: 'SCHEDULED' as AppointmentStatus,
      waitTime: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      checkInTime: undefined,
      serviceStartTime: undefined,
    } satisfies Omit<AppointmentDTO, 'id'>;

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

  public async update(
    id: string,
    updateData: UpdateAppointmentDTO,
  ): Promise<AppointmentDTO | null> {
    const { startTime, ...rest } = updateData;
    const updatePayload: Partial<Omit<AppointmentDTO, 'id'>> = {
      ...rest,
      updatedAt: new Date(),
    };
    if (startTime) {
      updatePayload.startTime = new Date(startTime);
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

  public async delete(id: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }
}
