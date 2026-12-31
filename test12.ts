import fs from 'fs';
import * as cheerio from 'cheerio';
const html = fs.readFileSync('tw.html', 'utf8');
const $ = cheerio.load(html);
$('a').each((i, el) => {
  const text = $(el).text().trim().replace(/\s+/g, ' ');
  if (text.toLowerCase().includes('beyond the carbon estimate') || text.toLowerCase().includes('diversity')) {
     console.log('Found:', text);
     console.log('Href:', $(el).attr('href'));
     console.log('Class: ', $(el).attr('class'));
     console.log('Parents: ', $(el).parents().map((i, p) => $(p).get(0).tagName + '.' + ($(p).attr('class') || '')).get().join(' > '));
  }
});
