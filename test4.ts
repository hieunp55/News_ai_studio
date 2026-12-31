import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
(async () => {
  const url = 'https://www.thoughtworks.com/en-us/insights/blog';
  const res = await fetch(url);
  const html = await res.text();
  const $ = cheerio.load(html);
  
  const h2s = $('h2');
  console.log('Number of h2s:', h2s.length);
  
  const h3s = $('h3');
  console.log('Number of h3s:', h3s.length);

  const links: any[] = [];
  $('a').each((i, el) => {
    const text = $(el).text().trim().replace(/\s+/g, ' ');
    if (text.length > 20) {
      const href = $(el).attr('href');
      links.push({text, href});
    }
  });

  console.log('Long links:', links.slice(0, 10));

})();
