import { Router } from 'express';
import {
  getLibraryQuerySchema,
  getUserLibrary,
  updateProgressSchema,
  updateReadingProgress,
  upsertLibraryEntry,
  upsertLibraryShelfSchema,
} from '../../controllers/libraryController';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.use(requireAuth);

router.get('/', validateZod({ query: getLibraryQuerySchema }), getUserLibrary);
router.put('/:bookId', validateZod({ body: upsertLibraryShelfSchema }), upsertLibraryEntry);
router.put(
  '/:bookId/progress',
  validateZod({ body: updateProgressSchema }),
  updateReadingProgress,
);

export default router;
