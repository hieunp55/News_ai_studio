import fetch from 'node-fetch';

async function test() {
  const urls = [
    'https://backend.lehoangdung.blog/api/public/articles',
    'https://backend.lehoangdung.blog/api/public/posts',
    'https://backend.lehoangdung.blog/api/posts',
    'https://backend.lehoangdung.blog/api/articles',
    'https://backend.lehoangdung.blog/api/v1/articles',
    'https://backend.lehoangdung.blog/api/v1/posts'
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      console.log(url, res.status);
    } catch (e) {
      console.error(e);
    }
  }
}
test();
