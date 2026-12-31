import { useState, useMemo, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { ArticleCard } from '../components/ArticleCard';
import { Search, Loader2, Sparkles, ChevronLeft, ChevronRight, LayoutGrid, List } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { llmService } from '../services/llm';

export function Dashboard() {
  const { articles, isLoading, error, bookmarks, fetchFeeds, sources } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryId = searchParams.get('category');
  const sourceId = searchParams.get('source');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRecommending, setIsRecommending] = useState(false);
  const [recommendedIds, setRecommendedIds] = useState<string[]>([]);
  
  // View mode state
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [categoryId, sourceId, searchQuery, recommendedIds, itemsPerPage]);

  const activeSource = useMemo(() => {
    if (!sourceId) return null;
    return sources.find(s => s.id === sourceId);
  }, [sourceId, sources]);

  const filteredArticles = useMemo(() => {
    let filtered = articles;
    
    // Filter by category if categoryId is present in URL
    if (categoryId) {
      // Find all sources that belong to this category
      const sourceIdsInCategory = sources
        .filter(s => s.categoryId === categoryId)
        .map(s => s.id);
        
      filtered = filtered.filter(a => sourceIdsInCategory.includes(a.sourceId));
    }

    // Filter by source if sourceId is present in URL
    if (sourceId) {
      filtered = filtered.filter(a => a.sourceId === sourceId);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(a => 
        a.title.toLowerCase().includes(query) || 
        (a.contentSnippet && a.contentSnippet.toLowerCase().includes(query))
      );
    }
    
    return filtered;
  }, [articles, searchQuery, categoryId, sourceId, sources]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setRecommendedIds([]);
    setSearchParams({});
  };

  const handleGetRecommendations = async () => {
    if (bookmarks.length === 0) {
      alert("Bookmark some articles first to get personalized recommendations!");
      return;
    }
    
    setIsRecommending(true);
    const historyTitles = bookmarks.map(b => b.title).slice(0, 10); // Use recent bookmarks as history
    const available = articles.slice(0, 50).map(a => ({ id: a.id, title: a.title })); // Limit to recent 50
    
    const ids = await llmService.getRecommendations(historyTitles, available);
    setRecommendedIds(ids);
    setIsRecommending(false);
  };

  const displayedArticles = recommendedIds.length > 0 
    ? articles.filter(a => recommendedIds.includes(a.id))
    : filteredArticles;

  // Pagination logic
  const totalPages = Math.ceil(displayedArticles.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = displayedArticles.slice(indexOfFirstItem, indexOfLastItem);

  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 4) {
        for (let i = 1; i <= 5; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 3) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 4; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push('...');
        pages.push(currentPage - 1);
        pages.push(currentPage);
        pages.push(currentPage + 1);
        pages.push('...');
        pages.push(totalPages);
      }
    }
    return pages;
  };

  return (
    <div className="max-w-6xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {recommendedIds.length > 0 ? 'For You' : activeSource ? `News from ${activeSource.name}` : 'Top Stories'}
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-gray-500">
              {activeSource ? `Showing all articles from ${activeSource.name}.` : 'Stay updated with your favorite sources.'}
            </p>
            {(activeSource || categoryId || searchQuery || recommendedIds.length > 0) && (
              <button 
                onClick={handleClearFilters}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium ml-2"
              >
                Clear all filters
              </button>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search news..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full md:w-64"
            />
          </div>
          <button
            onClick={recommendedIds.length > 0 ? () => setRecommendedIds([]) : handleGetRecommendations}
            disabled={isRecommending}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              recommendedIds.length > 0 
                ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            {isRecommending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Sparkles className="w-5 h-5" />
            )}
            {recommendedIds.length > 0 ? 'Clear AI Feed' : 'AI Recommend'}
          </button>
        </div>
      </div>

      {isLoading && articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
          <p className="text-gray-500">Fetching latest news...</p>
        </div>
      ) : error && articles.length === 0 ? (
        <div className="bg-red-50 text-red-700 p-4 rounded-lg text-center">
          {error}
        </div>
      ) : displayedArticles.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          No articles found. Try adjusting your search or adding more sources.
        </div>
      ) : (
        <>
          <div className="flex justify-between items-center mb-6">
            <div className="text-sm text-gray-500">
              Showing {indexOfFirstItem + 1}-{Math.min(indexOfLastItem, displayedArticles.length)} of {displayedArticles.length} articles
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm">
                <label htmlFor="itemsPerPage" className="text-gray-600 hidden sm:block">Articles per page:</label>
                <select
                  id="itemsPerPage"
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="border border-gray-300 rounded-md py-1 px-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value={12}>12</option>
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                </select>
              </div>
              
              <div className="flex items-center bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                  title="Grid View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                  title="List View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className={viewMode === 'grid' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10" : "flex flex-col gap-4 mb-10"}>
            {currentItems.map(article => (
              <ArticleCard key={article.id} article={article} layout={viewMode} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-8">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-2 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              
              <div className="flex items-center gap-1">
                {getPageNumbers().map((page, index) => {
                  if (page === '...') {
                    return (
                      <span key={`ellipsis-${index}`} className="w-10 h-10 flex items-center justify-center text-gray-500">
                        ...
                      </span>
                    );
                  }
                  
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page as number)}
                      className={`w-10 h-10 rounded-md flex items-center justify-center text-sm font-medium transition-colors ${
                        currentPage === page
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-2 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
