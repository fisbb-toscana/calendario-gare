/* Statistiche partite: usa i dati gia' caricati dalla Vista Personale. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const fmt = (n, digits = 0) => Number(n).toLocaleString('it-IT', { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const pct = (wins, total) => total ? fmt(100 * wins / total, 1) + '%' : 'n.d.';
  const valid = m => m && String(m.avversario || '').trim() && ['V', 'P'].includes(String(m.esito || '').trim().toUpperCase());
  const matchesOf = p => (Array.isArray(p.incontri) ? p.incontri : []).filter(valid);
  const result = m => String(m.esito).trim().toUpperCase();
  const category = m => String(m.categoria || '').trim() || 'Non indicata';
  const title = p => eventFor(p).title || p.titolo_gara || 'Gara senza titolo';
  const dateOf = p => {
    const ev = eventFor(p);
    const s = p.data_giocata || ev.end_date || ev.start || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    const d = new Date(s + 'T12:00:00');
    return !Number.isNaN(d.getTime()) && d.getFullYear() === Number(s.slice(0,4)) && d.getMonth() + 1 === Number(s.slice(5,7)) && d.getDate() === Number(s.slice(8,10)) ? s : '';
  };
  const pathsForSeason = season => paths.filter(p => {
    if (String(p.utente_id) !== String(currentUser?.id)) return false;
    const ev = events.find(e => String(e.id) === String(p.gara_id));
    return ev ? getEventSeason(ev) === season : p.stagione === season;
  });
  const aggregate = list => {
    const matches = list.flatMap(matchesOf);
    const wins = matches.filter(m => result(m) === 'V').length;
    return { wins, losses: matches.length - wins, total: matches.length, rate: pct(wins, matches.length) };
  };
  const phaseScore = phase => {
    const s = String(phase || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/^finale$/.test(s)) return 1000;
    if (/semifinale|semi finale/.test(s)) return 900;
    if (/quarti/.test(s)) return 800;
    if (/ottavi/.test(s)) return 700;
    const numeric = s.match(/(512|256|128|64|32|16)\s*simi/);
    if (numeric) return 700 - Math.log2(Number(numeric[1]) / 8) * 50;
    if (/sedicesimi/.test(s)) return 650;
    if (/spareggio/.test(s)) return 390;
    if (/finale di batteria/.test(s)) return 380;
    const turn = s.match(/(\d+)\s*[°º]?\s*turno/);
    return turn ? 100 + Number(turn[1]) : 0;
  };
  const phaseLabel = m => String(m.fase || '').trim() || 'Turno non indicato';
  const placement = p => {
    const ms = matchesOf(p);
    if (!ms.length) return null;
    const last = ms[ms.length - 1];
    if (phaseLabel(last).toLowerCase() === 'finale' && result(last) === 'V') return { score: 1100, label: 'Vittoria' };
    return { score: phaseScore(last.fase), label: phaseLabel(last) };
  };
  const h = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const card = (label, value, note) => `<div class="match-stat-mini"><span>${h(label)}</span><strong>${h(value)}</strong><small>${h(note)}</small></div>`;
  const section = (heading, body) => `<section class="match-stat-section"><h3>${h(heading)}</h3>${body}</section>`;

  const donut = (wins, losses) => {
    const total = wins + losses;
    const percent = total ? wins * 100 / total : 0;
    const label = total ? pct(wins, total) : 'n.d.';
    return `<div class="match-stat-donut" role="img" aria-label="${wins} vittorie e ${losses} sconfitte, ${label} vittorie" style="--win-percent:${percent.toFixed(3)}%">
      <div class="match-stat-donut-hole"><strong>${h(label)}</strong><small>vittorie</small></div>
    </div>`;
  };

  const seasonCutoff = (season, now) => {
    const start = Number(String(season).slice(0, 4));
    if (!Number.isInteger(start)) return null;

    const currentStart = now.getMonth() >= 8
      ? now.getFullYear()
      : now.getFullYear() - 1;

    if (start > currentStart) return null; // Stagione futura

    if (start < currentStart) {
      // Stagione conclusa: ultimo giorno dell'anno agonistico
      return `${start + 1}-08-31`;
    }

    // Stagione in corso: oggi, in formato locale YYYY-MM-DD
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };
  const comparison = (season, now) => {
    const start = Number(String(season).slice(0,4));
    if (!Number.isInteger(start)) return null;
    const prior = `${start - 1}-${start}`;
    const currentCut = seasonCutoff(season, now);
    if (!currentCut) return null;

    // Stesso giorno/mese, ma un anno prima.
    // Gestisce anche il 29 febbraio negli anni bisestili.
    const previousYear = Number(currentCut.slice(0, 4)) - 1;
    const month = Number(currentCut.slice(5, 7));
    const day = Number(currentCut.slice(8, 10));
    const previousDay = Math.min(
      day,
      new Date(previousYear, month, 0).getDate()
    );
    const previousCut = `${previousYear}-${String(month).padStart(2, '0')}-${String(previousDay).padStart(2, '0')}`;
    const current = pathsForSeason(season).filter(p => dateOf(p) && dateOf(p) <= currentCut);
    const previous = pathsForSeason(prior).filter(p => dateOf(p) && dateOf(p) <= previousCut);
    return { current: aggregate(current), previous: aggregate(previous), currentCut, previousCut, prior,
      unknownCurrent: pathsForSeason(season).filter(p => matchesOf(p).length && !dateOf(p)).length,
      unknownPrevious: pathsForSeason(prior).filter(p => matchesOf(p).length && !dateOf(p)).length };
  };
  function render() {
    if (!currentUser) return;
    const list = pathsForSeason(currentSeason);
    const overall = aggregate(list);
    $('matchStatsSubtitle').textContent = `Stagione ${currentSeason} · ${overall.total} incontri disputati`;
    let html = `<div class="match-stat-minis">${card('Partite', overall.total, `${overall.wins} vinte · ${overall.losses} perse`)}${card('Vittorie', overall.rate, 'Percentuale sul totale')}</div>`;
    const groups = new Map();
    list.flatMap(matchesOf).forEach(m => {
      const k = category(m);
      if (!groups.has(k)) groups.set(k, { wins: 0, losses: 0 });
      groups.get(k)[result(m) === 'V' ? 'wins' : 'losses']++;
    });
    const ordered = ['Nazionale Pro','Nazionale','Master','Prima','Seconda','Terza','Junior','Senior','Coppia','Non indicata'];

	const rows = [...groups].sort((a,b) => {
	  const ia = ordered.indexOf(a[0]), ib = ordered.indexOf(b[0]);
	  return (ia < 0 ? 100 : ia) - (ib < 0 ? 100 : ib) || a[0].localeCompare(b[0], 'it');
	}).map(([cat, g]) => `
	  <article class="match-stat-donut-card">
		 <h4>${h(cat)}</h4>
		 ${donut(g.wins, g.losses)}
		 <p class="match-stat-donut-count">${g.wins + g.losses} incontri</p>
		 <p class="match-stat-donut-record"><span class="match-stat-dot match-stat-dot-win"></span>${g.wins} vinte <span class="match-stat-dot match-stat-dot-loss"></span>${g.losses} perse</p>
	  </article>`).join('');

	html += section('Bilancio per categoria avversario', rows
	  ? `<div class="match-stat-donut-grid">${rows}</div>`
	  : '<p class="match-stat-empty">Nessun incontro registrato.</p>');

    const c = comparison(currentSeason, new Date());
    if (c) {
      const delta = c.previous.total && c.current.total ? (100 * c.current.wins / c.current.total - 100 * c.previous.wins / c.previous.total) : null;
      html += section('Confronto con la stagione precedente',
        `<p class="match-stat-note">Stesso periodo agonistico, il confronto si riferisce agli incontri disputati tra il 01/09 e il ${h(c.currentCut.slice(8,10))}/${h(c.currentCut.slice(5,7))}</p>` +
        `<div class="match-stat-minis">${card(currentSeason, c.current.rate, `${c.current.wins} V · ${c.current.losses} P (${c.current.total})`)}${card(c.prior, c.previous.rate, `${c.previous.wins} V · ${c.previous.losses} P (${c.previous.total})`)}</div>` +
        `<p class="match-stat-note">${delta === null ? 'Variazione non calcolabile: manca almeno un periodo con partite.' : `Variazione percentuale vittorie: ${delta > 0 ? '+' : ''}${fmt(delta,1)} punti percentuali.`}</p>` +
        (c.unknownCurrent + c.unknownPrevious ? `<p class="match-stat-note">Attenzione: ${c.unknownCurrent} gare attuali e ${c.unknownPrevious} precedenti con incontri ma senza data valida escluse dal confronto.</p>` : ''));
    }
    const losses = new Map();
    list.forEach(p => matchesOf(p).filter(m => result(m) === 'P').forEach(m => {
      const key = phaseLabel(m);
      losses.set(key, (losses.get(key) || 0) + 1);
    }));
    const lossRows = [...losses].sort((a,b) => phaseScore(a[0])-phaseScore(b[0]) || a[0].localeCompare(b[0],'it'))
      .map(([name,n]) => `<div class="match-stat-loss"><span>${h(name)}</span><strong>${n}</strong></div>`).join('');
    html += section('Eliminazioni per turno', lossRows || '<p class="match-stat-empty">Nessuna sconfitta registrata.</p>');
    const placements = list.map(p => ({ p, place: placement(p) })).filter(x => x.place);
    placements.sort((a,b) => b.place.score-a.place.score || dateOf(a.p).localeCompare(dateOf(b.p)));
    const bestPlace = placements[0];
    const rankings = list.filter(p => matchesOf(p).length && p.ranking !== null && p.ranking !== '' && Number.isFinite(Number(p.ranking)))
      .sort((a,b) => Number(b.ranking)-Number(a.ranking));
    const bestRank = rankings[0];
    html += section('Migliori risultati della stagione', `<div class="match-stat-best-grid">` +
      `<div class="match-stat-best"><span>Posizione più avanzata</span><strong>${bestPlace ? h(bestPlace.place.label) : 'Nessun risultato'}</strong><small>${bestPlace ? h(title(bestPlace.p)) : ''}</small></div>` +
      `<div class="match-stat-best"><span>Miglior ranking in una gara</span><strong>${bestRank ? (Number(bestRank.ranking)>0?'+':'')+fmt(Number(bestRank.ranking), 0) : 'Non disponibile'}</strong><small>${bestRank ? h(title(bestRank)) : ''}</small></div></div>`);
    $('matchStatsBody').innerHTML = html;
  }
  function open() { render(); $('matchStatsDialog').showModal(); }
  function init() {
    const cardElement = $('matchesSummaryCard');
    if (!cardElement || !$('matchStatsDialog')) return;
    cardElement.addEventListener('click', open);
    $('matchStatsClose').addEventListener('click', () => $('matchStatsDialog').close());
    $('matchStatsDialog').addEventListener('click', e => { if (e.target === $('matchStatsDialog')) $('matchStatsDialog').close(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
