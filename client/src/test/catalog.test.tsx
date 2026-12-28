import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/api/client';
import { BookCard } from '@/components/common/BookCard';
import { Navbar } from '@/components/common/Navbar';
import { BOOK_CATEGORIES, getCategoryMeta } from '@/constants/categories';
import { AuthProvider } from '@/context/AuthContext';
import { KidsModeProvider } from '@/context/KidsModeContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { HomePage } from '@/pages/HomePage';
import type { Book } from '@/types';

const SAMPLE_BOOK: Book = {
  _id: 'book-1',
  title: 'Pride and Prejudice',
  slug: 'pride-and-prejudice',
  author: 'Jane Austen',
  description: 'A classic English novel.',
  language: 'en',
  textDirection: 'ltr',
  format: 'epub',
  categories: ['fiction', 'arts-literature-poetry'],
  tags: ['classics', 'tts-ready'],
  isKidsSafe: false,
  ageGroup: 'teen',
  sourceType: 'public_domain',
  pageCount: 320,
  status: 'published',
  stats: {
    readsCount: 100,
    averageRating: 4.8,
    ratingsCount: 25,
  },
  createdAt: '2026-12-28T00:00:00.000Z',
};

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthProvider>
          <KidsModeProvider>{ui}</KidsModeProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('Kitabloom Client — Categories, Navigation & Home', () => {
  it('defines all 14 canonical categories and formats metadata', () => {
    expect(BOOK_CATEGORIES).toHaveLength(14);
    expect(getCategoryMeta('science-mathematics')).toEqual({
      value: 'science-mathematics',
      label: 'Science & Mathematics',
      emoji: '🔬',
      displayLabel: '🔬 Science & Mathematics',
    });
    expect(getCategoryMeta('arts-literature-poetry').label).toBe('Arts, Literature & Poetry');
  });

  it('renders BookCard with EN badge, format, rating, and no RTL attributes', () => {
    renderWithProviders(<BookCard book={SAMPLE_BOOK} />);
    expect(screen.getByRole('heading', { name: 'Pride and Prejudice' })).toBeInTheDocument();
    expect(screen.getAllByText('Jane Austen').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('EN')).toBeInTheDocument();
    expect(screen.getByText('epub')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(document.querySelector('[dir="rtl"]')).toBeNull();
  });

  it('renders Navbar without Study Hub or Urdu Adab links', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('No session'));
    renderWithProviders(<Navbar />);
    await waitFor(() => {
      expect(screen.getByText('Browse')).toBeInTheDocument();
    });
    expect(screen.getByText('Kids Corner')).toBeInTheDocument();
    expect(screen.getByText('My Library')).toBeInTheDocument();
    expect(screen.queryByText('Study Hub')).toBeNull();
    expect(screen.queryByText('Urdu Adab')).toBeNull();
  });

  it('renders HomePage shelves and Explore by Category grid with all 14 categories', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue(new Error('No session'));
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/books/shelves') {
        return {
          data: {
            success: true,
            data: {
              trending: [SAMPLE_BOOK],
              kidsCorner: [],
              recentlyAdded: [SAMPLE_BOOK],
            },
          },
        } as never;
      }
      if (url === '/books/categories') {
        return {
          data: {
            success: true,
            data: BOOK_CATEGORIES.map((c, idx) => ({
              value: c.value,
              label: c.label,
              emoji: c.emoji,
              count: idx === 0 ? 4 : 0,
            })),
          },
        } as never;
      }
      return { data: { success: true, data: [] } } as never;
    });

    renderWithProviders(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText('Explore by Category')).toBeInTheDocument();
    });

    expect(screen.getByText('Trending & Top Rated')).toBeInTheDocument();
    expect(screen.getByText('Recently Added')).toBeInTheDocument();
    expect(screen.queryByText('Student Study Hub')).toBeNull();
    expect(screen.queryByText('Urdu Adab & Classics')).toBeNull();
    expect(screen.getAllByText('Technology & Computer Science').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Business & Economics')).toBeInTheDocument();
    expect(screen.getByText('Religion & Spirituality')).toBeInTheDocument();
    expect(screen.getByText('4 books')).toBeInTheDocument();
  });
});
