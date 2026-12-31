import fetch from 'node-fetch';

async function test() {
  const url = 'https://api.microlink.io/?url=https%3A%2F%2Flehoangdung.blog%2Farticles&prerender=true&meta=false&data.html.selector=html&data.html.attr=outerHTML';
  try {
    const res = await fetch(url);
    const json = await res.json();
    console.log(JSON.stringify(json).substring(0, 500));
  } catch (e) {
    console.error(e);
  }
}
test();
