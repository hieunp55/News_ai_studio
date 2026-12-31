import fs from 'fs';
const html = fs.readFileSync('tw.html', 'utf8');
const maybeArticles = html.split('\n').filter(line => line.includes('search-results'));
console.log(maybeArticles.slice(0,10));
