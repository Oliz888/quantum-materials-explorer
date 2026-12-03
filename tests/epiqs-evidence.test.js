const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname,'../institutional-atlas/data',name+'.json'),'utf8'));
const directory=read('epiqs-grants'), evidence=read('epiqs-evidence');
const {works,links,patentLeads}=evidence;
const byId=new Map(directory.map(g=>[g.awardId,g]));

test('both views contain every grant, preserve the funder fields and reconcile the published total',()=>{
  const canonical=read('funding').awards.filter(a=>a.program==='EPiQS');
  assert.deepEqual([...byId.keys()].sort(),canonical.map(a=>a.awardId).sort());
  assert.equal(byId.size,146);
  assert.equal(directory.reduce((s,g)=>s+g.amountUSD,0),215042206);
  for(const a of canonical){
    const {publicationCounts,...row}=byId.get(a.awardId);
    for(const [key,value] of Object.entries(row)) assert.deepEqual(value,a[key],a.awardId+' '+key);
    assert.ok(row.epiqsEvidence.personnel && row.epiqsEvidence.role && row.epiqsEvidence.researchFocus);
    assert.match(row.epiqsEvidence.personnelUrl,/^https?:\/\//);
  }
  assert.equal(byId.get('GBMF14261').recipientHostId,null);
});
test('each link has its own exact-number excerpt, source and identified work',()=>{
  const cited=new Set();
  for(const id of Object.keys(links)) assert.ok(byId.has(id));
  for(const g of directory){
    const rows=links[g.awardId]||[];
    assert.equal(new Set(rows.map(l=>l.work)).size,rows.length,g.awardId);
    const number=g.awardId.slice(4).replace(/\./g,'\\.');
    const exact=new RegExp('(?<![0-9])'+number+'(?![0-9]|\\.[0-9])');
    let published=0;
    for(const l of rows){
      const w=works[l.work];assert.ok(w?.title);assert.match(w.url,/^https?:\/\//);
      assert.ok(l.version);assert.match(l.excerpt,exact);assert.match(l.source,/^https?:\/\//);cited.add(l.work);
      if(w.status==='Published paper')published++;else assert.equal(w.status,'Preprint');
    }
    assert.deepEqual(g.publicationCounts,{published,preprints:rows.length-published});
  }
  assert.deepEqual([...cited].sort(),Object.keys(works).sort());
  assert.equal(cited.size,1434);assert.equal(Object.values(links).flat().length,1778);assert.equal(Object.keys(links).length,99);
});
test('priority grants, renewals, named example papers and patent leads retain their evidence status',()=>{
  const priority=directory.filter(g=>g.epiqsEvidence.priority);
  assert.equal(priority.length,41);assert.equal(priority.filter(g=>g.publicationCounts.published>=5).length,38);
  assert.deepEqual(byId.get('GBMF8682').publicationCounts,{published:36,preprints:2});
  const refs=links.GBMF8682;
  assert.match(refs.find(l=>l.work==='10.1103/physrevresearch.4.013164').source,/#page=12$/);
  assert.ok(refs.some(l=>l.work==='10.1038/s41586-020-03159-7'));
  assert.equal(byId.get('GBMF9062').publicationCounts.published,1);
  assert.deepEqual(byId.get('GBMF9062.01').publicationCounts,{published:7,preprints:1});
  for(const id of ['GBMF9464','GBMF9467'])assert.deepEqual(byId.get(id).publicationCounts,{published:0,preprints:0});
  assert.equal(Object.values(patentLeads).flat().length,9);
  for(const [id,leads] of Object.entries(patentLeads)){assert.ok(byId.has(id));for(const lead of leads){assert.ok(!works[lead.id]);assert.match(lead.url,/^https:/);}}
});
