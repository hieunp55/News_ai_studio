import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('https://lehoangdung.blog/assets/index-CCYGwULQ.js');
    const text = await res.text();
    const urls = text.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/[a-zA-Z0-9._/-]*)?/g);
    if (urls) {
      const uniqueUrls = [...new Set(urls)];
      const apiUrls = uniqueUrls.filter(u => 
        !u.includes('w3.org') && 
        !u.includes('reactjs.org') && 
        !u.includes('github.com') &&
        !u.includes('google.com') &&
        !u.includes('cloudflare.com')
      );
      console.log(apiUrls.slice(0, 50).join('\n'));
    }
  } catch (e) {
    console.error(e);
  }
}
test();
