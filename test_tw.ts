import * as cheerio from 'cheerio';
import fetch from 'node-fetch';

async function test() {
  const res = await fetch('https://www.thoughtworks.com/en-us/insights');
  const html = await res.text();
  const $ = cheerio.load(html);
  const links: any[] = [];
  $('a').each((i, el) => {
    links.push({ text: $(el).text().trim().replace(/\n/g, ' '), href: $(el).attr('href') });
  });
  console.log('Total links:', links.length);
  console.log('First 50 links:', JSON.stringify(links.slice(0, 50), null, 2));

  // Find article cards
  console.log('\nLooking for article cards...');
  
  // try different article selectors
  const selectors = ['.article-card', 'article', '.component-article-tile', '.cmp-teaser'];
  for (const sel of selectors) {
    console.log(`Selector ${sel}: ${$(sel).length} found`);
    $(sel).each((i, el) => {
       if (i > 3) return;
       console.log(`--- Item ${i} ---`);
       console.log($(el).text().trim().replace(/\s+/g, ' ').substring(0, 100));
       console.log('Links:', $(el).find('a').attr('href'));
    });
  }
}

test();
