import { Router } from 'express';
import {
  createAnnotation,
  createAnnotationSchema,
  deleteAnnotation,
  listAllAnnotations,
  listBookAnnotations,
} from '../../controllers/annotationController';
import { requireAuth } from '../../middleware/authMiddleware';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.use(requireAuth);

router.get('/', listAllAnnotations);
router.get('/:bookId', listBookAnnotations);
router.post('/', validateZod({ body: createAnnotationSchema }), createAnnotation);
router.delete('/:id', deleteAnnotation);

export default router;
