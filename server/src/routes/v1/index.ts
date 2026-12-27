import { Router } from 'express';
import adminRoutes from './adminRoutes';
import annotationRoutes from './annotationRoutes';
import authRoutes from './authRoutes';
import bookRoutes from './bookRoutes';
import libraryRoutes from './libraryRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/books', bookRoutes);
router.use('/library', libraryRoutes);
router.use('/annotations', annotationRoutes);
router.use('/admin', adminRoutes);

export default router;
