import fetch from 'node-fetch';
import fs from 'fs';
(async () => {
  const url = 'https://www.thoughtworks.com/en-us/insights/blog';
  const res = await fetch(url);
  const html = await res.text();
  console.log("Size:", html.length);
  console.log("Has 'Beyond the carbon estimate'?", html.includes('Beyond the carbon estimate'));
  console.log("Has 'Diversity doesn’t just'?", html.includes('Diversity doesn'));
  
  // Try api call?
  // https://www.thoughtworks.com/rest/search/config
  // Maybe look for api endpoints in html
  const regex = /"[^"]*\/api\/[^"]*"/g;
  const matches = html.match(regex);
  if (matches) {
     console.log("API endpoints:", Array.from(new Set(matches)));
  }
})();
