// import type { ClinicDTO, CreateClinicDTO, UpdateClinicDTO } from '@walkinwatch/common/types';
// import type { Collection, Db, Document, Filter } from 'mongodb';
// import { ObjectId } from 'mongodb';

// import { logInfo, logWarn } from '../utils/logger';

// type ClinicDocument = Omit<ClinicDTO, 'id' | 'code'> & {
//   _id: string | ObjectId;
//   code?: string | null;
// };

// const mapClinic = ({ _id, code, ...rest }: ClinicDocument): ClinicDTO => {
//   const id = typeof _id === 'string' ? _id : _id.toString();
//   return {
//     id,
//     code: code ?? id,
//     ...rest,
//   };
// };

// export class ClinicRepository {
//   private collection: Collection<ClinicDocument>;

//   constructor(db: Db) {
//     this.collection = db.collection<ClinicDocument>('clinics');
//     void this.initializeCollection();
//   }

//   private normalizeRequired(value: string, field: string): string {
//     const trimmed = value.trim();
//     if (!trimmed) {
//       throw new Error(`${field} is required`);
//     }
//     return trimmed;
//   }

//   private normalizeOptional(value?: string | null): string | null {
//     if (value === undefined || value === null) {
//       return null;
//     }
//     const trimmed = value.trim();
//     return trimmed ? trimmed : null;
//   }

//   private buildIdFilters(id: string): Array<{ _id: string | ObjectId }> {
//     const normalized = id.trim();
//     if (!normalized) {
//       return [];
//     }

//     const filters: Array<{ _id: string | ObjectId }> = [{ _id: normalized }];

//     if (ObjectId.isValid(normalized)) {
//       filters.push({ _id: new ObjectId(normalized) });
//     }

//     return filters;
//   }

//   private async initializeCollection(): Promise<void> {
//     try {
//       const backfillResult = await this.collection.updateMany(
//         {
//           $or: [
//             { code: { $exists: false } },
//             { code: null },
//             { code: '' },
//           ],
//         } as Filter<ClinicDocument>,
//         [
//           {
//             $set: {
//               code: { $toString: '$_id' },
//             },
//           },
//         ] as Document[],
//       );

//       if (backfillResult.modifiedCount > 0) {
//         logInfo('Backfilled clinic codes for legacy records', { modifiedCount: backfillResult.modifiedCount });
//       }
//     } catch (error) {
//       logWarn('Unable to backfill clinic codes', {
//         error: error instanceof Error ? error.message : error,
//       });
//     }

//     try {
//       await this.collection.createIndex(
//         { code: 1 },
//         {
//           name: 'unique_clinic_code',
//           unique: true,
//           partialFilterExpression: { code: { $type: 'string', $ne: '' } },
//         },
//       );
//     } catch (error) {
//       logWarn('Failed to ensure clinic code index', {
//         error: error instanceof Error ? error.message : error,
//       });
//     }
//   }

//   public async findAll(): Promise<ClinicDTO[]> {
//     const clinics = await this.collection.find({}).sort({ name: 1 }).toArray();
//     return clinics.map(mapClinic);
//   }

//   public async findActive(): Promise<ClinicDTO[]> {
//     const clinics = await this.collection.find({ isActive: { $ne: false } }).sort({ name: 1 }).toArray();
//     return clinics.map(mapClinic);
//   }

//   public async findById(id: string): Promise<ClinicDTO | null> {
//     const filters = this.buildIdFilters(id);
//     if (filters.length === 0) {
//       return null;
//     }

//     const query: Filter<ClinicDocument> =
//       filters.length === 1 ? (filters[0] as Filter<ClinicDocument>) : ({ $or: filters } as Filter<ClinicDocument>);

//     const clinic = await this.collection.findOne(query);
//     return clinic ? mapClinic(clinic) : null;
//   }

//   public async findByCode(code: string): Promise<ClinicDTO | null> {
//     const normalizedCode = code.trim();
//     if (!normalizedCode) {
//       return null;
//     }

//     const clinic = await this.collection.findOne({ code: normalizedCode });
//     return clinic ? mapClinic(clinic) : null;
//   }

//   public async create(clinicData: CreateClinicDTO): Promise<ClinicDTO> {
//     const now = new Date();
//     const code = this.normalizeRequired(clinicData.code, 'Clinic code');
//     const document: ClinicDocument = {
//       _id: code,
//       code,
//       name: this.normalizeRequired(clinicData.name, 'Clinic name'),
//       timezone: this.normalizeRequired(clinicData.timezone, 'Clinic timezone'),
//       phoneNumber: this.normalizeOptional(clinicData.phoneNumber),
//       addressLine1: this.normalizeOptional(clinicData.addressLine1),
//       addressLine2: this.normalizeOptional(clinicData.addressLine2),
//       city: this.normalizeOptional(clinicData.city),
//       province: this.normalizeOptional(clinicData.province),
//       postalCode: this.normalizeOptional(clinicData.postalCode),
//       country: this.normalizeOptional(clinicData.country),
//       isActive: clinicData.isActive ?? true,
//       createdAt: now,
//       updatedAt: now,
//       metadata: clinicData.metadata ?? null,
//     };

//     await this.collection.insertOne(document);
//     return mapClinic(document);
//   }

//   public async update(id: string, updates: UpdateClinicDTO): Promise<ClinicDTO | null> {
//     const filters = this.buildIdFilters(id);
//     if (filters.length === 0) {
//       return null;
//     }

//     const query: Filter<ClinicDocument> =
//       filters.length === 1 ? (filters[0] as Filter<ClinicDocument>) : ({ $or: filters } as Filter<ClinicDocument>);

//     const normalizedUpdates: Partial<ClinicDocument> = {
//       ...updates,
//     };

//     if (updates.phoneNumber !== undefined) {
//       normalizedUpdates.phoneNumber = this.normalizeOptional(updates.phoneNumber);
//     }
//     if (updates.addressLine1 !== undefined) {
//       normalizedUpdates.addressLine1 = this.normalizeOptional(updates.addressLine1);
//     }
//     if (updates.addressLine2 !== undefined) {
//       normalizedUpdates.addressLine2 = this.normalizeOptional(updates.addressLine2);
//     }
//     if (updates.city !== undefined) {
//       normalizedUpdates.city = this.normalizeOptional(updates.city);
//     }
//     if (updates.province !== undefined) {
//       normalizedUpdates.province = this.normalizeOptional(updates.province);
//     }
//     if (updates.postalCode !== undefined) {
//       normalizedUpdates.postalCode = this.normalizeOptional(updates.postalCode);
//     }
//     if (updates.country !== undefined) {
//       normalizedUpdates.country = this.normalizeOptional(updates.country);
//     }
//     if (updates.name !== undefined) {
//       normalizedUpdates.name = this.normalizeRequired(updates.name, 'Clinic name');
//     }
//     if (updates.timezone !== undefined) {
//       normalizedUpdates.timezone = this.normalizeRequired(updates.timezone, 'Clinic timezone');
//     }
//     if (normalizedUpdates.metadata === undefined) {
//       delete (normalizedUpdates as Partial<Record<string, unknown>>).metadata;
//     }

//     const { value } = await this.collection.findOneAndUpdate(
//       query,
//       {
//         $set: {
//           ...normalizedUpdates,
//           updatedAt: new Date(),
//         },
//       },
//       { returnDocument: 'after', includeResultMetadata: true },
//     );

//     return value ? mapClinic(value) : null;
//   }

//   public async existsActive(id: string): Promise<boolean> {
//     const filters = this.buildIdFilters(id);
//     if (filters.length === 0) {
//       return false;
//     }

//     const query: Filter<ClinicDocument> =
//       filters.length === 1
//         ? ({ ...filters[0], isActive: { $ne: false } } as Filter<ClinicDocument>)
//         : ({ isActive: { $ne: false }, $or: filters } as Filter<ClinicDocument>);

//     const clinic = await this.collection.findOne(query, { projection: { _id: 1 } });
//     return Boolean(clinic);
//   }
// }


import type { ClinicDTO, CreateClinicDTO, UpdateClinicDTO } from '@walkinwatch/common/types';
import type { Collection, Db, Document, Filter } from 'mongodb';
import { ObjectId } from 'mongodb';

import { logInfo, logWarn } from '../utils/logger';

type ClinicDocument = Omit<ClinicDTO, 'id'> & {
  _id: string | ObjectId;
};

const mapClinic = ({ _id, code, ...rest }: ClinicDocument): ClinicDTO => {
  const id = typeof _id === 'string' ? _id : _id.toString();
  return {
    id,
    code: code ?? id,
    ...rest,
  };
};

export class ClinicRepository {
  private collection: Collection<ClinicDocument>;

  constructor(db: Db) {
    this.collection = db.collection<ClinicDocument>('clinics');
    void this.initializeCollection();
  }

  private normalizeRequired(value: string, field: string): string {
    const trimmed = value.trim();
    if (!trimmed) throw new Error(`${field} is required`);
    return trimmed;
  }

  private normalizeOptional(value?: string | null): string | null {
    if (value === undefined || value === null) return null;
    const trimmed = value.trim();
    return trimmed || null;
  }

  private buildIdFilters(id: string): Array<{ _id: string | ObjectId }> {
    const normalized = id.trim();
    if (!normalized) return [];
    const filters: Array<{ _id: string | ObjectId }> = [{ _id: normalized }];
    if (ObjectId.isValid(normalized)) filters.push({ _id: new ObjectId(normalized) });
    return filters;
  }

  // private async initializeCollection(): Promise<void> {
  //   try {
  //     const backfillResult = await this.collection.updateMany(
  //       { $or: [{ code: { $exists: false } }, { code: null }, { code: '' }] } as Filter<ClinicDocument>,
  //       [{ $set: { code: { $toString: '$_id' } } }] as Document[],
  //     );

  //     if (backfillResult.modifiedCount > 0) {
  //       logInfo('Backfilled clinic codes', { modifiedCount: backfillResult.modifiedCount });
  //     }
  //   } catch (error) {
  //     logWarn('Unable to backfill clinic codes', { error: error instanceof Error ? error.message : error });
  //   }

  //   try {
  //     // await this.collection.createIndex(
  //     //   { code: 1 },
  //     //   {
  //     //     name: 'unique_clinic_code',
  //     //     unique: true,
  //     //     partialFilterExpression: { code: { $type: 'string', $ne: '' } },
  //     //   },
  //     await this.collection.createIndex(
  //         { code: 1 },
  //         {
  //           name: 'unique_clinic_code',
  //           unique: true,
  //           // ✅ supported partial filter
  //           partialFilterExpression: { code: { $exists: true, $ne: '' } },
  //         }
  //       );

  //   } catch (error) {
  //     logWarn('Failed to ensure clinic code index', { error: error instanceof Error ? error.message : error });
  //   }
  // }


  //updated line :
  private async initializeCollection(): Promise<void> {
    try {
      const backfillResult = await this.collection.updateMany(
      { $or: [{ code: { $exists: false } }, { code: null }, { code: '' }] } as Filter<ClinicDocument>,
      [{ $set: { code: { $toString: '$_id' } } }] as Document[],
      );

      if (backfillResult.modifiedCount > 0) {
        logInfo('Backfilled clinic codes', { modifiedCount: backfillResult.modifiedCount });
      }
    } catch (error) {
      logWarn('Unable to backfill clinic codes', { error: error instanceof Error ? error.message : error });
    }

    try {
    // ✅ FIXED: MongoDB-safe partial index (no $ne)
      await this.collection.createIndex(
        { code: 1 },
        {
          name: 'unique_clinic_code',
          unique: true,
          partialFilterExpression: { code: { $exists: true } },
        },
      );
    } catch (error) {
      logWarn('Failed to ensure clinic code index', { error: error instanceof Error ? error.message : error });
    }
  }


  /** ✅ Fetch all clinics */
  public async findAll(): Promise<ClinicDTO[]> {
    const clinics = await this.collection.find({}).sort({ name: 1 }).toArray();
    return clinics.map(mapClinic);
  }

  /** ✅ Fetch active clinics */
  public async findActive(): Promise<ClinicDTO[]> {
    const clinics = await this.collection.find({ isActive: { $ne: false } }).sort({ name: 1 }).toArray();
    return clinics.map(mapClinic);
  }

  /** ✅ Find clinic by ID */
  public async findById(id: string): Promise<ClinicDTO | null> {
    const filters = this.buildIdFilters(id);
    if (filters.length === 0) return null;

    const query: Filter<ClinicDocument> =
      filters.length === 1 ? filters[0] : ({ $or: filters } as Filter<ClinicDocument>);

    const clinic = await this.collection.findOne(query);
    return clinic ? mapClinic(clinic) : null;
  }

  /** ✅ Find clinic by code */
  public async findByCode(code: string): Promise<ClinicDTO | null> {
    const normalized = code.trim();
    if (!normalized) return null;
    const clinic = await this.collection.findOne({ code: normalized });
    return clinic ? mapClinic(clinic) : null;
  }

  /** ✅ Create clinic safely */
  public async create(clinicData: CreateClinicDTO): Promise<ClinicDTO> {
    const now = new Date();
    const code = this.normalizeRequired(clinicData.code, 'Clinic code');
    const document: ClinicDocument = {
      _id: code,
      code,
      name: this.normalizeRequired(clinicData.name, 'Clinic name'),
      timezone: this.normalizeRequired(clinicData.timezone, 'Clinic timezone'),
      phoneNumber: this.normalizeOptional(clinicData.phoneNumber),
      addressLine1: this.normalizeOptional(clinicData.addressLine1),
      addressLine2: this.normalizeOptional(clinicData.addressLine2),
      city: this.normalizeOptional(clinicData.city),
      province: this.normalizeOptional(clinicData.province),
      postalCode: this.normalizeOptional(clinicData.postalCode),
      country: this.normalizeOptional(clinicData.country),
      isActive: clinicData.isActive ?? true,
      createdAt: now,
      updatedAt: now,
      metadata: clinicData.metadata ?? null,
    };

    await this.collection.insertOne(document);
    return mapClinic(document);
  }

  /** ✅ Update clinic safely */
  public async update(id: string, updates: UpdateClinicDTO): Promise<ClinicDTO | null> {
    const filters = this.buildIdFilters(id);
    if (filters.length === 0) return null;

    const query: Filter<ClinicDocument> =
      filters.length === 1 ? filters[0] : ({ $or: filters } as Filter<ClinicDocument>);

    const normalizedUpdates: Partial<ClinicDocument> = { ...updates };
    for (const field of ['phoneNumber', 'addressLine1', 'addressLine2', 'city', 'province', 'postalCode', 'country'] as const) {
      if (updates[field] !== undefined) {
        normalizedUpdates[field] = this.normalizeOptional(updates[field]);
      }
    }

    if (updates.name !== undefined) {
      normalizedUpdates.name = this.normalizeRequired(updates.name, 'Clinic name');
    }
    if (updates.timezone !== undefined) {
      normalizedUpdates.timezone = this.normalizeRequired(updates.timezone, 'Clinic timezone');
    }

    const result = await this.collection.findOneAndUpdate(
      query,
      { $set: { ...normalizedUpdates, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );

    const updatedDoc = (result as any)?.document ?? (result as any)?.value;
    return updatedDoc ? mapClinic(updatedDoc) : null;
  }

  /** ✅ Check if active clinic exists */
  public async existsActive(id: string): Promise<boolean> {
    const filters = this.buildIdFilters(id);
    if (filters.length === 0) return false;

    const query: Filter<ClinicDocument> =
      filters.length === 1
        ? ({ ...filters[0], isActive: { $ne: false } } as Filter<ClinicDocument>)
        : ({ isActive: { $ne: false }, $or: filters } as Filter<ClinicDocument>);

    const clinic = await this.collection.findOne(query, { projection: { _id: 1 } });
    return Boolean(clinic);
  }
}
