const STORAGE_KEY = 'tennisTrackerV1';
const defaultCourts = [
  { id: 'terra-1', name: 'Terra 1', surface: 'Terra rossa' },
  { id: 'terra-2', name: 'Terra 2', surface: 'Terra rossa' },
  { id: 'terra-3', name: 'Terra 3', surface: 'Terra rossa' },
  { id: 'terra-4', name: 'Terra 4', surface: 'Terra rossa' },
  { id: 'terra-5', name: 'Terra 5', surface: 'Terra rossa' },
  { id: 'terra-6', name: 'Terra 6', surface: 'Terra rossa' },
  { id: 'cemento-1', name: 'Cemento 1', surface: 'Cemento' }
];

const defaultState = {
  me: 'Stefano',
  club: 'Tennis Club Genova',
  courts: defaultCourts,
  players: ['Stefano'],
  matches: []
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(defaultState), ...parsed };
  } catch {
    return structuredClone(defaultState);
  }
}

let state = loadState();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function setToday() {
  const today = new Date();
  document.getElementById('matchDate').value = today.toISOString().slice(0, 10);
}

function initTabs() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });
}

function renderCourtOptions() {
  const sel = document.getElementById('court');
  sel.innerHTML = state.courts.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  sel.addEventListener('change', updateSurface);
  updateSurface();
}

function updateSurface() {
  const court = state.courts.find(c => c.id === document.getElementById('court').value) || state.courts[0];
  document.getElementById('surface').value = court?.surface || '';
}

function playerOptions(includeEmpty = false) {
  const sorted = [...state.players].sort((a, b) => a.localeCompare(b, 'it'));
  const options = sorted.map(p => `<option value="${p}">${p}</option>`).join('');
  return includeEmpty ? `<option value="">-- seleziona --</option>${options}` : options;
}

function renderPlayerFields() {
  const type = document.getElementById('matchType').value;
  const me = state.me;
  const html = type === 'singolo'
    ? `
      <div class="grid two">
        <label>Tu
          <input type="text" value="${me}" readonly />
        </label>
        <label>Avversario
          <select id="opponent1" required>${playerOptions(true)}</select>
        </label>
      </div>
    `
    : `
      <div class="grid two">
        <label>Tu
          <input type="text" value="${me}" readonly />
        </label>
        <label>Tuo compagno
          <select id="partner" required>${playerOptions(true)}</select>
        </label>
      </div>
      <div class="grid two">
        <label>Avversario 1
          <select id="opponent1" required>${playerOptions(true)}</select>
        </label>
        <label>Avversario 2
          <select id="opponent2" required>${playerOptions(true)}</select>
        </label>
      </div>
    `;
  document.getElementById('playerFields').innerHTML = html;
}

function parseScore(score) {
  let myGames = 0;
  let oppGames = 0;
  const sets = score.trim().split(/\s+/).filter(Boolean);
  for (const set of sets) {
    const m = set.match(/^(\d+)[/-](\d+)$/);
    if (m) {
      myGames += Number(m[1]);
      oppGames += Number(m[2]);
    }
  }
  return { myGames, oppGames, diff: myGames - oppGames };
}

function expectedScore(a, b) {
  return 1 / (1 + Math.pow(10, (b - a) / 400));
}

function calculateRatings(matches) {
  const ratings = {};
  const get = (name, mode) => {
    if (!ratings[name]) ratings[name] = { singolo: 1000, doppio: 1000, stats: { singolo: {}, doppio: {} } };
    return ratings[name][mode];
  };
  const set = (name, mode, value) => {
    if (!ratings[name]) ratings[name] = { singolo: 1000, doppio: 1000, stats: { singolo: {}, doppio: {} } };
    ratings[name][mode] = value;
  };

  const ordered = [...matches].sort((a, b) => new Date(`${a.date}T${a.time || '00:00'}`) - new Date(`${b.date}T${b.time || '00:00'}`));

  for (const match of ordered) {
    const mode = match.type;
    const parsed = parseScore(match.score || '');
    const marginFactor = Math.min(1.25, Math.max(0.7, 1 + parsed.diff / 20));
    const intensityFactor = 0.9 + (Number(match.intensity || 2) * 0.1);
    const completionFactor = match.completion === 'completata' ? 1 : (match.completion === 'tempo' ? 0.85 : 0.6);
    const baseK = 24 * marginFactor * intensityFactor * completionFactor;

    if (mode === 'singolo') {
      const me = match.me;
      const opp = match.opponents[0];
      const ra = get(me, mode);
      const rb = get(opp, mode);
      const ea = expectedScore(ra, rb);
      const sa = match.result === 'win' ? 1 : match.result === 'loss' ? 0 : 0.5;
      const delta = baseK * (sa - ea);
      set(me, mode, ra + delta);
      set(opp, mode, rb - delta);
    } else {
      const teamA = [match.me, match.partner];
      const teamB = match.opponents;
      const ra = (get(teamA[0], mode) + get(teamA[1], mode)) / 2;
      const rb = (get(teamB[0], mode) + get(teamB[1], mode)) / 2;
      const ea = expectedScore(ra, rb);
      const sa = match.result === 'win' ? 1 : match.result === 'loss' ? 0 : 0.5;
      const delta = baseK * (sa - ea);
      teamA.forEach(p => set(p, mode, get(p, mode) + delta));
      teamB.forEach(p => set(p, mode, get(p, mode) - delta));
    }
  }

  Object.keys(ratings).forEach(name => {
    ratings[name].singolo = Math.round(ratings[name].singolo);
    ratings[name].doppio = Math.round(ratings[name].doppio);
  });
  return ratings;
}

function computeHeadToHead(playerName) {
  const me = state.me;
  let played = 0, wins = 0, losses = 0;
  state.matches.forEach(m => {
    if (m.type === 'singolo' && m.opponents[0] === playerName) {
      played++;
      if (m.result === 'win') wins++;
      if (m.result === 'loss') losses++;
    }
    if (m.type === 'doppio' && (m.opponents.includes(playerName) || m.partner === playerName)) {
      played++;
      if (m.partner === playerName) {
        if (m.result === 'win') wins++;
        if (m.result === 'loss') losses++;
      }
    }
  });
  return { played, wins, losses };
}

function renderDashboard() {
  const ratings = calculateRatings(state.matches);
  const total = state.matches.length;
  const wins = state.matches.filter(m => m.result === 'win').length;
  const singles = state.matches.filter(m => m.type === 'singolo');
  const doubles = state.matches.filter(m => m.type === 'doppio');
  const singleWins = singles.filter(m => m.result === 'win').length;
  const doubleWins = doubles.filter(m => m.result === 'win').length;
  const myRatingSingle = ratings[state.me]?.singolo ?? 1000;
  const myRatingDouble = ratings[state.me]?.doppio ?? 1000;
  const cards = [
    ['Partite', total],
    ['Vittorie', wins],
    ['Rating singolo', myRatingSingle],
    ['Rating doppio', myRatingDouble],
    ['Singolo', `${singleWins}/${singles.length}`],
    ['Doppio', `${doubleWins}/${doubles.length}`]
  ];

  document.getElementById('dashboardCards').innerHTML = cards.map(([label, value]) => `
    <div class="card"><div class="label">${label}</div><div class="value">${value}</div></div>
  `).join('');

  const recent = [...state.matches].sort((a,b) => new Date(`${b.date}T${b.time || '00:00'}`) - new Date(`${a.date}T${a.time || '00:00'}`)).slice(0,5);
  document.getElementById('recentMatches').innerHTML = recent.length ? recent.map(renderMatchCardHTML).join('') : '<p class="muted">Nessuna partita registrata.</p>';
  bindDeleteButtons();
}

function renderMatchCardHTML(match) {
  const court = state.courts.find(c => c.id === match.court)?.name || match.court;
  const label = match.result === 'win' ? 'Vinta' : match.result === 'loss' ? 'Persa' : 'Pari';
  const players = match.type === 'singolo'
    ? `${match.me} vs ${match.opponents[0]}`
    : `${match.me} / ${match.partner} vs ${match.opponents.join(' / ')}`;
  return `
    <article class="match-card">
      <div class="match-top">
        <strong class="match-title">${match.type === 'singolo' ? 'Singolo' : 'Doppio'} · ${match.date}</strong>
        <span class="badge">${label}</span>
      </div>
      <div class="meta">${court} · ${match.surface} · ${match.duration} min · ${match.context}</div>
      <div class="scoreline">${match.score}</div>
      <div class="participants">${players}</div>
      ${match.notes ? `<div class="muted">${match.notes}</div>` : ''}
      <button class="danger small delete-match" data-id="${match.id}">Elimina</button>
    </article>
  `;
}

function renderMatches() {
  const typeFilter = document.getElementById('filterType').value;
  const playerFilter = document.getElementById('filterPlayer').value;
  let matches = [...state.matches].sort((a,b) => new Date(`${b.date}T${b.time || '00:00'}`) - new Date(`${a.date}T${a.time || '00:00'}`));
  if (typeFilter !== 'all') matches = matches.filter(m => m.type === typeFilter);
  if (playerFilter !== 'all') {
    matches = matches.filter(m => [m.me, m.partner, ...m.opponents].filter(Boolean).includes(playerFilter));
  }
  document.getElementById('matchesList').innerHTML = matches.length ? matches.map(renderMatchCardHTML).join('') : '<p class="muted">Nessuna partita nel filtro selezionato.</p>';
  bindDeleteButtons();
}

function bindDeleteButtons() {
  document.querySelectorAll('.delete-match').forEach(btn => {
    btn.onclick = () => {
      state.matches = state.matches.filter(m => m.id !== btn.dataset.id);
      saveState();
      refreshAll();
    };
  });
}

function renderPlayers() {
  const ratings = calculateRatings(state.matches);
  const players = [...state.players].sort((a,b) => a.localeCompare(b, 'it'));
  document.getElementById('playersList').innerHTML = players.map(name => {
    const h2h = computeHeadToHead(name);
    const canDelete = name !== state.me;
    return `
      <article class="player-card">
        <div class="player-head">
          <strong>${name}</strong>
          ${canDelete ? `<button class="danger small delete-player" data-name="${name}">Elimina</button>` : '<span class="badge">Tu</span>'}
        </div>
        <div class="stat-grid">
          <div class="stat-chip"><div class="muted">Rating singolo</div><strong>${ratings[name]?.singolo ?? 1000}</strong></div>
          <div class="stat-chip"><div class="muted">Rating doppio</div><strong>${ratings[name]?.doppio ?? 1000}</strong></div>
          <div class="stat-chip"><div class="muted">Match con te</div><strong>${h2h.played}</strong></div>
          <div class="stat-chip"><div class="muted">Bilancio</div><strong>${h2h.wins}-${h2h.losses}</strong></div>
        </div>
      </article>
    `;
  }).join('');

  document.querySelectorAll('.delete-player').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.name;
      const used = state.matches.some(m => [m.partner, ...m.opponents].filter(Boolean).includes(name));
      if (used) {
        alert('Non puoi eliminare un giocatore già presente nello storico partite.');
        return;
      }
      state.players = state.players.filter(p => p !== name);
      saveState();
      refreshAll();
    };
  });
}

function refreshPlayerSelects() {
  const filter = document.getElementById('filterPlayer');
  filter.innerHTML = `<option value="all">Tutti</option>${playerOptions()}`;
  renderPlayerFields();
}

function refreshAll() {
  saveState();
  renderDashboard();
  renderMatches();
  renderPlayers();
  refreshPlayerSelects();
}

function validateParticipants(match) {
  const names = [match.me, match.partner, ...match.opponents].filter(Boolean);
  return new Set(names).size === names.length;
}

function initForms() {
  document.getElementById('matchType').addEventListener('change', renderPlayerFields);

  document.getElementById('matchForm').addEventListener('submit', e => {
    e.preventDefault();
    const type = document.getElementById('matchType').value;
    const match = {
      id: uid(),
      date: document.getElementById('matchDate').value,
      time: document.getElementById('matchTime').value,
      club: document.getElementById('club').value.trim(),
      type,
      duration: document.getElementById('duration').value,
      court: document.getElementById('court').value,
      surface: document.getElementById('surface').value,
      context: document.getElementById('context').value,
      completion: document.getElementById('completion').value,
      intensity: document.getElementById('intensity').value,
      result: document.getElementById('result').value,
      me: state.me,
      partner: type === 'doppio' ? document.getElementById('partner').value : null,
      opponents: type === 'doppio'
        ? [document.getElementById('opponent1').value, document.getElementById('opponent2').value]
        : [document.getElementById('opponent1').value],
      score: document.getElementById('score').value.trim(),
      notes: document.getElementById('notes').value.trim()
    };

    if (!validateParticipants(match)) {
      alert('Ogni partecipante deve essere diverso dagli altri.');
      return;
    }
    if ([match.partner, ...match.opponents].filter(v => v === '').length) {
      alert('Seleziona tutti i giocatori.');
      return;
    }

    state.matches.push(match);
    saveState();
    e.target.reset();
    setToday();
    document.getElementById('matchTime').value = '18:00';
    document.getElementById('duration').value = '90';
    document.getElementById('club').value = state.club;
    document.getElementById('context').value = 'amichevole';
    document.getElementById('completion').value = 'tempo';
    document.getElementById('intensity').value = '3';
    document.getElementById('matchType').value = 'singolo';
    renderCourtOptions();
    renderPlayerFields();
    refreshAll();
    document.querySelector('[data-tab="dashboard"]').click();
  });

  document.getElementById('playerForm').addEventListener('submit', e => {
    e.preventDefault();
    const input = document.getElementById('newPlayerName');
    const name = input.value.trim();
    if (!name) return;
    if (state.players.includes(name)) {
      alert('Giocatore già presente.');
      return;
    }
    state.players.push(name);
    input.value = '';
    refreshAll();
  });

  document.getElementById('filterType').addEventListener('change', renderMatches);
  document.getElementById('filterPlayer').addEventListener('change', renderMatches);
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tennis-tracker-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      state = { ...structuredClone(defaultState), ...JSON.parse(reader.result) };
      saveState();
      refreshAll();
      alert('Import completato.');
    } catch {
      alert('File JSON non valido.');
    }
  };
  reader.readAsText(file);
}

function seedDemo() {
  state = {
    ...structuredClone(defaultState),
    players: ['Stefano', 'Luca', 'Marco', 'Paolo', 'Andrea', 'Giorgio', 'Filippo'],
    matches: [
      { id: uid(), date: '2026-03-08', time: '18:00', club: 'Tennis Club Genova', type: 'singolo', duration: '90', court: 'terra-2', surface: 'Terra rossa', context: 'amichevole', completion: 'tempo', intensity: '3', result: 'win', me: 'Stefano', partner: null, opponents: ['Luca'], score: '6/4', notes: 'Partita equilibrata' },
      { id: uid(), date: '2026-03-10', time: '19:00', club: 'Tennis Club Genova', type: 'singolo', duration: '90', court: 'cemento-1', surface: 'Cemento', context: 'amichevole', completion: 'tempo', intensity: '2', result: 'loss', me: 'Stefano', partner: null, opponents: ['Marco'], score: '5/7', notes: '' },
      { id: uid(), date: '2026-03-12', time: '18:30', club: 'Tennis Club Genova', type: 'doppio', duration: '90', court: 'terra-4', surface: 'Terra rossa', context: 'amichevole', completion: 'tempo', intensity: '3', result: 'win', me: 'Stefano', partner: 'Paolo', opponents: ['Andrea', 'Giorgio'], score: '6/3 2/1', notes: 'Buona intesa in doppio' },
      { id: uid(), date: '2026-03-13', time: '17:30', club: 'Tennis Club Genova', type: 'singolo', duration: '60', court: 'terra-1', surface: 'Terra rossa', context: 'amichevole', completion: 'tempo', intensity: '3', result: 'win', me: 'Stefano', partner: null, opponents: ['Filippo'], score: '5/4', notes: 'Tempo scaduto sul 5-4' }
    ]
  };
  saveState();
  refreshAll();
}

function initSettings() {
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
  document.getElementById('importFile').addEventListener('change', e => {
    const [file] = e.target.files;
    if (file) importData(file);
  });
  document.getElementById('seedBtn').addEventListener('click', seedDemo);
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (confirm('Vuoi davvero cancellare tutti i dati?')) {
      state = structuredClone(defaultState);
      saveState();
      refreshAll();
    }
  });
}

function init() {
  setToday();
  initTabs();
  renderCourtOptions();
  renderPlayerFields();
  initForms();
  initSettings();
  refreshAll();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
}

init();
