import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('https://lehoangdung.blog/assets/index-CCYGwULQ.js');
    const text = await res.text();
    const urls = text.match(/\/api\/[a-zA-Z0-9_-]+/g);
    if (urls) {
      const uniqueUrls = [...new Set(urls)];
      console.log(uniqueUrls.join('\n'));
    }
  } catch (e) {
    console.error(e);
  }
}
test();
