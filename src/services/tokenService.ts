// import { TokenRepository } from "@/repositories/tokenRepository";
// // import { PrismaClient } from "@prisma/client";



// export interface TokenData {
//   clinicId: string;
//   patientName: string;
//   tokenNumber: string;
//   status: "WAITING" | "SERVED" | "CANCELLED";
//   createdAt: Date;
//   issuedAt: Date; // ✅ Added field
// }


// export class TokenService {
//   constructor(
//     // private prisma: PrismaClient,
//     private tokenRepository: TokenRepository
//   ) {}

//   async generateTokenNumber(clinicId: string): Promise<string> {
//     const last = await this.tokenRepository.getLastTokenForClinic(clinicId);
//     let next = 1;

//     if (last.length > 0) {
//       const lastNum = parseInt(last[0].tokenNumber.split("-").pop() || "0", 10);
//       next = lastNum + 1;
//     }

//     const prefix = clinicId.toUpperCase().slice(0, 3);
//     return `${prefix}-${String(next).padStart(3, "0")}`;
//   }

//   // async createToken(data: any) {
//   //   return this.prisma.token.create({
//   //     data: {
//   //       clinicId: data.clinicId,
//   //       patientName: data.patientName,
//   //       reason: data.reason,
//   //       status: "pending",
//   //       createdAt: new Date(data.timestamp),
//   //     },
//   //   });
//   // }

//   async updateToken(tokenId: string, status: string) {
//     return this.prisma.token.update({
//       where: { id: tokenId },
//       data: { status },
//     });
//   }

//   async deleteToken(tokenId: string) {
//     return this.prisma.token.delete({
//       where: { id: tokenId },
//     });
//   }

//     // async createToken(clinicId: string, patientName?: string): Promise<TokenData> {
//     // const tokenNumber = await this.generateTokenNumber(clinicId);
//     // const now = new Date();

//     // const record: TokenData = {
//     //     clinicId,
//     //     patientName: patientName?.trim() || "Anonymous",
//     //     tokenNumber,
//     //     status: "WAITING",
//     //     createdAt: now,
//     //     issuedAt: now, // ✅ added
//     // };

//     // // Insert into DB
//     // await this.tokenRepository.createToken(record);

//     // // ✅ Return the full record directly (ignore InsertOneResult)
//     // return record;
//     // }

//     async createToken(clinicId: string, patientName?: string): Promise<TokenData> {
//       const tokenNumber = await this.generateTokenNumber(clinicId);
//       const record: TokenData = {
//         clinicId,
//         patientName: patientName?.trim() || "Anonymous",
//         tokenNumber,
//         status: "WAITING",
//         createdAt: new Date(),
//         issuedAt: new Date(),
//       };

//       await this.tokenRepository.createToken(record);
//       return record;
//     }


// }




//2nd version 

// import { TokenRepository } from "@/repositories/tokenRepository";

// export interface TokenData {
//   clinicId: string;
//   patientName: string;
//   tokenNumber: string;
//   status: "WAITING" | "SERVED" | "CANCELLED";
//   createdAt: Date;
// }

// export class TokenService {
//   constructor(private tokenRepository: TokenRepository) {}

//   async generateTokenNumber(clinicId: string): Promise<string> {
//     const last = await this.tokenRepository.getLastTokenForClinic(clinicId);
//     let next = 1;
//     if (last.length > 0) {
//       const lastNum = parseInt(last[0].tokenNumber.split("-").pop() || "0", 10);
//       next = lastNum + 1;
//     }
//     const prefix = clinicId.toUpperCase().slice(0, 3);
//     return `${prefix}-${String(next).padStart(3, "0")}`;
//   }

//   async createToken(clinicId: string, patientName?: string): Promise<TokenData> {
//     const tokenNumber = await this.generateTokenNumber(clinicId);
//     const record: TokenData = {
//       clinicId,
//       patientName: patientName?.trim() || "Anonymous",
//       tokenNumber,
//       status: "WAITING",
//       createdAt: new Date(),
//     };
//     await this.tokenRepository.createToken(record);
//     return record;
//   }
// }

///* 1st version

// import { TokenRepository } from "@/repositories/tokenRepository";

// export interface TokenData {
//   clinicId: string;
//   patientName: string;
//   tokenNumber: string;
//   status: string;
//   createdAt: Date;
// }

// export class TokenService {
//   constructor(private tokenRepository: TokenRepository) {}

//   /**
//    * Generates the next token number for a clinic.
//    * Format: {CLINIC_PREFIX}-{SEQUENTIAL_NUMBER}, e.g., QMP-001
//    */
//   async generateTokenNumber(clinicId: string): Promise<string> {
//     const lastTokens = await this.tokenRepository.getLastTokenForClinic(clinicId);
//     let newNumber = 1;

//     if (lastTokens.length > 0) {
//       const lastToken = lastTokens[0].tokenNumber;
//       const lastNum = parseInt(lastToken.split("-").pop() || "0", 10);
//       newNumber = lastNum + 1;
//     }

//     // Example: QMP-001
//     const prefix = clinicId.toUpperCase().slice(0, 3);
//     return `${prefix}-${String(newNumber).padStart(3, "0")}`;
//   }

//   /**
//    * Creates and stores a new token for a given clinic and patient.
//    */
//   async createToken(clinicId: string, patientName?: string): Promise<TokenData> {
//     const tokenNumber = await this.generateTokenNumber(clinicId);

//     const tokenData: TokenData = {
//       clinicId,
//       patientName: patientName?.trim() || "Anonymous",
//       tokenNumber,
//       status: "WAITING",
//       createdAt: new Date(),
//     };

//     await this.tokenRepository.createToken(tokenData);
//     return tokenData;
//   }
// }





// import { TokenRepository } from "../repositories/tokenRepository";


// export class TokenService {
//   constructor(private tokenRepository: TokenRepository) {}

//   async generateTokenNumber(clinicId: string) {
//     const lastTokens = await this.tokenRepository.getLastTokenForClinic(clinicId);
//     let newNumber = 1;

//     if (lastTokens.length > 0) {
//       const lastToken = lastTokens[0].tokenNumber;
//       const lastNum = parseInt(lastToken.split("-").pop() || "0");
//       newNumber = lastNum + 1;
//     }

//     // Example: QMP-001, QMP-002, etc.
//     const prefix = clinicId.toUpperCase().slice(0, 3);
//     return `${prefix}-${String(newNumber).padStart(3, "0")}`;
//   }

//   async createToken(clinicId: string, patientName?: string) {
//     const tokenNumber = await this.generateTokenNumber(clinicId);

//     const tokenData = {
//       clinicId,
//       patientName: patientName || "Anonymous",
//       tokenNumber,
//       status: "WAITING",
//       createdAt: new Date(),
//     };

//     await this.tokenRepository.createToken(tokenData);
//     return tokenData;
//   }
// }



//3rd version :



import type { Server } from 'socket.io';

import type { TokenRepository } from '@/repositories/tokenRepository';

export interface TokenData {
  clinicId: string;
  patientName: string;
  tokenNumber: string;
  status: 'WAITING' | 'SERVED' | 'CANCELLED';
  createdAt: Date;
  issuedAt: Date;
}

export class TokenService {
  constructor(
    private tokenRepository: TokenRepository,
    private io?: Server,  // Optional WebSocket gateway
  ) {}

  /** Generate next token number e.g., QMP-001 -> QMP-002 */
  async generateTokenNumber(clinicId: string): Promise<string> {
    const last = await this.tokenRepository.getLastTokenForClinic(clinicId);
    let next = 1;

    if (last.length > 0) {
      const lastNum = parseInt(last[0].tokenNumber.split('-').pop() || '0', 10);
      next = lastNum + 1;
    }

    const prefix = clinicId.toUpperCase().slice(0, 3);
    return `${prefix}-${String(next).padStart(3, '0')}`;
  }

  /** Creates a new token and broadcasts WebSocket event */
  async createToken(clinicId: string, patientName?: string): Promise<TokenData> {
    const tokenNumber = await this.generateTokenNumber(clinicId);
    const now = new Date();

    const record: TokenData = {
      clinicId,
      patientName: patientName?.trim() || 'Anonymous',
      tokenNumber,
      status: 'WAITING',
      createdAt: now,
      issuedAt: now,
    };

    await this.tokenRepository.createToken(record);

    this.io?.emit('token-created', record);

    return record;
  }

  /** Updates a token's status + WS broadcast */
  async updateTokenStatus(tokenId: string, status: TokenData['status']) {
    await this.tokenRepository.updateTokenStatus(tokenId, status);

    this.io?.emit('token-updated', { tokenId, status });
  }

  /** Deletes token + WS broadcast */
  async deleteToken(tokenId: string) {
    await this.tokenRepository.deleteToken(tokenId);

    this.io?.emit('token-deleted', { tokenId });
  }
}
