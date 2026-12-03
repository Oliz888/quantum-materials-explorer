// Both figures count distinct works from the same reviewed evidence corpus.
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function link(url, label) {
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
}
export function renderThemes(host, assignments, evidence) {
  const {works} = evidence;
  const sources = new Map(Object.keys(works).map(id => [id, []]));
  for (const [grant, links] of Object.entries(evidence.links)) {
    for (const item of links) sources.get(item.work).push([grant, item.source]);
  }
  const ids = Object.keys(works);
  const years = [...new Set(ids.map(id => works[id].date.slice(0, 4)))].sort();
  const totals = years.map(y => ids.filter(id => works[id].date.startsWith(y)).length);
  const scheme = assignments.schemes[0];
  const topics = assignments.topics.map(t => ({...t, label:t.terms.slice(0, 3).join(' · ')}));
  const charts = [
    {id:'themes', title:'Which title themes appear each year?', column:'Title terms',
     description:'Eight themes learned from publication titles. Select a cell to inspect papers and their original grant acknowledgments.',
     coverage:`${(ids.length - assignments.ambiguous.length).toLocaleString('en-US')} works assigned to a theme · ${assignments.ambiguous.length} mixed or weak. Each work appears once.`,
     rows:[...topics, {label:'Mixed / weak', members:assignments.ambiguous, note:'No single theme reached the 50% assignment cutoff.'}],
     method:`<p>Non-negative matrix factorization (NMF) was fitted to TF–IDF weights for single words and two-word phrases across all ${ids.length.toLocaleString('en-US')} titles. Each row displays its three strongest terms. A work joins its strongest component when it accounts for at least half of the rescaled loadings. The year is used only to count works.</p>`},
    {id:'subfields', title:scheme.label+' by year', column:'Subfield', description:scheme.description,
     coverage:`${ids.length - scheme.unmatched.length} works assigned · ${scheme.multi} match multiple rows · ${scheme.unmatched.length} have no explicit title match.`,
     rows:[...scheme.rows, {group:'Coverage', label:'No explicit title match', members:scheme.unmatched, note:'None of the 19 subfield rules matched a phrase in these titles.'}],
     method:scheme.methodHtml}
  ];
  host.className = 'theme-figures';
  host.replaceChildren();
  for (const chart of charts) {
    const panel = document.createElement('section');
    panel.id = chart.id;
    panel.className = 'panel';
    panel.setAttribute('aria-labelledby', chart.id+'-heading');
    panel.innerHTML = `<div class="chart-head"><div><h3 id="${chart.id}-heading">${esc(chart.title)}</h3><p class="note">${esc(chart.description)}</p></div>
      <label>Cell value<select aria-label="Cell value for ${esc(chart.title)}"><option value="count">Number of works</option><option value="share">Share of the year’s works</option></select></label></div>
      <div class="legend">${esc(chart.coverage)} <span>Lower<i></i>Higher</span></div>
      <div class="scroll"><table aria-labelledby="${chart.id}-heading"></table></div>
      <details class="selection"><summary></summary><p class="cell-note note"></p><ol class="papers"></ol></details>
      <details class="method"><summary>Classification rules and sources</summary>${chart.method}
      <p>A work acknowledging multiple grants counts once within a cell. Shares use all distinct verified works that year. Evidence searches prioritized 41 grants. The review ends on ${esc(evidence.reviewDate)}.</p></details>`;
    host.append(panel);
    const table = panel.querySelector('table');
    const measure = panel.querySelector('select');
    const details = panel.querySelector('.selection');
    const cells = chart.rows.map(r => years.map(y => r.members.filter(id => works[id].date.startsWith(y))));
    let selectedRow = 0;
    let selectedYear = Math.max(0, years.indexOf('2024'));
    function showSelection() {
      const row = chart.rows[selectedRow];
      const members = cells[selectedRow][selectedYear];
      details.querySelector('summary').textContent = `${row.label} · ${years[selectedYear]} · ${members.length} ${members.length === 1 ? 'work' : 'works'}`;
      details.querySelector('.cell-note').textContent = row.note || row.terms?.join(' · ') || '';
      details.querySelector('ol').innerHTML = members.map(id => {
        const work = works[id];
        const hits = row.hits?.[id];
        return `<li>${link(work.url, work.title)}<div class="small">${esc(work.date)} · ${esc(work.status)}</div>
          ${hits ? '<div><small>Title evidence </small>'+hits.map(t => '<span class="cue">'+esc(t)+'</span>').join('')+'</div>' : ''}
          <div class="evidence">${sources.get(id).map(([grant, url]) => link(url, grant+' acknowledgment ↗')).join(' ')}</div></li>`;
      }).join('') || '<li class="empty">No verified works in this cell.</li>';
      for (const b of table.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.row === selectedRow && +b.dataset.year === selectedYear));
    }
    function draw() {
      const share = measure.value === 'share';
      const values = cells.map(row => row.map((c,j) => share ? c.length/totals[j] : c.length));
      const max = Math.max(...values.flat(), 1e-9);
      let html = '<thead><tr><th scope="col">'+chart.column+'</th>'+years.map(y => '<th scope="col">'+y+'</th>').join('')+'</tr></thead><tbody>';
      chart.rows.forEach((row,i) => {
        if (row.group && row.group !== chart.rows[i-1]?.group) html += `<tr class="section-label"><th colspan="${years.length+1}">${esc(row.group)}</th></tr>`;
        html += '<tr><th scope="row" class="category">'+esc(row.label)+'</th>';
        cells[i].forEach((c,j) => {
          const v = values[i][j], q = v/max;
          const shade = [245-194*q, 247-171*q, 254-116*q].map(Math.round).join(',');
          const label = share ? (100*v).toFixed(1)+'%' : c.length;
          html += `<td><button type="button" data-row="${i}" data-year="${j}" aria-label="${esc(row.label)}, ${years[j]}, ${c.length} works${share ? ', '+label : ''}" style="background:rgb(${shade});color:${q>.61?'white':'#1f314e'}">${label}</button></td>`;
        });
        html += '</tr>';
      });
      table.innerHTML = html+'</tbody><tfoot><tr><th scope="row">All verified works</th>'+totals.map(n => '<td>'+n+'</td>').join('')+'</tr></tfoot>';
      showSelection();
    }
    measure.onchange = draw;
    table.onclick = event => {
      const b = event.target.closest('button');
      if (!b) return;
      selectedRow = Number(b.dataset.row);
      selectedYear = Number(b.dataset.year);
      showSelection();
      details.open = true;
    };
    draw();
  }
}
