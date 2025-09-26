import type { CookieOptions } from 'express';

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export const SESSION_COOKIE_NAME = 'walkinwatch_session';

const baseSessionCookieOptions = (): CookieOptions => {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/api',
  };
};

export const getSessionCookieOptions = (): CookieOptions => ({
  ...baseSessionCookieOptions(),
  maxAge: SESSION_MAX_AGE_MS,
});

export const getSessionCookieClearOptions = (): CookieOptions => baseSessionCookieOptions();
