/* The shared site bootstrap loads this view after unlocking. */
(async function () {
  'use strict';
  const content = document.getElementById('epiqs-content');
  const byId = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = value => value.toLocaleString('en-US');
  const money = value => '$' + num(value);
  const external = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
  const isoMonth = value => new Date(value+'-01T12:00:00Z').toLocaleDateString('en-US',{year:'numeric',month:'short',timeZone:'UTC'});
  const normalize = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const options = values => [...new Set(values)].sort((a,b)=>a.localeCompare(b)).map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  const csv = (filename, rows) => {
    const cell = v => '"'+String(v ?? '').replace(/^[=+@-]/, c=>"'"+c).replace(/"/g,'""')+'"';
    const blob = new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const link = document.createElement('a');link.href=URL.createObjectURL(blob);link.download=filename;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  const query = new URLSearchParams(location.search);
  let pubSource=query.get('source');
  if (!['wos','symposium'].includes(pubSource)) {
    try { pubSource=localStorage.getItem('qm_source'); } catch {}
  }
  const validSource=['wos','symposium'].includes(pubSource);
  function internal(path) {
    const u=new URL(path,location.href);
    if(validSource)u.searchParams.set('source',pubSource);
    return u.pathname+u.search+u.hash;
  }
  function grantUrl(id) {
    const params=new URLSearchParams(location.search);
    params.set('grant',id);
    return internal('epiqs-funding.html?'+params);
  }
  function directoryUrl() {
    const params=new URLSearchParams(location.search);params.delete('grant');
    return internal('epiqs-funding.html?'+params);
  }
  document.querySelectorAll('.site-nav a,.crumb a,.endnote a').forEach(a=>a.href=internal(a.href));
  async function load(name) {
    const response=await fetch('institutional-atlas/data/'+name+'.json?v=1');
    if(!response.ok)throw new Error('Unable to load '+name);
    return response.json();
  }
  try {
    const [grants,evidence]=await Promise.all([load('epiqs-grants'),load('epiqs-evidence')]);
    const {links,works,patentLeads}=evidence;
    const review=new Date(evidence.reviewDate+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
    const byGrant=new Map(grants.map(g=>[g.awardId,g]));
    const mapPath=internal('institutional-atlas.html?scope=all&funder=Moore+Foundation#mapTitle');
    const grantLinks=id=>links[id]||[];
    const sortGrants=grants.slice().sort((a,b)=>b.awardDate.localeCompare(a.awardDate)||a.awardId.localeCompare(b.awardId));
    const awardTotals=rows=>{
      const pairs=rows.flatMap(g=>grantLinks(g.awardId));
      return {dollars:rows.reduce((n,g)=>n+g.amountUSD,0),pairs:pairs.length,works:new Set(pairs.map(p=>p.work)).size};
    };
    function downloadPapers(rows,filename) {
      csv(filename,[['Award ID','Paper title','Publication status','Public date','DOI or work ID','Paper URL','Evidence version','Acknowledgment excerpt','Original acknowledgment URL','Reviewed through'],...rows.map(([id,l])=>{
        const w=works[l.work];return [id,w.title,w.status,w.date,l.work,w.url,l.version,l.excerpt,l.source,evidence.reviewDate];
      })]);
    }
    function notes() {
      return `<details class="notes"><summary>Sources and coverage</summary>
        <p>Grant amounts, award months and recipients come from the ${external('https://www.moore.org/grants?filterProgram=01ddf360-a10f-68a5-8452-ff00002785c8&showAll=true','Moore Foundation’s public EPiQS listing')}. Totals include the full value of GBMF4474, which also supported Marine Microbiology. The foundation does not publish the split.</p>
        <p>Each research work links to a funding statement containing the exact grant number. The evidence can come from a publisher, a repository manuscript or the authors’ preprint. A study may acknowledge support for a specific author, sample or instrument. Versions of one work count once per grant. One work can acknowledge several grants.</p>
        <p>The review ran through ${esc(review)}. It targeted 41 awards. Coverage for the other 105 is partial. An empty record means a matching statement has yet to be verified. The five-paper target counts published papers only. Patent leads are inventor and topic matches with unconfirmed funding.</p></details>`;
    }
    function portfolio() {
      const t=awardTotals(grants);
      const years=new Map();
      grants.forEach(g=>{const y=g.awardDate.slice(0,4);years.set(y,(years.get(y)||0)+1);});
      const firstYear=Math.min(...years.keys()),lastYear=Math.max(...years.keys());
      for(let y=firstYear;y<=lastYear;y++)if(!years.has(String(y)))years.set(String(y),0);
      const peak=Math.max(...years.values());
      const annual=[...years].sort(([a],[b])=>a.localeCompare(b)).map(([y,count])=>
        `<button class="bar" data-year="${y}" aria-label="${y}, ${count} grants. Filter by this year" aria-pressed="false" title="${y} · ${count} grants"><span class="bar-value">${count}</span><i style="height:${count?Math.round(61*count/peak)+2:0}px"></i><span class="year-label">’${y.slice(-2)}</span></button>`).join('');
      const stat=(v,l,title='')=>`<div class="stat-cell" title="${esc(title||l)}"><span class="large-value">${esc(v)}</span><span>${l}</span></div>`;
      const personnel=grants.map(g=>g.epiqsEvidence.personnel).filter(n=>!['Not identified','Unverified'].includes(n));
      content.innerHTML=`<section class="intro"><div><p class="overline">Gordon and Betty Moore Foundation</p><h1>EPiQS funding</h1><p class="deck">Explore grants and the research they supported through the Emergent Phenomena in Quantum Systems Initiative.</p><a href="${esc(mapPath)}">Open the funding map ↗</a></div>
        <figure class="annual"><figcaption>Grants by award year <span class="axis-unit">${firstYear}–${lastYear}</span></figcaption><div class="bars">${annual}</div></figure></section>
        <div class="stats-strip" aria-label="Portfolio totals">${stat(num(grants.length),'Public grants')}${stat('$'+(t.dollars/1e6).toFixed(2)+'M','Awarded · USD',money(t.dollars))}${stat(num(t.works),'Distinct verified works')}${stat(num(t.pairs),'Grant–work links')}</div>
        <section id="directory"><div class="section-head"><h2>Grant directory</h2><div class="section-actions"><button id="exportGrants" class="action">Download grants</button><button id="exportPapers" class="action">Download paper evidence</button></div></div>
        <div class="filter-grid"><label>Search grants<input type="search" id="q" placeholder="Grant ID, investigator, institution or research topic"></label>
        <label>Award year<select id="year"><option value="">All years</option>${[...years.keys()].sort().reverse().map(y=>`<option>${y}</option>`).join('')}</select></label>
        <label>Grant category<select id="category"><option value="">All categories</option>${options(grants.map(g=>g.portfolio))}</select></label>
        <label>Evidence coverage<select id="coverage"><option value="">All grants</option><option value="verified">Verified works available</option><option value="missing">No verified works</option><option value="priority">All 41 priority grants</option><option value="target">Priority · 5+ published papers</option><option value="shortfall">Priority · fewer than 5 published</option></select></label></div>
        <div class="filter-tools"><details id="moreFilters"><summary>Institution and investigator filters</summary><div class="advanced"><label>Recipient institution<select id="recipient"><option value="">All recipients</option>${options(grants.map(g=>g.recipientOrganization))}</select></label><label>Investigator or named team<select id="person"><option value="">All investigators and teams</option>${options(personnel)}</select></label></div></details><button id="reset" class="clear">Clear filters</button></div>
        <p id="result-count" class="result-line" role="status"></p><div id="grant-results"></div></section>${notes()}`;
      const keys=['q','year','category','coverage','recipient','person'];
      for(const key of keys)byId(key).value=query.get(key)||'';
      if(byId('recipient').value||byId('person').value)byId('moreFilters').open=true;
      let page=Math.max(1,Number.parseInt(query.get('page'),10)||1), filtered=[];
      const perPage=20;
      function refresh() {
        const f=Object.fromEntries(keys.map(k=>[k,byId(k).value]));
        const terms=normalize(f.q).trim().split(/\s+/).filter(Boolean);
        filtered=sortGrants.filter(g=>{
          const p=g.epiqsEvidence;const c=g.publicationCounts;const has=c.published+c.preprints>0;
          const flags={verified:has,missing:!has,priority:p.priority,target:p.priority&&c.published>=5,shortfall:p.priority&&c.published<5};
          const text=normalize([g.awardId,g.awardTitle,g.recipientInstitution,g.recipientOrganization,p.researchFocus,p.personnel,p.personnelNote,g.portfolio].join(' '));
          return (!f.year||g.awardDate.startsWith(f.year))&&(!f.category||g.portfolio===f.category)&&(!f.recipient||g.recipientOrganization===f.recipient)&&(!f.person||p.personnel===f.person)&&(!f.coverage||flags[f.coverage])&&terms.every(s=>text.includes(s));
        });
        page=Math.min(page,Math.ceil(filtered.length/perPage)||1);
        const u=new URL(location.href);
        for(const k of keys){if(f[k])u.searchParams.set(k,f[k]);else u.searchParams.delete(k);}
        if(page>1)u.searchParams.set('page',page);else u.searchParams.delete('page');
        history.replaceState(null,'',u);
        const total=awardTotals(filtered);
        byId('result-count').textContent=`${filtered.length} ${filtered.length===1?'grant':'grants'} · ${money(total.dollars)} · ${num(total.works)} distinct works · ${num(total.pairs)} grant–work links`;
        document.querySelectorAll('.bar').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.year===f.year)));
        byId('exportGrants').disabled=!filtered.length;byId('exportPapers').disabled=!total.pairs;
        const first=(page-1)*perPage;
        const body=filtered.slice(first,first+perPage).map(g=>{
          const p=g.epiqsEvidence,c=g.publicationCounts;
          return `<tr><td><span class="grant-id">${esc(g.awardId)}</span><a href="${esc(grantUrl(g.awardId))}">${esc(g.awardTitle)}</a><span class="small-line">${esc(g.portfolio)}</span></td>
          <td data-label="Recipient">${esc(g.recipientOrganization)}<span class="small-line">${esc(p.personnel==='Not identified'?'PI not identified':p.personnel==='Unverified'?'PI unverified':p.personnel)}</span></td>
          <td data-label="Award"><span class="dollars">${money(g.amountUSD)}</span><span class="small-line">${isoMonth(g.awardDate)}</span></td>
          <td data-label="Evidence">${c.published||c.preprints?`${c.published} published<span class="small-line">${c.preprints} preprints</span>`:'None verified'}</td></tr>`;
        }).join('');
        byId('grant-results').innerHTML=body?`<table class="grant-table"><colgroup><col style="width:40%"><col style="width:30%"><col style="width:16%"><col style="width:14%"></colgroup><thead><tr><th scope="col">Grant</th><th scope="col">Recipient / personnel</th><th scope="col">Award</th><th scope="col">Verified works</th></tr></thead><tbody>${body}</tbody></table>
          <div class="pager"><span>Showing ${first+1}–${Math.min(first+perPage,filtered.length)} of ${filtered.length} grants</span><div><button id="prev" ${page===1?'disabled':''}>Previous</button><button id="next" ${first+perPage>=filtered.length?'disabled':''}>Next</button></div></div>`:'<div class="empty-state"><strong>No grants match these filters.</strong><p>Clear a filter or try a grant number.</p></div>';
        for(const [id,step] of [['prev',-1],['next',1]])if(byId(id))byId(id).onclick=()=>{page+=step;refresh();byId('directory').scrollIntoView();byId('q').focus({preventScroll:true});};
      }
      keys.forEach(k=>byId(k).addEventListener(k==='q'?'input':'change',()=>{page=1;refresh();}));
      byId('reset').onclick=()=>{for(const k of keys)byId(k).value='';page=1;refresh();};
      document.querySelectorAll('.bar').forEach(b=>b.onclick=()=>{const y=byId('year');y.value=y.value===b.dataset.year?'':b.dataset.year;page=1;refresh();});
      byId('exportGrants').onclick=()=>csv('epiqs-filtered-grants.csv',[['Award ID','Award title','Recipient','Award month','Amount USD','Term months','Grant category','Personnel','Personnel role','Personnel notes','Personnel source','Research focus','Published papers','Preprints','Award record'],...filtered.map(g=>[g.awardId,g.awardTitle,g.recipientInstitution,g.awardDate,g.amountUSD,g.termMonths,g.portfolio,g.epiqsEvidence.personnel,g.epiqsEvidence.role,g.epiqsEvidence.personnelNote,g.epiqsEvidence.personnelUrl,g.epiqsEvidence.researchFocus,g.publicationCounts.published,g.publicationCounts.preprints,g.officialUrl])]);
      byId('exportPapers').onclick=()=>downloadPapers(filtered.flatMap(g=>grantLinks(g.awardId).map(l=>[g.awardId,l])),'epiqs-filtered-paper-evidence.csv');
      refresh();
    }
    function detail(g) {
      const id=g.awardId,p=g.epiqsEvidence,c=g.publicationCounts;
      const leads=patentLeads[id]||[],records=grantLinks(id);
      document.title=id+' · EPiQS funding | Quantum Materials Explorer';
      const priority=p.priority?`<p class="secondary">Priority review · ${Math.min(c.published,5)} of 5 required published papers verified${c.published>=5?' · target met':''}.</p>`:'';
      const fact=(label,value)=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
      content.innerHTML=`<p class="backline"><a href="${esc(directoryUrl())}">← Grant directory</a></p>
        <section class="detail-head"><p class="grant-id">${esc(id)} · ${esc(g.portfolio)}</p><h1>${esc(g.awardTitle)}</h1><p class="institution">${esc(g.recipientInstitution)}</p>
        <dl class="detail-facts">${fact('Published award amount',money(g.amountUSD))}${fact('Awarded',isoMonth(g.awardDate))}${fact('Listed term',g.termMonths+' months')}</dl></section>
        <div class="profile"><section><h2>PI and named personnel</h2><p><strong>${esc(p.personnel)}</strong> · ${esc(p.role)}</p><p class="secondary">${esc(p.personnelNote)}</p>${external(p.personnelUrl,'Personnel source')}</section>
        <section><h2>Research direction</h2><p>${esc(p.researchFocus)}</p>${external(g.officialUrl,'Official grant record')}</section></div>
        <div class="tabs" role="group" aria-label="Output evidence"><button id="paperTab" aria-pressed="true">Paper evidence · ${records.length}</button><button id="patentTab" aria-pressed="false">Patent leads · ${leads.length}</button></div>
        <section id="papers"><div class="section-head"><h2>Verified papers and preprints</h2></div><p class="result-line">${c.published} published papers · ${c.preprints} preprints · Reviewed ${esc(review)}</p>${priority}
        <div id="paper-tools" class="paper-controls"><label>Find a paper<input id="paperQuery" type="search" placeholder="Paper title or identifier"></label><label>Publication status<select id="workType"><option value="">All works</option><option>Published paper</option><option>Preprint</option></select></label><button id="paperDownload" class="action">Download evidence</button></div>
        <p class="secondary" id="paper-count" role="status"></p><div class="paper-list" id="paper-list"></div><button class="action" id="load-more">Show more papers</button></section>
        <section id="patents" hidden><div class="section-head"><h2>Patent leads</h2></div><p class="notice">Funding attribution is unverified. These candidates match an inventor, institution, research topic and date.</p>
        ${leads.length?leads.map(l=>`<article class="paper-card"><p class="card-meta">${esc(l.id)} · Issued ${esc(l.issued)}</p><h3>${external(l.url,l.title)}</h3><p>${esc(l.inventor)} · ${esc(l.assignee)}</p><p class="secondary">${esc(l.basis)}</p>${external(l.document,'USPTO document')}</article>`).join(''):'<div class="empty-state">No patent candidates recorded for this grant.</div>'}</section>${notes()}`;
      const digits=id.slice(4).replace(/\./g,'\\.');
      const exact=new RegExp('(?<![0-9.])(?:GBMF[\\s-]*)?'+digits+'(?![0-9]|\\.[0-9])','ig');
      function highlight(excerpt) {
        let html='',start=0;
        for(const match of excerpt.matchAll(exact)){html+=esc(excerpt.slice(start,match.index))+'<mark>'+esc(match[0])+'</mark>';start=match.index+match[0].length;}
        return html+esc(excerpt.slice(start));
      }
      let limit=15,filtered=records;
      function renderPapers() {
        const term=normalize(byId('paperQuery').value).trim(),type=byId('workType').value;
        filtered=records.filter(l=>{const w=works[l.work];return (!type||w.status===type)&&normalize(w.title+' '+l.work+' '+(w.alternateIds||'')).includes(term);});
        byId('paper-tools').hidden=!records.length;
        byId('paper-count').textContent=records.length?`Showing ${Math.min(limit,filtered.length)} of ${filtered.length} matching works`:'';
        byId('paper-list').innerHTML=filtered.slice(0,limit).map(l=>{
          const w=works[l.work];return `<article class="paper-card"><p class="card-meta">${esc(w.status)} · ${esc(w.date)}</p><h3>${external(w.url,w.title)}</h3><blockquote>${highlight(l.excerpt)}</blockquote><p class="paper-actions">${external(l.source,'Read original acknowledgment')}<span>${esc(l.version)}</span></p></article>`;
        }).join('')||`<div class="empty-state"><strong>${records.length?'No papers match this search.':'No verified acknowledgment found.'}</strong><p>${records.length?'Try another title, identifier or publication status.':`The reviewed sources have yet to yield a paper that explicitly acknowledges ${esc(id)}.`}</p></div>`;
        byId('load-more').hidden=limit>=filtered.length;byId('paperDownload').disabled=!filtered.length;
      }
      byId('paperQuery').oninput=byId('workType').onchange=()=>{limit=15;renderPapers();};
      byId('load-more').onclick=()=>{limit+=15;renderPapers();};
      byId('paperDownload').onclick=()=>downloadPapers(filtered.map(l=>[id,l]),id+'-paper-evidence.csv');
      for(const [tab,showPapers] of [['paperTab',true],['patentTab',false]]){
        byId(tab).onclick=()=>{byId('papers').hidden=!showPapers;byId('patents').hidden=showPapers;byId('paperTab').setAttribute('aria-pressed',showPapers);byId('patentTab').setAttribute('aria-pressed',!showPapers);};
      }
      renderPapers();
    }
    if(!query.has('grant'))portfolio();
    else if(byGrant.has(query.get('grant')))detail(byGrant.get(query.get('grant')));
    else content.innerHTML=`<section class="empty-state"><h1>Grant not found</h1><p>No public EPiQS record matches ${esc(query.get('grant'))}.</p><a href="${esc(directoryUrl())}">Return to the grant directory</a></section>`;
  } catch(error) {
    content.innerHTML='<p role="alert">The EPiQS funding data could not be loaded. Reload this page to try again.</p>';
    console.error(error);
  }
})();
