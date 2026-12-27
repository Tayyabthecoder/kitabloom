import bcrypt from 'bcryptjs';
import { NextFunction, Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { env } from '../config/env';
import { IUser, User } from '../models/User';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import {
  hashRefreshToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';

const REFRESH_COOKIE_NAME = 'kitabloom_refresh_token';
const REFRESH_COOKIE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google ID token is required'),
});

export const refreshSchema = z
  .object({
    refreshToken: z.string().min(1).optional(),
  })
  .optional();

export const updatePreferencesSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  readerTheme: z.enum(['light', 'sepia', 'dark']).optional(),
  fontSize: z.number().min(14).max(28).optional(),
  fontFamily: z.enum(['serif', 'sans', 'nastaliq']).optional(),
  lineHeight: z.number().min(1.4).max(2.4).optional(),
});

function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    authProvider: user.authProvider,
    role: user.role,
    preferences: user.preferences,
    createdAt: user.createdAt,
  };
}

function setRefreshCookie(res: Response, refreshToken: string): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  });
}

function isMobileClient(req: Request): boolean {
  return req.headers['x-client-type'] === 'mobile';
}

async function issueAuthSession(req: Request, res: Response, user: IUser) {
  const accessToken = signAccessToken({
    sub: user._id.toString(),
    role: user.role,
  });
  const refreshToken = signRefreshToken({
    sub: user._id.toString(),
  });

  user.refreshTokenHash = hashRefreshToken(refreshToken);
  await user.save();

  setRefreshCookie(res, refreshToken);

  return {
    user: sanitizeUser(user),
    accessToken,
    ...(isMobileClient(req) ? { refreshToken } : {}),
  };
}

let googleClient: OAuth2Client | null = null;
function getGoogleClient(): OAuth2Client {
  if (!googleClient) {
    googleClient = new OAuth2Client(env.googleClientId || undefined);
  }
  return googleClient;
}

export async function verifyGoogleIdToken(idToken: string) {
  if (!env.googleClientId) {
    throw new AppError(503, 'Google OAuth is not configured on the server');
  }

  const ticket = await getGoogleClient().verifyIdToken({
    idToken,
    audience: env.googleClientId,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email || !payload.sub) {
    throw new AppError(401, 'Invalid Google ID token');
  }
  return payload;
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = req.body as z.infer<typeof registerSchema>;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = new User({
      name,
      email,
      passwordHash,
      authProvider: 'local',
      role: 'user',
    });

    const session = await issueAuthSession(req, res, user);
    sendSuccess(res, session, 'Account registered successfully', 201);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.passwordHash) {
      throw new AppError(401, 'Invalid email or password');
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      throw new AppError(401, 'Invalid email or password');
    }

    const session = await issueAuthSession(req, res, user);
    sendSuccess(res, session, 'Logged in successfully');
  } catch (err) {
    next(err);
  }
}

export async function googleAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { idToken } = req.body as z.infer<typeof googleAuthSchema>;
    const payload = await verifyGoogleIdToken(idToken);

    const email = payload.email!.toLowerCase();
    let user = await User.findOne({
      $or: [{ googleId: payload.sub }, { email }],
    });

    if (!user) {
      user = new User({
        name: payload.name || email.split('@')[0],
        email,
        authProvider: 'google',
        googleId: payload.sub,
        role: 'user',
      });
    } else if (!user.googleId) {
      user.googleId = payload.sub;
    }

    const session = await issueAuthSession(req, res, user);
    sendSuccess(res, session, 'Signed in with Google successfully');
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const bodyToken = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const token = bodyToken || cookieToken;

    if (!token) {
      throw new AppError(401, 'Refresh token is missing');
    }

    const payload = verifyRefreshToken(token);
    const user = await User.findById(payload.sub).select('+refreshTokenHash');

    if (!user || !user.refreshTokenHash || user.refreshTokenHash !== hashRefreshToken(token)) {
      throw new AppError(401, 'Refresh token is invalid or revoked');
    }

    const session = await issueAuthSession(req, res, user);
    sendSuccess(res, session, 'Token refreshed');
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.user) {
      await User.findByIdAndUpdate(req.user.id, { $unset: { refreshTokenHash: 1 } });
    }

    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: env.isProduction,
      sameSite: 'lax',
      path: '/api/v1/auth',
    });

    sendSuccess(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      throw new AppError(404, 'User not found');
    }
    sendSuccess(res, { user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updates = req.body as z.infer<typeof updatePreferencesSchema>;
    const user = await User.findById(req.user!.id);
    if (!user) {
      throw new AppError(404, 'User not found');
    }

    if (updates.name !== undefined) user.name = updates.name;
    if (updates.readerTheme !== undefined) user.preferences.readerTheme = updates.readerTheme;
    if (updates.fontSize !== undefined) user.preferences.fontSize = updates.fontSize;
    if (updates.fontFamily !== undefined) user.preferences.fontFamily = updates.fontFamily;
    if (updates.lineHeight !== undefined) user.preferences.lineHeight = updates.lineHeight;

    await user.save();
    sendSuccess(res, { user: sanitizeUser(user) }, 'Preferences updated');
  } catch (err) {
    next(err);
  }
}
