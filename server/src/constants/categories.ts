export const BOOK_CATEGORY_SLUGS = [
  'fiction',
  'education-textbooks',
  'technology-computer-science',
  'science-mathematics',
  'history-politics',
  'psychology-philosophy',
  'business-economics',
  'health-wellness',
  'religion-spirituality',
  'travel-geography',
  'mystery-thriller',
  'science-fiction-fantasy',
  'children-young-adult',
  'arts-literature-poetry',
] as const;

export type BookCategory = (typeof BOOK_CATEGORY_SLUGS)[number];

export interface BookCategoryDefinition {
  value: BookCategory;
  label: string;
  emoji: string;
}

export const BOOK_CATEGORIES: readonly BookCategoryDefinition[] = [
  { value: 'fiction', label: 'Fiction', emoji: '📖' },
  { value: 'education-textbooks', label: 'Education & Textbooks', emoji: '🎓' },
  {
    value: 'technology-computer-science',
    label: 'Technology & Computer Science',
    emoji: '💻',
  },
  { value: 'science-mathematics', label: 'Science & Mathematics', emoji: '🔬' },
  { value: 'history-politics', label: 'History & Politics', emoji: '🏛️' },
  { value: 'psychology-philosophy', label: 'Psychology & Philosophy', emoji: '🧠' },
  { value: 'business-economics', label: 'Business & Economics', emoji: '💼' },
  { value: 'health-wellness', label: 'Health & Wellness', emoji: '❤️' },
  { value: 'religion-spirituality', label: 'Religion & Spirituality', emoji: '🕌' },
  { value: 'travel-geography', label: 'Travel & Geography', emoji: '🌍' },
  { value: 'mystery-thriller', label: 'Mystery & Thriller', emoji: '🕵️' },
  { value: 'science-fiction-fantasy', label: 'Science Fiction & Fantasy', emoji: '🚀' },
  { value: 'children-young-adult', label: 'Children & Young Adult', emoji: '👶' },
  { value: 'arts-literature-poetry', label: 'Arts, Literature & Poetry', emoji: '🎨' },
];
