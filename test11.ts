import * as fs from 'fs';
import * as cheerio from 'cheerio';
const html = fs.readFileSync('tw.html', 'utf8');
const $ = cheerio.load(html);
console.log('RSS:', $('link[type="application/rss+xml"]').attr('href'));
console.log('Atom:', $('link[type="application/atom+xml"]').attr('href'));
