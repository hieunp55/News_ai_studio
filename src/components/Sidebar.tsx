import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Home, Bookmark, Rss, Settings, Globe, LogOut, FileText, X } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAuth } from '../store/useAuth';

export function Sidebar({ onClose }: { onClose?: () => void }) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentCategory = searchParams.get('category');
  const { categories } = useStore();
  const { signOut } = useAuth();

  const navItems = [
    { icon: Home, label: 'Dashboard', path: '/' },
    { icon: FileText, label: 'Digest Reports', path: '/digest' },
    { icon: Bookmark, label: 'Bookmarks', path: '/bookmarks' },
    { icon: Rss, label: 'Sources', path: '/sources' },
  ];

  return (
    <aside className="w-64 bg-gray-50 h-screen flex flex-col sticky top-0">
      <div className="px-5 py-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2 min-w-0">
          <img src="/logo.png?v=1" alt="Logo" className="w-8 h-8 object-contain shrink-0" />
          <span className="truncate">LinguistNews</span>
        </h1>
        {onClose && (
          <button 
            onClick={onClose} 
            className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors shrink-0 ml-1"
            title="Close Menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path && (item.path !== '/' || !currentCategory);
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                isActive 
                  ? 'bg-blue-50 text-blue-700 font-medium' 
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <item.icon className={`w-5 h-5 ${isActive ? 'text-blue-600' : 'text-gray-400'}`} />
              {item.label}
            </Link>
          );
        })}

        <div className="pt-8 pb-2">
          <h3 className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Categories
          </h3>
          <div className="mt-2 space-y-1">
            {categories.map((category) => {
              const isCategoryActive = currentCategory === category.id;
              return (
                <Link
                  key={category.id}
                  to={`/?category=${category.id}`}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                    isCategoryActive
                      ? 'bg-blue-50 text-blue-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${isCategoryActive ? 'bg-blue-600' : 'bg-blue-400'}`}></span>
                  {category.name}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-gray-200 space-y-1">
        <Link 
          to="/settings"
          className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
            location.pathname === '/settings'
              ? 'bg-blue-50 text-blue-700 font-medium' 
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <Settings className={`w-5 h-5 ${location.pathname === '/settings' ? 'text-blue-600' : 'text-gray-400'}`} />
          Settings
        </Link>
        <button 
          onClick={() => signOut()}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-gray-700 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="w-5 h-5 text-gray-400 group-hover:text-red-600" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
