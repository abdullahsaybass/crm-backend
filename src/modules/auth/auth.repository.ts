import { prisma } from '../../core/database/prisma/Prisma.client'; // ← shared singleton

export class AuthRepository {
  // ── Find user by email ──────────────────────────────────────
  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        id:       true,
        name:     true,
        email:    true,
        password: true,
        role:     true,
        tenantId: true,
        avatar:   true,
        isActive: true,
        googleId: true,
      },
    });
  }

  // ── Find user by id ─────────────────────────────────────────
  async findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id:       true,
        name:     true,
        email:    true,
        role:     true,
        tenantId: true,
        avatar:   true,
        isActive: true,
      },
    });
  }

  // ── Find user by Google ID ──────────────────────────────────
  async findByGoogleId(googleId: string) {
    return prisma.user.findFirst({
      where: { googleId },
      select: {
        id:       true,
        name:     true,
        email:    true,
        role:     true,
        tenantId: true,
        avatar:   true,
        isActive: true,
      },
    });
  }

  // ── Create user ─────────────────────────────────────────────
  async createUser(data: {
    name:      string;
    email:     string;
    password?: string;
    role?:     string;
    tenantId?: string;
    googleId?: string;
    avatar?:   string;
  }) {
    return prisma.user.create({
      data: {
        name:     data.name,
        email:    data.email,
        password: data.password ?? null,
        role:     data.role ?? 'tenant_admin',
        tenantId: data.tenantId ?? null,
        googleId: data.googleId ?? null,
        avatar:   data.avatar ?? null,
      },
      select: {
        id:       true,
        name:     true,
        email:    true,
        role:     true,
        tenantId: true,
        avatar:   true,
        isActive: true,
      },
    });
  }

  // ── Save refresh token ──────────────────────────────────────
  async saveRefreshToken(userId: string, token: string, expiresAt: Date) {
    await prisma.refreshToken.upsert({
      where:  { userId },
      update: { token, expiresAt },
      create: { userId, token, expiresAt },
    });
  }

  // ── Find refresh token ──────────────────────────────────────
  async findRefreshToken(token: string) {
    return prisma.refreshToken.findUnique({
      where:   { token },
      include: { user: true },
    });
  }

  // ── Delete refresh token (logout) ──────────────────────────
  async deleteRefreshToken(userId: string) {
    await prisma.refreshToken.deleteMany({ where: { userId } });
  }

  // ── Save password reset token ───────────────────────────────
  async savePasswordResetToken(userId: string, token: string, expiresAt: Date) {
    await prisma.passwordResetToken.upsert({
      where:  { userId },
      update: { token, expiresAt },
      create: { userId, token, expiresAt },
    });
  }

  // ── Find password reset token ───────────────────────────────
  async findPasswordResetToken(token: string) {
    return prisma.passwordResetToken.findUnique({
      where:   { token },
      include: { user: true },
    });
  }

  // ── Delete password reset token ─────────────────────────────
  async deletePasswordResetToken(userId: string) {
    await prisma.passwordResetToken.deleteMany({ where: { userId } });
  }

  // ── Update password ─────────────────────────────────────────
  async updatePassword(userId: string, hashedPassword: string) {
    await prisma.user.update({
      where: { id: userId },
      data:  { password: hashedPassword },
    });
  }

  // ── Link Google account to existing user ────────────────────
  async linkGoogleAccount(userId: string, googleId: string, avatar?: string) {
    await prisma.user.update({
      where: { id: userId },
      data:  { googleId, avatar },
    });
  }
}