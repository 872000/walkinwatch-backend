import {
  Collection,
  Db,
  Document,
  ObjectId,
  WithId,
} from 'mongodb';

import { AppointmentDTO } from '@walkinwatch/common/types';

export class AppointmentRepository {
  private collection: Collection;

  constructor(db: Db) {
    this.collection = db.collection('appointments');
  }

  private mapAppointment(appointment: WithId<Document>): AppointmentDTO {
    const { _id, ...appointmentWithoutId } = appointment as WithId<Document> & Omit<AppointmentDTO, 'id'>;
    return {
      id: _id.toString(),
      ...appointmentWithoutId
    };
  }

  public async create(appointmentData: Omit<AppointmentDTO, 'id'>): Promise<AppointmentDTO> {
    const result = await this.collection.insertOne({
      ...appointmentData,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    return this.mapAppointment({ _id: result.insertedId, ...appointmentData });
  }

  public async findById(id: string): Promise<AppointmentDTO | null> {
    const appointment = await this.collection.findOne({ _id: new ObjectId(id) });
    return appointment ? this.mapAppointment(appointment) : null;
  }

  public async findByUserId(userId: string): Promise<AppointmentDTO[]> {
    const appointments = await this.collection.find({ userId }).toArray();
    return appointments.map(this.mapAppointment);
  }

  public async update(id: string, updateData: Partial<AppointmentDTO>): Promise<AppointmentDTO | null> {
    const result = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          ...updateData,
          updatedAt: new Date()
        } 
      },
      { returnDocument: 'after' }
    );
    return result ? this.mapAppointment(result) : null;
  }

  public async delete(id: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }

  public async findByClinicIdAndDateRange(
    clinicId: string,
    startDate: Date,
    endDate: Date
  ): Promise<AppointmentDTO[]> {
    const appointments = await this.collection.find({
      clinicId,
      date: {
        $gte: startDate,
        $lte: endDate
      }
    }).toArray();
    
    return appointments.map(this.mapAppointment);
  }
} 