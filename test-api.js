import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('https://backend.lehoangdung.blog/api/articles');
    const json = await res.json();
    console.log(JSON.stringify(json).substring(0, 500));
  } catch (e) {
    console.error(e);
  }
}
test();
