import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('https://lehoangdung.blog/assets/index-CCYGwULQ.js');
    const text = await res.text();
    const urls = text.match(/https?:\/\/[^\s"']+/g);
    if (urls) {
      const uniqueUrls = [...new Set(urls)];
      console.log(uniqueUrls.filter(u => u.includes('api') || u.includes('graphql') || u.includes('json') || u.includes('lehoangdung')).join('\n'));
    }
  } catch (e) {
    console.error(e);
  }
}
test();
