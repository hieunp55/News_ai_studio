import fetch from 'node-fetch';

async function test() {
  try {
    const res = await fetch('https://lehoangdung.blog/assets/index-CCYGwULQ.js');
    const text = await res.text();
    const matches = text.match(/backend\.lehoangdung\.blog[a-zA-Z0-9_/-]+/g);
    if (matches) {
      console.log([...new Set(matches)].join('\n'));
    }
  } catch (e) {
    console.error(e);
  }
}
test();
