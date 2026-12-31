import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
(async () => {
  const res = await fetch('https://www.thoughtworks.com/en-us/insights');
  const html = await res.text();
  const $ = cheerio.load(html);
  
  const els = $('.cmp-image-and-text__container');
  if (els.length > 0) {
    console.log($(els[0]).html()?.trim());
  }
})();
