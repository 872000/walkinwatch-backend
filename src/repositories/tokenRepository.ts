// // import { Db } from "mongodb";

// // export class TokenRepository {
// //   private collection;

// //   constructor(private db: Db) {
// //     this.collection = this.db.collection("tokens");
// //   }

// //   async createToken(data: { clinicId: string; patientName?: string; tokenNumber: number }) {
// //     const result = await this.collection.insertOne({
// //       ...data,
// //       createdAt: new Date(),
// //     });
// //     return result.insertedId;
// //   }

// //   async getNextTokenNumber(clinicId: string): Promise<number> {
// //     const count = await this.collection.countDocuments({ clinicId });
// //     return count + 1;
// //   }
// // }

// import { Db } from "mongodb";

// export class TokenRepository {
//   private collection;

//   constructor(private db: Db) {
//     this.collection = this.db.collection("tokens");
//   }

//   async getLastTokenForClinic(clinicId: string) {
//     return this.collection
//       .find({ clinicId })
//       .sort({ createdAt: -1 })
//       .limit(1)
//       .toArray();
//   }

//   async createToken(data: any) {
//     return this.collection.insertOne(data);
//   }
// }


// import { Db } from "mongodb";
// import type { TokenData } from "@/services/tokenService";

// export class TokenRepository {
//   private collection;

//   constructor(private db: Db) {
//     this.collection = this.db.collection("tokens");
//     // Optional but recommended:
//     this.collection.createIndex({ clinicId: 1, createdAt: -1 });
//   }

//   getLastTokenForClinic(clinicId: string) {
//     return this.collection.find({ clinicId }).sort({ createdAt: -1 }).limit(1).toArray();
//   }

//   createToken(data: TokenData) {
//     return this.collection.insertOne(data);
//   }

//   // (for future queue/list)
//   listByClinic(clinicId: string) {
//     return this.collection.find({ clinicId }).sort({ createdAt: -1 }).toArray();
//   }
// }


// import { Db } from "mongodb";
// import type { TokenData } from "@/services/tokenService";

// export class TokenRepository {
//   private collection;

//   constructor(private db: Db) {
//     this.collection = this.db.collection("tokens");
//     this.collection.createIndex({ clinicId: 1, createdAt: -1 });
//   }

//   // ✅ Get the last token for a clinic (for token numbering)
//   getLastTokenForClinic(clinicId: string) {
//     return this.collection.find({ clinicId }).sort({ createdAt: -1 }).limit(1).toArray();
//   }

//   // ✅ Create a new token
//   createToken(data: TokenData) {
//     return this.collection.insertOne(data);
//   }

//   // ✅ List all tokens for a given clinic
//   findByClinicId(clinicId: string) {
//     return this.collection.find({ clinicId }).sort({ createdAt: -1 }).toArray();
//   }

//   // ✅ (optional) Update token status later (for Mark Served/Cancel)
//   async updateStatus(id: string, status: string) {
//     const { ObjectId } = require("mongodb");
//     return this.collection.updateOne(
//       { _id: new ObjectId(id) },
//       { $set: { status } }
//     );
//   }
// }



import type { Db } from 'mongodb';
import { ObjectId } from 'mongodb';

import type { TokenData } from '@/services/tokenService';

export class TokenRepository {
  private collection;

  constructor(private db: Db) {
    this.collection = this.db.collection('tokens');

    // Recommended index for fastest lookup
    void this.collection.createIndex({ clinicId: 1, createdAt: -1 });
  }

  /** Get last issued token for a clinic */
  getLastTokenForClinic(clinicId: string) {
    return this.collection
      .find({ clinicId })
      .sort({ createdAt: -1 })
      .limit(1)
      .toArray();
  }

  /** Create new token */
  createToken(data: TokenData) {
    return this.collection.insertOne(data);
  }

  /** List tokens for a clinic */
  findByClinicId(clinicId: string) {
    return this.collection.find({ clinicId }).sort({ createdAt: -1 }).toArray();
  }

  /** ⬅️ REQUIRED METHOD #1 (matches TokenService) */
  updateTokenStatus(id: string, status: string) {
    return this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status } },
    );
  }

  /** ⬅️ REQUIRED METHOD #2 (matches TokenService) */
  deleteToken(id: string) {
    return this.collection.deleteOne({ _id: new ObjectId(id) });
  }
}
