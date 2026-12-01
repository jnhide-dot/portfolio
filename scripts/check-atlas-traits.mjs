import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {mergeAtlasTraits} from './merge-atlas-traits.mjs';

// A second source may upgrade a provisional tag, but must preserve the earlier evidence.
const prior={name:'안경',status:'검토 필요',sourceUrl:'https://example.org/earlier',evidence:'첫 번째 기록'};
const sample={characters:[{id:'a',media:'anime',tags:[prior]}],taxonomy:[{id:'glasses',name:'안경',category:'외형'}],coverage:{}};
const a={id:'a',tag:'안경',status:'출처 확인',source:{title:'인물 소개',url:'https://example.org/profile'},evidence:'프로필에 명시'};
const bundle={terms:[],assignments:[a]};
mergeAtlasTraits(sample,{appearance:bundle});
assert.equal(sample.characters[0].tags.length,1);
assert.equal(sample.characters[0].tags[0].status,'출처 확인');
assert.equal(sample.characters[0].tags[0].additionalEvidence[0].note,prior.evidence);
assert.throws(()=>mergeAtlasTraits(sample,{appearance:{terms:[],assignments:[{...a,id:'unknown'}]}}));

const scripts=path.dirname(fileURLToPath(import.meta.url));
const dir=path.resolve(scripts,'../dist/tools/character-atlas');
const json=filename=>JSON.parse(fs.readFileSync(filename,'utf8').replace(/^\uFEFF/,''));
const manifest=json(path.join(dir,'manifest.json'));
const read=part=>JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,part.path))));
const reader=manifest.reader.parts.flatMap(read);
const terms=[...read(manifest.reader.shared).taxonomy,...manifest.research.fields.settingTaxonomy.parts.flatMap(read)];
const byId=new Map(reader.map(c=>[c.id,c]));
const dictionaries=new Set(terms.map(t=>t.name));
const fullParts=manifest.research.fields.characters.parts;
const submitted=new Map();
for(const branch of ['appearance','personality','roles']){
  const data=json(path.join(scripts,'atlas-traits',branch+'.json'));
  for(const row of data.assignments){
    const key=row.id+'|'+row.tag;
    if(!submitted.has(key))submitted.set(key,[]);
    submitted.get(key).push(row);
    assert.ok(dictionaries.has(row.tag),row.tag);
    const c=byId.get(row.id);
    assert.ok(c?.tags.some(t=>t.name===row.tag)||c?.settings?.includes(row.tag),key);
  }
}
for(const part of fullParts) for(const c of read(part)){
  const brief=byId.get(c.id);
  assert.equal(c.tags.length,brief.tags.length,c.id);
  for(const t of [...c.tags,...c.settings||[]]){
    const key=c.id+'|'+t.name;
    const checks=submitted.get(key);
    if(!checks)continue;
    const proofs=[{url:t.sourceUrl,note:t.evidence},...t.additionalEvidence||[]];
    for(const row of checks)assert.ok(proofs.some(p=>p.url===row.source.url&&p.note===row.evidence),key);
    submitted.delete(key);
  }
}
assert.equal(submitted.size,0,'Missing research records');
assert.equal(byId.size,manifest.counts.characters);
assert.equal(dictionaries.size,terms.length,'Dictionary entries must be unique');
console.log(JSON.stringify(manifest.traitCoverage,null,2));
