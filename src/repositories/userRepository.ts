import {
  Collection,
  Db,
  Document,
  ObjectId,
  WithId,
} from 'mongodb';

import { UserDTO } from '@walkinwatch/common/types';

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
    };
  }

  public async findAll(): Promise<UserDTO[]> {
    const users = await this.collection.find().toArray();
    return users.map(this.mapUser);
  }

  public async findById(id: string): Promise<UserDTO | null> {
    const user = await this.collection.findOne({ _id: new ObjectId(id) });
    return user ? this.mapUser(user) : null;
  }

  public async findByEmail(email: string): Promise<UserDTO | null> {
    const user = await this.collection.findOne({ email });
    return user ? this.mapUser(user) : null;
  }

  public async create(userDto: UserDTO): Promise<UserDTO> {
    const existingUser = await this.findByEmail(userDto.email);
    if (existingUser) {
      throw new DuplicateEmailError('Email already exists');
    }
    
    const { id, ...userWithoutId } = userDto;
    
    const result = await this.collection.insertOne(userWithoutId);
    return {
      id: result.insertedId.toString(),
      name: userWithoutId.name,
      email: userWithoutId.email
    };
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
      { returnDocument: 'after' }
    );
    return result?.value ? this.mapUser(result.value) : null;
  }

  public async delete(id: string): Promise<void> {
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }
}
