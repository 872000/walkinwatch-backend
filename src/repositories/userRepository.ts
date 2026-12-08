// import type { UserDTO } from '@walkinwatch/common/types';
// import type {
//   Collection,
//   Db,
//   Document,
//   WithId } from 'mongodb';
// import {
//   ObjectId,
// } from 'mongodb';

// import { DuplicateEmailError } from '../errors/duplicateEmailError';

// export class UserRepository {
//   private collection: Collection;

//   constructor(db: Db) {
//     this.collection = db.collection('users');
//   }

//   private mapUser(user: WithId<Document>): UserDTO {
//     return {
//       id: user._id.toString(),
//       name: user.name,
//       email: user.email,
//       isAdmin: user.isAdmin,
//       roles: user.roles,
//       token: user.token,
//       passwordHash: user.passwordHash,
//       lastLogin: user.lastLogin,
//       expiresAt: user.expiresAt,
//     };
//   }

//   public async findAll(): Promise<UserDTO[]> {
//     const users = await this.collection.find().toArray();
//     return users.map(user => this.mapUser(user));
//   }

//   public async findById(id: string): Promise<UserDTO | null> {
//     const user = await this.collection.findOne({ _id: new ObjectId(id) });
//     return user ? this.mapUser(user) : null;
//   }

//   public async findByEmail(email: string): Promise<UserDTO | null> {
//     const user = await this.collection.findOne({ email });
//     return user ? this.mapUser(user) : null;
//   }

//   public async create(userData: Omit<UserDTO, 'id'>): Promise<UserDTO> {
//     const result = await this.collection.insertOne(userData);
//     return this.mapUser({
//       _id: result.insertedId,
//       ...userData,
//     });
//   }

//   public async update(id: string, userDto: Partial<UserDTO>): Promise<UserDTO | null> {
//     if (userDto.email) {
//       const existingUser = await this.findByEmail(userDto.email);
//       if (existingUser && existingUser.id !== id) {
//         throw new DuplicateEmailError('Email already exists');
//       }
//     }

//     const result = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       { $set: userDto },
//       { returnDocument: 'after' },
//     );
//     return result ? this.mapUser(result) : null;
//   }

//   public async delete(id: string): Promise<boolean> {
//     const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
//     return result.deletedCount === 1;
//   }
// }


import type { UserDTO } from '@walkinwatch/common/types';
import type { Collection, Db, Document, WithId } from 'mongodb';
import { ObjectId } from 'mongodb';

import { DuplicateEmailError } from '../errors/duplicateEmailError';

export class UserRepository {
  private collection: Collection;

  constructor(db: Db) {
    this.collection = db.collection('users');
  }

  private mapUser(user: WithId<Document>): UserDTO {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
      roles: user.roles,
      passwordHash: user.passwordHash,
      lastLogin: user.lastLogin,
      expiresAt: user.expiresAt,
    };
  }

  public async findAll(): Promise<UserDTO[]> {
    const users = await this.collection.find().toArray();
    return users.map(user => this.mapUser(user));
  }

  public async findById(id: string): Promise<UserDTO | null> {
    const user = await this.collection.findOne({ _id: new ObjectId(id) });
    return user ? this.mapUser(user) : null;
  }

  public async findByEmail(email: string): Promise<UserDTO | null> {
    const user = await this.collection.findOne({ email });
    return user ? this.mapUser(user) : null;
  }

  public async create(userData: Omit<UserDTO, 'id'>): Promise<UserDTO> {
    const result = await this.collection.insertOne(userData);
    return this.mapUser({
      _id: result.insertedId,
      ...userData,
    });
  }

  public async update(id: string, userDto: Partial<UserDTO>): Promise<UserDTO | null> {
    if (userDto.email) {
      const existingUser = await this.findByEmail(userDto.email);
      if (existingUser && existingUser.id !== id) {
        throw new DuplicateEmailError('Email already exists');
      }
    }

    const result = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: userDto },
      { returnDocument: 'after' },
    );
    return result ? this.mapUser(result) : null;
  }

  public async delete(id: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }
}
