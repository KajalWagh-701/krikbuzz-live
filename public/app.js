const $ = id => document.getElementById(id);
const base = '/api/matches/demo';
let token = localStorage.getItem('token');
let since = 0;
let open = null;
let balls = [];
let ws;
let countdown = 0;

const toast = message => {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('visible');
  setTimeout(() => el.classList.remove('visible'), 2600);
};

async function api(url, body = null) {
  const options = body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  } : { headers: token ? { Authorization: `Bearer ${token}` } : {} };
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function initials(name) {
  return name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
}

function decodeUser() {
  if (!token) return null;
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); }
  catch { return null; }
}

function formatPlayerList(list) {
  const best = Math.max(...list.map(item => item[1]), 0);
  return list.filter(item => item[1] === best).map(item => item[0]).join(', ');
}

function renderAnalytics(current) {
  const currentInnings = balls.filter(ball => ball.innings === current.innings);
  if (!currentInnings.length) return;
  $('runRate').textContent = current.runRate;
  $('overNumber').textContent = `Over ${current.over}`;

  const runsByPlayer = {};
  const wicketsByPlayer = {};
  currentInnings.forEach(ball => {
    runsByPlayer[ball.batter] = (runsByPlayer[ball.batter] || 0) + ball.runs;
    wicketsByPlayer[ball.bowler] = (wicketsByPlayer[ball.bowler] || 0) + (ball.wicket ? 1 : 0);
  });
  const runLeaders = Object.entries(runsByPlayer).sort((a, b) => b[1] - a[1]);
  const wicketLeaders = Object.entries(wicketsByPlayer).sort((a, b) => b[1] - a[1]);

  $('topBatter').textContent = formatPlayerList(runLeaders);
  $('topRuns').textContent = `${runLeaders[0]?.[1] || 0} runs`;
  $('topBowler').textContent = wicketLeaders[0]?.[1] ? formatPlayerList(wicketLeaders) : 'No wickets';
  $('topWickets').textContent = `${wicketLeaders[0]?.[1] || 0} wickets`;

  const recent = currentInnings.slice(-30);
  const chart = $('runChart');
  chart.replaceChildren(...recent.map((ball, index) => {
    const bar = document.createElement('div');
    bar.className = 'chart-bar';
    bar.style.height = `${Math.max(8, ball.score / Math.max(...recent.map(b => b.score), 1) * 100)}%`;
    bar.title = `Ball ${index + 1}: ${ball.total} run${ball.total === 1 ? '' : 's'}`;
    return bar;
  }));

  const overBalls = currentInnings.filter(ball => ball.over === current.over);
  const strip = $('overStrip');
  strip.replaceChildren(...overBalls.slice(-6).map(ball => {
    const chip = document.createElement('div');
    chip.className = `ball-chip${ball.wicket ? ' wicket' : ball.boundary ? ' boundary' : ''}`;
    chip.textContent = ball.wicket ? 'W' : ball.extra || ball.total;
    return chip;
  }));
}

function nextOpen(last) {
  if (!last) return { innings: 1, over: 1 };
  if (last.inningsEnd || last.over === 20) return { innings: last.innings + 1, over: 1 };
  return { innings: last.innings, over: last.over + 1 };
}

function renderTeams(ball) {
  const nagpurBatting = ball.battingTeam === 'Nagpur Tigers';
  $('teamAState').textContent = nagpurBatting ? 'Batting' : 'Bowling';
  $('teamBState').textContent = nagpurBatting ? 'Bowling' : 'Batting';
}

function renderBall(ball) {
  if (ball.seq <= since) return;
  since = ball.seq;
  balls.push(ball);
  if (balls.length > 3000) balls.shift();

  renderTeams(ball);
  $('matchScore').textContent = `${ball.score}/${ball.wickets}`;
  $('matchMeta').textContent = `Overs ${ball.overs} • RR ${ball.runRate}${ball.target ? ` • Target ${ball.target}` : ''}`;
  open = nextOpen(ball);
  $('openOver').textContent = `Innings ${open.innings} • Over ${open.over}`;

  const item = document.createElement('div');
  item.id = `b${ball.seq}`;
  item.className = 'feed-item';
  item.innerHTML = `<div class="ball-no">${ball.over}.${ball.ball}</div><div class="feed-copy"><strong>${ball.batter}</strong> vs ${ball.bowler}<br>${ball.commentary || 'Ball in play'}</div><div class="feed-score">${ball.wicket ? 'W' : `${ball.total} run${ball.total === 1 ? '' : 's'}`}</div>`;
  const feed = $('feed');
  feed.querySelector('.feed-empty')?.remove();
  feed.prepend(item);
  while (feed.children.length > 60) feed.lastElementChild.remove();
  countdown = 0;
  renderAnalytics(ball);
}

async function loadScorecard() {
  try {
    const { scorecard } = await api(`${base}/scorecard`);
    $('scorecardView').replaceChildren(...scorecard.map(innings => {
      const section = document.createElement('div');
      section.className = 'scorecard-inning';
      const battingRows = innings.batting.map(player => `<tr><td>${player.name}</td><td>${player.runs}</td><td>${player.balls}</td><td>${player.fours}</td><td>${player.sixes}</td><td>${player.out ? 'Out' : 'Not out'}</td></tr>`).join('');
      const bowlingRows = innings.bowling.map(player => {
        const overs = `${Math.floor(player.balls / 6)}.${player.balls % 6}`;
        return `<tr><td>${player.name}</td><td>${overs}</td><td>${player.runs}</td><td>${player.wickets}</td></tr>`;
      }).join('');
      section.innerHTML = `<div class="scorecard-title"><strong>${innings.team}</strong><span>${innings.score}/${innings.wickets} (${innings.overs})</span></div>
        <h3>Batting</h3><div class="table-wrap"><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>Status</th></tr></thead><tbody>${battingRows}</tbody></table></div>
        <h3>Bowling</h3><div class="table-wrap"><table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>${bowlingRows}</tbody></table></div>`;
      return section;
    }));
  } catch (error) { toast(error.message); }
}

async function loadBoard() {
  try {
    const { leaderboard } = await api(`${base}/leaderboard`);
    $('leaderboard').replaceChildren(...leaderboard.map((row, index) => {
      const el = document.createElement('div');
      el.className = 'board-row';
      el.innerHTML = `<span class="rank">${index + 1}</span><span>${row.name}</span><span class="points">${row.points}</span>`;
      return el;
    }));
  } catch (error) { toast(error.message); }
}

async function loadChat() {
  const { messages } = await api(`${base}/chat`);
  messages.forEach(addChat);
}

function addChat(message) {
  const el = document.createElement('div');
  el.className = 'chat-item';
  el.innerHTML = `<div class="avatar">${initials(message.name)}</div><div><div class="chat-meta">${message.name}</div><div class="chat-text"></div></div>`;
  el.querySelector('.chat-text').textContent = message.text;
  $('chatList').append(el);
  $('chatList').scrollTop = 1e9;
}

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?matchId=demo&since=${since}`);
  ws.onopen = () => $('connection').textContent = 'LIVE';
  ws.onclose = () => {
    $('connection').textContent = 'RECONNECTING';
    setTimeout(connect, 1000);
  };
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.type === 'ball') { renderBall(message); if (!$('scorecardView').hidden) loadScorecard(); }
    if (message.type === 'commentary') {
      const item = $(`b${message.seq}`);
      if (item) {
        const copy = item.querySelector('.feed-copy');
        const commentary = copy.lastChild;
        if (commentary) commentary.textContent = message.text;
      }
    }
    if (message.type === 'chat') addChat(message);
    if (message.type === 'leaderboard') loadBoard();
    if (message.type === 'match-control') {
      $('connection').textContent = message.status === 'paused' ? 'PAUSED' : 'LIVE';
    }
  };
}

function setupAuth() {
  const user = decodeUser();
  if (!user) {
    window.location.replace('/login.html');
    return;
  }
  $('signedInAs').textContent = user.name;
  if (user?.role === 'admin') $('adminControls').classList.add('visible');
}

$('logoutButton').addEventListener('click', () => {
  localStorage.removeItem('token');
  window.location.href = '/login.html';
});

$('chatForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  try { await api(`${base}/chat`, data); form.reset(); }
  catch (error) { toast(error.message); }
});

$('askForm').addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  $('askAnswer').textContent = 'Checking the scorebook…';
  try { $('askAnswer').textContent = (await api(`${base}/ask`, data)).answer; }
  catch (error) { $('askAnswer').textContent = error.message; }
});

document.querySelectorAll('.match-nav a').forEach(link => link.addEventListener('click', () => {
  document.querySelectorAll('.match-nav a').forEach(item => item.classList.remove('active'));
  link.classList.add('active');
}));

document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(item => item.classList.remove('active'));
  tab.classList.add('active');
  const scorecard = tab.dataset.view === 'scorecard';
  $('liveView').hidden = scorecard;
  $('scorecardView').hidden = !scorecard;
  if (scorecard) loadScorecard();
}));

document.querySelectorAll('.bucket').forEach(button => button.addEventListener('click', async () => {
  if (!open) return toast('Waiting for the match');
  try {
    await api(`${base}/predictions`, { ...open, bucket: button.dataset.bucket });
    button.classList.add('selected');
    toast(`Prediction saved: ${button.textContent.trim()}`);
    const history = JSON.parse(localStorage.getItem('predictionHistory') || '[]');
    history.unshift({ innings: open.innings, over: open.over, bucket: button.dataset.bucket });
    localStorage.setItem('predictionHistory', JSON.stringify(history.slice(0, 10)));
    renderHistory();
  } catch (error) { toast(error.message); }
}));

function renderHistory(history = JSON.parse(localStorage.getItem('predictionHistory') || '[]')) {
  $('predictionHistory').replaceChildren(...(history.length ? history.map(item => {
    const row = document.createElement('div');
    row.className = 'history-row';
    row.innerHTML = `<span>Innings ${item.innings} • Over ${item.over}</span><strong>${item.bucket}</strong>`;
    return row;
  }) : [Object.assign(document.createElement('div'), { textContent: 'No predictions yet.', className: 'history-row' })]));
}

async function loadServerHistory() {
  if (!token) return;
  try {
    const { predictions } = await api(`${base}/predictions/me`);
    if (predictions.length) renderHistory(predictions);
  } catch (error) { toast(error.message); }
}

$('simulateButton')?.addEventListener('click', async () => {
  try { await api(`${base}/simulate`, {}); toast('Match advanced one ball'); }
  catch (error) { toast(error.message); }
});

$('pauseButton')?.addEventListener('click', async () => {
  try { await api(`${base}/pause`, {}); toast('Automatic match paused'); }
  catch (error) { toast(error.message); }
});

$('resumeButton')?.addEventListener('click', async () => {
  try { await api(`${base}/resume`, {}); toast('Automatic match resumed'); }
  catch (error) { toast(error.message); }
});

setInterval(() => {
  countdown = (countdown + 1) % 3;
  $('countdown').textContent = countdown ? `Next delivery in ${3 - countdown}s` : 'New delivery pending';
}, 1000);

(async () => {
  setupAuth();
  renderHistory();
  await loadServerHistory();
  if (!token) {
    window.location.replace('/login.html');
    return;
  }
  try {
    const [matchResult, chatResult] = await Promise.all([
      api('/api/matches'),
      api(`${base}/chat`)
    ]);
    const match = matchResult.matches[0];
    since = Math.max(0, (match.last?.seq || 0) - 30);
    $('countdown').textContent = match.last ? 'Open for predictions' : 'Waiting for first ball';
    open = match.open;
    $('openOver').textContent = `Innings ${open.innings} • Over ${open.over}`;
    chatResult.messages.forEach(addChat);
    await loadBoard();
  } catch (error) { toast(error.message); }

  try {
    const { balls: replay } = await api(`${base}/balls?since=${Math.max(0, since - 30)}`);
    balls = [];
    since = 0;
    replay.forEach(renderBall);
    const last = replay.at(-1);
    if (last) {
      since = last.seq;
      renderTeams(last);
      $('matchScore').textContent = `${last.score}/${last.wickets}`;
      $('matchMeta').textContent = `Overs ${last.overs} • RR ${last.runRate}${last.target ? ` • Target ${last.target}` : ''}`;
      open = nextOpen(last);
      $('openOver').textContent = `Innings ${open.innings} • Over ${open.over}`;
      renderAnalytics(last);
    }
  } catch (error) { toast(error.message); }

  connect();
})();
