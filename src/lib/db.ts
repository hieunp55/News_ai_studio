import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { db as firestore, auth } from '../firebase';
import { collection, doc, getDocs, setDoc, deleteDoc } from 'firebase/firestore';

export interface Source {
  id: string;
  name: string;
  url: string;
  categoryId: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface Article {
  id: string;
  title: string;
  link: string;
  content: string;
  contentSnippet?: string;
  pubDate: string;
  sourceId: string;
  author?: string;
  thumbnail?: string;
  isBookmarked?: boolean;
  isOffline?: boolean;
}

export interface DigestReport {
  id: string;
  title: string;
  createdAt: string;
  content: string;
  sourceFilter: string;
  categoryFilter: string;
  timeMode: string;
}

interface NewsDB extends DBSchema {
  articles: {
    key: string;
    value: Article;
    indexes: { 'by-source': string, 'by-date': string };
  };
}

let dbPromise: Promise<IDBPDatabase<NewsDB>> | null = null;

export async function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<NewsDB>('linguist-news-db-v2', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('articles')) {
          const articleStore = db.createObjectStore('articles', { keyPath: 'id' });
          articleStore.createIndex('by-source', 'sourceId');
          articleStore.createIndex('by-date', 'pubDate');
        }
      },
    });
  }
  return dbPromise;
}

const getUserId = () => {
  const user = auth.currentUser;
  if (!user) throw new Error('User not authenticated');
  return user.uid;
};

export const dbApi = {
  async getSources(): Promise<Source[]> {
    const userId = getUserId();
    const snapshot = await getDocs(collection(firestore, 'users', userId, 'sources'));
    return snapshot.docs.map(doc => doc.data() as Source);
  },
  async addSource(source: Source) {
    const userId = getUserId();
    await setDoc(doc(firestore, 'users', userId, 'sources', source.id), source);
  },
  async updateSource(source: Source) {
    const userId = getUserId();
    await setDoc(doc(firestore, 'users', userId, 'sources', source.id), source);
  },
  async deleteSource(id: string) {
    const userId = getUserId();
    await deleteDoc(doc(firestore, 'users', userId, 'sources', id));
  },
  
  async getCategories(): Promise<Category[]> {
    const userId = getUserId();
    const snapshot = await getDocs(collection(firestore, 'users', userId, 'categories'));
    return snapshot.docs.map(doc => doc.data() as Category);
  },
  async addCategory(category: Category) {
    const userId = getUserId();
    await setDoc(doc(firestore, 'users', userId, 'categories', category.id), category);
  },
  async updateCategory(category: Category) {
    const userId = getUserId();
    await setDoc(doc(firestore, 'users', userId, 'categories', category.id), category);
  },
  async deleteCategory(id: string) {
    const userId = getUserId();
    await deleteDoc(doc(firestore, 'users', userId, 'categories', id));
  },
  
  async getBookmarks(): Promise<Article[]> {
    const userId = getUserId();
    const snapshot = await getDocs(collection(firestore, 'users', userId, 'bookmarks'));
    return snapshot.docs.map(doc => doc.data() as Article);
  },
  async addBookmark(article: Article) {
    const userId = getUserId();
    await setDoc(doc(firestore, 'users', userId, 'bookmarks', article.id), article);
  },
  async removeBookmark(id: string) {
    const userId = getUserId();
    await deleteDoc(doc(firestore, 'users', userId, 'bookmarks', id));
  },
  
  async getReports(): Promise<DigestReport[]> {
    const userId = getUserId();
    const snapshot = await getDocs(collection(firestore, 'users', userId, 'reports'));
    return snapshot.docs.map(doc => doc.data() as DigestReport);
  },
  async saveReport(report: DigestReport) {
    const userId = getUserId();
    await setDoc(doc(firestore, 'users', userId, 'reports', report.id), report);
  },
  async deleteReport(id: string) {
    const userId = getUserId();
    await deleteDoc(doc(firestore, 'users', userId, 'reports', id));
  },
  
  // Articles are still cached in IndexedDB
  async saveArticles(articles: Article[]) {
    const db = await getDB();
    const tx = db.transaction('articles', 'readwrite');
    await Promise.all(articles.map(a => tx.store.put(a)));
    await tx.done;
  },
  async getArticlesBySource(sourceId: string): Promise<Article[]> {
    const db = await getDB();
    return db.getAllFromIndex('articles', 'by-source', sourceId);
  }
};
