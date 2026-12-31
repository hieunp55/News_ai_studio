import Parser from 'rss-parser';
const parser = new Parser();
parser.parseURL('https://www.thoughtworks.com/rss/insights.xml').then(feed => {
  console.log(feed.items.map(i => `${i.title} \n ${i.link}`).join('\n---\n'));
}).catch(console.error);
