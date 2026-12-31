import fetch from 'node-fetch';
(async () => {
   const res = await fetch('https://www.thoughtworks.com/en-us/insights/articles/managing-llm-risks-framework-for-academic-publishing');
   const text = await res.text();
   console.log('Includes <p>Large language models?</p>', text.includes('Large language models'));
   console.log('Size:', text.length);
})();
