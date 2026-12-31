import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

async function generate(url: string) {
  const response = await fetch(url);
  const html = await response.text();
  const $ = cheerio.load(html);

  const items: any[] = [];
  $('a').each((i, el) => {
    if (items.length >= 30) return;
    const title = $(el).text().trim().replace(/\s+/g, ' ');
    const link = $(el).attr('href');
    
    const isRedundantTitle = (t: string) => {
      const lower = t.toLowerCase();
      if (lower === 'insights' || lower === 'site info' || lower === 'company') return true;
      if (lower.includes('books by thoughtworkers') || lower.includes("what's new on") || lower.includes("latest insights from")) return true;
      return false;
    };

    if (title.split(' ').length > 4 && !isRedundantTitle(title) && link && !link.startsWith('#') && !link.startsWith('javascript:')) {
       // is it added?
       items.push({ title, link });
    }
  });

  console.log(items.slice(0, 20));
}

generate('https://www.thoughtworks.com/en-us/insights');
