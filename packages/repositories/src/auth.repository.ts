import { BaseRepository } from './base.repository';
import { Prisma } from '@prisma/client';

export class AuthRepository extends BaseRepository {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  // --- Sessions ---
  async createSession(data: any) { return null; }
  async getSessionByToken(token: string) { return null; }
  async revokeSession(id: string) { return null; }

  // --- Tokens ---
  async createVerificationToken(userId: string, token: string, expiresAt: Date) { return null; }
  async getVerificationToken(token: string) { return null; }
  
  async createPasswordToken(userId: string, token: string, expiresAt: Date) { return null; }
  async getPasswordToken(token: string) { return null; }

  // --- Devices ---
  async trackDevice(data: any) { return null; }
  async getDevicesForUser(userId: string) { return []; }
}
