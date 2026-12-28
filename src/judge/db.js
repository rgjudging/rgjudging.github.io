import { mount, footer, range, t, uid } from './core.js';
import { limitsFor } from './settings.js';

const TABS = {
  jumps: { label: 'Λ', chip: 'Λ', color: '#4c9aff', values: range(1, 8) },
  balances: { label: '⊤', chip: '⊤', color: '#ff9f1c', values: range(1, 8) },
  rotations: { label: '⫰', chip: '⫰', color: '#ff5fa2', values: range(1, 8) },
  risks: { label: 'R', chip: 'R', color: '#19c37d', values: range(2, 13) },
  de: { label: 'DE', chip: 'DE', color: '#2dd4bf', values: range(2, 13) },
};
const ORDER = { individual: ['jumps', 'balances', 'rotations', 'risks'], ensemble: ['jumps', 'balances', 'rotations', 'risks', 'de'] };

const GROUPS = ['jumps', 'balances', 'rotations'];
const GROUP_NAMES = { jumps: 'Jumps', balances: 'Balances', rotations: 'Rotations' };

export const entryValue = (entry) => entry.value + (entry.extra || 0);

const rotationTurnCount = (entry) => {
  if (!entry) return 0;
  if (Number.isInteger(entry.extraTurns) && entry.extraTurns >= 1) return entry.extraTurns;
  const choice = entry.extraChoice || ([1, 2].includes(entry.extra) ? entry.extra : 0);
  return 1 + (choice && entry.extra ? Math.round(entry.extra / choice) : 0);
};

export function score(s, r) {
  const valid = s.entries.filter((entry) => entry.valid);
  const presented = s.entries;
  const limits = limitsFor(r);
  const missing = GROUPS.filter((group) => presented.filter((entry) => entry.cat === group).length < limits.minDbPerGroup);
  const missingNotes = missing.map((group) => (limits.minDbPerGroup > 1 ? `${GROUP_NAMES[group]} under ${limits.minDbPerGroup} −0.3` : `Missing ${GROUP_NAMES[group]} −0.3`));
  let pendingPenalty = missing.length * 3;
  let counted;
  let total;

  if (r.discipline === 'individual') {
    const presentedDb = s.entries.filter((entry) => entry.cat !== 'risks');
    const presentedRisks = s.entries.filter((entry) => entry.cat === 'risks');
    const db = valid.filter((entry) => entry.cat !== 'risks').sort((a, b) => entryValue(b) - entryValue(a)).slice(0, limits.db);
    const risks = presentedRisks.slice(0, limits.risks).filter((entry) => entry.valid);
    counted = new Set([...db, ...risks].map((entry) => entry.id));
    total = [...db, ...risks].reduce((sum, entry) => sum + entryValue(entry), 0);
    const validDbCount = presentedDb.filter((entry) => entry.valid).length;
    const validRiskCount = presentedRisks.filter((entry) => entry.valid).length;
    const penalty = s.finished ? pendingPenalty : 0;
    const notes = missingNotes.map((note) => s.finished ? note : `${note} (pending)`);
    return {
      total: Math.max(0, total - penalty),
      counted,
      notes,
      headline: `DB ${validDbCount}/${presentedDb.length}/${limits.db} · R ${validRiskCount}/${presentedRisks.length}/${limits.risks}`,
    };
  }

  const presentedRoutine = s.entries.filter((entry) => entry.cat !== 'risks');
  const presentedRisks = s.entries.filter((entry) => entry.cat === 'risks');
  const routine = valid.filter((entry) => entry.cat !== 'risks').slice(0, limits.routine);
  const risks = presentedRisks.slice(0, limits.risks).filter((entry) => entry.valid);
  const dbCount = presented.filter((entry) => !['risks', 'de'].includes(entry.cat)).length;
  const deCount = presented.filter((entry) => entry.cat === 'de').length;
  if (dbCount < limits.db) { pendingPenalty += 3; missingNotes.push('Not enough DB −0.3'); }
  if (deCount < limits.de) { pendingPenalty += 3; missingNotes.push(`Fewer than ${limits.de} DE −0.3`); }
  counted = new Set([...routine, ...risks].map((entry) => entry.id));
  total = [...routine, ...risks].reduce((sum, entry) => sum + entryValue(entry), 0);
  const validRoutineCount = presentedRoutine.filter((entry) => entry.valid).length;
  const validRiskCount = presentedRisks.filter((entry) => entry.valid).length;
  const penalty = s.finished ? pendingPenalty : 0;
  const notes = missingNotes.map((note) => s.finished ? note : `${note} (pending)`);
  return {
    total: Math.max(0, total - penalty),
    counted,
    notes,
    headline: `DB+DE ${validRoutineCount}/${presentedRoutine.length}/${limits.routine} · R ${validRiskCount}/${presentedRisks.length}/${limits.risks}`,
  };
}

function view(s, r) {
  const order = ORDER[r.discipline];
  const tab = order.includes(s.tab) ? s.tab : order[0];
  const config = TABS[tab];
  const result = score(s, r);
  const lastRotation = [...s.entries].reverse().find((entry) => entry.cat === 'rotations' && entry.valid);
  const extraChoice = lastRotation?.extraChoice || ([1, 2].includes(lastRotation?.extra) ? lastRotation.extra : 0);
  const rotationExtras = tab === 'rotations'
    ? `<section class="extras"><button class="tile small rotation-extra rotation-extra-1" data-act="extra" data-v="1" ${extraChoice === 2 ? 'disabled' : ''}>+0.1</button><button class="tile small rotation-extra rotation-extra-2" data-act="extra" data-v="2" ${extraChoice === 1 ? 'disabled' : ''}>+0.2</button></section>`
    : '<section class="extras extras-placeholder" aria-hidden="true"><span class="tile small"></span><span class="tile small"></span></section>';
  const columns = 4;
  const chips = s.entries.map((entry) => {
    const classes = ['chip', entry.valid ? '' : 'off', result.counted.has(entry.id) || !entry.valid ? '' : 'dim'].join(' ');
    const turns = entry.cat === 'rotations' ? rotationTurnCount(entry) : 0;
    return `<button class="${classes} ${turns ? 'pivot-chip' : ''}" style="--c:${TABS[entry.cat].color}" data-act="toggle" data-id="${entry.id}" title="Tap to ${entry.valid ? 'invalidate' : 'restore'}"><span>${TABS[entry.cat].chip}</span>${t(entryValue(entry))}${turns ? `<small>${turns}</small>` : ''}</button>`;
  }).join('');

  return `
    <section class="hist">
      <div class="hist-head"><span>HISTORY · ${result.headline}</span></div>
      <div class="chips">${chips || '<em class="empty">No elements</em>'}</div>
    </section>
    <section class="split split-db">
      <nav class="side-tabs">${[order.slice(0, 3), order.slice(3)].map((group) => `<div class="tabcol">${group.map((id) => {
        return `<button class="tab ${id === tab ? 'active' : ''}" data-tab="${id}" style="--c:${TABS[id].color}" data-act="tab" data-id="${id}">${TABS[id].label}</button>`;
      }).join('')}</div>`).join('')}</nav>
      <div class="center-col">
        <div class="total-card"><small>TOTAL</small><strong>${t(result.total)}</strong><span>${result.headline}</span></div>
        <div class="notes">${result.notes.join(' · ') || 'No penalty'}</div>
        <div class="mini-actions"><button class="foot-btn" data-act="undo" ${(s.undo || []).length ? '' : 'disabled'}>↶ Undo</button><button class="foot-btn" data-act="reset">Reset</button><button class="foot-btn primary finish-exercise" data-act="finish" ${s.finished ? 'disabled' : ''}>${s.finished ? 'Routine finished ✓' : 'Routine finished'}</button></div>
      </div>
      <div class="vals-col">
        <section class="values db-values" style="--cols:${columns}">${range(1, 13).map((value) => config.values.includes(value)
          ? `<button class="tile" data-act="add" data-v="${value}" data-color="${((value - 1) % 8) + 1}">${t(value)}</button>`
          : '<span class="tile-placeholder" aria-hidden="true"></span>').join('')}</section>
        ${rotationExtras}
      </div>
    </section>`;
}

export default function (r) {
  mount(r, {
    initial: { tab: 'jumps', entries: [], finished: false, undo: [] },
    view,
    actions: {
      tab: (s, d) => { s.tab = d.id; return false; },
      add: (s, d) => {
        const entry = { id: uid(), cat: s.tab, value: Number(d.v), extra: 0, valid: true };
        if (s.tab === 'rotations') entry.extraTurns = 1;
        s.entries.push(entry);
      },
      extra: (s, d) => {
        const last = [...s.entries].reverse().find((entry) => entry.cat === 'rotations' && entry.valid);
        if (!last) return false;
        const value = Number(d.v);
        if (![1, 2].includes(value) || last.extraChoice && last.extraChoice !== value) return false;
        const turns = rotationTurnCount(last);
        last.extraChoice = value;
        last.extra = (last.extra || 0) + value;
        last.extraTurns = turns + 1;
      },
      finish: (s) => {
        if (s.finished) return false;
        s.finished = true;
      },
      toggle: (s, d) => { const entry = s.entries.find((item) => item.id === d.id); if (entry) entry.valid = !entry.valid; },
    },
  });
}
