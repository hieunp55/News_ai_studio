/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useRef, ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { ArticleView } from './pages/ArticleView';
import { Sources } from './pages/Sources';
import { Bookmarks } from './pages/Bookmarks';
import { Settings } from './pages/Settings';
import { Digest } from './pages/Digest';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { useStore } from './store/useStore';
import { useAuth } from './store/useAuth';
import { ArrowUp, Menu } from 'lucide-react';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);

  return null;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isAuthReady } = useAuth();
  
  if (!isAuthReady) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return <>{children}</>;
}

export default function App() {
  const { init } = useStore();
  const { user, isAuthReady } = useAuth();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    if (user) {
      init();
    }
  }, [init, user]);

  useEffect(() => {
    const handleWindowScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };

    window.addEventListener('scroll', handleWindowScroll);
    return () => window.removeEventListener('scroll', handleWindowScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isAuthReady) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
        
        <Route path="/*" element={
          <ProtectedRoute>
            <div className="flex min-h-screen bg-white font-sans">
              <div 
                className={`flex-shrink-0 transition-all duration-300 ease-in-out sticky top-0 h-screen ${
                  isSidebarOpen ? 'w-64 border-r border-gray-200' : 'w-0 overflow-hidden'
                }`}
              >
                {/* Fixed width inside the wrapper so the content doesn't squish during transition */}
                <div className="w-64 h-full">
                  <Sidebar onClose={() => setIsSidebarOpen(false)} />
                </div>
              </div>
              
              <main className="flex-1 relative bg-white min-w-0">
                {!isSidebarOpen && (
                  <button 
                    onClick={() => setIsSidebarOpen(true)}
                    className="fixed top-6 left-6 z-40 p-2.5 bg-white border border-gray-200 rounded-lg shadow-sm text-gray-700 hover:text-gray-900 hover:bg-gray-50 transition-colors"
                    title="Open Menu"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                )}
                <div className={`p-6 md:p-10 relative transition-all ${!isSidebarOpen ? 'pl-20 md:pl-24' : ''}`}>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/article/:id" element={<ArticleView />} />
                    <Route path="/sources" element={<Sources />} />
                    <Route path="/bookmarks" element={<Bookmarks />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/digest" element={<Digest />} />
                  </Routes>
                </div>

                {showScrollTop && (
                  <button
                    onClick={scrollToTop}
                    className="fixed bottom-8 right-8 p-3 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-all z-50 flex items-center justify-center hover:-translate-y-1"
                    aria-label="Scroll to top"
                  >
                    <ArrowUp className="w-6 h-6" />
                  </button>
                )}
              </main>
            </div>
          </ProtectedRoute>
        } />
      </Routes>
    </Router>
  );
}

