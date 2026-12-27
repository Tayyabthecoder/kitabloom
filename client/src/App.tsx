import { Route, Routes, useLocation } from 'react-router-dom';
import { AuthModal } from './components/common/AuthModal';
import { Footer } from './components/common/Footer';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { Navbar } from './components/common/Navbar';
import { BookDetailPage } from './pages/BookDetailPage';
import { BrowsePage } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { PhaseStubPage } from './pages/PhaseStubPage';
import { ReaderPage } from './pages/ReaderPage';
import { AdminBookFormPage } from './pages/admin/AdminBookFormPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { PublicDomainImportPage } from './pages/admin/PublicDomainImportPage';

function App() {
  const location = useLocation();
  const isReaderRoute = location.pathname.startsWith('/read/');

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
          <Route
            path="/kids"
            element={
              <PhaseStubPage
                title="Kids Corner"
                phase="Coming in Phase 5"
                description="Dedicated safe space for young readers with age filters, Read-Aloud highlights, and parent PIN lock."
              />
            }
          />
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
