import { Route, Routes } from 'react-router-dom';
import { AuthModal } from './components/common/AuthModal';
import { Footer } from './components/common/Footer';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { Navbar } from './components/common/Navbar';
import { BookDetailPage } from './pages/BookDetailPage';
import { BrowsePage } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { PhaseStubPage } from './pages/PhaseStubPage';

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
          <Route
            path="/admin"
            element={
              <PhaseStubPage
                title="Admin Dashboard"
                phase="Coming in Phase 3"
                description="Direct-to-Cloudflare-R2 PDF/EPUB uploads, auto cover/page-count extraction, public domain importer, and moderation queue."
              />
            }
          />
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
