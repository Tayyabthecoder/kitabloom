import { useCallback, useEffect, useRef, useState } from 'react';
import ePub, { Book as EpubBook, NavItem, Rendition } from 'epubjs';
import { ChevronLeft, ChevronRight, Highlighter, List, Loader2, X } from 'lucide-react';
import type { Book, BookAnnotation, HighlightColor, ReaderFontFamily, ReaderTheme } from '@/types';

interface EpubReaderProps {
  source: string | ArrayBuffer;
  book: Book;
  readerTheme: ReaderTheme;
  fontSize: number;
  lineHeight: number;
  fontFamily: ReaderFontFamily;
  initialCfi?: string;
  jumpToCfi?: string | null;
  isPreview: boolean;
  maxPreviewPages?: number;
  annotations: BookAnnotation[];
  onLocationChange: (payload: {
    cfi: string;
    percentage: number;
    chapterTitle: string;
    visibleText: string;
  }) => void;
  onGuestLimitReached: () => void;
  onSaveHighlight: (payload: {
    cfiRange: string;
    selectedText: string;
    color: HighlightColor;
    noteText?: string;
  }) => Promise<void>;
  onCenterTap: () => void;
}

const READER_THEME_STYLES: Record<ReaderTheme, { bg: string; color: string }> = {
  light: { bg: '#FCFBF7', color: '#1E1D1B' },
  sepia: { bg: '#F4ECD8', color: '#433422' },
  dark: { bg: '#181715', color: '#DDD6CC' },
};

const HIGHLIGHT_FILL: Record<HighlightColor, string> = {
  yellow: 'rgba(250, 204, 21, 0.45)',
  green: 'rgba(52, 211, 153, 0.4)',
  blue: 'rgba(56, 189, 248, 0.4)',
  pink: 'rgba(244, 114, 182, 0.4)',
};

export function EpubReader({
  source,
  book,
  readerTheme,
  fontSize,
  lineHeight,
  fontFamily,
  initialCfi,
  jumpToCfi,
  isPreview,
  maxPreviewPages = 2,
  annotations,
  onLocationChange,
  onGuestLimitReached,
  onSaveHighlight,
  onCenterTap,
}: EpubReaderProps) {
  const viewerRef = useRef<HTMLDivElement>(null);
  const epubRef = useRef<EpubBook | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const visitedScreensRef = useRef<string[]>([]);
  const renderedHighlightIdsRef = useRef<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toc, setToc] = useState<NavItem[]>([]);
  const [tocOpen, setTocOpen] = useState(false);
  const [selectionPopover, setSelectionPopover] = useState<{
    cfiRange: string;
    selectedText: string;
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const isRtl = book.textDirection === 'rtl' || book.language === 'ur';

  const applyThemeStyles = useCallback(
    (rendition: Rendition) => {
      const palette = READER_THEME_STYLES[readerTheme];
      const effectiveFont = isRtl && fontFamily === 'serif' ? 'nastaliq' : fontFamily;
      const fontStack =
        effectiveFont === 'nastaliq'
          ? "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', Tahoma, serif"
          : effectiveFont === 'sans'
            ? "'Plus Jakarta Sans', Inter, system-ui, sans-serif"
            : "'Lora', Georgia, serif";

      const effectiveLineHeight = effectiveFont === 'nastaliq' ? Math.max(2.1, lineHeight) : lineHeight;
      const origin = window.location.origin;

      rendition.themes.default({
        '@font-face': {
          'font-family': "'Noto Nastaliq Urdu'",
          src: `url('${origin}/fonts/noto-nastaliq-urdu-400.woff2') format('woff2')`,
          'font-weight': '400',
          'font-style': 'normal',
        },
        html: {
          direction: isRtl ? 'rtl' : 'ltr',
        },
        body: {
          background: `${palette.bg} !important`,
          color: `${palette.color} !important`,
          'font-family': `${fontStack} !important`,
          'font-size': `${fontSize}px !important`,
          'line-height': `${effectiveLineHeight} !important`,
          direction: `${isRtl ? 'rtl' : 'ltr'} !important`,
          margin: '0 auto !important',
          padding: '16px 20px !important',
          'max-width': '72ch !important',
        },
        'p, li, div, span': {
          color: `${palette.color} !important`,
          'line-height': `${effectiveLineHeight} !important`,
        },
      });
    },
    [readerTheme, fontSize, lineHeight, fontFamily, isRtl],
  );

  useEffect(() => {
    const container = viewerRef.current;
    if (!container) return;

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    visitedScreensRef.current = [];
    renderedHighlightIdsRef.current.clear();

    const instance = ePub(source);
    epubRef.current = instance;

    const rendition = instance.renderTo(container, {
      width: '100%',
      height: '100%',
      spread: 'none',
      flow: 'paginated',
    });
    renditionRef.current = rendition;

    applyThemeStyles(rendition);

    instance.ready
      .then(async () => {
        if (cancelled) return;
        const nav = await instance.loaded.navigation;
        if (!cancelled && nav?.toc) {
          setToc(nav.toc);
        }

        // Generate locations in background for accurate percentage
        instance.locations
          .generate(1200)
          .catch(() => undefined);

        await rendition.display(initialCfi || undefined);
        if (!cancelled) setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to open EPUB book');
          setLoading(false);
        }
      });

    rendition.on('relocated', (location: { start: { cfi: string; href: string } }) => {
      if (cancelled || !location?.start?.cfi) return;
      const cfi = location.start.cfi;

      if (isPreview) {
        const seen = visitedScreensRef.current;
        if (!seen.includes(cfi)) {
          if (seen.length >= maxPreviewPages) {
            onGuestLimitReached();
            const fallbackCfi = seen[seen.length - 1];
            if (fallbackCfi) {
              void rendition.display(fallbackCfi);
            }
            return;
          }
          seen.push(cfi);
        }
      }

      let percentage = 0;
      try {
        if (instance.locations?.length() > 0) {
          percentage = Math.round(instance.locations.percentageFromCfi(cfi) * 1000) / 10;
        }
      } catch {
        percentage = 0;
      }

      let visibleText = '';
      try {
        const contentsList = rendition.getContents() as unknown as Array<{
          document?: Document;
        }>;
        const doc = contentsList?.[0]?.document;
        visibleText = doc?.body?.innerText?.trim() || '';
      } catch {
        visibleText = '';
      }

      const chapterMatch = toc.find((item) => location.start.href?.includes(item.href));
      onLocationChange({
        cfi,
        percentage,
        chapterTitle: chapterMatch?.label?.trim() || 'Reading',
        visibleText,
      });
    });

    rendition.on('selected', (cfiRange: string, contents: { window: Window }) => {
      const text = contents?.window?.getSelection()?.toString().trim() || '';
      if (!text) return;
      setSelectionPopover({ cfiRange, selectedText: text });
    });

    return () => {
      cancelled = true;
      try {
        rendition.destroy();
        instance.destroy();
      } catch {
        // Ignore teardown errors
      }
      epubRef.current = null;
      renditionRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  useEffect(() => {
    if (renditionRef.current) {
      applyThemeStyles(renditionRef.current);
    }
  }, [applyThemeStyles]);

  // Sync saved highlights to epubjs annotations
  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;

    for (const ann of annotations) {
      if (
        ann.type === 'highlight' &&
        ann.location.epubCfiRange &&
        !renderedHighlightIdsRef.current.has(ann._id)
      ) {
        try {
          rendition.annotations.add(
            'highlight',
            ann.location.epubCfiRange,
            {},
            undefined,
            'kb-highlight',
            { fill: HIGHLIGHT_FILL[ann.color] || HIGHLIGHT_FILL.yellow },
          );
          renderedHighlightIdsRef.current.add(ann._id);
        } catch {
          // Ignore invalid CFIs across editions
        }
      }
    }
  }, [annotations, loading]);

  // Jump to CFI from NotesDrawer / Library
  useEffect(() => {
    if (jumpToCfi && renditionRef.current) {
      void renditionRef.current.display(jumpToCfi);
    }
  }, [jumpToCfi]);

  const goNext = useCallback(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;
    if (isPreview && visitedScreensRef.current.length >= maxPreviewPages) {
      onGuestLimitReached();
      return;
    }
    void rendition.next();
  }, [isPreview, maxPreviewPages, onGuestLimitReached]);

  const goPrev = useCallback(() => {
    void renditionRef.current?.prev();
  }, []);

  // Keyboard Arrow navigation (auto-inverted for RTL)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        if (isRtl) goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        if (isRtl) goNext();
        else goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRtl, goNext, goPrev]);

  const handleHighlightAction = async (color: HighlightColor) => {
    if (!selectionPopover) return;
    await onSaveHighlight({
      cfiRange: selectionPopover.cfiRange,
      selectedText: selectionPopover.selectedText,
      color,
      noteText: noteInput.trim() || undefined,
    });
    setSelectionPopover(null);
    setNoteInput('');
  };

  const themePalette = READER_THEME_STYLES[readerTheme];

  return (
    <div
      className="relative flex h-full w-full flex-col"
      style={{ backgroundColor: themePalette.bg, color: themePalette.color }}
    >
      {/* Loading / Error */}
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
          <p className="text-xs font-medium opacity-75">Opening EPUB reader...</p>
        </div>
      )}

      {loadError && (
        <div className="mx-auto my-auto max-w-md rounded-2xl border border-terracotta/30 bg-surface p-6 text-center text-ink">
          <p className="font-semibold text-terracotta">Unable to load EPUB stream</p>
          <p className="mt-1 text-xs text-umber">{loadError}</p>
        </div>
      )}

      {/* EPUB Viewport */}
      <div className="relative flex-1 overflow-hidden px-4 pb-14 pt-16 sm:px-14">
        <div ref={viewerRef} className="mx-auto h-full w-full max-w-4xl" />

        {/* Subtle center tap zone for toggling auto-hide toolbar */}
        <button
          type="button"
          onClick={onCenterTap}
          aria-label="Toggle reader toolbar"
          className="absolute inset-y-24 left-1/3 right-1/3 z-10 cursor-default bg-transparent focus:outline-none"
        />

        {/* Previous / Next Edge Buttons */}
        <button
          type="button"
          onClick={isRtl ? goNext : goPrev}
          aria-label={isRtl ? 'Next page' : 'Previous page'}
          className="absolute left-2 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-surface/80 text-ink shadow-sm backdrop-blur transition hover:bg-surface dark:border-white/10 sm:left-4"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={isRtl ? goPrev : goNext}
          aria-label={isRtl ? 'Previous page' : 'Next page'}
          className="absolute right-2 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-surface/80 text-ink shadow-sm backdrop-blur transition hover:bg-surface dark:border-white/10 sm:right-4"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Text Selection Highlight Popover */}
      {selectionPopover && (
        <div className="fixed bottom-16 left-1/2 z-50 w-[92%] max-w-sm -translate-x-1/2 rounded-2xl border border-border bg-surface p-3.5 text-ink shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Highlighter className="h-3.5 w-3.5 text-terracotta" />
              Highlight Selection
            </span>
            <button
              type="button"
              onClick={() => setSelectionPopover(null)}
              className="rounded p-1 text-umber hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 line-clamp-2 text-xs italic text-umber">
            “{selectionPopover.selectedText}”
          </p>
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Optional note..."
            className="mt-2 w-full rounded-lg border border-border bg-paper px-2.5 py-1.5 text-xs text-ink"
          />
          <div className="mt-2.5 flex items-center gap-2">
            {(['yellow', 'green', 'blue', 'pink'] as HighlightColor[]).map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => void handleHighlightAction(color)}
                className="flex-1 rounded-lg border border-border py-1.5 text-xs font-semibold capitalize hover:opacity-85"
                style={{ backgroundColor: HIGHLIGHT_FILL[color] }}
              >
                {color}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Table of Contents Popover */}
      {toc.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setTocOpen((prev) => !prev)}
            className="fixed bottom-3 left-4 z-40 inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-sm backdrop-blur"
          >
            <List className="h-3.5 w-3.5 text-terracotta" />
            Chapters ({toc.length})
          </button>

          {tocOpen && (
            <div className="fixed bottom-14 left-4 z-50 max-h-80 w-72 overflow-y-auto rounded-2xl border border-border bg-surface p-2 text-ink shadow-xl">
              {toc.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTocOpen(false);
                    void renditionRef.current?.display(item.href);
                  }}
                  className="block w-full truncate rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-subtle"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
