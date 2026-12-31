import { create } from 'zustand';
import { Source, Category, Article, DigestReport, dbApi } from '../lib/db';
import { auth, db as firestore } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export type LLMProvider = string;

export interface ProviderConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

type ProviderConfigs = Record<string, ProviderConfig>;

const defaultConfigs: ProviderConfigs = {
  gemini: { apiKey: '', model: '', baseUrl: '' },
  openai: { apiKey: '', model: '', baseUrl: '' },
  anthropic: { apiKey: '', model: '', baseUrl: '' },
  custom: { apiKey: '', model: '', baseUrl: 'http://localhost:1234/v1' },
};

const syncSettingsToFirestore = async (settings: Partial<AppState>) => {
  const user = auth.currentUser;
  if (!user) return;
  
  const dataToSave: any = {};
  if (settings.targetLanguage !== undefined) dataToSave.targetLanguage = settings.targetLanguage;
  if (settings.autoSummarize !== undefined) dataToSave.autoSummarize = settings.autoSummarize;
  if (settings.showFeedText !== undefined) dataToSave.showFeedText = settings.showFeedText;
  if (settings.llmProvider !== undefined) dataToSave.llmProvider = settings.llmProvider;
  if (settings.llmConfigs !== undefined) dataToSave.llmConfigs = JSON.stringify(settings.llmConfigs);
  if (settings.customProviders !== undefined) dataToSave.customProviders = JSON.stringify(settings.customProviders);

  try {
    await setDoc(doc(firestore, 'users', user.uid), dataToSave, { merge: true });
  } catch (error) {
    console.error('Failed to sync settings to Firestore', error);
  }
};

interface AppState {
  sources: Source[];
  categories: Category[];
  bookmarks: Article[];
  articles: Article[];
  reports: DigestReport[];
  isLoading: boolean;
  error: string | null;
  targetLanguage: string;
  autoSummarize: boolean;
  showFeedText: boolean;
  
  // LLM Config
  llmProvider: LLMProvider;
  llmConfigs: ProviderConfigs;
  customProviders: { id: string, name: string }[];
  
  // Actions
  init: () => Promise<void>;
  addSource: (source: Omit<Source, 'id'>) => Promise<void>;
  updateSource: (id: string, updates: Partial<Omit<Source, 'id'>>) => Promise<void>;
  removeSource: (id: string) => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  updateCategory: (id: string, name: string) => Promise<void>;
  removeCategory: (id: string) => Promise<void>;
  toggleBookmark: (article: Article) => Promise<void>;
  fetchFeeds: () => Promise<void>;
  saveReport: (report: DigestReport) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  setTargetLanguage: (lang: string) => void;
  setAutoSummarize: (auto: boolean) => void;
  setShowFeedText: (show: boolean) => void;
  setLlmProvider: (provider: LLMProvider) => void;
  updateLlmConfig: (provider: LLMProvider, config: Partial<ProviderConfig>) => void;
  addCustomProvider: (name: string, config: ProviderConfig) => void;
  removeCustomProvider: (id: string) => void;
  reset: () => void;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

const defaultSettings = {
  targetLanguage: 'vi',
  autoSummarize: true,
  showFeedText: true,
  llmProvider: 'gemini' as LLMProvider,
  llmConfigs: defaultConfigs,
  customProviders: [] as { id: string, name: string }[],
};

export const useStore = create<AppState>((set, get) => ({
  sources: [],
  categories: [],
  bookmarks: [],
  articles: [],
  reports: [],
  isLoading: false,
  error: null,
  ...defaultSettings,

  reset: () => {
    set({
      sources: [],
      categories: [],
      bookmarks: [],
      articles: [],
      reports: [],
      isLoading: false,
      error: null,
      ...defaultSettings,
    });
  },

  init: async () => {
    try {
      const user = auth.currentUser;
      if (user) {
        const docSnap = await getDoc(doc(firestore, 'users', user.uid));
        if (docSnap.exists()) {
          const data = docSnap.data();
          set({
            targetLanguage: data.targetLanguage || 'vi',
            autoSummarize: data.autoSummarize ?? true,
            showFeedText: data.showFeedText ?? true,
            llmProvider: data.llmProvider || 'gemini',
            llmConfigs: data.llmConfigs ? JSON.parse(data.llmConfigs) : defaultConfigs,
            customProviders: data.customProviders ? JSON.parse(data.customProviders) : [],
          });
        } else {
          // New user, set defaults and save to Firestore
          set({ ...defaultSettings });
          syncSettingsToFirestore(defaultSettings);
        }
      }

      const [sources, categories, bookmarks, reports] = await Promise.all([
        dbApi.getSources(),
        dbApi.getCategories(),
        dbApi.getBookmarks(),
        dbApi.getReports(),
      ]);
      
      // Default category if empty
      if (categories.length === 0) {
        const defaultCat = { id: generateId(), name: 'General' };
        await dbApi.addCategory(defaultCat);
        categories.push(defaultCat);
      }

      // Default source if empty
      if (sources.length === 0 && categories.length > 0) {
        const defaultSource = {
          id: generateId(),
          name: 'BBC News',
          url: 'http://feeds.bbci.co.uk/news/rss.xml',
          categoryId: categories[0].id
        };
        await dbApi.addSource(defaultSource);
        sources.push(defaultSource);
      }

      // Sort reports from newest to oldest
      reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      set({ sources, categories, bookmarks, reports });
      get().fetchFeeds();
    } catch (error) {
      console.error('Failed to init DB:', error);
    }
  },

  addSource: async (sourceData) => {
    const newSource = { ...sourceData, id: generateId() };
    await dbApi.addSource(newSource);
    set(state => ({ sources: [...state.sources, newSource] }));
    get().fetchFeeds();
  },

  updateSource: async (id, updates) => {
    const { sources } = get();
    const existing = sources.find(s => s.id === id);
    if (!existing) return;
    
    const updatedSource = { ...existing, ...updates };
    await dbApi.updateSource(updatedSource);
    
    set(state => ({
      sources: state.sources.map(s => s.id === id ? updatedSource : s)
    }));
    get().fetchFeeds();
  },
  
  saveReport: async (report) => {
    await dbApi.saveReport(report);
    set(state => {
      const existing = state.reports.findIndex(r => r.id === report.id);
      let newReports = [...state.reports];
      if (existing >= 0) {
        newReports[existing] = report;
      } else {
        newReports = [report, ...state.reports]; // add newest to front
      }
      return { reports: newReports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) };
    });
  },
  
  deleteReport: async (id) => {
    await dbApi.deleteReport(id);
    set(state => ({ reports: state.reports.filter(r => r.id !== id) }));
  },

  removeSource: async (id) => {
    await dbApi.deleteSource(id);
    set(state => ({ sources: state.sources.filter(s => s.id !== id) }));
  },

  addCategory: async (name) => {
    const newCat = { id: generateId(), name };
    await dbApi.addCategory(newCat);
    set(state => ({ categories: [...state.categories, newCat] }));
  },

  updateCategory: async (id, name) => {
    const updatedCat = { id, name };
    await dbApi.updateCategory(updatedCat);
    set(state => ({
      categories: state.categories.map(c => c.id === id ? updatedCat : c)
    }));
  },

  removeCategory: async (id) => {
    await dbApi.deleteCategory(id);
    set(state => ({
      categories: state.categories.filter(c => c.id !== id),
      // Also remove sources that belong to this category, or move them to a default category
      // For simplicity, we'll just remove the sources
      sources: state.sources.filter(s => s.categoryId !== id)
    }));
    // We should also delete the sources from DB, but we'll do it simply here
    const { sources } = get();
    const sourcesToDelete = sources.filter(s => s.categoryId === id);
    for (const s of sourcesToDelete) {
      await dbApi.deleteSource(s.id);
    }
    get().fetchFeeds();
  },

  toggleBookmark: async (article) => {
    const { bookmarks } = get();
    const isBookmarked = bookmarks.some(b => b.id === article.id);
    
    if (isBookmarked) {
      await dbApi.removeBookmark(article.id);
      set(state => ({ bookmarks: state.bookmarks.filter(b => b.id !== article.id) }));
    } else {
      const bookmarkedArticle = { ...article, isBookmarked: true };
      await dbApi.addBookmark(bookmarkedArticle);
      set(state => ({ bookmarks: [...state.bookmarks, bookmarkedArticle] }));
    }
  },

  fetchFeeds: async () => {
    const { sources } = get();
    set({ isLoading: true, error: null });
    
    try {
      let allArticles: Article[] = [];
      
      for (const source of sources) {
        try {
          const response = await fetch('/api/feed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: source.url })
          });
          
          if (!response.ok) throw new Error(`Failed to fetch ${source.name}`);
          
          const feed = await response.json();
          
          const parsedArticles: Article[] = feed.items.map((item: any) => ({
            id: item.guid || item.link || generateId(),
            title: item.title || 'Untitled',
            link: item.link || '',
            content: item['content:encoded'] || item.content || item.contentSnippet || '',
            contentSnippet: item.contentSnippet || '',
            pubDate: item.isoDate || item.pubDate || new Date().toISOString(),
            sourceId: source.id,
            author: item.creator || item.author || source.name,
            thumbnail: item['media:content']?.$?.url || item['media:thumbnail']?.$?.url || null,
          }));
          
          allArticles = [...allArticles, ...parsedArticles];
        } catch (err) {
          console.error(`Error fetching source ${source.name}:`, err);
        }
      }
      
      // Sort by date descending
      allArticles.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
      
      // Save for offline
      await dbApi.saveArticles(allArticles);
      
      set({ articles: allArticles, isLoading: false });
    } catch (error) {
      set({ error: 'Failed to fetch feeds', isLoading: false });
      
      // Try to load offline articles if fetch fails
      const offlineArticles = [];
      for (const source of sources) {
        const sourceArticles = await dbApi.getArticlesBySource(source.id);
        offlineArticles.push(...sourceArticles);
      }
      if (offlineArticles.length > 0) {
        offlineArticles.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
        set({ articles: offlineArticles });
      }
    }
  },

  setTargetLanguage: (lang) => {
    set({ targetLanguage: lang });
    syncSettingsToFirestore({ targetLanguage: lang });
  },
  setAutoSummarize: (auto) => {
    set({ autoSummarize: auto });
    syncSettingsToFirestore({ autoSummarize: auto });
  },
  setShowFeedText: (show) => {
    set({ showFeedText: show });
    syncSettingsToFirestore({ showFeedText: show });
  },
  setLlmProvider: (provider) => {
    set({ llmProvider: provider });
    syncSettingsToFirestore({ llmProvider: provider });
  },
  updateLlmConfig: (provider, config) => {
    set(state => {
      const newConfigs = {
        ...state.llmConfigs,
        [provider]: { ...(state.llmConfigs[provider] || { apiKey: '', model: '', baseUrl: '' }), ...config }
      };
      syncSettingsToFirestore({ llmConfigs: newConfigs });
      return { llmConfigs: newConfigs };
    });
  },
  addCustomProvider: (name, config) => {
    const id = 'custom_' + generateId();
    set(state => {
      const newProviders = [...state.customProviders, { id, name }];
      
      const newConfigs = { 
        ...state.llmConfigs, 
        [id]: config 
      };
      
      syncSettingsToFirestore({ customProviders: newProviders, llmConfigs: newConfigs, llmProvider: id });
      return { customProviders: newProviders, llmConfigs: newConfigs, llmProvider: id };
    });
  },
  removeCustomProvider: (id) => {
    set(state => {
      const newProviders = state.customProviders.filter(p => p.id !== id);
      
      let newProvider = state.llmProvider;
      if (state.llmProvider === id) {
         newProvider = 'gemini';
      }
      
      syncSettingsToFirestore({ customProviders: newProviders, llmProvider: newProvider });
      return { customProviders: newProviders, llmProvider: newProvider };
    });
  },
}));
