import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
(async () => {
  const res = await fetch('https://www.thoughtworks.com/en-us/insights');
  const html = await res.text();
  const $ = cheerio.load(html);
  
  // Let's find any text that looks like an article title and see its html
  const ctaLinks = $('a').filter((i, el) => {
    const text = $(el).text().trim().replace(/\s+/g, ' ');
    return text === 'Read the article';
  });
  
  if (ctaLinks.length > 0) {
    const p1 = $(ctaLinks[0]).parent().parent().parent().parent().html();
    console.log("HTML OF THE HIGHER PARENT:");
    console.log(p1?.substring(0, 500));
    console.log("...");
  } else {
    console.log("CTA links not found");
  }
  
  // also check other ways they might format links
  const possibleCards = $('.teaser, .cmp-teaser, .card, .component, .grid-item');
  console.log(`Found ${possibleCards.length} potential cards by class`);
  if (possibleCards.length > 0) {
    console.log(possibleCards.first().html()?.substring(0, 500));
  }
})();
