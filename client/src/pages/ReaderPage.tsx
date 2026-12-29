import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileUp, Lock, LogIn, Sparkles, UserPlus, X } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage, resolveStreamUrl } from '@/api/client';
import { EpubReader } from '@/components/reader/EpubReader';
import { NotesDrawer } from '@/components/reader/NotesDrawer';
import { PdfReader } from '@/components/reader/PdfReader';
import { PdfZoomMode, ReaderToolbar } from '@/components/reader/ReaderToolbar';
import { useAuth } from '@/context/AuthContext';
import { useOfflineBook } from '@/hooks/useOfflineBook';
import { useTextToSpeech } from '@/hooks/useTextToSpeech';
import { getOfflineBook, queuePendingProgress } from '@/services/offlineDb';
import type {
  ApiEnvelope,
  BookAnnotation,
  HighlightColor,
  ReaderFontFamily,
  ReaderSessionData,
  ReaderTheme,
} from '@/types';

export function ReaderPage() {
  const { bookId } = useParams<{ bookId: string }>();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, isLoading: authLoading, openAuthModal, updatePreferences } =
    useAuth();

  const [session, setSession] = useState<ReaderSessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localFileBuffer, setLocalFileBuffer] = useState<ArrayBuffer | null>(null);
  const offline = useOfflineBook(bookId);

  const [toolbarVisible, setToolbarVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [guestWallOpen, setGuestWallOpen] = useState(false);

  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('light');
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.7);
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>('serif');
  const [pdfZoom, setPdfZoom] = useState<PdfZoomMode>('fit-width');

  const [annotations, setAnnotations] = useState<BookAnnotation[]>([]);
  const [percentage, setPercentage] = useState(0);
  const [currentPdfPage, setCurrentPdfPage] = useState(1);
  const [currentEpubCfi, setCurrentEpubCfi] = useState<string | undefined>(undefined);
  const [locationLabel, setLocationLabel] = useState('Starting...');
  const [visibleText, setVisibleText] = useState('');

  const [jumpToPage, setJumpToPage] = useState<number | null>(null);
  const [jumpToCfi, setJumpToCfi] = useState<string | null>(null);
  const [ttsAutoAdvance, setTtsAutoAdvance] = useState(true);
  const [advanceTrigger, setAdvanceTrigger] = useState(0);

  const ttsAutoAdvanceRef = useRef(ttsAutoAdvance);
  ttsAutoAdvanceRef.current = ttsAutoAdvance;
  const pendingTtsNextPageRef = useRef(false);
  const progressTimerRef = useRef<number | null>(null);
  const latestProgressRef = useRef<{
    percentage: number;
    pdfPage?: number;
    epubCfi?: string;
  } | null>(null);

  // Sync reader preferences from user profile
  useEffect(() => {
    if (user?.preferences) {
      setReaderTheme(user.preferences.readerTheme);
      setFontSize(user.preferences.fontSize);
      setLineHeight(user.preferences.lineHeight);
      setFontFamily(user.preferences.fontFamily);
    }
  }, [user]);

  // Fetch read-session (auth) or preview-session (guest), falling back to IndexedDB offline copy
  useEffect(() => {
    if (!bookId || authLoading) return;
    let active = true;
    setLoading(true);

    const loadFromOfflineOrNetwork = async () => {
      const offlineRecord = await getOfflineBook(bookId).catch(() => undefined);
      if (offlineRecord && !navigator.onLine) {
        if (!active) return;
        const buf = await offlineRecord.fileBlob.arrayBuffer();
        setLocalFileBuffer(buf);
        setSession({
          book: offlineRecord.book,
          streamUrl: null,
          hasStreamFile: true,
          isPreview: false,
          annotations: [],
        });
        setError(null);
        setLoading(false);
        return;
      }

      const endpoint = isAuthenticated
        ? `/books/${encodeURIComponent(bookId)}/read-session`
        : `/books/${encodeURIComponent(bookId)}/preview-session`;

      try {
        const res = await apiClient.get<ApiEnvelope<ReaderSessionData>>(endpoint);
        if (!active) return;
        const data = res.data.data;

        if (offlineRecord && !localFileBuffer) {
          const buf = await offlineRecord.fileBlob.arrayBuffer();
          if (active) setLocalFileBuffer(buf);
        }

        setSession(data);
        setAnnotations(data.annotations || []);
        setGuestWallOpen(false);

        const paramPage = Number(searchParams.get('page'));
        const paramCfi = searchParams.get('cfi');

        if (paramPage >= 1) {
          setCurrentPdfPage(paramPage);
          setJumpToPage(paramPage);
        } else if (data.libraryEntry?.progress?.pdfPage) {
          setCurrentPdfPage(data.libraryEntry.progress.pdfPage);
        }

        if (paramCfi) {
          setCurrentEpubCfi(paramCfi);
          setJumpToCfi(paramCfi);
        } else if (data.libraryEntry?.progress?.epubCfi) {
          setCurrentEpubCfi(data.libraryEntry.progress.epubCfi);
        }

        if (data.libraryEntry?.progress?.percentage) {
          setPercentage(data.libraryEntry.progress.percentage);
        }

        setError(null);
      } catch (err) {
        if (offlineRecord && active) {
          const buf = await offlineRecord.fileBlob.arrayBuffer();
          setLocalFileBuffer(buf);
          setSession({
            book: offlineRecord.book,
            streamUrl: null,
            hasStreamFile: true,
            isPreview: false,
            annotations: [],
          });
          setError(null);
        } else if (active) {
          setError(getApiErrorMessage(err, 'Unable to open reader session'));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadFromOfflineOrNetwork();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, isAuthenticated, authLoading, searchParams]);

  const tts = useTextToSpeech({
    language: session?.book.language || 'en',
    onFinish: () => {
      if (ttsAutoAdvanceRef.current) {
        pendingTtsNextPageRef.current = true;
        setAdvanceTrigger((c) => c + 1);
      }
    },
  });

  // Flush progress helper (queues to IndexedDB when offline)
  const flushProgress = useCallback(
    async (payload: { percentage: number; pdfPage?: number; epubCfi?: string }) => {
      if (!session?.book._id) return;
      if (!navigator.onLine) {
        await queuePendingProgress({ bookId: session.book._id, ...payload }).catch(() => undefined);
        return;
      }
      if (!isAuthenticated) return;
      try {
        await apiClient.put(`/library/${session.book._id}/progress`, payload);
      } catch {
        await queuePendingProgress({ bookId: session.book._id, ...payload }).catch(() => undefined);
      }
    },
    [isAuthenticated, session?.book._id],
  );

  const scheduleProgressSave = useCallback(
    (payload: { percentage: number; pdfPage?: number; epubCfi?: string }) => {
      latestProgressRef.current = payload;
      if (!isAuthenticated) return;
      if (progressTimerRef.current) {
        window.clearTimeout(progressTimerRef.current);
      }
      progressTimerRef.current = window.setTimeout(() => {
        void flushProgress(payload);
      }, 3000);
    },
    [isAuthenticated, flushProgress],
  );

  useEffect(() => {
    return () => {
      if (progressTimerRef.current) {
        window.clearTimeout(progressTimerRef.current);
      }
      if (latestProgressRef.current) {
        void flushProgress(latestProgressRef.current);
      }
    };
  }, [flushProgress]);

  const currentBookmark = useMemo(() => {
    if (!session) return undefined;
    if (session.book.format === 'pdf') {
      return annotations.find(
        (a) => a.type === 'bookmark' && a.location.pdfPage === currentPdfPage,
      );
    }
    return annotations.find(
      (a) => a.type === 'bookmark' && a.location.epubCfiRange === currentEpubCfi,
    );
  }, [annotations, session, currentPdfPage, currentEpubCfi]);

  const handleToggleBookmark = useCallback(async () => {
    if (!session) return;
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }

    if (currentBookmark) {
      await apiClient.delete(`/annotations/${currentBookmark._id}`);
      setAnnotations((prev) => prev.filter((a) => a._id !== currentBookmark._id));
      return;
    }

    const location =
      session.book.format === 'pdf'
        ? { pdfPage: currentPdfPage }
        : { epubCfiRange: currentEpubCfi || 'start' };

    const res = await apiClient.post<ApiEnvelope<BookAnnotation>>('/annotations', {
      bookId: session.book._id,
      type: 'bookmark',
      location,
    });
    setAnnotations((prev) => [res.data.data, ...prev]);
  }, [session, isAuthenticated, openAuthModal, currentBookmark, currentPdfPage, currentEpubCfi]);

  const handleAddNote = async (noteText: string) => {
    if (!session || !isAuthenticated) return;
    const location =
      session.book.format === 'pdf'
        ? { pdfPage: currentPdfPage }
        : { epubCfiRange: currentEpubCfi || 'start' };

    const res = await apiClient.post<ApiEnvelope<BookAnnotation>>('/annotations', {
      bookId: session.book._id,
      type: 'note',
      location,
      noteText,
    });
    setAnnotations((prev) => [res.data.data, ...prev]);
  };

  const handleSaveHighlight = async (payload: {
    cfiRange: string;
    selectedText: string;
    color: HighlightColor;
    noteText?: string;
  }) => {
    if (!session) return;
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    const res = await apiClient.post<ApiEnvelope<BookAnnotation>>('/annotations', {
      bookId: session.book._id,
      type: 'highlight',
      location: { epubCfiRange: payload.cfiRange },
      selectedText: payload.selectedText,
      noteText: payload.noteText,
      color: payload.color,
    });
    setAnnotations((prev) => [res.data.data, ...prev]);
  };

  const handleDeleteAnnotation = async (id: string) => {
    await apiClient.delete(`/annotations/${id}`);
    setAnnotations((prev) => prev.filter((a) => a._id !== id));
  };

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  }, []);

  // Reader keyboard shortcuts: B (bookmark), F (fullscreen), Esc (close drawers)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setNotesOpen(false);
      } else if (e.key.toLowerCase() === 'b') {
        void handleToggleBookmark();
      } else if (e.key.toLowerCase() === 'f') {
        handleToggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleBookmark, handleToggleFullscreen]);

  const persistPreference = (
    updates: Partial<{
      readerTheme: ReaderTheme;
      fontSize: number;
      lineHeight: number;
      fontFamily: ReaderFontFamily;
    }>,
  ) => {
    if (isAuthenticated) {
      void updatePreferences(updates);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-paper text-ink">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-terracotta border-t-transparent" />
          <p className="mt-3 text-sm text-umber">Preparing reading surface...</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">Could not open book</h1>
        <p className="mt-2 text-sm text-umber">{error || 'Book unavailable'}</p>
        <Link
          to="/browse"
          className="mt-6 inline-block rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Catalog
        </Link>
      </div>
    );
  }

  const streamSource = localFileBuffer || resolveStreamUrl(session.streamUrl);

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <ReaderToolbar
        visible={toolbarVisible}
        book={session.book}
        locationLabel={locationLabel}
        readerTheme={readerTheme}
        onChangeTheme={(theme) => {
          setReaderTheme(theme);
          persistPreference({ readerTheme: theme });
        }}
        fontSize={fontSize}
        onChangeFontSize={(size) => {
          setFontSize(size);
          persistPreference({ fontSize: size });
        }}
        lineHeight={lineHeight}
        onChangeLineHeight={(lh) => {
          setLineHeight(lh);
          persistPreference({ lineHeight: lh });
        }}
        fontFamily={fontFamily}
        onChangeFontFamily={(ff) => {
          setFontFamily(ff);
          persistPreference({ fontFamily: ff });
        }}
        pdfZoom={pdfZoom}
        onChangePdfZoom={setPdfZoom}
        isBookmarked={Boolean(currentBookmark)}
        onToggleBookmark={() => void handleToggleBookmark()}
        settingsOpen={settingsOpen}
        onToggleSettings={() => {
          setSettingsOpen((p) => !p);
          setNotesOpen(false);
        }}
        notesOpen={notesOpen}
        onToggleNotes={() => {
          setNotesOpen((p) => !p);
          setSettingsOpen(false);
        }}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        ttsSupported={tts.isSupported}
        ttsPlaying={tts.isPlaying}
        ttsPaused={tts.isPaused}
        ttsSpeed={tts.speed}
        ttsAutoAdvance={ttsAutoAdvance}
        onTtsPlayPause={() => {
          if (!tts.isPlaying) {
            pendingTtsNextPageRef.current = false;
            tts.speak(visibleText || session.book.description || session.book.title);
          } else if (tts.isPaused) {
            tts.resume();
          } else {
            tts.pause();
          }
        }}
        onTtsStop={() => {
          pendingTtsNextPageRef.current = false;
          tts.stop();
        }}
        onTtsSpeedChange={tts.changeSpeed}
        onTtsToggleAutoAdvance={() => setTtsAutoAdvance((prev) => !prev)}
        isSavedOffline={offline.isSavedOffline}
        offlineDownloading={offline.downloading}
        onSaveOffline={
          isAuthenticated
            ? () => {
                if (offline.isSavedOffline) {
                  void offline.deleteOfflineCopy(session.book._id);
                } else {
                  void offline.downloadForOffline(session.book);
                }
              }
            : () => openAuthModal('login')
        }
      />

      {/* Main Reader Canvas or Local Sample Fallback when no stream URL yet */}
      {streamSource ? (
        session.book.format === 'epub' ? (
          <EpubReader
            source={streamSource}
            readerTheme={readerTheme}
            fontSize={fontSize}
            lineHeight={lineHeight}
            fontFamily={fontFamily}
            initialCfi={currentEpubCfi}
            jumpToCfi={jumpToCfi}
            advanceTrigger={advanceTrigger}
            isPreview={session.isPreview}
            maxPreviewPages={session.maxPreviewPages}
            annotations={annotations}
            onLocationChange={({ cfi, percentage: pct, chapterTitle, visibleText: text }) => {
              setCurrentEpubCfi(cfi);
              setPercentage(pct);
              setLocationLabel(`${chapterTitle} • ${pct}%`);
              setVisibleText(text);
              if (pendingTtsNextPageRef.current) {
                pendingTtsNextPageRef.current = false;
                if (text.trim()) {
                  tts.speak(text);
                } else {
                  tts.stop();
                }
              } else {
                tts.stop();
              }
              scheduleProgressSave({ percentage: pct, epubCfi: cfi });
            }}
            onGuestLimitReached={() => setGuestWallOpen(true)}
            onSaveHighlight={handleSaveHighlight}
            onCenterTap={() => {
              setToolbarVisible((v) => !v);
              setSettingsOpen(false);
            }}
          />
        ) : (
          <PdfReader
            source={streamSource}
            book={session.book}
            readerTheme={readerTheme}
            zoom={pdfZoom}
            initialPage={currentPdfPage}
            jumpToPage={jumpToPage}
            advanceTrigger={advanceTrigger}
            isPreview={session.isPreview}
            maxPreviewPages={session.maxPreviewPages}
            onPageChange={({ pageNumber, totalPages, percentage: pct, pageText }) => {
              setCurrentPdfPage(pageNumber);
              setPercentage(pct);
              setLocationLabel(`Page ${pageNumber} of ${totalPages} • ${pct}%`);
              setVisibleText(pageText);
              if (pendingTtsNextPageRef.current) {
                pendingTtsNextPageRef.current = false;
                if (pageText.trim()) {
                  tts.speak(pageText);
                } else {
                  tts.stop();
                }
              } else {
                tts.stop();
              }
              scheduleProgressSave({ percentage: pct, pdfPage: pageNumber });
            }}
            onGuestLimitReached={() => setGuestWallOpen(true)}
            onCenterTap={() => {
              setToolbarVisible((v) => !v);
              setSettingsOpen(false);
            }}
          />
        )
      ) : (
        <div className="flex h-full items-center justify-center bg-paper p-6 text-ink">
          <div className="max-w-md rounded-3xl border border-border bg-surface p-8 text-center shadow-sm">
            <Sparkles className="mx-auto h-9 w-9 text-terracotta" />
            <h2 className="mt-4 font-display text-2xl font-semibold">
              No Book File URL Attached Yet
            </h2>
            <p className="mt-2 text-sm text-umber">
              This catalog entry doesn’t have a remote PDF/EPUB URL attached yet. You can test the{' '}
              {session.book.format.toUpperCase()} reader immediately by loading a local{' '}
              <code>.{session.book.format}</code> file from your computer:
            </p>
            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white">
              <FileUp className="h-4 w-4" />
              Open Local .{session.book.format} to Preview Reader
              <input
                type="file"
                accept={session.book.format === 'pdf' ? '.pdf,application/pdf' : '.epub,application/epub+zip'}
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const buf = await f.arrayBuffer();
                    setLocalFileBuffer(buf);
                  }
                }}
              />
            </label>
          </div>
        </div>
      )}

      {/* Active TTS Banner */}
      {tts.isPlaying && tts.activeChunkText && (
        <div className="fixed bottom-14 left-1/2 z-40 w-[90%] max-w-xl -translate-x-1/2 rounded-xl border border-forest/30 bg-surface/95 px-4 py-2 text-xs text-ink shadow-lg backdrop-blur">
          <span className="font-semibold text-forest">Read-Aloud: </span>
          <span className="line-clamp-1">{tts.activeChunkText}</span>
        </div>
      )}

      {/* Bottom Scrubber / Progress Bar */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-surface/95 px-4 py-2 text-xs text-umber backdrop-blur transition-transform duration-200 dark:border-white/10 ${
          toolbarVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-end gap-3">
          {session.isPreview && (
            <span className="rounded-full bg-amber/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber">
              Guest Preview (Pages 1–2)
            </span>
          )}
          <div className="hidden h-1.5 w-40 overflow-hidden rounded-full bg-subtle sm:block">
            <div
              className="h-full bg-terracotta transition-all"
              style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
            />
          </div>
          <span className="font-semibold text-ink">{percentage.toFixed(0)}%</span>
        </div>
      </footer>

      {/* Offline Error Toast */}
      {offline.error && (
        <div className="fixed bottom-14 right-4 z-40 max-w-sm rounded-xl border border-terracotta/30 bg-surface px-4 py-2.5 text-xs font-medium text-terracotta shadow-lg">
          {offline.error}
        </div>
      )}

      {/* 2-Page Guest Preview Login Wall */}
      {guestWallOpen && !isAuthenticated && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl border border-border bg-surface p-7 text-center text-ink shadow-2xl">
            <button
              type="button"
              onClick={() => setGuestWallOpen(false)}
              aria-label="Close preview limit dialog"
              className="absolute right-4 top-4 rounded-full p-1.5 text-umber transition hover:bg-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/15 text-terracotta">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-semibold">
              Continue Reading for Free
            </h2>
            <p className="mt-2 text-sm text-umber">
              You’ve reached the end of the 2-page guest preview. Create a free Kitabloom account or
              sign in with Google to unlock the full book, sync progress, and save highlights.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-terracotta py-3 text-sm font-semibold text-white"
              >
                <UserPlus className="h-4 w-4" />
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-paper py-3 text-sm font-semibold text-ink hover:bg-subtle"
              >
                <LogIn className="h-4 w-4" />
                Sign In / Continue with Google
              </button>
              <Link
                to={`/books/${session.book.slug || session.book._id}`}
                className="mt-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-umber transition hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Book Details
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Notes & Bookmarks Drawer */}
      <NotesDrawer
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        annotations={annotations}
        currentLocationLabel={
          session.book.format === 'pdf' ? `Page ${currentPdfPage}` : locationLabel
        }
        isAuthenticated={isAuthenticated}
        onRequireAuth={() => openAuthModal('login')}
        onAddNote={handleAddNote}
        onJumpToAnnotation={(ann) => {
          setNotesOpen(false);
          if (ann.location.pdfPage) {
            setJumpToPage(ann.location.pdfPage);
          } else if (ann.location.epubCfiRange) {
            setJumpToCfi(ann.location.epubCfiRange);
          }
        }}
        onDeleteAnnotation={handleDeleteAnnotation}
      />
    </div>
  );
}
