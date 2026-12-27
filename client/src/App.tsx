import { Route, Routes } from 'react-router-dom';
import { AuthModal } from './components/common/AuthModal';
import { Footer } from './components/common/Footer';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { Navbar } from './components/common/Navbar';
import { BookDetailPage } from './pages/BookDetailPage';
import { BrowsePage } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { PhaseStubPage } from './pages/PhaseStubPage';
import { AdminBookFormPage } from './pages/admin/AdminBookFormPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { PublicDomainImportPage } from './pages/admin/PublicDomainImportPage';

function App() {
  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Navbar />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/books/:idOrSlug" element={<BookDetailPage />} />
          <Route
            path="/read/:bookId"
            element={
              <PhaseStubPage
                title="Built-in Web Reader"
                phase="Coming in Phase 4"
                description="PDF & EPUB reader with Light/Sepia/Dark modes, Urdu Nastaliq RTL, 2-Page Guest Preview, highlights, and Read-Aloud TTS."
              />
            }
          />
          <Route
            path="/library"
            element={
              <PhaseStubPage
                title="My Library"
                phase="Coming in Phase 4"
                description="Your personal shelves (Currently Reading, Want to Read, Favorites), offline downloads, bookmarks, and notes."
              />
            }
          />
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

      <Footer />
      <MobileBottomNav />
      <AuthModal />
    </div>
  );
}

export default App;
