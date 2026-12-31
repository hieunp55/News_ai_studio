import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { llmService } from '../services/llm';
import { Loader2, FileDown, Layers, Calendar, Filter, Folder, Search, History, ChevronLeft, Trash2, Save } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import html2pdf from 'html2pdf.js';
import { Link } from 'react-router-dom';
import { format, isSameDay, isSameMonth, isSameYear, getQuarter, getYear, parseISO, formatDistanceToNow } from 'date-fns';
import { DigestReport } from '../lib/db';

export function Digest() {
  const { articles, sources, categories, targetLanguage, reports, saveReport, deleteReport } = useStore();
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [timeMode, setTimeMode] = useState<'day' | 'month' | 'quarter' | 'year' | 'all'>('day');
  
  // Specific date states
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), 'yyyy-MM'));
  const [selectedYear, setSelectedYear] = useState<number>(getYear(new Date()));
  const [selectedQuarter, setSelectedQuarter] = useState<number>(getQuarter(new Date()));
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [digestContent, setDigestContent] = useState<string>('');
  const [openedReport, setOpenedReport] = useState<DigestReport | null>(null);
  
  const [showHistory, setShowHistory] = useState(false);
  const [searchHistory, setSearchHistory] = useState('');

  const contentRef = useRef<HTMLDivElement>(null);

  const [filteredArticles, setFilteredArticles] = useState<{id: string, title: string}[]>([]);

  // When a saved report is opened, we don't have filteredArticles. Link clicks inside saved reports might fail if they use ref_X.
  // Wait, saved reports should already have actual links if stream resolved them.
  // Actually, stream outputs ref_X. We need to replace ref_X in stream with actual links before saving, or save filteredArticles with the report.
  // Alternatively, just do the replacement step after generation is done and save THAT content.

  useEffect(() => {
    // When generation completes, automatically save to history
    if (!isGenerating && digestContent && !openedReport) {
      let finalContent = digestContent;
      // Resolve links before saving
      filteredArticles.forEach((article, idx) => {
         const regex = new RegExp(`/article/ref_${idx}`, 'g');
         finalContent = finalContent.replace(regex, `/article/${encodeURIComponent(article.id)}`);
      });

      const newReport: DigestReport = {
        id: Math.random().toString(36).substring(2, 9),
        title: `Digest: ${getDisplayDateTitle()}`,
        createdAt: new Date().toISOString(),
        content: finalContent,
        sourceFilter,
        categoryFilter,
        timeMode
      };
      
      saveReport(newReport).catch(console.error);
      
      // Update local state to show resolved content so links work for current view too
      setDigestContent(finalContent);
      setOpenedReport(newReport); 
      // Mark as opened so it doesn't resave, and switches to viewing mode
    }
  }, [isGenerating, digestContent]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setDigestContent('');
    setOpenedReport(null);
    setShowHistory(false);
    
    // Filter articles
    let filtered = articles;
    if (categoryFilter !== 'all') {
      const allowedSourceIds = sources.filter(s => s.categoryId === categoryFilter).map(s => s.id);
      filtered = filtered.filter(a => allowedSourceIds.includes(a.sourceId));
    }

    if (sourceFilter !== 'all') {
      filtered = filtered.filter(a => a.sourceId === sourceFilter);
    }
    
    if (timeMode !== 'all') {
      filtered = filtered.filter(a => {
        const articleDate = new Date(a.pubDate);
        if (isNaN(articleDate.getTime())) return false;

        switch (timeMode) {
          case 'day': return isSameDay(articleDate, parseISO(selectedDate));
          case 'month': return isSameMonth(articleDate, parseISO(selectedMonth + '-01'));
          case 'year': return isSameYear(articleDate, new Date(selectedYear, 0, 1));
          case 'quarter': return getQuarter(articleDate) === selectedQuarter && getYear(articleDate) === selectedYear;
          default: return true;
        }
      });
    }
    
    // Cap to top 20 to avoid massive prompt token usage, prioritize newest
    filtered = filtered.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime()).slice(0, 20);
    setFilteredArticles(filtered.map(a => ({ id: a.id, title: a.title })));

    if (filtered.length === 0) {
      setDigestContent('_No articles found for the selected criteria. Try broadening your filters._');
      setIsGenerating(false);
      return;
    }

    const payload = filtered.map(a => ({
      id: a.id,
      title: a.title,
      sourceName: sources.find(s => s.id === a.sourceId)?.name || 'News',
      contentSnippet: a.content ? a.content.substring(0, 300) : '',
      pubDate: format(new Date(a.pubDate), 'PPp'),
      sourceUrl: a.link
    }));

    try {
      const stream = llmService.streamDigest(payload, targetLanguage, 'markdown');
      let fullText = '';
      for await (const chunk of stream) {
        fullText = chunk;
        setDigestContent(chunk);
      }
    } catch (err) {
      setDigestContent('_An error occurred while generating the digest._');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportPDF = () => {
    if (!contentRef.current) return;
    const opt = {
      margin:       15,
      filename:     `News-Digest-${format(new Date(), 'yyyy-MM-dd')}.pdf`,
      image:        { type: 'jpeg' as const, quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' as const }
    };
    html2pdf().set(opt).from(contentRef.current).save();
  };

  const getDisplayDateTitle = () => {
    switch (timeMode) {
      case 'day': return format(parseISO(selectedDate), 'PP');
      case 'month': return format(parseISO(selectedMonth + '-01'), 'MMMM yyyy');
      case 'quarter': return `Q${selectedQuarter} ${selectedYear}`;
      case 'year': return selectedYear.toString();
      default: return 'All Time';
    }
  };

  const displayedSources = categoryFilter === 'all' 
    ? sources 
    : sources.filter(s => s.categoryId === categoryFilter);

  const filteredReports = reports.filter(r => 
    r.title.toLowerCase().includes(searchHistory.toLowerCase()) || 
    r.content.toLowerCase().includes(searchHistory.toLowerCase())
  );

  const renderContent = () => {
    if (showHistory) {
      return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col min-h-[500px]">
          <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2 text-gray-800">
              <History className="w-5 h-5 text-blue-600" /> Report History
            </h2>
            <button onClick={() => setShowHistory(false)} className="text-sm font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1">
              <ChevronLeft className="w-4 h-4" /> Back to generator
            </button>
          </div>
          
          <div className="p-4 border-b border-gray-100">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search past reports..." 
                value={searchHistory}
                onChange={e => setSearchHistory(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-y-auto max-h-[600px] p-2">
            {filteredReports.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No reports found.</div>
            ) : (
              <div className="grid gap-2">
                {filteredReports.map(report => (
                  <div key={report.id} className="group flex items-start gap-3 p-4 hover:bg-blue-50 rounded-xl border border-transparent hover:border-blue-100 transition-colors cursor-pointer" onClick={() => {
                    setOpenedReport(report);
                    setDigestContent(report.content);
                    setShowHistory(false);
                  }}>
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                      <FileDown className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{report.title}</h3>
                      <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{report.content.replace(/<[^>]+>/g, '').substring(0, 100)}...</p>
                      <span className="text-xs font-medium text-gray-400 mt-2 block flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {format(new Date(report.createdAt), 'MMM d, yyyy • HH:mm')}
                      </span>
                    </div>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteReport(report.id);
                        if (openedReport?.id === report.id) {
                          setOpenedReport(null);
                          setDigestContent('');
                        }
                      }}
                      className="p-2 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    } // End history render

    // Active View (Form + Content)
    return (
      <>
        {!openedReport && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Folder className="w-4 h-4" /> Category
                </label>
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select 
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setSourceFilter('all');
                    }}
                    className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none"
                  >
                    <option value="all">All Categories</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Layers className="w-4 h-4" /> Source
                </label>
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select 
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none"
                  >
                    <option value="all">All Sources</option>
                    {displayedSources.map(source => (
                      <option key={source.id} value={source.id}>{source.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2 relative">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Calendar className="w-4 h-4" /> Group By
                </label>
                <select 
                  value={timeMode}
                  onChange={(e) => setTimeMode(e.target.value as any)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none"
                >
                  <option value="day">Specific Day</option>
                  <option value="month">Specific Month</option>
                  <option value="quarter">Specific Quarter</option>
                  <option value="year">Specific Year</option>
                  <option value="all">All Time</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  Value
                </label>
                {timeMode === 'day' && (
                  <input 
                    type="date" 
                    value={selectedDate}
                    onChange={e => setSelectedDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-h-[46px]"
                  />
                )}
                {timeMode === 'month' && (
                  <input 
                    type="month" 
                    value={selectedMonth}
                    onChange={e => setSelectedMonth(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-h-[46px]"
                  />
                )}
                {timeMode === 'year' && (
                  <input 
                    type="number" 
                    value={selectedYear}
                    onChange={e => setSelectedYear(parseInt(e.target.value))}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-h-[46px]"
                  />
                )}
                {timeMode === 'quarter' && (
                  <div className="flex gap-2 h-[46px]">
                    <select 
                      value={selectedQuarter}
                      onChange={e => setSelectedQuarter(parseInt(e.target.value))}
                      className="w-1/2 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value={1}>Q1</option>
                      <option value={2}>Q2</option>
                      <option value={3}>Q3</option>
                      <option value={4}>Q4</option>
                    </select>
                    <input 
                      type="number" 
                      value={selectedYear}
                      onChange={e => setSelectedYear(parseInt(e.target.value))}
                      className="w-1/2 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                )}
                {timeMode === 'all' && (
                  <div className="w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-gray-400 italic min-h-[46px] flex items-center">
                    All available articles
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={handleGenerate}
                disabled={isGenerating}
                className="flex-1 flex justify-center items-center gap-2 px-6 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating Digest...
                  </>
                ) : (
                  'Generate Digest'
                )}
              </button>
            </div>
          </div>
        )}

        {openedReport && (
          <div className="mb-4 flex items-center justify-between bg-blue-50 text-blue-800 p-4 rounded-xl border border-blue-100">
            <div>
              <span className="font-semibold block">Viewing Saved Report</span>
              <span className="text-sm opacity-80">Created at {format(new Date(openedReport.createdAt), 'PPp')}</span>
            </div>
            <button 
              onClick={() => {
                setOpenedReport(null);
                setDigestContent('');
              }}
              className="text-sm font-medium hover:underline flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Close Report
            </button>
          </div>
        )}

        {(digestContent || isGenerating) && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-8 md:p-12" ref={contentRef}>
              <div className="border-b border-gray-100 pb-6 mb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {openedReport ? openedReport.title : `Executive Summary: ${getDisplayDateTitle()}`}
                </h2>
                {!openedReport && (
                  <p className="text-sm text-gray-500">
                    Generated on {format(new Date(), 'PPp')} • {sourceFilter === 'all' ? 'All Sources' : sources.find(s => s.id === sourceFilter)?.name}
                  </p>
                )}
              </div>
              
              <div className="prose prose-blue max-w-none text-gray-800">
                {digestContent ? (
                  <ReactMarkdown 
                    remarkPlugins={[remarkGfm]}
                    components={{
                      a: ({ node, ...props }: any) => {
                        let href = props.href || '';
                        // In case it's still ref_X visually during streaming
                        if (href.startsWith('/article/ref_')) {
                          const refIdx = parseInt(href.replace('/article/ref_', ''), 10);
                          if (!isNaN(refIdx) && filteredArticles[refIdx]) {
                            href = `/article/${encodeURIComponent(filteredArticles[refIdx].id)}`;
                          }
                        }
                        
                        const { href: _origHref, ...restProps } = props;
                        
                        if (href.startsWith('/article/')) {
                          return <Link to={href} className="text-blue-600 hover:text-blue-800 font-medium underline underline-offset-2" {...restProps}>{props.children}</Link>
                        }
                        return <a target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 font-medium underline underline-offset-2" href={href} {...restProps} />
                      },
                      h1: ({node, ...props}) => <h1 className="text-2xl font-bold mt-8 mb-4 border-b pb-2 text-gray-900" {...props} />,
                      h2: ({node, ...props}) => <h2 className="text-xl font-bold mt-6 mb-3 text-gray-900" {...props} />,
                      h3: ({node, ...props}) => <h3 className="text-lg font-bold mt-5 mb-2 text-gray-800" {...props} />,
                      ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-4 space-y-1" {...props} />,
                      li: ({node, ...props}) => <li className="text-gray-700" {...props} />,
                      p: ({node, ...props}) => <p className="mb-4 leading-relaxed text-gray-700" {...props} />,
                      strong: ({node, ...props}) => <strong className="font-semibold text-gray-900" {...props} />,
                    }}
                  >
                    {digestContent}
                  </ReactMarkdown>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                    <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
                    <p>Analyzing articles and crafting your report...</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="max-w-5xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 mb-2">Digest Reports</h1>
          <p className="text-gray-500">Generate and review AI summaries of your news feeds.</p>
        </div>
        
        <div className="flex items-center gap-3 shrink-0">
          {!showHistory && (
            <button 
              onClick={() => setShowHistory(true)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors shrink-0 shadow-sm"
            >
              <History className="w-4 h-4" />
              History ({reports.length})
            </button>
          )}

          {digestContent && !isGenerating && !showHistory && (
            <button 
              onClick={handleExportPDF}
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white font-medium rounded-lg hover:bg-gray-800 transition-colors shrink-0 shadow-sm"
            >
              <FileDown className="w-4 h-4" />
              Export PDF
            </button>
          )}
        </div>
      </div>

      {renderContent()}
    </div>
  );
}
