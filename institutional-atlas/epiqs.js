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
  document.querySelectorAll('.site-nav a,.endnote a').forEach(a=>a.href=internal(a.href));
  async function load(name) {
    const response=await fetch('institutional-atlas/data/'+name+'.json?v=1');
    if(!response.ok)throw new Error('Unable to load '+name);
    return response.json();
  }
  try {
    const [grants,evidence]=await Promise.all([load('epiqs-grants'),load('epiqs-evidence')]);
    const {links,works,patentLeads}=evidence;
    const nav=document.querySelector('.site-nav');
    if(nav.scrollWidth>nav.clientWidth) {
      const active=nav.querySelector('[aria-current="page"]');
      nav.scrollLeft=active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2;
    }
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
      const allYears=grants.map(g=>Number(g.awardDate.slice(0,4)));
      const firstYear=Math.min(...allYears),lastYear=Math.max(...allYears);
      const years=Array.from({length:lastYear-firstYear+1},(_,i)=>String(firstYear+i));
      const rankings={category:'amount',recipient:'amount'};
      const personnel=grants.map(g=>g.epiqsEvidence.personnel).filter(n=>!['Not identified','Unverified'].includes(n));
      const metricSwitch=key=>`<div class="metric-switch" role="group" aria-label="${key==='category'?'Grant category':'Recipient'} ranking measure">
        <button type="button" data-ranking="${key}" data-metric="amount" aria-pressed="true">USD</button>
        <button type="button" data-ranking="${key}" data-metric="grants" aria-pressed="false">Grants</button></div>`;
      const rankPanel=(key,title)=>`<section class="chart-panel"><div class="chart-head"><h2>${title}</h2>${metricSwitch(key)}</div>
        <div class="rank-list" id="rank-${key}"></div></section>`;
      content.innerHTML=`<div class="intro"><div><h1>EPiQS funding</h1><p class="deck">Gordon and Betty Moore Foundation · Emergent Phenomena in Quantum Systems Initiative</p></div>
        <div class="section-actions"><a class="action" href="#research-themes">Research themes</a><a class="action" href="${esc(mapPath)}">Open funding map ↗</a></div></div>
        <div class="stats-strip" id="grant-stats" aria-label="Totals for matching grants"></div>
        <div id="charts"><div class="charts-heading"><div><h2>Funding overview</h2><p>Choose a year, category, recipient or evidence status to filter the grants.</p></div><a id="view-grants" href="#directory"></a></div>
        <div id="chart-filters" aria-label="Selected filters"></div>
        <div class="chart-grid">
          <section class="chart-panel"><div class="chart-head"><h2>Grants by award year</h2><span class="chart-meta">${firstYear}–${lastYear}</span></div><div class="bars" id="award-years"></div></section>
          <section class="chart-panel"><div class="chart-head"><h2>Publication evidence</h2><span class="chart-meta">Share of grants</span></div><div id="evidence-coverage"></div></section>
          ${rankPanel('category','Funding by grant category')}${rankPanel('recipient','Top 8 recipients')}
        </div></div>
        <section id="directory"><div class="section-head"><h2>Grant directory</h2><div class="section-actions"><button id="exportGrants" class="action">Download grants</button><button id="exportPapers" class="action">Download paper evidence</button></div></div>
        <div class="filter-grid"><label>Search grants<input type="search" id="q" placeholder="Grant ID, investigator, institution or research topic"></label>
        <label>Award year<select id="year"><option value="">All years</option>${years.slice().reverse().map(y=>`<option>${y}</option>`).join('')}</select></label>
        <label>Grant category<select id="category"><option value="">All categories</option>${options(grants.map(g=>g.portfolio))}</select></label>
        <label>Evidence coverage<select id="coverage"><option value="">All grants</option><option value="verified">Verified works available</option><option value="missing">No verified works</option><option value="priority">All 41 priority grants</option><option value="target">Priority · 5+ published papers</option><option value="shortfall">Priority · fewer than 5 published</option></select></label></div>
        <div class="filter-tools"><details id="moreFilters"><summary>Institution and investigator filters</summary><div class="advanced"><label>Recipient institution<select id="recipient"><option value="">All recipients</option>${options(grants.map(g=>g.recipientOrganization))}</select></label><label>Investigator or named team<select id="person"><option value="">All investigators and teams</option>${options(personnel)}</select></label></div></details><button id="reset" class="clear">Clear filters</button></div>
        <p id="result-count" class="result-line" role="status"></p><div id="grant-results"></div></section>${notes()}
        <section id="research-themes" aria-labelledby="research-heading">
          <div class="charts-heading"><div><h2 id="research-heading">Research themes</h2><p>All distinct works across the portfolio. Grant directory filters apply to the overview and directory above.</p></div></div>
          <div id="theme-charts"><p role="status">Loading research themes…</p></div></section>`;
      const keys=['q','year','category','coverage','recipient','person'];
      for(const key of keys)byId(key).value=query.get(key)||'';
      if(byId('recipient').value||byId('person').value)byId('moreFilters').open=true;
      let page=Math.max(1,Number.parseInt(query.get('page'),10)||1), filtered=[];
      const perPage=20;
      function drawCharts(buckets,f,total) {
        const stat=(value,label,title)=>`<div class="stat-cell" title="${esc(title||label)}"><span class="large-value">${esc(value)}</span><span>${label}</span></div>`;
        const compactUSD=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(n);
        const n=filtered.length;
        byId('grant-stats').innerHTML=stat(num(n),'Public grants')+stat(compactUSD(total.dollars),'Awarded · USD',money(total.dollars))+stat(num(total.works),'Distinct verified works')+stat(num(total.pairs),'Grant–work links');
        byId('view-grants').textContent=`View ${num(n)} ${n===1?'grant':'grants'} ↓`;
        const language={q:'Search',year:'Year',category:'Category',recipient:'Recipient',person:'Personnel',coverage:'Evidence'};
        byId('chart-filters').innerHTML=Object.entries(f).filter(([,v])=>v).map(([k,v])=>{
          const label=byId(k).selectedOptions?.[0]?.textContent||v;
          return `<button type="button" data-clear="${k}" aria-label="Remove ${esc(language[k])} filter">${esc(label)} ×</button>`;
        }).join('');
        const counts=new Map(years.map(y=>[y,0]));
        for(const g of buckets.year){const y=g.awardDate.slice(0,4);counts.set(y,counts.get(y)+1);}
        const peak=Math.max(1,...counts.values());
        byId('award-years').innerHTML=years.map(y=>{
          const count=counts.get(y);
          return `<button class="bar" data-filter="year" data-year="${y}" data-value="${y}" aria-pressed="${y===f.year}" aria-label="${y}, ${count} grants" title="${y} · ${count} grants"><span class="bar-value">${count}</span><i style="height:${Math.round(86*count/peak)}px"></i><span class="year-label"><span>${y.slice(0,2)}</span>${y.slice(2)}</span></button>`;
        }).join('');
        for(const key of Object.keys(rankings)){
          const grouped=new Map();
          for(const g of buckets[key]){
            const name=key==='category'?g.portfolio:g.recipientOrganization;
            grouped.set(name,(grouped.get(name)||0)+(rankings[key]==='amount'?g.amountUSD:1));
          }
          const sorted=[...grouped].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
          let shown=key==='category'?sorted:sorted.slice(0,8);
          const selected=sorted.find(([name])=>name===f[key]);
          if(selected&&!shown.includes(selected))shown=[...shown,selected];
          if(key==='recipient'){
            const title=byId('rank-recipient').parentElement.querySelector('h2');
            title.textContent=shown.length>8?'Top 8 and selected recipient':'Top 8 recipients';
          }
          const max=sorted[0]?.[1]||1;
          byId('rank-'+key).innerHTML=shown.map(([name,v])=>{
            const label=rankings[key]==='amount'?money(v):num(v)+' grants';
            return `<button type="button" class="rank-row" data-filter="${key}" data-value="${esc(name)}" aria-pressed="${name===f[key]}" aria-label="${esc(name)}, ${esc(label)}" title="${esc(name)} · ${esc(label)}"><span class="rank-name">${esc(name)}</span><span class="rank-track" aria-hidden="true"><i style="width:${100*v/max}%"></i></span><b>${rankings[key]==='amount'?compactUSD(v):num(v)}</b></button>`;
          }).join('')||'<p class="chart-empty">No matching grants.</p>';
        }
        for(const b of byId('charts').querySelectorAll('[data-ranking]'))b.setAttribute('aria-pressed',String(rankings[b.dataset.ranking]===b.dataset.metric));
        const pool=buckets.coverage.length;
        const verified=buckets.coverage.filter(g=>g.publicationCounts.published+g.publicationCounts.preprints>0).length;
        const share=pool?100*verified/pool:0;
        const legend=(value,label,count)=>`<button class="legend-row" data-filter="coverage" data-value="${value}" aria-pressed="${f.coverage===value}"><i class="key-${value}"></i><span>${label}</span><b>${num(count)}</b></button>`;
        byId('evidence-coverage').innerHTML=`<div class="coverage-ring" style="--share:${share}%" aria-hidden="true"><span><b>${pool?Math.round(share)+'%':'—'}</b><small>verified</small></span></div><div class="coverage-legend">${legend('verified','With verified works',verified)}${legend('missing','None verified yet',pool-verified)}</div>`;
      }
      function refresh() {
        const f=Object.fromEntries(keys.map(k=>[k,byId(k).value]));
        const terms=normalize(f.q).trim().split(/\s+/).filter(Boolean);
        // Each chart shows the available values after applying the other filters.
        const buckets={year:[],category:[],recipient:[],coverage:[]};
        filtered=[];
        for(const g of sortGrants){
          const p=g.epiqsEvidence,c=g.publicationCounts;
          const has=c.published+c.preprints>0;
          const text=normalize([g.awardId,g.awardTitle,g.recipientInstitution,g.recipientOrganization,p.researchFocus,p.personnel,p.personnelNote,g.portfolio].join(' '));
          if((f.person&&p.personnel!==f.person)||!terms.every(s=>text.includes(s)))continue;
          const coverage={verified:has,missing:!has,priority:p.priority,target:p.priority&&c.published>=5,shortfall:p.priority&&c.published<5};
          const matches={
            year:!f.year||g.awardDate.startsWith(f.year),
            category:!f.category||g.portfolio===f.category,
            recipient:!f.recipient||g.recipientOrganization===f.recipient,
            coverage:!f.coverage||coverage[f.coverage]
          };
          const excluded=Object.keys(matches).filter(key=>!matches[key]);
          if(!excluded.length)filtered.push(g);
          for(const key of Object.keys(buckets)){
            if(!excluded.length||(excluded.length===1&&excluded[0]===key))buckets[key].push(g);
          }
        }
        page=Math.min(page,Math.ceil(filtered.length/perPage)||1);
        const u=new URL(location.href);
        for(const k of keys){if(f[k])u.searchParams.set(k,f[k]);else u.searchParams.delete(k);}
        if(page>1)u.searchParams.set('page',page);else u.searchParams.delete('page');
        history.replaceState(null,'',u);
        const total=awardTotals(filtered);
        byId('result-count').textContent=`${filtered.length} ${filtered.length===1?'grant':'grants'} · ${money(total.dollars)} · ${num(total.works)} distinct works · ${num(total.pairs)} grant–work links`;
        drawCharts(buckets,f,total);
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
      byId('charts').addEventListener('click',event=>{
        const button=event.target.closest('button');
        if(!button)return;
        if(button.dataset.ranking)rankings[button.dataset.ranking]=button.dataset.metric;
        else if(button.dataset.clear)byId(button.dataset.clear).value='';
        else if(button.dataset.filter){
          const input=byId(button.dataset.filter);
          input.value=input.value===button.dataset.value?'':button.dataset.value;
          if(input.id==='recipient')byId('moreFilters').open=Boolean(input.value);
        } else return;
        page=1;
        refresh();
        if(!button.isConnected){
          const replacement=button.dataset.filter&&[...byId('charts').querySelectorAll('[data-filter]')].find(b=>b.dataset.filter===button.dataset.filter&&b.dataset.value===button.dataset.value);
          (replacement||byId('view-grants')).focus({preventScroll:true});
        }
      });
      byId('exportGrants').onclick=()=>csv('epiqs-filtered-grants.csv',[['Award ID','Award title','Recipient','Award month','Amount USD','Term months','Grant category','Personnel','Personnel role','Personnel notes','Personnel source','Research focus','Published papers','Preprints','Award record'],...filtered.map(g=>[g.awardId,g.awardTitle,g.recipientInstitution,g.awardDate,g.amountUSD,g.termMonths,g.portfolio,g.epiqsEvidence.personnel,g.epiqsEvidence.role,g.epiqsEvidence.personnelNote,g.epiqsEvidence.personnelUrl,g.epiqsEvidence.researchFocus,g.publicationCounts.published,g.publicationCounts.preprints,g.officialUrl])]);
      byId('exportPapers').onclick=()=>downloadPapers(filtered.flatMap(g=>grantLinks(g.awardId).map(l=>[g.awardId,l])),'epiqs-filtered-paper-evidence.csv');
      refresh();
    }
    function detail(g) {
      const id=g.awardId,p=g.epiqsEvidence,c=g.publicationCounts;
      const leads=patentLeads[id]||[],records=grantLinks(id);
      document.title=id+' · EPiQS funding | Quantum Materials Explorer';
      const priority=p.priority?`<p class="secondary">Priority review · ${Math.min(c.published,5)} of 5 required published papers verified${c.published>=5?' · target met':''}.</p>`:'';
      const byYear=new Map();
      for(const link of records){
        const work=works[link.work],year=work.date.slice(0,4);
        const bucket=byYear.get(year)||{published:0,preprint:0};
        if(work.status==='Published paper')bucket.published++;
        else bucket.preprint++;
        byYear.set(year,bucket);
      }
      let paperYear='';
      function paperTimeline(){
        if(!byYear.size)return '';
        const entries=[...byYear].sort(([a],[b])=>a.localeCompare(b));
        const max=Math.max(...entries.map(([,v])=>v.published+v.preprint));
        const bars=[];
        for(let year=Number(entries[0][0]);year<=Number(entries.at(-1)[0]);year++){
          const {published,preprint}=byYear.get(String(year))||{published:0,preprint:0};
          const count=published+preprint;
          bars.push(`<button class="paper-year" data-paper-year="${year}" aria-pressed="false" aria-label="${year}, ${published} published, ${preprint} preprints" title="${year} · ${published} published · ${preprint} preprints">
            <b>${count}</b><span class="year-stack"><i class="published-segment" style="height:${78*published/max}px"></i><i class="preprint-segment" style="height:${78*preprint/max}px"></i></span><span class="year-tick">${year}</span></button>`);
        }
        return `<section class="paper-timeline chart-panel"><div class="chart-head"><h3>Verified works by public year</h3><div class="timeline-key"><span><i class="published-segment"></i>Published papers</span><span><i class="preprint-segment"></i>Preprints</span></div></div>
          <div class="work-years">${bars.join('')}</div><div class="timeline-foot"><span>Choose a year to filter the evidence below.</span><button type="button" class="clear" id="clearPaperYear" hidden>Show all years</button></div></section>`;
      }
      const fact=(label,value)=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
      content.innerHTML=`<p class="backline"><a href="${esc(directoryUrl())}">← Grant directory</a></p>
        <section class="detail-head"><p class="grant-id">${esc(id)} · ${esc(g.portfolio)}</p><h1>${esc(g.awardTitle)}</h1><p class="institution">${esc(g.recipientInstitution)}</p>
        <dl class="detail-facts">${fact('Published award amount',money(g.amountUSD))}${fact('Awarded',isoMonth(g.awardDate))}${fact('Listed term',g.termMonths+' months')}</dl></section>
        <div class="profile"><section><h2>PI and named personnel</h2><p><strong>${esc(p.personnel)}</strong> · ${esc(p.role)}</p><p class="secondary">${esc(p.personnelNote)}</p>${external(p.personnelUrl,'Personnel source')}</section>
        <section><h2>Research direction</h2><p>${esc(p.researchFocus)}</p>${external(g.officialUrl,'Official grant record')}</section></div>
        <div class="tabs" role="group" aria-label="Output evidence"><button id="paperTab" aria-pressed="true">Paper evidence · ${records.length}</button><button id="patentTab" aria-pressed="false">Patent leads · ${leads.length}</button></div>
        <section id="papers"><div class="section-head"><h2>Verified papers and preprints</h2></div><p class="result-line">${c.published} published papers · ${c.preprints} preprints · Reviewed ${esc(review)}</p>${priority}${paperTimeline()}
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
        filtered=records.filter(l=>{const w=works[l.work];return (!paperYear||w.date.slice(0,4)===paperYear)&&(!type||w.status===type)&&normalize(w.title+' '+l.work+' '+(w.alternateIds||'')).includes(term);});
        byId('paper-tools').hidden=!records.length;
        byId('paper-count').textContent=records.length?`Showing ${Math.min(limit,filtered.length)} of ${filtered.length} matching works${paperYear?' in '+paperYear:''}`:'';
        byId('paper-list').innerHTML=filtered.slice(0,limit).map(l=>{
          const w=works[l.work];return `<article class="paper-card"><p class="card-meta">${esc(w.status)} · ${esc(w.date)}</p><h3>${external(w.url,w.title)}</h3><blockquote>${highlight(l.excerpt)}</blockquote><p class="paper-actions">${external(l.source,'Read original acknowledgment')}<span>${esc(l.version)}</span></p></article>`;
        }).join('')||`<div class="empty-state"><strong>${records.length?'No papers match this search.':'No verified acknowledgment found.'}</strong><p>${records.length?'Try another title, identifier or publication status.':`The reviewed sources have yet to yield a paper that explicitly acknowledges ${esc(id)}.`}</p></div>`;
        byId('load-more').hidden=limit>=filtered.length;byId('paperDownload').disabled=!filtered.length;
      }
      const timeline=content.querySelector('.paper-timeline');
      if(timeline)timeline.onclick=event=>{
        const button=event.target.closest('button');
        if(!button)return;
        paperYear=button.dataset.paperYear===paperYear?'':button.dataset.paperYear||'';
        byId('clearPaperYear').hidden=!paperYear;
        for(const b of timeline.querySelectorAll('[data-paper-year]'))b.setAttribute('aria-pressed',String(b.dataset.paperYear===paperYear));
        limit=15;renderPapers();
        if(button.id==='clearPaperYear')timeline.querySelector('.paper-year').focus({preventScroll:true});
      };
      byId('paperQuery').oninput=byId('workType').onchange=()=>{limit=15;renderPapers();};
      byId('load-more').onclick=()=>{limit+=15;renderPapers();};
      byId('paperDownload').onclick=()=>downloadPapers(filtered.map(l=>[id,l]),id+'-paper-evidence.csv');
      for(const [tab,showPapers] of [['paperTab',true],['patentTab',false]]){
        byId(tab).onclick=()=>{byId('papers').hidden=!showPapers;byId('patents').hidden=showPapers;byId('paperTab').setAttribute('aria-pressed',showPapers);byId('patentTab').setAttribute('aria-pressed',!showPapers);};
      }
      renderPapers();
    }
    if(!query.has('grant')){
      portfolio();
      const host=byId('theme-charts');
      try {
        const [{renderThemes},assignments]=await Promise.all([import('./themes/view.js?v=2'),load('epiqs-themes')]);
        renderThemes(host,assignments,evidence);
        const target=['#themes','#subfields','#research-themes'].includes(location.hash)
          ? location.hash.slice(1) : query.get('view')==='themes'?'themes':null;
        if(target)byId(target).scrollIntoView();
      } catch(error) {
        host.innerHTML='<p role="alert">The research charts could not be loaded. Reload the page to try again.</p>';
        console.error(error);
      }
    }
    else if(byGrant.has(query.get('grant')))detail(byGrant.get(query.get('grant')));
    else content.innerHTML=`<section class="empty-state"><h1>Grant not found</h1><p>No public EPiQS record matches ${esc(query.get('grant'))}.</p><a href="${esc(directoryUrl())}">Return to the grant directory</a></section>`;
  } catch(error) {
    content.innerHTML='<p role="alert">The EPiQS funding data could not be loaded. Reload this page to try again.</p>';
    console.error(error);
  }
})();
