import { Router } from 'express';
import {
  adminGetBook,
  adminListBooks,
  adminListBooksQuerySchema,
  checkDuplicateBook,
  checkDuplicateQuerySchema,
  commitPublicDomainImport,
  createBook,
  createBookSchema,
  deleteBook,
  getAdminStats,
  getStorageStatus,
  importCommitSchema,
  importSearchQuerySchema,
  listReports,
  listReportsQuerySchema,
  presignStorageUpload,
  presignStorageUploadSchema,
  searchPublicDomain,
  updateBook,
  updateBookSchema,
  updateReportSchema,
  updateReportStatus,
} from '../../controllers/adminController';
import { requireAdmin, requireAuth } from '../../middleware/authMiddleware';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', getAdminStats);

router.get('/storage/status', getStorageStatus);
router.post(
  '/storage/presign-upload',
  validateZod({ body: presignStorageUploadSchema }),
  presignStorageUpload,
);

router.get('/books', validateZod({ query: adminListBooksQuerySchema }), adminListBooks);
router.get(
  '/books/check-duplicate',
  validateZod({ query: checkDuplicateQuerySchema }),
  checkDuplicateBook,
);
router.get('/books/:id', adminGetBook);
router.post('/books', validateZod({ body: createBookSchema }), createBook);
router.patch('/books/:id', validateZod({ body: updateBookSchema }), updateBook);
router.delete('/books/:id', deleteBook);

router.get(
  '/import/search',
  validateZod({ query: importSearchQuerySchema }),
  searchPublicDomain,
);
router.post('/import/commit', validateZod({ body: importCommitSchema }), commitPublicDomainImport);

router.get('/reports', validateZod({ query: listReportsQuerySchema }), listReports);
router.patch('/reports/:id', validateZod({ body: updateReportSchema }), updateReportStatus);

export default router;
