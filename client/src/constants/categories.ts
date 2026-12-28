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
  displayLabel: string;
}

export const BOOK_CATEGORIES: readonly BookCategoryDefinition[] = [
  { value: 'fiction', label: 'Fiction', emoji: '📖', displayLabel: '📖 Fiction' },
  {
    value: 'education-textbooks',
    label: 'Education & Textbooks',
    emoji: '🎓',
    displayLabel: '🎓 Education & Textbooks',
  },
  {
    value: 'technology-computer-science',
    label: 'Technology & Computer Science',
    emoji: '💻',
    displayLabel: '💻 Technology & Computer Science',
  },
  {
    value: 'science-mathematics',
    label: 'Science & Mathematics',
    emoji: '🔬',
    displayLabel: '🔬 Science & Mathematics',
  },
  {
    value: 'history-politics',
    label: 'History & Politics',
    emoji: '🏛️',
    displayLabel: '🏛️ History & Politics',
  },
  {
    value: 'psychology-philosophy',
    label: 'Psychology & Philosophy',
    emoji: '🧠',
    displayLabel: '🧠 Psychology & Philosophy',
  },
  {
    value: 'business-economics',
    label: 'Business & Economics',
    emoji: '💼',
    displayLabel: '💼 Business & Economics',
  },
  {
    value: 'health-wellness',
    label: 'Health & Wellness',
    emoji: '❤️',
    displayLabel: '❤️ Health & Wellness',
  },
  {
    value: 'religion-spirituality',
    label: 'Religion & Spirituality',
    emoji: '🕌',
    displayLabel: '🕌 Religion & Spirituality',
  },
  {
    value: 'travel-geography',
    label: 'Travel & Geography',
    emoji: '🌍',
    displayLabel: '🌍 Travel & Geography',
  },
  {
    value: 'mystery-thriller',
    label: 'Mystery & Thriller',
    emoji: '🕵️',
    displayLabel: '🕵️ Mystery & Thriller',
  },
  {
    value: 'science-fiction-fantasy',
    label: 'Science Fiction & Fantasy',
    emoji: '🚀',
    displayLabel: '🚀 Science Fiction & Fantasy',
  },
  {
    value: 'children-young-adult',
    label: 'Children & Young Adult',
    emoji: '👶',
    displayLabel: '👶 Children & Young Adult',
  },
  {
    value: 'arts-literature-poetry',
    label: 'Arts, Literature & Poetry',
    emoji: '🎨',
    displayLabel: '🎨 Arts, Literature & Poetry',
  },
];

const CATEGORY_MAP = new Map<string, BookCategoryDefinition>(
  BOOK_CATEGORIES.map((c) => [c.value, c]),
);

export function getCategoryMeta(slug: string): BookCategoryDefinition {
  const found = CATEGORY_MAP.get(slug.toLowerCase());
  if (found) return found;
  const fallbackLabel = slug
    .split('-')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ');
  return {
    value: slug as BookCategory,
    label: fallbackLabel,
    emoji: '📚',
    displayLabel: `📚 ${fallbackLabel}`,
  };
}
