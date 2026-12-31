import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
(async () => {
  const res = await fetch('https://www.thoughtworks.com/en-us/insights');
  const html = await res.text();
  const $ = cheerio.load(html);
  const links: any[] = [];
  $('a').each((i, el) => {
    const text = $(el).text().trim().replace(/\s+/g, ' ');
    const href = $(el).attr('href');
    if (href && (href.includes('/insights/blog') || href.includes('/insights/articles'))) {
      const parentClass = $(el).parent().attr('class');
      const gparentClass = $(el).parent().parent().attr('class');
      const textLength = text.length;
      links.push({text, href, parentClass, gparentClass, textLength});
    }
  });
  console.log(links.slice(0, 10));
})();
