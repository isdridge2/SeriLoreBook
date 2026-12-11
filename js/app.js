/* ============ ENGINE ============ */
(() => {
  const $ = (s) => document.querySelector(s);
  const board = $('#board'), strings = $('#strings'), scroller = $('#scroller'), dossier = $('#dossier'), filtersEl = $('#filters');
  const NS = 'http://www.w3.org/2000/svg';
  const byId = Object.fromEntries(NODES.map(n => [n.id, n]));
  const edgeList = EDGES.map(([a,b,label,status]) => ({a,b,label,status}));
  const ORDER = {confirmed:0, suspected:1, unverified:2};
  let sel = 'seri', filter = 'all', W = 1000, H = 680, S_ = 1;
  const cardEls = {}, edgeEls = [];

  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const redact = (t) => esc(t).replace(/\[\[(.+?)\]\]/g, '<span class="redact" role="button" tabindex="0" aria-pressed="false" title="Click to reveal">$1</span>');
  const chip = (s) => `<span class="chip ${s}">${s}</span>`;
  const edgeBetween = (a,b) => edgeList.find(e => (e.a===a&&e.b===b) || (e.a===b&&e.b===a));
  const linksOf = (id) => edgeList.filter(e => e.a===id || e.b===id)
    .map(e => ({id: e.a===id ? e.b : e.a, label:e.label, status:e.status}))
    .sort((x,y) => ORDER[x.status]-ORDER[y.status]);

  function pathTo(from, to){
    const prev = {[from]:null}, queue = [from];
    while(queue.length){
      const cur = queue.shift();
      if(cur === to) break;
      for(const l of linksOf(cur)) if(!(l.id in prev)){ prev[l.id] = cur; queue.push(l.id); }
    }
    const out = []; let c = to;
    if(!(c in prev)) return [from];
    while(c){ out.unshift(c); c = prev[c]; }
    return out;
  }

  function cardInner(n){
    const art = n.img ? `<img src="${esc(n.img)}" alt="" style="object-position:${esc(n.imgPos||'50% 50%')}">` : (n.art ? ART[n.art] : '');
    switch(n.kind){
      case 'file': return `<span class="face"><i class="pin"></i><span class="ph">${art}</span><span class="nm">${esc(n.title)}</span><span class="sb">${esc(n.short)}</span>${n.stamp?`<span class="stamp">${esc(n.stamp)}</span>`:''}</span>`;
      case 'sticky': return `<span class="face"><i class="pin"></i><span class="st">${n.note}</span><span class="dt">${esc(n.date)}</span></span>`;
      case 'clipping': return `<span class="face"><i class="pin"></i><span class="np-head">${esc(n.paper || 'The Daily')}</span><span class="np-h" style="display:block">${esc(n.short)}</span><span class="np-ph" style="display:block"></span><span class="np-lines" style="display:block"></span></span>`;
      default: return `<span class="face"><i class="pin"></i><span class="ph">${art}</span><span class="cap" style="display:block">${esc(n.short)}</span></span>`;
    }
  }

  function build(){
    NODES.forEach((n, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `card ${n.kind}${n.id==='seri'?' hub':''}`;
      b.dataset.id = n.id;
      b.setAttribute('aria-label', `${n.title}, ${TYPES[n.type]}`);
      b.style.cssText = `--x:${n.x}%;--y:${n.y}%;--r:${n.rot}deg;--i:${i}`;
      b.innerHTML = cardInner(n);
      b.addEventListener('click', (e) => { e.stopPropagation(); select(n.id); });
      board.appendChild(b);
      cardEls[n.id] = b;
    });
    edgeList.forEach((e, i) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', `edge ${e.status}`);
      const sh = document.createElementNS(NS, 'path'); sh.setAttribute('class','shadow');
      const ln = document.createElementNS(NS, 'path'); ln.setAttribute('class','line');
      g.append(sh, ln); strings.appendChild(g);
      const tag = document.createElement('div');
      tag.className = `tag ${e.status}`; tag.textContent = e.label;
      board.appendChild(tag);
      edgeEls.push({e, i, g, sh, ln, tag});
    });
    (FILTERS.length > 2 ? FILTERS : []).forEach(([key,label]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip-btn'; b.textContent = label; b.dataset.f = key;
      b.addEventListener('click', () => { filter = key; apply(); });
      filtersEl.appendChild(b);
    });
  }

  function layout(){
    W = Math.max(scroller.clientWidth - 52, 900);
    H = Math.round(W * 0.68);
    S_ = Math.min(W / 1000, 1.4);
    board.style.width = W + 'px'; board.style.height = H + 'px';
    board.style.setProperty('--s', S_);
    strings.setAttribute('width', W); strings.setAttribute('height', H);
    strings.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const pin = (id) => ({x: byId[id].x/100*W, y: byId[id].y/100*H + 5*S_});
    edgeEls.forEach(({e,i,sh,ln,tag}) => {
      const p1 = pin(e.a), p2 = pin(e.b);
      const dist = Math.hypot(p2.x-p1.x, p2.y-p1.y);
      const sag = (Math.min(70, dist*0.1 + 10) + (i%3)*5) * S_;
      const c = {x:(p1.x+p2.x)/2, y:(p1.y+p2.y)/2 + sag};
      const d = `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      sh.setAttribute('d', d); ln.setAttribute('d', d);
      edgeEls[i].geo = {p1, p2, c};
    });
    placeTags();
  }
  function placeTags(){
    edgeEls.forEach(({e,tag,geo}) => {
      if(!geo) return;
      const t = e.a === sel ? 0.66 : (e.b === sel ? 0.34 : 0.5);
      const u = 1 - t;
      tag.style.left = (u*u*geo.p1.x + 2*u*t*geo.c.x + t*t*geo.p2.x) + 'px';
      tag.style.top = (u*u*geo.p1.y + 2*u*t*geo.c.y + t*t*geo.p2.y) + 'px';
    });
  }

  function dossierHTML(n){
    let rel;
    if(n.id === 'seri'){
      rel = `<section class="rel"><h3>Why Seri matters</h3><p>${esc(n.why)}</p></section>`;
    } else {
      const p = pathTo(n.id, 'seri');
      const head = p.length === 2 ? 'Direct link to Seri Usami' : `${p.length-1} steps from Seri Usami`;
      const steps = p.slice(0,-1).map((id,i) => {
        const nxt = p[i+1], ed = edgeBetween(id, nxt);
        const a = id === n.id ? `<span class="hop here">${esc(byId[id].title)}</span>` : `<button class="hop" data-go="${id}">${esc(byId[id].title)}</button>`;
        const b = nxt === 'seri' ? `<button class="hop" data-go="seri">Seri Usami</button>` : `<button class="hop" data-go="${nxt}">${esc(byId[nxt].title)}</button>`;
        return `<li>${a}<span class="arrow" aria-hidden="true">&rarr;</span>${b}<em>${esc(ed.label)}</em>${chip(ed.status)}</li>`;
      }).join('');
      rel = `<section class="rel"><h3>${head}</h3><ol>${steps}</ol><p>${esc(n.toSeri)}</p></section>`;
    }
    const links = linksOf(n.id).map(l => `<li><button class="go" data-go="${l.id}">${esc(byId[l.id].title)}</button><span class="why">${esc(l.label)}</span>${chip(l.status)}</li>`).join('');
    return `<article class="sheet">
      <div class="meta"><span>${TYPES[n.type]}</span><span>${esc(n.date||'')}</span></div>
      ${n.img?`<img class="portrait" src="${esc(n.img)}" alt="" style="object-position:${esc(n.imgPos||'50% 50%')}">`:''}
      <h2>${esc(n.title)}</h2>
      <p class="sub">${esc(n.sub)}</p>
      ${n.stamp?`<span class="badge">${esc(n.stamp)}</span>`:''}
      ${rel}
      <div class="body">${n.body.map(t => `<p>${redact(t)}</p>`).join('')}</div>
      ${n.take?`<section class="take"><h3>What Seri thinks</h3><p>${esc(n.take)}</p></section>`:''}
      <section class="links"><h3>Strings from this card</h3><ul>${links}</ul></section>
    </article>
    <p class="tip">Click empty board to return to Seri.</p>`;
  }

  function apply(){
    const linked = new Set(linksOf(sel).map(l => l.id));
    NODES.forEach(n => {
      const el = cardEls[n.id];
      el.classList.toggle('sel', n.id === sel);
      el.classList.toggle('linked', linked.has(n.id));
      el.classList.toggle('out', filter !== 'all' && n.type !== filter);
      el.setAttribute('aria-pressed', n.id === sel);
    });
    edgeEls.forEach(({e,g,tag}) => {
      const hot = e.a === sel || e.b === sel;
      g.classList.toggle('hot', hot); g.classList.toggle('dim', !hot);
      tag.classList.toggle('show', hot);
    });
    placeTags();
    filtersEl.querySelectorAll('.chip-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filter));
    dossier.innerHTML = dossierHTML(byId[sel]);
    dossier.scrollTop = 0;
  }

  function select(id, reveal){
    sel = id; apply();
    if(reveal){
      const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
      cardEls[id].scrollIntoView({block:'nearest', inline:'center', behavior: reduce ? 'auto' : 'smooth'});
    }
  }

  dossier.addEventListener('click', (ev) => {
    const go = ev.target.closest('[data-go]');
    if(go){ select(go.dataset.go, true); return; }
    const r = ev.target.closest('.redact');
    if(r){ const open = r.classList.toggle('open'); r.setAttribute('aria-pressed', open); }
  });
  dossier.addEventListener('keydown', (ev) => {
    const r = ev.target.closest && ev.target.closest('.redact');
    if(r && (ev.key === 'Enter' || ev.key === ' ')){ ev.preventDefault(); r.click(); }
  });
  board.addEventListener('click', () => { if(sel !== 'seri') select('seri'); });
  document.addEventListener('keydown', (ev) => { if(ev.key === 'Escape' && sel !== 'seri') select('seri'); });
  new ResizeObserver(layout).observe(scroller);

  function start(state){
    if(state && byId[state.sel]) sel = state.sel;
    if(state && state.filter) filter = state.filter;
    build(); layout(); apply();
  }

  start({});
})();
