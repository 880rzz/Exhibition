import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = name => fs.readFileSync(name, 'utf8');
const css = read('assets/styles.css');
assert.match(css, /--exhibition-media-radius:\s*5px/);
assert.match(css, /img, video\s*\{\s*border-radius: var\(--exhibition-media-radius\)/);
assert.match(css, /\.site-menu\s*\{\s*inset-block-start: var\(--exhibition-header-size\)/);
assert.match(css, /scroll-margin-top: calc\(var\(--exhibition-header-size\) \+ 14px\)/);
assert.match(css, /\.visit-line\s*\{\s*grid-template-columns: minmax\(0, 1fr\); gap: \.25rem/);

// The motion rules must never leave visible headings in their translated state.
const motion = css.slice(css.indexOf('/* Motion is optional.'), css.indexOf('.event-note{'));
assert.match(motion, /\.motion-target\{opacity:1;transform:none\}/);
assert.match(motion, /@media screen and \(prefers-reduced-motion:no-preference\)/);
assert.match(motion, /\.js \.motion-target:not\(\.motion-visible\)\{opacity:0;transform:translateY\(var\(--motion-enter-distance,14px\)\)\}/);
assert.equal(motion.match(/translateY\(/g)?.length,1);
assert.match(motion, /#exhibitors-title\.motion-target\{--motion-enter-distance:0px\}/);
assert.match(css,/--editorial-serif:\s*Georgia/);
assert.match(css,/--chapter-space:\s*clamp\(3rem, 7vw, 6\.5rem\)/);
assert.match(css,/padding-block: var\(--chapter-space\);\s+border-block: 1px solid var\(--line\)/);
assert.match(css,/min-block-size: 44px;[^}]+border-radius: 5px/);
const posterCss=read('assets/exhibition-harmonization.css');
assert.match(posterCss, /#exhibitors-title \+ \.ex25-translation-note \{ margin-block-start: 12px; \}/);

const writes = [];
let height = 124.2, resize;
const masthead = { getBoundingClientRect: () => ({height}) };
const root={classList:{add(){}},style:{setProperty:(...a)=>writes.push(a)}};
const doc={documentElement:root,querySelector:(s)=>s==='.site-header'?masthead:null};
const code=read('assets/site.js');
const prefix=code.slice(0, code.indexOf("const items=document.querySelectorAll('.reveal');"));
const ResizeObserver=class{constructor(cb){resize=cb}observe(target){assert.equal(target,masthead)}};
vm.runInNewContext(prefix,{document:doc,window:{ResizeObserver},ResizeObserver});
assert.deepEqual(writes,[['--exhibition-header-size','125px']]);
height=58;resize();
assert.deepEqual(writes.at(-1),['--exhibition-header-size','58px']);

// The native skip link must focus the destination without adding a new regular Tab stop.
const exhibitionSlugs = fs.readdirSync('data/exhibitions').filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5)+'/');
for (const prefix of ['', 'de/', 'hu/']) {
  for (const slug of ['', ...exhibitionSlugs]) {
    const file=prefix+slug+'index.html', html=read(file);
    assert.equal([...html.matchAll(/<a class="skip-link" href="#content">/g)].length,1,file);
    assert.equal([...html.matchAll(/<main id="content" tabindex="-1">/g)].length,1,file);
  }
}

const localeTitles = { '':'At a glance', 'de/':'Die Ausstellung auf einen Blick', 'hu/':'A kiállítás röviden' };
for (const [prefix,title] of Object.entries(localeTitles)) {
  for (const slug of ['','spontan-2026/','eletem-kepe/','as-i-like-it-austria/']) {
    const file=prefix+slug+'index.html', html=read(file);
    const overview=html.match(/<section class="section exhibition-overview[^"]*"[^>]*>[\s\S]*?<\/section>/g);
    assert.equal(overview?.length,1,file);
    assert.ok(html.indexOf(overview[0])>html.indexOf('class="hero has-editorial-cover"') && html.indexOf(overview[0])<html.indexOf('id="exhibitors"'),file);
    assert.ok(overview[0].includes('>'+title+'</h2>'),file);
    assert.match(overview[0],/<nav class="exhibition-overview-nav" aria-label="[^"]+">/);
    const refs=[...overview[0].matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(refs,['exhibitors','exhibitor-index','venue-evidence','press'],file);
    for(const id of refs) assert.equal(html.split('id="'+id+'"').length,2,file+' unique '+id);
    assert.match(html,/<summary id="exhibitor-index">/);
    if (slug==='as-i-like-it-austria/') assert.match(overview[0],/19[^<]*18/);
  }
}
console.log('Exhibition overview, locale jumps, media radius, text wrapping, and sticky masthead spacing verified.');

// The reviewed 2025 catalogues use the featured SPONTÁN article vocabulary.
// Figure, credits and historical titles are verified separately by the rights and title gates.
for (const prefix of ['', 'de/', 'hu/']) {
  const reference=read(prefix+'spontan-2026/index.html');
  const label=reference.match(/<p class="kicker">([^<]+) · 02<\/p>/)[1];
  for (const [slug,cardCount] of [['eletem-kepe',15],['as-i-like-it-austria',19]]) {
    const html=read(prefix+slug+'/index.html');
    const cards=[...html.matchAll(/<article class="exhibitor-card"[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
    assert.equal(cards.length,cardCount,slug+' '+prefix);
    for(const card of cards){
      assert.match(card,/<figure class="exhibitor-portrait">/);
      assert.ok(card.includes('<div class="exhibitor-content"><p class="kicker">'+label+' · '));
      assert.match(card,/<h3>[^<]+<\/h3><div class="exhibitor-primary-work" id="[^"]+"><p class="exhibitor-work-title">/);
      assert.match(card,/<h4>[^<]+<\/h4>[\s\S]*?<figure class="exhibitor-work-image">/);
      assert.doesNotMatch(card,/class="ex25-primary-work"/);
    }
  }
}
console.log('SPONTÁN profile hierarchy verified across all published 2025 artists and locales.');
