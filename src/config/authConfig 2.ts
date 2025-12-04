import type { CookieOptions } from 'express';

import { envConfig } from './env';

export const SESSION_COOKIE_NAME = 'walkinwatch_session';
export const SESSION_REFRESH_COOKIE_NAME = 'walkinwatch_session_refresh';

const COOKIE_SEPARATOR = '.';

const baseSessionCookieOptions = (): CookieOptions => {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/api',
  } satisfies CookieOptions;
};

export const getSessionCookieOptions = (maxAgeMs?: number): CookieOptions => {
  const resolvedMaxAge = Math.max(0, Math.floor((maxAgeMs ?? envConfig.session.accessTokenTtlMs)));
  return {
    ...baseSessionCookieOptions(),
    maxAge: resolvedMaxAge,
  };
};

export const getRefreshCookieOptions = (expiresAt: Date): CookieOptions => {
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - Date.now())));
  return {
    ...baseSessionCookieOptions(),
    maxAge,
    expires: expiresAt,
  };
};

export const getSessionCookieClearOptions = (): CookieOptions => ({
  ...baseSessionCookieOptions(),
  maxAge: 0,
  expires: new Date(0),
});

export const getRefreshCookieClearOptions = (): CookieOptions => ({
  ...baseSessionCookieOptions(),
  maxAge: 0,
  expires: new Date(0),
});

export const serializeRefreshCookie = (sessionId: string, refreshToken: string): string => `${sessionId}${COOKIE_SEPARATOR}${refreshToken}`;

export const parseRefreshCookie = (value?: string | null): { sessionId: string; refreshToken: string } | null => {
  if (!value) {
    return null;
  }

  const [sessionId, refreshToken] = value.split(COOKIE_SEPARATOR);
  if (!sessionId || !refreshToken) {
    return null;
  }

  return { sessionId, refreshToken };
};
