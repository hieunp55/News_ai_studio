import { useState, useEffect, MouseEvent } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Bookmark, BookmarkCheck, Sparkles, Loader2 } from 'lucide-react';
import { Article } from '../lib/db';
import { useStore } from '../store/useStore';
import { Link, useNavigate } from 'react-router-dom';
import { llmService } from '../services/llm';

interface ArticleCardProps {
  key?: string | number;
  article: Article;
  layout?: 'grid' | 'list';
}

export function ArticleCard({ article, layout = 'grid' }: ArticleCardProps) {
  const navigate = useNavigate();
  const { bookmarks, toggleBookmark, sources, targetLanguage, autoSummarize, showFeedText } = useStore();
  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  
  const isBookmarked = bookmarks.some(b => b.id === article.id);
  const source = sources.find(s => s.id === article.sourceId);

  const handleSourceClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (source) {
      navigate(`/?source=${source.id}`);
    }
  };

  const handleSummarize = async (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsSummarizing(true);
    try {
      const result = await llmService.summarizeArticle(article.content, targetLanguage);
      setSummary(result);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSummarizing(false);
    }
  };

  useEffect(() => {
    if (!autoSummarize) return;
    
    let isMounted = true;
    const fetchSummary = async () => {
      setIsSummarizing(true);
      try {
        const result = await llmService.summarizeArticle(article.content, targetLanguage);
        if (isMounted) {
          setSummary(result);
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (isMounted) {
          setIsSummarizing(false);
        }
      }
    };
    fetchSummary();
    return () => { isMounted = false; };
  }, [article.content, targetLanguage, autoSummarize]);

  if (layout === 'list') {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col sm:flex-row h-full">
        {article.thumbnail && (
          <div className="sm:w-64 h-48 sm:h-auto shrink-0 bg-gray-100">
            <img 
              src={article.thumbnail} 
              alt={article.title} 
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        )}
        <div className="p-5 flex flex-col flex-1 min-w-0">
          <div className="flex justify-between items-start mb-2">
            <button 
              onClick={handleSourceClick}
              className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full hover:bg-blue-100 transition-colors"
            >
              {source?.name || 'Unknown Source'}
            </button>
            <button 
              onClick={(e) => {
                e.preventDefault();
                toggleBookmark(article);
              }}
              className="text-gray-400 hover:text-blue-600 transition-colors shrink-0 ml-4"
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-5 h-5 text-blue-600 fill-blue-50" />
              ) : (
                <Bookmark className="w-5 h-5" />
              )}
            </button>
          </div>
          
          <Link to={`/article/${encodeURIComponent(article.id)}`} className="group flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors line-clamp-2">
              {article.title}
            </h2>
            <div className="flex flex-col gap-3 mb-2">
              {showFeedText && (
                <p className="text-sm text-gray-600 line-clamp-2 sm:line-clamp-3">
                  {article.contentSnippet || article.content.replace(/<[^>]*>?/gm, '').substring(0, 150) + '...'}
                </p>
              )}
              
              {(isSummarizing || summary) && (
                <div className="text-sm text-gray-600">
                  {isSummarizing ? (
                    <div className="bg-indigo-50 text-indigo-900 p-3 rounded-lg border border-indigo-100 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span className="text-xs font-medium text-indigo-700 uppercase tracking-wider">Generating AI Summary...</span>
                    </div>
                  ) : (
                    <div className="bg-indigo-50 text-indigo-900 p-3 rounded-lg border border-indigo-100">
                      <div className="flex items-center gap-1.5 font-medium text-indigo-700 mb-1 text-xs uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Summary
                      </div>
                      {summary}
                    </div>
                  )}
                </div>
              )}
            </div>
          </Link>
          
          {!autoSummarize && !summary && (
            <button 
              onClick={handleSummarize} 
              disabled={isSummarizing} 
              className="text-xs text-indigo-600 flex items-center gap-1.5 mb-4 hover:text-indigo-800 transition-colors w-fit font-medium bg-indigo-50 px-2.5 py-1.5 rounded-md"
            >
              {isSummarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {isSummarizing ? 'Summarizing...' : 'AI Summary'}
            </button>
          )}
          
          <div className="flex items-center justify-between text-xs text-gray-500 mt-auto pt-4 border-t border-gray-100">
            <span className="truncate mr-4">{article.author || 'Unknown Author'}</span>
            <span className="shrink-0">
              {article.pubDate ? formatDistanceToNow(new Date(article.pubDate), { addSuffix: true }) : ''}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col h-full">
      {article.thumbnail && (
        <div className="h-48 overflow-hidden bg-gray-100">
          <img 
            src={article.thumbnail} 
            alt={article.title} 
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      )}
      <div className="p-5 flex flex-col flex-1">
        <div className="flex justify-between items-start mb-2">
          <button 
            onClick={handleSourceClick}
            className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full hover:bg-blue-100 transition-colors"
          >
            {source?.name || 'Unknown Source'}
          </button>
          <button 
            onClick={(e) => {
              e.preventDefault();
              toggleBookmark(article);
            }}
            className="text-gray-400 hover:text-blue-600 transition-colors"
          >
            {isBookmarked ? (
              <BookmarkCheck className="w-5 h-5 text-blue-600 fill-blue-50" />
            ) : (
              <Bookmark className="w-5 h-5" />
            )}
          </button>
        </div>
        
        <Link to={`/article/${encodeURIComponent(article.id)}`} className="group flex-1">
          <h2 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors line-clamp-2">
            {article.title}
          </h2>
          <div className="flex flex-col gap-3 mb-2">
            {showFeedText && (
              <p className="text-sm text-gray-600 line-clamp-3">
                {article.contentSnippet || article.content.replace(/<[^>]*>?/gm, '').substring(0, 150) + '...'}
              </p>
            )}
            
            {(isSummarizing || summary) && (
              <div className="text-sm text-gray-600">
                {isSummarizing ? (
                  <div className="bg-indigo-50 text-indigo-900 p-3 rounded-lg border border-indigo-100 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    <span className="text-xs font-medium text-indigo-700 uppercase tracking-wider">Generating AI Summary...</span>
                  </div>
                ) : (
                  <div className="bg-indigo-50 text-indigo-900 p-3 rounded-lg border border-indigo-100">
                    <div className="flex items-center gap-1.5 font-medium text-indigo-700 mb-1 text-xs uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Summary
                    </div>
                    {summary}
                  </div>
                )}
              </div>
            )}
          </div>
        </Link>
        
        {!autoSummarize && !summary && (
          <button 
            onClick={handleSummarize} 
            disabled={isSummarizing} 
            className="text-xs text-indigo-600 flex items-center gap-1.5 mb-4 hover:text-indigo-800 transition-colors w-fit font-medium bg-indigo-50 px-2.5 py-1.5 rounded-md"
          >
            {isSummarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {isSummarizing ? 'Summarizing...' : 'AI Summary'}
          </button>
        )}
        
        <div className="flex items-center justify-between text-xs text-gray-500 mt-auto pt-4 border-t border-gray-100">
          <span className="truncate mr-4">{article.author || 'Unknown Author'}</span>
          <span className="shrink-0">
            {article.pubDate ? formatDistanceToNow(new Date(article.pubDate), { addSuffix: true }) : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
