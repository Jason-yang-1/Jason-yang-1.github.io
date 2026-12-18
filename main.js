(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const all = sel => Array.from(document.querySelectorAll(sel));
  document.documentElement.classList.replace('no-js','js');

  // Section links and keyboard-accessible mobile menu.
  const nav = $('#site-nav');
  const toggle = $('.toggle');
  const links = all('#site-nav a');
  const sections = links.map(a => $(a.hash));
  const switchMenu = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', (open ? 'Close' : 'Open') + ' navigation');
    nav.classList.toggle('open', open);
  };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    switchMenu(open);
    if (open) links[0].focus({preventScroll:true});
  });
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) switchMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      switchMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.masthead')) switchMenu(false);
  });
  function highlight() {
    const offset = $('.masthead').offsetHeight + 54;
    let active = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= offset) active = i;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3) active = links.length-1;
    links.forEach((link, i) => {
      if (i === active) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', highlight, {passive:true});
  window.addEventListener('resize', highlight);
  window.addEventListener('load', highlight);
  highlight();

  // The unfiltered bibliography is available without JavaScript.
  const papers = all('.list__item');
  const filters = all('[data-scope]');
  function filterPapers(mode) {
    let total = 0;
    for (const paper of papers) {
      paper.hidden = mode === 'selected' && paper.dataset.selected !== 'true';
      if (!paper.hidden) total++;
    }
    filters.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.scope === mode)));
    $('#pub-count').textContent = 'Showing ' + total + ' of ' + papers.length + ' publications.';
    highlight();
  }
  filters.forEach(button => button.addEventListener('click', () => filterPapers(button.dataset.scope)));
  $('.filters').hidden = false;
  filterPapers('selected');

  // WingBench A065, high load. Preserve missing observations as gaps.
  const dialog = $('#simulation');
  if (typeof dialog.showModal !== 'function') return;
  const data = JSON.parse($('#trace').textContent);
  const reasons = {
    not_run_unmeshable: 'Mesh failed',
    inconclusive_infrastructure: 'Infrastructure issue',
    inconclusive_timeout: 'Timed out'
  };
  const trigger = $('.replay');
  const slider = $('#query');
  const plot = $('.plot');
  const play = $('.run');
  const prev = $('.prev');
  const next = $('.next');
  const last = data.length;
  let tick = null;
  let current = 1;
  let x = () => 0;
  let width = 0;

  function draw() {
    const height = plot.clientHeight;
    width = plot.clientWidth;
    const start = 30, end = width - 12;
    const top = 19, bottom = height - 47;
    x = n => start + (n - 1) * (end - start) / (last - 1);
    const y = value => bottom - (value - 23) * (bottom - top) / 9;
    const line = (x1,y1,x2,y2,style) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${style}/>`;
    const label = (x,y,text,anchor='middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
    let chart = '';
    for (const value of [24,26,28,30,32]) {
      chart += label(19,y(value)+4,value,'end');
      chart += line(start,y(value),end,y(value),'class="grid"');
    }
    for (const q of [1,8,16,24,32]) chart += label(x(q),height-4,q);
    const failedY = bottom + 16;
    chart += line(start,failedY,end,failedY,'stroke="#f4cfba" stroke-dasharray="3 5"');
    chart += line(x(current),8,x(current),height-21,'stroke="#9baeda" stroke-dasharray="3 3"');
    for (const row of data) {
      const q = row.query;
      const active = q === current;
      const cx = x(q);
      const cy = row.ld === null ? failedY : y(row.ld);
      const color = row.ld === null ? '#b85116' : '#3059cf';
      if (row.ld !== null && q>1 && data[q-2].ld !== null) {
        chart += line(x(q-1),y(data[q-2].ld),cx,cy,'stroke="'+(q<=current ? '#476ce4' : '#bdc9e0')+'" stroke-width="2"');
      }
      if (active) chart += `<circle cx="${cx}" cy="${cy}" r="8" fill="${color}" opacity=".18"/>`;
      if (row.ld === null) {
        chart += `<path stroke="${color}" stroke-width="${active?2.6:1.7}" d="M${cx-2.5} ${cy-2.5}l5 5m0-5-5 5"/>`;
      } else {
        chart += `<circle cx="${cx}" cy="${cy}" r="${active?4.8:2.9}" fill="${q<=current?color:'#a4b5d7'}" stroke="#fff" stroke-width="1"/>`;
      }
    }
    plot.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg">' + chart + '</svg>';
  }
  function stop() {
    clearInterval(tick);
    tick = null;
    play.classList.remove('playing');
  }
  function show(q) {
    current = Math.min(last, Math.max(1, q));
    const row = data[current-1];
    const score = row.ld === null ? reasons[row.failure] : 'L/D ' + row.ld.toFixed(2);
    slider.value = current;
    const query = 'Test ' + current + ' of ' + last;
    slider.setAttribute('aria-valuetext',query + ', ' + score);
    $('#iteration').textContent = query;
    $('#score').textContent = score;
    $('#score').classList.toggle('fail',row.ld === null);
    prev.disabled = current === 1;
    next.disabled = current === last;
    if (current === last) stop();
    draw();
  }
  const seek = q => { stop(); show(q); };
  function run() {
    if (tick !== null) return stop();
    if (current === last) show(1);
    play.classList.add('playing');
    tick = setInterval(() => show(current+1), 690);
  }
  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    dialog.showModal();
    show(1);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) run();
  });
  play.addEventListener('click',run);
  slider.addEventListener('input',() => seek(Number(slider.value)));
  prev.addEventListener('click', () => seek(current-1));
  next.addEventListener('click', () => seek(current+1));
  plot.addEventListener('click', e => {
    const offset = e.clientX - plot.getBoundingClientRect().left;
    seek(1+Math.round((offset-x(1))*(last-1)/(x(last)-x(1))));
  });
  dialog.addEventListener('keydown', e => {
    if (e.target === slider) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      seek(current + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  $('.close').addEventListener('click',() => dialog.close());
  dialog.addEventListener('click',e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close',stop);
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); });
  window.addEventListener('resize',() => { if (dialog.open) draw(); });
})();
