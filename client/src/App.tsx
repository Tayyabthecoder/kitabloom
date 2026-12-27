import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { apiClient } from './api/client';
import { AuthModal } from './components/common/AuthModal';
import { Footer } from './components/common/Footer';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { Navbar } from './components/common/Navbar';
import { useAuth } from './context/AuthContext';
import { BookDetailPage } from './pages/BookDetailPage';
import { BrowsePage } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { KidsPage } from './pages/KidsPage';
import { LibraryPage } from './pages/LibraryPage';
import { PhaseStubPage } from './pages/PhaseStubPage';
import { ReaderPage } from './pages/ReaderPage';
import { AdminBookFormPage } from './pages/admin/AdminBookFormPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { PublicDomainImportPage } from './pages/admin/PublicDomainImportPage';
import { flushPendingProgressQueue } from './services/offlineDb';

function App() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const isReaderRoute = location.pathname.startsWith('/read/');

  useEffect(() => {
    if (!isAuthenticated) return;
    const syncQueuedProgress = () => {
      if (!navigator.onLine) return;
      void flushPendingProgressQueue(async (item) => {
        await apiClient.put(`/library/${item.bookId}/progress`, {
          percentage: item.percentage,
          pdfPage: item.pdfPage,
          epubCfi: item.epubCfi,
        });
      });
    };

    syncQueuedProgress();
    window.addEventListener('online', syncQueuedProgress);
    return () => window.removeEventListener('online', syncQueuedProgress);
  }, [isAuthenticated]);

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      {!isReaderRoute && <Navbar />}

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/books/:idOrSlug" element={<BookDetailPage />} />
          <Route path="/read/:bookId" element={<ReaderPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/kids" element={<KidsPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/books/new" element={<AdminBookFormPage />} />
          <Route path="/admin/books/:id/edit" element={<AdminBookFormPage />} />
          <Route path="/admin/import" element={<PublicDomainImportPage />} />
          <Route
            path="*"
            element={
              <PhaseStubPage
                title="Page Not Found"
                phase="404"
                description="The page you requested does not exist in Kitabloom."
              />
            }
          />
        </Routes>
      </main>

      {!isReaderRoute && <Footer />}
      {!isReaderRoute && <MobileBottomNav />}
      <AuthModal />
    </div>
  );
}

export default App;
