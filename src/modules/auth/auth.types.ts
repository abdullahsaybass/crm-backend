export type AuthRole = 'super_admin' | 'tenant_admin' | 'tenant_staff';

export interface TokenPayload {
  sub: string;           // user id
  tenantId: string | null; // null for super_admin
  role: AuthRole;
  email: string;
  iat?: number;
  exp?: number;
}

export interface RegisterDTO {
  name: string;
  email: string;
  password: string;
  tenantId?: string;     // provided when staff registers under a company
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface ForgotPasswordDTO {
  email: string;
}

export interface ResetPasswordDTO {
  token: string;
  newPassword: string;
}

export interface RefreshTokenDTO {
  refreshToken: string;
}

export interface GoogleCallbackDTO {
  code: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: AuthRole;
    tenantId: string | null;
    avatar: string | null;
  };
  tokens: AuthTokens;
}
