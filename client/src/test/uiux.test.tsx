import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/api/client';
import { AuthProvider } from '@/context/AuthContext';
import { KidsModeProvider } from '@/context/KidsModeContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { BookDetailPage } from '@/pages/BookDetailPage';
import { BrowsePage } from '@/pages/BrowsePage';
import type { Book } from '@/types';

const MAIN_BOOK: Book = {
  _id: 'book-main',
  title: 'Emma',
  slug: 'emma',
  author: 'Jane Austen',
  description: 'A witty English novel about matchmaking.',
  language: 'en',
  textDirection: 'ltr',
  format: 'epub',
  categories: ['fiction'],
  tags: ['classics'],
  isKidsSafe: false,
  ageGroup: 'teen',
  sourceType: 'b2_upload',
  pageCount: 240,
  status: 'published',
  stats: { readsCount: 42, averageRating: 4.6, ratingsCount: 12 },
  createdAt: '2026-12-28T00:00:00.000Z',
};

const RELATED_BOOK: Book = {
  ...MAIN_BOOK,
  _id: 'book-related',
  title: 'Sense and Sensibility',
  slug: 'sense-and-sensibility',
};

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ThemeProvider>
        <AuthProvider>
          <KidsModeProvider>{ui}</KidsModeProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Kitabloom UI/UX Improvements', () => {
  it('renders reading time estimate, Completed shelf option, and Related Books on BookDetailPage', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('No session'));
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/books/emma') {
        return { data: { success: true, data: MAIN_BOOK } } as never;
      }
      if (url === '/books') {
        return { data: { success: true, data: [MAIN_BOOK, RELATED_BOOK] } } as never;
      }
      if (url.includes('/reviews')) {
        return {
          data: {
            success: true,
            data: [],
            meta: { page: 1, limit: 10, total: 0, totalPages: 1 },
          },
        } as never;
      }
      return { data: { success: true, data: [] } } as never;
    });

    renderWithProviders(
      <Routes>
        <Route path="/books/:idOrSlug" element={<BookDetailPage />} />
      </Routes>,
      ['/books/emma'],
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Emma' })).toBeInTheDocument();
    });

    expect(screen.getByText('~6h read')).toBeInTheDocument();
    expect(await screen.findByText('More in Fiction')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sense and Sensibility' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add to List/i }));
    expect(screen.getByRole('button', { name: 'Completed' })).toBeInTheDocument();
  });

  it('exposes ageGroup and minRating filters in BrowsePage and passes them to API', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('No session'));
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        data: [MAIN_BOOK],
        meta: { page: 1, limit: 12, total: 1, totalPages: 1 },
      },
    } as never);

    renderWithProviders(<BrowsePage />, ['/browse']);

    await waitFor(() => {
      expect(screen.getByLabelText('Age Group')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Age Group'), { target: { value: 'teen' } });
    fireEvent.click(screen.getByRole('button', { name: '4+ ★' }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/books',
        expect.objectContaining({
          params: expect.objectContaining({
            ageGroup: 'teen',
            minRating: 4,
          }),
        }),
      );
    });

    expect(screen.getByRole('button', { name: /Age: teen/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Rating: 4\+ ★/i })).toBeInTheDocument();
  });
});
