import fs from 'fs';
import * as cheerio from 'cheerio';
const html = fs.readFileSync('tw.html', 'utf8');
const $ = cheerio.load(html);
const classes: string[] = [];
$('div').each((i, el) => {
  const cls = $(el).attr('class');
  if (cls) {
    classes.push(cls.trim().split(/\s+/)[0]);
  }
});
const uniqueClasses = Array.from(new Set(classes));
console.log(uniqueClasses.sort().join('\n'));
