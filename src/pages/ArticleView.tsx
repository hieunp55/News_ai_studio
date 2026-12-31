import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { ArrowLeft, Languages, Loader2, Bookmark, BookmarkCheck, Share2, FileText, Globe } from 'lucide-react';
import { TranslatePopup } from '../components/TranslatePopup';
import { llmService } from '../services/llm';
import { formatDistanceToNow } from 'date-fns';

export function ArticleView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { articles, bookmarks, toggleBookmark, targetLanguage } = useStore();
  
  const article = articles.find(a => a.id === decodeURIComponent(id || '')) || 
                  bookmarks.find(b => b.id === decodeURIComponent(id || ''));
                  
  const { sources } = useStore();
  const source = article ? sources.find(s => s.id === article.sourceId) : null;
                   
  const isBookmarked = article ? bookmarks.some(b => b.id === article.id) : false;

  const handleSourceClick = () => {
    if (source) {
      navigate(`/?source=${source.id}`);
    }
  };
  
  const [translatedContent, setTranslatedContent] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  
  const [fullContent, setFullContent] = useState<string | null>(null);
  const [articleDate, setArticleDate] = useState<string | null>(null);
  const [isLoadingFull, setIsLoadingFull] = useState(false);

  const getDomain = (url: string) => {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return '';
    }
  };

  // Reset states when article changes
  useEffect(() => {
    setTranslatedContent(null);
    setFullContent(null);
    setArticleDate(null);
    
    // Automatically fetch full content if we have a valid link
    async function fetchFullContent() {
      if (!article?.link) return;
      setIsLoadingFull(true);
      try {
        const res = await fetch('/api/article', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: article.link })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.content) {
            setFullContent(data.content);
            // Scroll to top after content loads to ensure user is at the beginning
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          if (data.publishedTime) {
            setArticleDate(data.publishedTime);
          }
        }
      } catch (error) {
        console.error('Failed to load full content:', error);
      } finally {
        setIsLoadingFull(false);
      }
    }
    
    fetchFullContent();
  }, [article?.id, article?.link]);

  if (!article) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold text-gray-900">Article not found</h2>
        <button onClick={() => navigate(-1)} className="mt-4 text-blue-600 hover:underline">
          Go back
        </button>
      </div>
    );
  }

  const displayContent = fullContent || article.content;

  const handleTranslateFull = async () => {
    if (translatedContent) {
      setTranslatedContent(null); // Toggle off
      return;
    }
    
    setIsTranslating(true);
    try {
      const result = await llmService.translateHtml(displayContent, targetLanguage);
      setTranslatedContent(result);
    } catch (error) {
      alert("Translation failed.");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: article.title,
        url: article.link
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(article.link);
      alert("Link copied to clipboard!");
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-20 relative">
      <TranslatePopup context={displayContent.replace(/<[^>]*>?/gm, '').substring(0, 500)} />
      
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-900 mb-6 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        Back
      </button>

      <article className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {article.thumbnail && (
          <div className="w-full h-64 md:h-96 bg-gray-100">
            <img 
              src={article.thumbnail} 
              alt={article.title} 
              className="w-full h-full object-cover"
            />
          </div>
        )}
        
        <div className="p-6 md:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <button 
                onClick={handleSourceClick}
                className="font-medium text-blue-600 bg-blue-50 px-3 py-1 rounded-full hover:bg-blue-100 transition-colors"
              >
                {source?.name || article.author || 'News'}
              </button>
              <span>
                {(articleDate || article.pubDate) ? formatDistanceToNow(new Date(articleDate || article.pubDate), { addSuffix: true }) : ''}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={handleTranslateFull}
                disabled={isTranslating}
                className={`p-2 rounded-full transition-colors ${
                  translatedContent ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title="Translate Article"
              >
                {isTranslating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Languages className="w-5 h-5" />}
              </button>
              <button 
                onClick={handleShare}
                className="p-2 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-full transition-colors"
                title="Share"
              >
                <Share2 className="w-5 h-5" />
              </button>
              <button 
                onClick={() => toggleBookmark(article)}
                className="p-2 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-full transition-colors"
                title="Bookmark"
              >
                {isBookmarked ? <BookmarkCheck className="w-5 h-5 text-blue-600" /> : <Bookmark className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-8 leading-tight">
            {article.title}
          </h1>

          {isLoadingFull && !fullContent && (
            <div className="flex items-center justify-center py-8 text-gray-500 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
              <span>Extracting full article content...</span>
            </div>
          )}

          <div className="prose prose-lg max-w-none text-gray-800 selection:bg-blue-200 selection:text-blue-900">
            {translatedContent ? (
              <div className="font-sans leading-relaxed">
                <div className="mb-6 p-4 bg-indigo-50 text-indigo-800 rounded-lg text-sm flex items-center gap-2">
                  <Languages className="w-4 h-4" />
                  Translated to {targetLanguage.toUpperCase()} using AI. Select text for word-specific definitions.
                </div>
                <div 
                  dangerouslySetInnerHTML={{ __html: translatedContent }} 
                  className="text-gray-800 leading-relaxed [&_p]:mb-6 [&_h1]:font-bold [&_h1]:text-gray-900 [&_h1]:mt-8 [&_h1]:mb-4 [&_h2]:font-bold [&_h2]:text-gray-900 [&_h2]:mt-8 [&_h2]:mb-4 [&_h2]:text-2xl [&_h3]:font-bold [&_h3]:text-gray-900 [&_h3]:mt-8 [&_h3]:mb-4 [&_h3]:text-xl [&_a]:text-blue-600 [&_a:hover]:underline [&_img]:rounded-xl [&_img]:my-6 [&_img]:max-w-full [&_img]:h-auto [&_ul]:mb-6 [&_ul]:pl-6 [&_ul]:list-disc [&_ol]:mb-6 [&_ol]:pl-6 [&_ol]:list-decimal [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-6"
                />
              </div>
            ) : (
              <div 
                dangerouslySetInnerHTML={{ __html: displayContent }} 
                className="text-gray-800 leading-relaxed [&_p]:mb-6 [&_h1]:font-bold [&_h1]:text-gray-900 [&_h1]:mt-8 [&_h1]:mb-4 [&_h2]:font-bold [&_h2]:text-gray-900 [&_h2]:mt-8 [&_h2]:mb-4 [&_h2]:text-2xl [&_h3]:font-bold [&_h3]:text-gray-900 [&_h3]:mt-8 [&_h3]:mb-4 [&_h3]:text-xl [&_a]:text-blue-600 [&_a:hover]:underline [&_img]:rounded-xl [&_img]:my-6 [&_img]:max-w-full [&_img]:h-auto [&_ul]:mb-6 [&_ul]:pl-6 [&_ul]:list-disc [&_ol]:mb-6 [&_ol]:pl-6 [&_ol]:list-decimal [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-6"
              />
            )}
          </div>
          
          <div className="mt-10 pt-6 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500 flex items-center gap-2">
              {fullContent && <FileText className="w-4 h-4" />}
              {fullContent ? 'Full article loaded' : 'Showing article snippet'}
            </div>
            <a 
              href={article.link} 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
            >
              Read Original on Site
            </a>
          </div>
        </div>
      </article>
    </div>
  );
}
