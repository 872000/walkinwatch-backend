import { UserRepository } from '@/repositories/userRepository';
import { UserDTO } from '@walkinwatch/common/types';

import { ValidationError } from '../errors/validationError';

export class UserService {
  constructor(private userRepository: UserRepository) {
    this.userRepository = userRepository;
  }

  private validateUserDTO(userDto: UserDTO): void {
    if (!userDto.email || !this.isValidEmail(userDto.email)) {
      throw new ValidationError('Invalid email format');
    }
    if (!userDto.name || userDto.name.trim().length < 2) {
      throw new ValidationError('Name must be at least 2 characters long');
    }
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  public async getAllUsers(): Promise<UserDTO[]> {
    return this.userRepository.findAll();
  }

  public async getUserById(id: string): Promise<UserDTO | null> {
    return this.userRepository.findById(id);
  }

  public async createUser(userDto: UserDTO): Promise<UserDTO> {
    this.validateUserDTO(userDto);
    return this.userRepository.create(userDto);
  }

  public async updateUser(id: string, userDto: Partial<UserDTO>): Promise<UserDTO | null> {
    if (userDto.email && !this.isValidEmail(userDto.email)) {
      throw new ValidationError('Invalid email format');
    }
    if (userDto.name && userDto.name.trim().length < 2) {
      throw new ValidationError('Name must be at least 2 characters long');
    }
    return this.userRepository.update(id, userDto);
  }

  public async deleteUser(id: string): Promise<void> {
    await this.userRepository.delete(id);
  }
} 