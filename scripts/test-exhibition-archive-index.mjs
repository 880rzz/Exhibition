import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readdirSync('data/exhibitions').filter(x=>x.endsWith('.json'))
  .map(x=>JSON.parse(fs.readFileSync('data/exhibitions/'+x,'utf8')));
const sitemap=fs.readFileSync('sitemap.xml','utf8');
for(const [lang,prefix] of [['en',''],['de','/de'],['hu','/hu']]){
  const folder=prefix.slice(1)+(prefix?'/':'');
  const legacy=folder+'archive/index.html', home=folder+'index.html';
  const old=fs.readFileSync(legacy,'utf8'), url='https://exhibition.vipach.at'+prefix+'/';
  assert.ok(old.includes('<link rel="canonical" href="'+url+'">'),legacy);
  assert.ok(old.includes('content="0;url='+url+'#exhibitions"'),legacy);
  assert.ok(old.includes('href="'+url+'#exhibitions"'),legacy);
  assert.ok(!/<h1\b|id="site-menu"|id="planned"/.test(old),legacy);
  assert.ok(!sitemap.includes('<loc>'+url+'archive/</loc>'),legacy);
  assert.ok(!sitemap.includes('href="'+url+'archive/"'),legacy);
  const html=fs.readFileSync(home,'utf8');
  assert.ok(html.includes('aria-controls="site-menu"') && html.includes('id="site-menu"'),home);
  assert.equal((html.match(/hreflang="x-default"/g)||[]).length,1,home);
  assert.ok(html.includes('https://www.wikidata.org/wiki/Q138416887'),home);
  const [past,planned]=html.split('id="exhibitions"')[1].split('id="planned"');
  for(const exhibition of source){
    const target=prefix+'/'+exhibition.slug+'/';
    assert.ok(fs.existsSync(target.slice(1)+'index.html'),target);
    const section=(exhibition.status==='planned'?planned:past);
    assert.ok(section.includes('<h3><a href="'+target+'">'),target);
    if(exhibition.status==='planned')assert.ok(!sitemap.includes('<loc>https://exhibition.vipach.at'+target+'</loc>'),target);
  }
}
const facts=JSON.parse(fs.readFileSync('data/public/exhibitions.json','utf8'));
assert.equal(facts.context.publisherWikidata,'https://www.wikidata.org/wiki/Q138416887');
assert.equal(facts.context.publisherWikipedia,'https://hu.wikipedia.org/wiki/VIPACH');
console.log('PASS localized legacy forwards and complete Exhibition homepage catalogue with separate planned entries.');
