import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('https://lehoangdung.blog/assets/index-CCYGwULQ.js');
    const text = await res.text();
    const index = text.indexOf('articles');
    if (index !== -1) {
      console.log(text.substring(Math.max(0, index - 100), index + 100));
    }
    
    const index2 = text.indexOf('posts');
    if (index2 !== -1) {
      console.log(text.substring(Math.max(0, index2 - 100), index2 + 100));
    }
  } catch (e) {
    console.error(e);
  }
}
test();
