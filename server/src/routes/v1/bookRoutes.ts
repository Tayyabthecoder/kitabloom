import { Router } from 'express';
import {
  getBookByIdOrSlug,
  getBookShelves,
  listBooks,
  listBooksQuerySchema,
} from '../../controllers/bookController';
import { getPreviewSession, getReadSession } from '../../controllers/readerController';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.get('/', validateZod({ query: listBooksQuerySchema }), listBooks);
router.get('/shelves', getBookShelves);
router.get('/:id/preview-session', getPreviewSession);
router.get('/:id/read-session', requireAuth, getReadSession);
router.get('/:idOrSlug', getBookByIdOrSlug);

export default router;
