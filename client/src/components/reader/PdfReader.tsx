import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { PdfZoomMode } from './ReaderToolbar';
import type { Book, ReaderTheme } from '@/types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfReaderProps {
  source: string | ArrayBuffer;
  book: Book;
  readerTheme: ReaderTheme;
  zoom: PdfZoomMode;
  initialPage?: number;
  jumpToPage?: number | null;
  advanceTrigger?: number;
  isPreview: boolean;
  maxPreviewPages?: number;
  onPageChange: (payload: {
    pageNumber: number;
    totalPages: number;
    percentage: number;
    pageText: string;
  }) => void;
  onGuestLimitReached: () => void;
  onCenterTap: () => void;
}

const BACKDROP_STYLE: Record<ReaderTheme, string> = {
  light: '#FCFBF7',
  sepia: '#F4ECD8',
  dark: '#181715',
};

const CANVAS_FILTER: Record<ReaderTheme, string> = {
  light: 'none',
  sepia: 'sepia(0.36) brightness(0.95) contrast(0.97)',
  dark: 'invert(0.9) hue-rotate(180deg) contrast(0.95)',
};

export function PdfReader({
  source,
  book,
  readerTheme,
  zoom,
  initialPage = 1,
  jumpToPage,
  advanceTrigger = 0,
  isPreview,
  maxPreviewPages = 2,
  onPageChange,
  onGuestLimitReached,
  onCenterTap,
}: PdfReaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(book.pageCount || 1);
  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)));

  // Load PDF document (streaming via rangeChunkSize when URL)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    const loadingTask = pdfjsLib.getDocument(
      typeof source === 'string'
        ? { url: source, rangeChunkSize: 65536, disableAutoFetch: true }
        : { data: source },
    );

    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.destroy();
          return;
        }
        pdfDocRef.current = pdf;
        setTotalPages(pdf.numPages);
        const startPage = isPreview
          ? Math.min(Math.max(1, initialPage), maxPreviewPages, pdf.numPages)
          : Math.min(Math.max(1, initialPage), pdf.numPages);
        setCurrentPage(startPage);
        setPageInput(String(startPage));
        setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load PDF document');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  // Render active page onto canvas
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!pdf || !canvas || !container || loading) return;

    let cancelled = false;

    (async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const page = await pdf.getPage(currentPage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        let scale = 1.25;
        if (zoom === 'fit-width') {
          const availWidth = Math.max(300, container.clientWidth - 48);
          scale = availWidth / baseViewport.width;
        } else if (zoom === 'fit-page') {
          const availWidth = Math.max(300, container.clientWidth - 48);
          const availHeight = Math.max(360, container.clientHeight - 40);
          scale = Math.min(availWidth / baseViewport.width, availHeight / baseViewport.height);
        } else {
          scale = zoom;
        }

        const outputScale = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale });

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(outputScale, 0, 0, outputScale, 0, 0);
        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;

        if (cancelled) return;

        let pageText = '';
        try {
          const content = await page.getTextContent();
          pageText = content.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ')
            .trim();
        } catch {
          pageText = '';
        }

        const pct = Math.round((currentPage / pdf.numPages) * 1000) / 10;
        onPageChange({
          pageNumber: currentPage,
          totalPages: pdf.numPages,
          percentage: pct,
          pageText,
        });
      } catch (err) {
        if (!cancelled && !(err instanceof Error && err.name === 'RenderingCancelledException')) {
          setLoadError(err instanceof Error ? err.message : 'Error rendering PDF page');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, zoom, loading]);

  const navigateToPage = useCallback(
    (target: number) => {
      const clamped = Math.min(Math.max(1, target), totalPages);
      if (isPreview && clamped > maxPreviewPages) {
        onGuestLimitReached();
        return;
      }
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [totalPages, isPreview, maxPreviewPages, onGuestLimitReached],
  );

  useEffect(() => {
    if (jumpToPage && jumpToPage >= 1 && jumpToPage <= totalPages) {
      navigateToPage(jumpToPage);
    }
  }, [jumpToPage, totalPages, navigateToPage]);

  useEffect(() => {
    if (advanceTrigger > 0 && currentPage < totalPages) {
      navigateToPage(currentPage + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceTrigger]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        navigateToPage(currentPage + 1);
      } else if (e.key === 'ArrowLeft') {
        navigateToPage(currentPage - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPage, navigateToPage]);

  return (
    <div
      className="relative flex h-full w-full flex-col"
      style={{ backgroundColor: BACKDROP_STYLE[readerTheme] }}
    >
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
          <p className="text-xs font-medium text-umber">Streaming PDF pages...</p>
        </div>
      )}

      {loadError && (
        <div className="mx-auto my-auto max-w-md rounded-2xl border border-terracotta/30 bg-surface p-6 text-center text-ink">
          <p className="font-semibold text-terracotta">Unable to load PDF stream</p>
          <p className="mt-1 text-xs text-umber">{loadError}</p>
        </div>
      )}

      <div
        ref={containerRef}
        onClick={onCenterTap}
        className="flex flex-1 items-start justify-center overflow-auto px-4 pb-20 pt-20"
      >
        <canvas
          ref={canvasRef}
          className="rounded-lg shadow-lg transition-all"
          style={{ filter: CANVAS_FILTER[readerTheme] }}
        />
      </div>

      {/* Left / Right Pagination Buttons */}
      <button
        type="button"
        onClick={() => navigateToPage(currentPage - 1)}
        aria-label="Previous page"
        className="fixed left-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/85 text-ink shadow-sm backdrop-blur hover:bg-surface sm:left-5"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={() => navigateToPage(currentPage + 1)}
        aria-label="Next page"
        className="fixed right-3 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/85 text-ink shadow-sm backdrop-blur hover:bg-surface sm:right-5"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      {/* Bottom Page Jumper */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = Number(pageInput);
          if (!Number.isNaN(parsed)) navigateToPage(parsed);
        }}
        className="fixed bottom-3 left-4 z-40 flex items-center gap-2 rounded-xl border border-border bg-surface/95 px-3 py-1.5 text-xs font-medium text-ink shadow-sm backdrop-blur"
      >
        <span>Page</span>
        <input
          type="number"
          min={1}
          max={totalPages}
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          className="w-14 rounded-lg border border-border bg-paper px-2 py-0.5 text-center text-xs font-semibold text-ink focus:border-terracotta focus:outline-none"
        />
        <span className="text-umber">of {totalPages}</span>
      </form>
    </div>
  );
}
