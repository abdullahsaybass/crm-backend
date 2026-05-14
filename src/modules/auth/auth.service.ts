import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { AuthRepository } from './auth.repository';
import {
  RegisterDTO,
  LoginDTO,
  ForgotPasswordDTO,
  ResetPasswordDTO,
  RefreshTokenDTO,
  AuthTokens,
  AuthResponse,
  TokenPayload,
  AuthRole,
} from './auth.types';
import { AppError } from '../../shared/errors/AppError';;
import { sendEmail } from '../../core/integrations/email/email.service';

const repo = new AuthRepository();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const SALT_ROUNDS = 12;
const ACCESS_TOKEN_EXPIRY  = '15m';
const REFRESH_TOKEN_EXPIRY = '30d';
const REFRESH_TOKEN_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_TOKEN_EXPIRY_MS   = 60 * 60 * 1000; // 1 hour

// ── Token helpers ─────────────────────────────────────────────

function generateAccessToken(payload: Omit<TokenPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, process.env.JWT_SECRET!, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

function generateRefreshToken(payload: Omit<TokenPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET!, { expiresIn: REFRESH_TOKEN_EXPIRY });
}

function buildTokens(user: {
  id: string;
  role: string;
  email: string;
  tenantId: string | null;
}): AuthTokens {
  const payload: Omit<TokenPayload, 'iat' | 'exp'> = {
    sub:      user.id,
    tenantId: user.tenantId,
    role:     user.role as AuthRole,
    email:    user.email,
  };
  return {
    accessToken:  generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload),
    expiresIn:    15 * 60, // 15 min in seconds
  };
}

function buildAuthResponse(
  user: { id: string; name: string; email: string; role: string; tenantId: string | null; avatar: string | null },
  tokens: AuthTokens
): AuthResponse {
  return {
    user: {
      id:       user.id,
      name:     user.name,
      email:    user.email,
      role:     user.role as AuthRole,
      tenantId: user.tenantId,
      avatar:   user.avatar,
    },
    tokens,
  };
}

// ── Register ──────────────────────────────────────────────────

export async function register(dto: RegisterDTO): Promise<AuthResponse> {
  const existing = await repo.findByEmail(dto.email);
  if (existing) throw new AppError('Email already registered', 409);

  const hashedPassword = await bcrypt.hash(dto.password, SALT_ROUNDS);

  // First user with no tenantId = super_admin, otherwise tenant_admin
  const role = dto.tenantId ? 'tenant_admin' : 'super_admin';

  const user = await repo.createUser({
    name:     dto.name,
    email:    dto.email,
    password: hashedPassword,
    role,
    tenantId: dto.tenantId,
  });

  const tokens = buildTokens(user);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS);
  await repo.saveRefreshToken(user.id, tokens.refreshToken, expiresAt);

  return buildAuthResponse({ ...user, avatar: null }, tokens);
}

// ── Login ─────────────────────────────────────────────────────

export async function login(dto: LoginDTO): Promise<AuthResponse> {
  const user = await repo.findByEmail(dto.email);
  if (!user) throw new AppError('Invalid email or password', 401);
  if (!user.isActive) throw new AppError('Account is deactivated', 403);
  if (!user.password) throw new AppError('Please login with Google', 400);

  const isMatch = await bcrypt.compare(dto.password, user.password);
  if (!isMatch) throw new AppError('Invalid email or password', 401);

  const tokens = buildTokens(user);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS);
  await repo.saveRefreshToken(user.id, tokens.refreshToken, expiresAt);

  return buildAuthResponse(user, tokens);
}

// ── Refresh Token ─────────────────────────────────────────────

export async function refreshToken(dto: RefreshTokenDTO): Promise<AuthTokens> {
  let payload: TokenPayload;

  try {
    payload = jwt.verify(dto.refreshToken, process.env.JWT_REFRESH_SECRET!) as TokenPayload;
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const stored = await repo.findRefreshToken(dto.refreshToken);
  if (!stored) throw new AppError('Refresh token not found or already used', 401);
  if (stored.expiresAt < new Date()) throw new AppError('Refresh token expired', 401);

  const tokens = buildTokens(stored.user);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS);
  await repo.saveRefreshToken(stored.user.id, tokens.refreshToken, expiresAt);

  return tokens;
}

// ── Forgot Password ───────────────────────────────────────────

export async function forgotPassword(dto: ForgotPasswordDTO): Promise<void> {
  const user = await repo.findByEmail(dto.email);
  // Always return success — don't leak whether email exists
  if (!user) return;

  const resetToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

  await repo.savePasswordResetToken(user.id, hashedToken, expiresAt);

  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

  await sendEmail({
    to:      user.email,
    subject: 'Reset your password',
    html: `
      <p>Hi ${user.name},</p>
      <p>You requested a password reset. Click the link below to reset it:</p>
      <a href="${resetUrl}">${resetUrl}</a>
      <p>This link expires in 1 hour. If you did not request this, ignore this email.</p>
    `,
  });
}

// ── Reset Password ────────────────────────────────────────────

export async function resetPassword(dto: ResetPasswordDTO): Promise<void> {
  const hashedToken = crypto.createHash('sha256').update(dto.token).digest('hex');
  const record = await repo.findPasswordResetToken(hashedToken);

  if (!record) throw new AppError('Invalid or expired reset token', 400);
  if (record.expiresAt < new Date()) throw new AppError('Reset token has expired', 400);

  const hashedPassword = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);
  await repo.updatePassword(record.userId, hashedPassword);
  await repo.deletePasswordResetToken(record.userId);
}

// ── Google OAuth ──────────────────────────────────────────────

export async function googleAuth(idToken: string): Promise<AuthResponse> {
  // Verify the Google ID token sent from the frontend
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: process.env.GOOGLE_CLIENT_ID!,
  });

  const googlePayload = ticket.getPayload();
  if (!googlePayload || !googlePayload.email) {
    throw new AppError('Invalid Google token', 400);
  }

  const { sub: googleId, email, name, picture } = googlePayload;

  // 1. Already linked via Google?
  let user = await repo.findByGoogleId(googleId);

  if (!user) {
    // 2. Email exists but not linked? Link it.
    const existingByEmail = await repo.findByEmail(email);
    if (existingByEmail) {
      await repo.linkGoogleAccount(existingByEmail.id, googleId, picture);
      user = await repo.findById(existingByEmail.id);
    } else {
      // 3. Brand new user via Google — register as tenant_admin
      user = await repo.createUser({
        name:     name ?? email,
        email,
        googleId,
        avatar:   picture,
        role:     'tenant_admin',
      });
    }
  }

  if (!user) throw new AppError('Failed to authenticate with Google', 500);

  const tokens = buildTokens(user as any);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS);
  await repo.saveRefreshToken(user.id, tokens.refreshToken, expiresAt);

  return buildAuthResponse(user as any, tokens);
}

// ── Logout ────────────────────────────────────────────────────

export async function logout(userId: string): Promise<void> {
  await repo.deleteRefreshToken(userId);
}

// ── Verify Access Token (used by auth middleware) ─────────────

export function verifyAccessToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, process.env.JWT_SECRET!) as TokenPayload;
  } catch {
    throw new AppError('Invalid or expired access token', 401);
  }
}
