import { Router } from 'express';
import {
  getMe,
  googleAuth,
  googleAuthSchema,
  login,
  loginSchema,
  logout,
  refresh,
  refreshSchema,
  register,
  registerSchema,
  updatePreferences,
  updatePreferencesSchema,
} from '../../controllers/authController';
import { requireAuth } from '../../middleware/authMiddleware';
import { authRateLimiter } from '../../middleware/rateLimiter';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.post('/register', authRateLimiter, validateZod({ body: registerSchema }), register);
router.post('/login', authRateLimiter, validateZod({ body: loginSchema }), login);
router.post('/google', authRateLimiter, validateZod({ body: googleAuthSchema }), googleAuth);
router.post('/refresh', authRateLimiter, validateZod({ body: refreshSchema }), refresh);
router.post('/logout', requireAuth, logout);
router.get('/me', requireAuth, getMe);
router.patch(
  '/preferences',
  requireAuth,
  validateZod({ body: updatePreferencesSchema }),
  updatePreferences,
);

export default router;
