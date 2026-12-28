import fs from 'node:fs';
import { createHash } from 'node:crypto';
const read=name=>JSON.parse(fs.readFileSync(new URL('../data/staging/'+name,import.meta.url),'utf8'));
const data=read('2025-safe-editorial-excerpts.json').exhibitions;
const inv=read('2025-two-exhibitions.json').exhibitions;
const translations=read('2025-archive-translations.json').exhibitions;
const records=new Map(read('2025-cms-editorial-source.json').records.map(r=>[r.id,r]));
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const hash=x=>createHash('sha256').update(x).digest('hex');
const langs=['hu','en','de'];
for(const show of inv){
 for(const kind of ['works','artists'])for(const [id,row] of Object.entries(data[show.slug]?.[kind]||{})){
  const item=(kind==='works'?show.works:show.artistProfiles).find(r=>r.id===id);
  if(!item||norm(row.artist)!==norm(kind==='works'?item.creator:item.name)||!langs.every(l=>row.summary?.[l]?.trim()))throw Error('Editorial identity or locale failed: '+show.slug+'/'+id);
  if(kind==='works'&&(row.galleryImageFileId!==item.galleryEvidence.imageFileId||row.artistProfileId!==item.galleryEvidence.artistProfileId||row.sourceUrl!==item.originalArtistUrl))throw Error('Editorial image binding failed: '+id);
  if(kind==='artists'&&![item.bioSourceUrl,item.legacyProfileUrl].includes(row.sourceUrl))throw Error('Editorial profile binding failed: '+id);
  if(row.basis==='matching-artist-portfolio-summary'){
   if(kind!=='works'||translations[show.slug][kind][id]||item.galleryEvidence.linkedArtistProfile!==row.sourceUrl||row.sourceTitlePage!==row.sourceUrl||!row.sourceTitle?.title||!row.sourceMediaFileId||!row.evidence||!['galleryMediaSha256','sourceMediaSha256'].every(k=>/^[a-f0-9]{64}$/.test(row[k])))throw Error('Missing external portfolio evidence: '+id);
  }else{
   const old=translations[show.slug][kind][id],rec=records.get(row.sourceRecordId),raw=rec?.[row.sourceField];
   if(old?.status!=='withheld'||norm(rec?.artistName)!==norm(row.artist)||!raw||hash(raw)!==old.sourceSha256||row.sourceSha256!==old.sourceSha256)throw Error('Original privacy hold/source binding failed: '+id);
   if(kind==='works'&&!rec[row.sourceField.replace('Description','Media')]?.includes('/'+row.galleryImageFileId+'/'))throw Error('Exact work media does not match held source: '+id);
   if(row.sourceTitle&&!raw.includes(row.sourceTitle.title))throw Error('Unverified source title: '+id);
  }
  if(row.sourceTitle&&!langs.every(l=>row.sourceTitle.titles?.[l]?.trim()))throw Error('Source title translation missing: '+id);
  // Fail closed on new personal contact, fundraising/price or URL leakage in the editorial summaries.
  for(const lang of langs)if(/https?:\/\/|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b\+\d{2}[\d .()-]{7,}|[€$]|\b(?:fundraiser|charity|donation|NFT|Fundraising|Spenden|adomány|jótékony|műtét|school address|Schuladresse)\b/iu.test(row.summary[lang]))throw Error('Disallowed detail in editorial summary: '+id+'/'+lang);
 }
}
export function safeEditorial(slug,kind,id){return data[slug]?.[kind]?.[id]||null;}
export const safeEditorialRows=data;
