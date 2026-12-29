import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Square,
  StickyNote,
  Type,
  Volume2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TtsSpeed } from '@/hooks/useTextToSpeech';
import type { Book, ReaderFontFamily, ReaderTheme } from '@/types';

export type PdfZoomMode = 'fit-width' | 'fit-page' | number;

interface ReaderToolbarProps {
  visible: boolean;
  book: Book;
  locationLabel: string;
  readerTheme: ReaderTheme;
  onChangeTheme: (theme: ReaderTheme) => void;
  fontSize: number;
  onChangeFontSize: (size: number) => void;
  lineHeight: number;
  onChangeLineHeight: (lh: number) => void;
  fontFamily: ReaderFontFamily;
  onChangeFontFamily: (ff: ReaderFontFamily) => void;
  pdfZoom: PdfZoomMode;
  onChangePdfZoom: (zoom: PdfZoomMode) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  notesOpen: boolean;
  onToggleNotes: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  ttsSupported: boolean;
  ttsPlaying: boolean;
  ttsPaused: boolean;
  ttsSpeed: TtsSpeed;
  ttsAutoAdvance: boolean;
  onTtsPlayPause: () => void;
  onTtsStop: () => void;
  onTtsSpeedChange: (speed: TtsSpeed) => void;
  onTtsToggleAutoAdvance: () => void;
  isSavedOffline?: boolean;
  offlineDownloading?: boolean;
  onSaveOffline?: () => void;
}

const THEME_OPTIONS: Array<{ id: ReaderTheme; label: string; swatch: string }> = [
  { id: 'light', label: 'Paper', swatch: 'bg-[#FCFBF7] text-[#1E1D1B] border-[#E4DDD2]' },
  { id: 'sepia', label: 'Sepia', swatch: 'bg-[#F4ECD8] text-[#433422] border-[#D8CBB0]' },
  { id: 'dark', label: 'Night', swatch: 'bg-[#181715] text-[#DDD6CC] border-[#36312C]' },
];

export function ReaderToolbar({
  visible,
  book,
  locationLabel,
  readerTheme,
  onChangeTheme,
  fontSize,
  onChangeFontSize,
  lineHeight,
  onChangeLineHeight,
  fontFamily,
  onChangeFontFamily,
  pdfZoom,
  onChangePdfZoom,
  isBookmarked,
  onToggleBookmark,
  settingsOpen,
  onToggleSettings,
  notesOpen,
  onToggleNotes,
  isFullscreen,
  onToggleFullscreen,
  ttsSupported,
  ttsPlaying,
  ttsPaused,
  ttsSpeed,
  ttsAutoAdvance,
  onTtsPlayPause,
  onTtsStop,
  onTtsSpeedChange,
  onTtsToggleAutoAdvance,
  isSavedOffline = false,
  offlineDownloading = false,
  onSaveOffline,
}: ReaderToolbarProps) {
  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-black/10 bg-surface/95 text-ink backdrop-blur transition-transform duration-200 dark:border-white/10 ${
        visible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Left: Back + Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to={`/books/${book.slug || book._id}`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-paper text-ink transition hover:bg-subtle"
            title="Back to Book Details"
            aria-label="Back to Book Details"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-semibold sm:text-base">
              {book.title}
            </h1>
            <p className="truncate text-[11px] text-umber">{locationLabel}</p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Read-Aloud TTS Controls */}
          {ttsSupported && (
            <div className="hidden items-center gap-1 rounded-xl border border-border bg-paper px-1.5 py-1 sm:flex">
              <button
                type="button"
                onClick={onTtsPlayPause}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-forest transition hover:bg-subtle"
                title={ttsPlaying && !ttsPaused ? 'Pause Read-Aloud' : 'Read Aloud (TTS)'}
              >
                {ttsPlaying && !ttsPaused ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : ttsPlaying && ttsPaused ? (
                  <Play className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden md:inline">
                  {ttsPlaying ? (ttsPaused ? 'Resume' : 'Pause') : 'Listen'}
                </span>
              </button>

              {ttsPlaying && (
                <button
                  type="button"
                  onClick={onTtsStop}
                  aria-label="Stop Read-Aloud"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-terracotta hover:bg-subtle"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
              )}

              <select
                aria-label="TTS speed"
                value={ttsSpeed}
                onChange={(e) => onTtsSpeedChange(Number(e.target.value) as TtsSpeed)}
                className="rounded bg-transparent px-1 text-[11px] font-semibold text-umber focus:outline-none"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>

              <button
                type="button"
                onClick={onTtsToggleAutoAdvance}
                title="Automatically turn page when Read-Aloud finishes"
                aria-pressed={ttsAutoAdvance}
                className={`rounded-lg px-1.5 py-1 text-[10px] font-semibold transition ${
                  ttsAutoAdvance
                    ? 'bg-forest/15 text-forest'
                    : 'text-umber hover:bg-subtle'
                }`}
              >
                Auto-next
              </button>
            </div>
          )}

          {/* Mobile TTS toggle */}
          {ttsSupported && (
            <button
              type="button"
              onClick={onTtsPlayPause}
              aria-label="Toggle Read-Aloud"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-paper text-forest sm:hidden"
            >
              {ttsPlaying && !ttsPaused ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          )}

          {/* Offline Status / Download */}
          {onSaveOffline && (
            <button
              type="button"
              disabled={offlineDownloading}
              onClick={onSaveOffline}
              title={isSavedOffline ? 'Saved Offline' : 'Save for Offline'}
              aria-label="Save for offline reading"
              className={`hidden h-10 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition sm:inline-flex ${
                isSavedOffline
                  ? 'border-forest/30 bg-forest/10 text-forest'
                  : 'border-border bg-paper text-ink hover:bg-subtle'
              }`}
            >
              {isSavedOffline ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="hidden md:inline">
                {offlineDownloading ? 'Saving...' : isSavedOffline ? 'Offline ✓' : 'Offline'}
              </span>
            </button>
          )}

          {/* Bookmark Toggle */}
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label="Toggle bookmark (B)"
            title="Toggle Bookmark (B)"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              isBookmarked
                ? 'border-terracotta bg-terracotta/15 text-terracotta'
                : 'border-border bg-paper text-ink hover:bg-subtle'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>

          {/* Settings (Aa) */}
          <div className="relative">
            <button
              type="button"
              onClick={onToggleSettings}
              aria-label="Reader appearance settings"
              title="Reader Settings (Aa)"
              className={`inline-flex h-10 items-center justify-center gap-1 rounded-xl border px-3 text-xs font-bold transition ${
                settingsOpen
                  ? 'border-terracotta bg-terracotta text-white'
                  : 'border-border bg-paper text-ink hover:bg-subtle'
              }`}
            >
              <Type className="h-4 w-4" />
              <span className="hidden sm:inline">Aa</span>
            </button>

            {settingsOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-border bg-surface p-4 text-ink shadow-xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-umber">
                  Reading Theme
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeTheme(opt.id)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition ${opt.swatch} ${
                        readerTheme === opt.id ? 'ring-2 ring-terracotta' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {book.format === 'epub' ? (
                  <>
                    <div className="mt-4">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-umber">Font Size</span>
                        <span className="font-semibold">{fontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={14}
                        max={28}
                        step={1}
                        value={fontSize}
                        onChange={(e) => onChangeFontSize(Number(e.target.value))}
                        className="mt-1.5 w-full accent-terracotta"
                      />
                    </div>

                    <div className="mt-3">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-umber">Line Spacing</span>
                        <span className="font-semibold">{lineHeight.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={1.4}
                        max={2.4}
                        step={0.1}
                        value={lineHeight}
                        onChange={(e) => onChangeLineHeight(Number(e.target.value))}
                        className="mt-1.5 w-full accent-terracotta"
                      />
                    </div>

                    <div className="mt-3">
                      <p className="text-xs font-semibold text-umber">Font Family</p>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                        {[
                          { id: 'serif' as const, label: 'Serif' },
                          { id: 'sans' as const, label: 'Sans' },
                        ].map((ff) => (
                          <button
                            key={ff.id}
                            type="button"
                            onClick={() => onChangeFontFamily(ff.id)}
                            className={`rounded-lg border py-1.5 text-xs font-medium ${
                              fontFamily === ff.id
                                ? 'border-terracotta bg-terracotta/15 text-terracotta'
                                : 'border-border bg-paper text-ink'
                            }`}
                          >
                            {ff.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-umber">PDF Zoom</p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onChangePdfZoom('fit-width')}
                        className={`rounded-lg border py-1.5 text-xs font-semibold ${
                          pdfZoom === 'fit-width'
                            ? 'border-terracotta bg-terracotta/15 text-terracotta'
                            : 'border-border bg-paper'
                        }`}
                      >
                        Fit Width
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangePdfZoom('fit-page')}
                        className={`rounded-lg border py-1.5 text-xs font-semibold ${
                          pdfZoom === 'fit-page'
                            ? 'border-terracotta bg-terracotta/15 text-terracotta'
                            : 'border-border bg-paper'
                        }`}
                      >
                        Fit Page
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {[0.75, 1, 1.25, 1.5, 2].map((z) => (
                        <button
                          key={z}
                          type="button"
                          onClick={() => onChangePdfZoom(z)}
                          className={`flex-1 rounded-lg border py-1 text-[11px] font-semibold ${
                            pdfZoom === z
                              ? 'border-terracotta bg-terracotta text-white'
                              : 'border-border bg-paper'
                          }`}
                        >
                          {Math.round(z * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notes & Bookmarks Drawer */}
          <button
            type="button"
            onClick={onToggleNotes}
            aria-label="Open notes and bookmarks"
            title="Bookmarks & Notes"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              notesOpen
                ? 'border-terracotta bg-terracotta text-white'
                : 'border-border bg-paper text-ink hover:bg-subtle'
            }`}
          >
            <StickyNote className="h-4 w-4" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Toggle fullscreen (F)"
            title="Fullscreen (F)"
            className="hidden h-10 w-10 items-center justify-center rounded-xl border border-border bg-paper text-ink transition hover:bg-subtle sm:inline-flex"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
