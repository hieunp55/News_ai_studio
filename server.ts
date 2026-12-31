import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import Parser from 'rss-parser';
import * as cheerio from 'cheerio';
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const parser = new Parser({
  customFields: {
    item: ['media:content', 'media:thumbnail', 'content:encoded'],
  }
});

const isRedundantTitle = (t: string): boolean => {
  if (!t) return true;
  const lower = t.toLowerCase().trim();
  
  // Skip common boilerplate, menu names, category links, or single-word indicators
  const exactRedundant = [
    'insights', 'site info', 'company', 'privacy', 'terms', 'careers', 'services', 'industries', 
    'about us', 'contact us', 'clients', 'newsroom', 'perspectives', 'podcasts', 'case studies',
    'technology radar', 'what we do', 'who we are', 'home', 'blog', 'news', 'faq', 'help', 
    'search', 'login', 'register', 'sign in', 'sign up', 'all rights reserved',
    'liên hệ', 'bản quyền', 'điều khoản', 'chính sách', 'tuyển dụng', 'giới thiệu', 'trang chủ',
    'diễn đàn', 'thành viên', 'trợ giúp', 'hướng dẫn', 'quảng cáo', 'đăng nhập', 'đăng ký', 'tin tức',
    'retail and e-commerce', 'financial services', 'healthcare and life sciences', 'manufacturing and engineering',
    'public sector', 'energy and natural resources', 'technology and software', 'automotive', 'telecommunications'
  ];
  
  if (exactRedundant.includes(lower)) return true;
  
  if (lower.includes('books by thoughtworkers') || 
      lower.includes("what's new on") || 
      lower.includes("latest insights from") || 
      lower.includes('policy') ||
      lower.includes('all insights') ||
      lower.includes('terms of use') ||
      lower.includes('privacy policy') ||
      lower.includes('cookie notice') ||
      lower.includes('chính sách bảo mật') ||
      lower.includes('điều khoản sử dụng')
  ) return true;
  
  // Skip general short titles/UI words (less than 3 words)
  // Most real titles are at least 3 words. A 1 or 2-word title is almost always a tag or category like "Tech News", "Apple", "Android".
  if (t.split(/\s+/).length < 3) return true;
  
  return false;
};

const isRedundantLink = (linkUrl: string, baseUrl: string): boolean => {
  if (!linkUrl) return true;
  try {
    const urlObj = new URL(linkUrl, baseUrl);
    const path = urlObj.pathname.toLowerCase();
    
    // Check if the path is too shallow (e.g., just "/", "/insights", "/services")
    const segments = path.split('/').filter(Boolean);
    
    // If it's a home page or category listing page
    if (segments.length <= 1) {
      const shallowNavs = ['insights', 'careers', 'services', 'industries', 'about', 'contact', 'clients', 'newsroom', 'perspectives', 'podcasts', 'about-us', 'cookie-policy', 'terms', 'privacy'];
      if (segments.length === 0 || (segments.length === 1 && shallowNavs.includes(segments[0]))) {
        return true;
      }
    }

    // Ignore typical non-article paths
    const forbiddenSubstrings = [
      '/industries/',
      '/services/',
      '/careers/',
      '/privacy-policy',
      '/about-us',
      '/contact-us',
      '/cookie-notice',
      '/terms-of-use',
      '/company/',
      '/partners/',
      '/legal/',
      '/help/',
      '/faq/',
      '/search',
      '/login',
      '/register',
      '/signin',
      '/signup',
      '/tag/',
      '/tags/',
      '/category/',
      '/categories/',
      '/archive/',
      '/all-insights',
      '/accessibility',
      '/dien-dan/',
      '/thanh-vien/',
      '/tro-giup/',
      '/huong-dan/',
      '/quang-cao/',
      '/lien-he/',
      '/dieu-khoan/',
      '/chinh-sach/',
      '/tuyen-dung/',
      '/dang-nhap/',
      '/dang-ky/'
    ];

    if (forbiddenSubstrings.some(sub => path.includes(sub))) {
      return true;
    }
    
    return false;
  } catch (e) {
    return false;
  }
};

// API Routes
app.post('/api/feed', async (req, res) => {
  try {
    let { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }
    
    if (url.includes('thoughtworks.com')) {
      url = 'https://www.thoughtworks.com/rss/insights.xml';
    }
    
    let response;
    let text = '';
    let fetchError = null;

    try {
      // Fetch manually with headers to avoid 403s from Cloudflare/Substack
      response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/rss+xml, application/xml, text/html, */*'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      text = await response.text();
    } catch (e) {
      fetchError = e;
    }

    if (fetchError) {
      console.log(`Info: URL ${url} returned ${fetchError.message}. Attempting to find RSS feed...`);
      try {
        const parsedUrl = new URL(url);
        const domain = parsedUrl.hostname.replace('www.', '');
        const guesses = [
          `https://feed.${domain}/`,
          `https://feeds.${domain}/`,
          `https://feeds.${domain}/home`,
          `https://rss.${domain}/`,
          `${parsedUrl.origin}/feed`,
          `${parsedUrl.origin}/rss`,
          `${parsedUrl.origin}/rss.xml`,
          `${parsedUrl.origin}/feed.xml`
        ];

        let foundFeed = null;
        for (const guess of guesses) {
          try {
            const res = await fetch(guess, {
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/rss+xml, application/xml, text/xml, */*'
              }
            });
            if (res.ok) {
              const guessText = await res.text();
              const feed = await parser.parseString(guessText);
              foundFeed = feed;
              console.log(`Successfully found RSS feed at guess: ${guess}`);
              break;
            }
          } catch (err) {
            // Ignore and try next guess
          }
        }

        if (foundFeed) {
          return res.json(foundFeed);
        }
      } catch (urlError) {
        // Ignore URL parsing errors
      }
      
      // If all guesses fail, try to fetch HTML via proxies for scraping
      console.log(`Info: RSS guesses failed for ${url}. Attempting to fetch HTML via proxies for scraping...`);
      const fetchMethods = [
        { type: 'proxy', url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}` },
        { type: 'microlink', url: `https://api.microlink.io/?url=${encodeURIComponent(url)}&meta=false&data.html.selector=html&data.html.attr=outerHTML` },
        { type: 'proxy', url: `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}` }
      ];
      
      let proxySuccess = false;
      for (const method of fetchMethods) {
        try {
          const proxyRes = await fetch(method.url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8'
            }
          });
          if (proxyRes.ok) {
            let proxyText = '';
            if (method.type === 'microlink') {
              const json = await proxyRes.json();
              if (json.status === 'success' && json.data && json.data.html) {
                proxyText = json.data.html;
              }
            } else {
              proxyText = await proxyRes.text();
            }
            
            if (proxyText && !proxyText.includes('<title>Attention Required! | Cloudflare</title>') && 
                !proxyText.includes('<title>Just a moment...</title>') &&
                !proxyText.includes('This website is using a security service to protect itself from online attacks')) {
              text = proxyText;
              proxySuccess = true;
              break;
            }
          }
        } catch (err) {
          // Ignore proxy error
        }
      }
      
      if (!proxySuccess) {
        throw fetchError;
      }
    }
    
    try {
      // Try parsing as RSS first
      const feed = await parser.parseString(text);
      feed.items = feed.items.filter(item => {
        const title = item.title || '';
        const link = item.link || '';
        if (isRedundantTitle(title) || isRedundantLink(link, url)) {
          return false;
        }
        if (url.includes('thoughtworks.com')) {
          return !link.includes('/careers-at-thoughtworks') && 
                 !link.includes('/podcasts') &&
                 !link.includes('/social-change') &&
                 !link.includes('/diversity-equity-and-inclusion') &&
                 !link.includes('/life-at-thoughtworks') &&
                 !link.includes('/marketing-and-engagement') &&
                 !link.includes('/graduates');
        }
        return true;
      });
      return res.json(feed);
    } catch (rssError) {
      // If RSS parsing fails, assume it's an HTML page and try to extract data
      console.log(`Info: URL is an HTML page, attempting to extract articles from: ${url}`);
      const $ = cheerio.load(text);
      
      // 1. Look for RSS link in HTML head
      const rssHref = $('link[type="application/rss+xml"]').attr('href') || 
                      $('link[type="application/atom+xml"]').attr('href');
      
      if (rssHref) {
        try {
          const rssUrl = new URL(rssHref, url).toString();
          console.log(`Found RSS link in HTML: ${rssUrl}`);
          const rssResponse = await fetch(rssUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept': 'application/rss+xml, application/xml, text/xml, */*'
            }
          });
          if (rssResponse.ok) {
            const rssText = await rssResponse.text();
            const feed = await parser.parseString(rssText);
            feed.items = feed.items.filter(item => {
              const title = item.title || '';
              const link = item.link || '';
              return !isRedundantTitle(title) && !isRedundantLink(link, url);
            });
            return res.json(feed);
          }
        } catch (e) {
          console.log(`Failed to fetch or parse discovered RSS link, falling back to HTML scrape.`);
        }
      }

      // 2. Fallback: Scrape HTML for article links
      const items: any[] = [];

      const extractPublishDate = (node: any): string => {
        // Try to find specific date tags inside the node first
        const timeEl = $(node).find('time, .date, .pubdate, .published, .post-date, .created, .timestamp, .meta, .author-date, [itemprop="datePublished"]').first();
        if (timeEl.length) {
          const dateStr = timeEl.attr('datetime') || timeEl.attr('content') || timeEl.text().trim();
          if (dateStr) {
            const parsed = Date.parse(dateStr);
            if (!isNaN(parsed)) return new Date(parsed).toISOString();
          }
        }
        
        // Try looking at parents or siblings
        const parent = $(node).parent();
        const siblingTime = parent.find('time, .date, .pubdate, .published, .post-date, .created, .timestamp, .meta, .author-date').first();
        if (siblingTime.length) {
          const dateStr = siblingTime.attr('datetime') || siblingTime.attr('content') || siblingTime.text().trim();
          if (dateStr) {
            const parsed = Date.parse(dateStr);
            if (!isNaN(parsed)) return new Date(parsed).toISOString();
          }
        }
        
        // Match English word dates: eg "Jan 30, 2026"
        const textStr = $(node).text() + ' ' + parent.text();
        const dateRegex = /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b/i;
        const match = textStr.match(dateRegex);
        if (match) {
          const parsed = Date.parse(match[0]);
          if (!isNaN(parsed)) return new Date(parsed).toISOString();
        }

        // Match ISO YYYY-MM-DD
        const isoRegex = /\b\d{4}[-/]\d{2}[-/]\d{2}\b/;
        const isoMatch = textStr.match(isoRegex);
        if (isoMatch) {
          const parsed = Date.parse(isoMatch[0]);
          if (!isNaN(parsed)) return new Date(parsed).toISOString();
        }

        // Match DMY or MDY DD-MM-YYYY
        const dmyRegex = /\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/;
        const dmyMatch = textStr.match(dmyRegex);
        if (dmyMatch) {
          const parsed = Date.parse(dmyMatch[0]);
          if (!isNaN(parsed)) return new Date(parsed).toISOString();
        }

        return new Date().toISOString();
      };

      // Heuristic 1: look for article tags or common classes
      const selectors = 'article, .post, .article, .entry, .item, .card, .teaser, .cmp-teaser, .cmp-image-and-text__container, .insight-card, .blog-card';
      let articleNodes = $(selectors);
      if (articleNodes.length === 0) {
        articleNodes = $('h2, h3').parent();
      }

      articleNodes.each((i, el) => {
        if (items.length >= 25) return;
        
        const titleEl = $(el).find('h1, h2, h3, h4, .title').first();
        const title = (titleEl.text().trim() || $(el).find('a').first().text().trim()).replace(/\s+/g, ' ');
        
        let link: string | undefined;
        if (titleEl.is('a')) link = titleEl.attr('href');
        else if (titleEl.find('a').length) link = titleEl.find('a').attr('href');
        
        // If title doesn't have a link, try finding a CTA link or fallback to first link
        if (!link) {
          const ctaLink = $(el).find('a[class*="cta" i], a[class*="btn" i], a[class*="read" i], a[aria-label*="read" i]');
          link = ctaLink.attr('href');
        }
        if (!link) {
          link = $(el).find('a').attr('href');
        }
        if (!link && $(el).is('a')) {
          link = $(el).attr('href');
        }

        const snippet = $(el).find('p, .excerpt, .summary, .description').first().text().trim();
        const image = $(el).find('img').attr('src');

        if (title && !isRedundantTitle(title) && link && !link.startsWith('#') && !link.startsWith('javascript:')) {
          try {
            const absoluteLink = new URL(link, url).toString();
            let absoluteImage = image ? new URL(image, url).toString() : undefined;
            
            if (!isRedundantLink(absoluteLink, url) && !items.find(item => item.link === absoluteLink)) {
              items.push({
                title,
                link: absoluteLink,
                contentSnippet: snippet || title,
                content: snippet || title,
                pubDate: extractPublishDate(el),
                guid: absoluteLink,
                'media:content': absoluteImage ? { $: { url: absoluteImage } } : undefined
              });
            }
          } catch (e) { }
        }
      });

      // Heuristic 2: Supplement by looking at heading elements that represent a link (since article titles are almost always inside h1-h5 tags with links)
      if (items.length < 15) {
        $('h1, h2, h3, h4, h5').each((i, el) => {
          if (items.length >= 25) return;
          
          let title = $(el).text().trim().replace(/\s+/g, ' ');
          if (!title || title.split(/\s+/).length < 3) return; // ignore short headings
          
          let link: string | undefined;
          if ($(el).is('a')) {
            link = $(el).attr('href');
          } else if ($(el).closest('a').length) {
            link = $(el).closest('a').attr('href');
          } else {
            const aTag = $(el).find('a').first();
            if (aTag.length) {
              link = aTag.attr('href');
              if (!title) title = aTag.text().trim().replace(/\s+/g, ' ');
            }
          }

          if (title && !isRedundantTitle(title) && link && !link.startsWith('#') && !link.startsWith('javascript:')) {
            try {
              const absoluteLink = new URL(link, url).toString();
              if (!isRedundantLink(absoluteLink, url) && !items.find(item => item.link === absoluteLink)) {
                items.push({
                  title,
                  link: absoluteLink,
                  contentSnippet: title,
                  content: title,
                  pubDate: extractPublishDate(el),
                  guid: absoluteLink
                });
      }

      // Heuristic 3: Further fallback to text-rich standard links
      if (items.length < 15) {
        $('a').each((i, el) => {
           if (items.length >= 30) return;
           const title = $(el).text().trim().replace(/\s+/g, ' ');
           const link = $(el).attr('href');

           // Filter out short links or obvious non-articles (require at least 4 words in title)
           if (title.split(/\s+/).length >= 4 && !isRedundantTitle(title) && link && !link.startsWith('#') && !link.startsWith('javascript:')) {
             try {
               const absoluteLink = new URL(link, url).toString();
               if (!isRedundantLink(absoluteLink, url) && !items.find(item => item.link === absoluteLink)) {
                 items.push({
                   title,
                   link: absoluteLink,
                   contentSnippet: title,
                   content: title,
                   pubDate: extractPublishDate(el),
                   guid: absoluteLink
                 });
               }
             } catch(e) {}
           }
         });
      }
             } catch(e) {}
           }
        });
      }

      const feed = {
        title: $('title').text() || url,
        description: $('meta[name="description"]').attr('content') || '',
        link: url,
        items
      };

      return res.json(feed);
    }
  } catch (error) {
    console.error('Error fetching feed:', error);
    res.status(500).json({ error: 'Failed to fetch feed' });
  }
});

app.post('/api/article', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    const isCloudflareBlock = (htmlText: string) => {
      return htmlText.includes('<title>Attention Required! | Cloudflare</title>') ||
             htmlText.includes('<title>Just a moment...</title>') ||
             htmlText.includes('This website is using a security service to protect itself from online attacks') ||
             htmlText.includes('Cloudflare Ray ID');
    };

    let html = '';
    let success = false;
    let lastError = null;

    const fetchMethods = [
      { type: 'direct', url: url },
      { type: 'proxy', url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}` },
      { type: 'microlink', url: `https://api.microlink.io/?url=${encodeURIComponent(url)}&meta=false&data.html.selector=html&data.html.attr=outerHTML` },
      { type: 'proxy', url: `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}` }
    ];

    for (const method of fetchMethods) {
      try {
        const response = await fetch(method.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8'
          }
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        let text = '';
        if (method.type === 'microlink') {
          const json = await response.json();
          if (json.status === 'success' && json.data && json.data.html) {
            text = json.data.html;
          } else {
            throw new Error(`Microlink error: ${json.message || 'Unknown error'}`);
          }
        } else {
          text = await response.text();
        }
        
        if (isCloudflareBlock(text)) {
          throw new Error('Cloudflare block detected');
        }
        
        html = text;
        success = true;
        break;
      } catch (e: any) {
        lastError = e;
        console.log(`Info: Fetch failed for ${method.url}: ${e.message}`);
      }
    }

    if (!success) {
      throw lastError || new Error('All fetch methods failed');
    }

    const doc = new JSDOM(html, { url });
    
    // Try to extract published time from meta tags or time elements
    let publishedTime = null;
    
    if (url.includes('tinhte.vn')) {
      const firstTimeEl = doc.window.document.querySelector('.message-attribution-main time, .thread-time time, .cta-article time, time[datetime]');
      if (firstTimeEl) {
        publishedTime = firstTimeEl.getAttribute('datetime');
      }
    }
    
    if (!publishedTime) {
      const jsonLdScripts = doc.window.document.querySelectorAll('script[type="application/ld+json"]');
      // try to get from json-ld
      for (const script of jsonLdScripts) {
        try {
          const data = JSON.parse(script.textContent || '');
          if (data && (data.datePublished || data.publishedTime)) {
            publishedTime = data.datePublished || data.publishedTime;
            break;
          }
          if (data && data['@graph']) {
              for (const d of data['@graph']) {
                  if (d.datePublished) {
                      publishedTime = d.datePublished;
                      break;
                  }
              }
              if (publishedTime) break;
          }
        } catch (e) {}
      }
    }

    if (!publishedTime) {
      const metaPublished = doc.window.document.querySelector('meta[property="article:published_time"], meta[name="pubdate"], meta[name="publishdate"], meta[name="timestamp"]');
      if (metaPublished) {
        publishedTime = metaPublished.getAttribute('content');
      } else {
        const timeEl = doc.window.document.querySelector('time[datetime]');
        if (timeEl) {
          publishedTime = timeEl.getAttribute('datetime');
        }
      }
    }

    // Clean up redundant elements (comments, related posts, etc.) before Readability
    const redundantSelectors = [
      '#comments', '.comments', '.comment-list', '#disqus_thread',
      '.related-posts', '.related-articles', '.related',
      '.share-buttons', '.social-share',
      '.newsletter-signup', '.author-bio',
      // InfoQ specific or common redundant ULs
      '.related_sponsors', '.random_links', '.article-footer-links',
      // Tinhte forum replies
      '.message:not(:first-child)', '.message-response'
    ];
    
    redundantSelectors.forEach(selector => {
      doc.window.document.querySelectorAll(selector).forEach(el => el.remove());
    });

    // Remove ULs that look like related links
    doc.window.document.querySelectorAll('ul').forEach(ul => {
      const prev = ul.previousElementSibling;
      const prevText = prev?.textContent?.toLowerCase() || '';
      if (prevText.includes('related') || prevText.includes('read more') || prevText.includes('also read') || prevText.includes('further reading')) {
        ul.remove();
        if (prev) prev.remove();
      }
    });

    const reader = new Readability(doc.window.document);
    const article = reader.parse();

    if (!article) {
      throw new Error('Could not parse article content');
    }

    res.json({
      title: article.title,
      content: article.content,
      textContent: article.textContent,
      excerpt: article.excerpt,
      publishedTime: publishedTime || article.publishedTime
    });
  } catch (error) {
    console.error('Error fetching full article:', error);
    res.status(500).json({ error: 'Failed to fetch full article' });
  }
});

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const MODEL_NAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.') as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const resolveModelName = (input: unknown, fallback: string): string | null => {
  if (input === undefined || input === null || input === '') return fallback;
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  if (!MODEL_NAME_PATTERN.test(trimmed)) return null;
  return trimmed;
};

const getUpstreamErrorStatus = (error: unknown): number => {
  const status = (error as { status?: unknown })?.status;
  if (typeof status === 'number' && status >= 400 && status < 600) {
    return status;
  }
  return 500;
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) return error.message;
  return 'Gemini API request failed.';
};

app.post('/api/gemini/generate', async (req, res) => {
  try {
    const { prompt, model, isJson } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'A non-empty prompt string is required.' });
    }

    const resolvedModel = resolveModelName(model, DEFAULT_GEMINI_MODEL);
    if (!resolvedModel) {
      return res.status(400).json({ error: 'Invalid model name.' });
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: resolvedModel,
      contents: prompt,
      config: isJson ? { responseMimeType: 'application/json' } : undefined,
    });

    return res.json({ text: response.text || '' });
  } catch (error) {
    console.error('Gemini generate error:', error);
    return res.status(getUpstreamErrorStatus(error)).json({ error: getErrorMessage(error) });
  }
});

app.post('/api/gemini/stream', async (req, res) => {
  let streamStarted = false;
  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  try {
    const { prompt, model, fallbackModel } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'A non-empty prompt string is required.' });
    }

    const resolvedModel = resolveModelName(model, DEFAULT_GEMINI_MODEL);
    if (!resolvedModel) {
      return res.status(400).json({ error: 'Invalid model name.' });
    }

    let resolvedFallback: string | null = null;
    if (fallbackModel !== undefined && fallbackModel !== null && fallbackModel !== '') {
      resolvedFallback = resolveModelName(fallbackModel, DEFAULT_GEMINI_MODEL);
      if (!resolvedFallback) {
        return res.status(400).json({ error: 'Invalid fallback model name.' });
      }
    }

    const ai = getGeminiClient();
    let responseStream;
    try {
      responseStream = await ai.models.generateContentStream({
        model: resolvedModel,
        contents: prompt,
      });
    } catch (modelError: unknown) {
      const errStatus = (modelError as { status?: number })?.status;
      const errMsg = modelError instanceof Error ? modelError.message : '';
      if (resolvedFallback && (errStatus === 404 || errMsg.includes('404'))) {
        console.warn(`Model ${resolvedModel} not found. Falling back to ${resolvedFallback}.`);
        responseStream = await ai.models.generateContentStream({
          model: resolvedFallback,
          contents: prompt,
        });
      } else {
        throw modelError;
      }
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    streamStarted = true;

    for await (const chunk of responseStream) {
      if (clientClosed) break;
      if (chunk.text) {
        res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
      }
    }

    if (!clientClosed) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (error) {
    console.error('Gemini stream error:', error);
    if (!streamStarted) {
      return res.status(getUpstreamErrorStatus(error)).json({ error: getErrorMessage(error) });
    }
    if (!clientClosed) {
      res.write(`data: ${JSON.stringify({ error: getErrorMessage(error) })}\n\n`);
      res.end();
    }
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
