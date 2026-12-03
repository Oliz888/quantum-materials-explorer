/* Both views use the canonical works and grant-specific evidence loaded by Funding. */
export function renderThemes(content, assignments, evidence, returnUrl) {
 const papers={};
 for(const [k,w] of Object.entries(evidence.works))papers[k]={...w,evidence:{}};
 for(const [grant,entries] of Object.entries(evidence.links)){
   for(const entry of entries)papers[entry.work].evidence[grant]=entry.source;
 }
 const data={...assignments,papers};
 const el=id=>content.querySelector('#'+id);
 content.classList.add('theme-figures');
 content.innerHTML=`<div class="head"><div><h1>EPiQS research themes</h1><p class="sub">${Object.keys(evidence.works).length.toLocaleString('en-US')} distinct works with a verified grant acknowledgment · Review date ${esc(evidence.reviewDate)}</p></div><a href="${esc(returnUrl)}">← Funding dashboard</a></div>
<nav class="tabs" aria-label="Classification method"><a id="tab-themes" href="#themes">Title themes (NMF)</a><a id="tab-subfields" href="#subfields">Reading-based classification</a></nav>
<section class="panel"><div class="chart-head"><div><h2 id="heading"></h2><p class="note" id="description"></p></div><div class="controls"><label id="frameworkWrap" hidden>Framework<select id="framework"></select></label><label>Cell value<select id="measure"><option value="count">Number of works</option><option value="share">Share of the year’s works</option></select></label></div></div>
<div class="legend" id="coverage"></div><div class="scroll"><table id="heat"></table></div><h3 id="cellTitle" aria-live="polite"></h3><p id="cellNote" class="note"></p><ol id="papers" class="papers"></ol><details class="method"><summary>Classification rules and sources</summary><div id="method"></div></details></section>`;
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function link(url,label){return '<a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(label)+'</a>';}
const all=Object.keys(data.papers),years=[...new Set(all.map(k=>data.papers[k].date.slice(0,4)))].sort();
const totals=years.map(y=>all.filter(k=>data.papers[k].date.startsWith(y)).length);
const learned=data.topics.map(t=>({label:t.terms.slice(0,3).join(' · '),terms:t.terms,members:t.members}));
learned.push({label:'Mixed / weak',members:data.ambiguous});
let view,rows,cells,scheme,selection={};
el('framework').innerHTML=data.schemes.map((s,i)=>'<option value="'+i+'">'+esc(s.label)+'</option>').join('');
function draw(){
 view=location.hash==='#subfields'?'subfields':'themes';
 const fixed=view==='subfields';
 scheme=data.schemes[Number(el('framework').value)||0];
 const stateKey=fixed?'subfields-'+el('framework').value:'themes';
 el('tab-themes').setAttribute('aria-current',fixed?'false':'page');el('tab-subfields').setAttribute('aria-current',fixed?'page':'false');
 el('frameworkWrap').hidden=!fixed||data.schemes.length<2;
 rows=fixed?[...scheme.rows,{label:'No explicit title match',members:scheme.unmatched}]:learned;
 cells=rows.map(r=>years.map(y=>r.members.filter(k=>data.papers[k].date.startsWith(y))));
 el('heading').textContent=fixed?scheme.label+' by year':'Which title themes appear each year?';
 el('description').textContent=fixed?scheme.description:'Exploratory topic groups are labeled with words learned from the titles. Select a cell to inspect its papers and their original grant acknowledgments.';
 const scope=fixed?((all.length-scheme.unmatched.length).toLocaleString()+' matched works · '+scheme.multi+' match multiple rows · '+scheme.unmatched.length+' unmatched. '):'Each work appears in one row. ';
 el('coverage').innerHTML=esc(scope)+'<span>Lower<i></i>Higher</span>';
 const share=el('measure').value==='share',values=cells.map(row=>row.map((c,j)=>share?c.length/totals[j]:c.length)),max=Math.max(1e-9,...values.flat());
 let html='<thead><tr><th scope="col">'+(fixed?'Classification':'Title terms')+'</th>'+years.map(y=>'<th scope="col">'+y+'</th>').join('')+'</tr></thead><tbody>';
 rows.forEach((r,i)=>{
  if(fixed&&r.group&&r.group!==rows[i-1]?.group)html+='<tr class="section-label"><th colspan="'+(years.length+1)+'">'+esc(r.group)+'</th></tr>';
  if(fixed&&i===rows.length-1)html+='<tr class="section-label"><th colspan="'+(years.length+1)+'">Coverage</th></tr>';
  html+='<tr><th scope="row" class="category">'+esc(r.label)+'</th>';
  cells[i].forEach((c,j)=>{const v=values[i][j],q=v/max,shade=[245-194*q,247-171*q,254-116*q].map(Math.round).join(',');
   html+='<td><button type="button" data-row="'+i+'" data-year="'+j+'" aria-label="'+esc(r.label+', '+years[j]+', '+c.length+' works')+'" style="background:rgb('+shade+');color:'+(q>.61?'white':'#1f314e')+'">'+(share?(100*v).toFixed(1)+'%':c.length)+'</button></td>';});
  html+='</tr>';
 });
 el('heat').innerHTML=html+'</tbody><tfoot><tr><th scope="row">All verified works</th>'+totals.map(n=>'<td>'+n+'</td>').join('')+'</tr></tfoot>';
 el('method').innerHTML=fixed?scheme.methodHtml:'<p>Eight non-negative matrix factorization (NMF) components were fitted to TF–IDF single words and two-word phrases across all 1,434 titles. Rows display the component’s three strongest terms. A title joins its strongest component when its share of rescaled loadings reaches 50%. Other titles remain mixed / weak. Year is used only when counting works.</p>';
 el('method').innerHTML+='<p>Works acknowledging multiple grants are deduplicated. Shares use all distinct verified works in the displayed year. The 41 priority grants received deeper evidence searches. Coverage for other grants is partial; 2026 ends on December 2.</p>';
 const selected=selection[stateKey]||[0,years.indexOf('2024')];
 choose(selected[0],selected[1],stateKey);
}
function choose(i,j,key){
 const fixed=view==='subfields';const r=rows[i],ks=cells[i][j];
 selection[key|| (fixed?'subfields-'+el('framework').value:'themes')]=[i,j];
 el('cellTitle').textContent=r.label+' · '+years[j]+' · '+ks.length+' '+(ks.length===1?'work':'works');
 el('cellNote').textContent=fixed?(r.note||'No listed title cue matched any category in this framework.'):(r.terms?'Model terms: '+r.terms.join(', '):'No single topic reached the 50% assignment cutoff.');
 el('papers').innerHTML=ks.map(k=>{const w=data.papers[k],hits=r.hits?.[k]||[];
  return '<li>'+link(w.url,w.title)+'<div class="small">'+esc(w.date)+' · '+esc(w.status)+'</div>'+(hits.length?'<div><small>Title evidence </small>'+hits.map(t=>'<span class="cue">'+esc(t)+'</span>').join('')+'</div>':'')+'<div class="evidence">'+Object.entries(w.evidence).map(([g,url])=>link(url,g+' acknowledgment ↗')).join('')+'</div></li>';}).join('')||'<li class="empty">No verified works in this cell.</li>';
 el('heat').querySelectorAll('[data-row]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.row===i&&+b.dataset.year===j)));
}
el('heat').onclick=e=>{const b=e.target.closest('[data-row]');if(b)choose(+b.dataset.row,+b.dataset.year);};
el('framework').onchange=draw;el('measure').onchange=draw;window.addEventListener('hashchange',draw);draw();

}
