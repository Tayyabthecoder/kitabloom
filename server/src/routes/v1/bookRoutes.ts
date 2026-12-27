import { Router } from 'express';
import {
  getBookByIdOrSlug,
  getBookShelves,
  listBooks,
  listBooksQuerySchema,
} from '../../controllers/bookController';
import { validateZod } from '../../middleware/validateZod';

const router = Router();

router.get('/', validateZod({ query: listBooksQuerySchema }), listBooks);
router.get('/shelves', getBookShelves);
router.get('/:idOrSlug', getBookByIdOrSlug);

export default router;
