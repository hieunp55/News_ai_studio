import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
(async () => {
  const url = 'https://www.thoughtworks.com/en-us/insights/blog';
  const res = await fetch(url);
  const html = await res.text();
  console.log(html.substring(0, 2000));
  
  if (html.includes('graphql') || html.includes('api.thoughtworks')) {
    console.log("Includes API calls or graphql!");
  }
})();
