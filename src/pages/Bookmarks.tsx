import { useStore } from '../store/useStore';
import { ArticleCard } from '../components/ArticleCard';
import { Bookmark } from 'lucide-react';

export function Bookmarks() {
  const { bookmarks } = useStore();

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Bookmark className="w-8 h-8 text-blue-600" />
        <h1 className="text-3xl font-bold text-gray-900">Saved Articles</h1>
      </div>

      {bookmarks.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-xl border border-gray-200 border-dashed">
          <Bookmark className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">No bookmarks yet</h3>
          <p className="text-gray-500">Articles you bookmark will appear here for offline reading.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {bookmarks.map(article => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
