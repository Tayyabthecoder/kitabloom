import { Router } from 'express';
import {
  getBookByIdOrSlug,
  getBookShelves,
  getCategoryCounts,
  listBooks,
  listBooksQuerySchema,
} from '../../controllers/bookController';
import { getPreviewSession, getReadSession, streamBookFile } from '../../controllers/readerController';
import { createBookReport, createReportSchema } from '../../controllers/reportController';
import {
  deleteOwnBookReview,
  listBookReviews,
  listReviewsQuerySchema,
  upsertBookReview,
  upsertReviewSchema,
} from '../../controllers/reviewController';
import { requireAuth } from '../../middleware/authMiddleware';
import { reportRateLimiter } from '../../middleware/rateLimiter';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.get('/', validateZod({ query: listBooksQuerySchema }), listBooks);
router.get('/shelves', getBookShelves);
router.get('/categories', getCategoryCounts);

router.get('/:id/preview-session', getPreviewSession);
router.get('/:id/read-session', requireAuth, getReadSession);
router.get('/:id/file.:ext', streamBookFile);

router.get(
  '/:bookId/reviews',
  validateZod({ query: listReviewsQuerySchema }),
  listBookReviews,
);
router.put(
  '/:bookId/reviews',
  requireAuth,
  validateZod({ body: upsertReviewSchema }),
  upsertBookReview,
);
router.delete('/:bookId/reviews', requireAuth, deleteOwnBookReview);

router.post(
  '/:bookId/reports',
  requireAuth,
  reportRateLimiter,
  validateZod({ body: createReportSchema }),
  createBookReport,
);

router.get('/:idOrSlug', getBookByIdOrSlug);

export default router;
