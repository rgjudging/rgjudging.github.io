import { mount, footer, t, uid } from './core.js';

const TABS = {
  individual: [['db', 'DB', '#4c9aff'], ['da', 'DA', '#facc15'], ['r', 'R', '#c084fc'], ['s', 'S', '#fb923c']],
  ensemble: [['db', 'DB', '#4c9aff'], ['de', 'DE', '#2dd4bf'], ['dc', 'DC', '#facc15'], ['r', 'R', '#c084fc'], ['s', 'S', '#fb923c']],
};

const label = (r, id) => TABS[r.discipline].find(([key]) => key === id)?.[1] ?? id;
const sum = (s) => s.entries.filter((entry) => entry.valid).reduce((total, entry) => total + entry.v, 0);

function view(s, r) {
  const deduction = sum(s);
  const chips = s.entries.map((entry) => `<button class="chip ${entry.valid ? '' : 'off'}" style="--c:${entry.loss ? '#ef4444' : TABS[r.discipline].find(([id]) => id === entry.tab)?.[2] || '#fb923c'}" data-act="toggle" data-id="${entry.id}"><span>${entry.loss ? 'Loss/Fall' : entry.tab === 'execution' ? 'Execution' : label(r, entry.tab)}</span>−${t(entry.v)}</button>`).join('');

  return `
    <section class="hist">
      <div class="hist-head"><span>DEDUCTIONS</span><span>${s.entries.filter((entry) => entry.valid).length} recorded</span></div>
      <div class="chips">${chips || '<em class="empty">No deductions</em>'}</div>
    </section>
    <section class="split split-exec">
      <div class="vcol execution-values">
        <section class="execution-penalty-column two-penalties">${[1, 3].map((v) => `<button class="tile" data-act="add" data-v="${v}">−${t(v)}</button>`).join('')}</section>
      </div>
      <div class="center-col">
        <div class="total-card"><small>DEDUCTION</small><strong class="warn">${t(deduction)}</strong><span>Total ${t(Math.max(0, 100 - deduction))}</span></div>
        <button class="foot-btn primary send-big" data-act="send">Send</button>
        <div class="mini-actions"><button class="foot-btn" data-act="undo" ${(s.undo || []).length ? '' : 'disabled'}>↶ Undo</button><button class="foot-btn" data-act="reset">Reset</button></div>
      </div>
      <div class="vcol execution-values">
        <section class="execution-penalty-column three-penalties">${[5, 7, 10].map((v) => `<button class="tile" data-act="add" data-v="${v}">−${t(v)}</button>`).join('')}</section>
      </div>
    </section>`;
}

export default function (r) {
  mount(r, {
    initial: { entries: [], undo: [] },
    view,
    actions: {
      add: (s, d) => { s.entries.push({ id: uid(), tab: 'execution', v: Number(d.v), valid: true }); },
      toggle: (s, d) => { const entry = s.entries.find((item) => item.id === d.id); if (entry) entry.valid = !entry.valid; },
      send: (s, d, ctx) => { ctx.send({ panel: 'execution', deduction: sum(s) / 10, score: Math.max(0, 100 - sum(s)) / 10 }); return false; },
    },
  });
}
