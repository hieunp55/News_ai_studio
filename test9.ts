import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
(async () => {
  const res = await fetch('https://www.thoughtworks.com/en-us/insights');
  const html = await res.text();
  const $ = cheerio.load(html);
  
  $('.cmp-image-and-text').each((i, el) => {
    console.log($(el).html()?.substring(1000, 2000));
  });
})();
