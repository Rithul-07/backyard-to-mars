// The leaderboard's rules: what counts as a real submission and which boards it goes on.
// Kept apart from worker.js because the Workers runtime treats every export of the entry module as a handler.

export const MIN_TIME = 300;            // the scripted bot needs ~600 s; nobody gets near 300 s fairly
export const MAX_TIME = 6 * 3600;
export const TOP_N = 10;
const LOOKS = ['accent', 'blue', 'green', 'magenta', 'red', 'yellow'];

export const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',   // the game runs on GitHub Pages and inside itch.io's frame
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
};
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

// A daily id is a calendar date as YYYYMMDD. Players around the world are in different time zones,
// so accept the UTC date and the days either side of it.
export function dailyOk(id, now = Date.now()) {
  if (!Number.isInteger(id)) return false;
  const day = n => { const d = new Date(now + n * 864e5); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
  return [-1, 0, 1].some(n => day(n) === id);
}

export function cleanName(name) {
  if (typeof name !== 'string') return null;
  const s = name.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22);
  return s.length ? s : null;
}

// Check a submission and say which boards it goes on, or why it doesn't.
export function validate(body, now = Date.now()) {
  if (!body || typeof body !== 'object') return { error: 'bad request' };
  const { pid, time, daily, look, allTime } = body;
  if (typeof pid !== 'string' || !/^[a-z0-9]{16,40}$/.test(pid)) return { error: 'bad player id' };
  const name = cleanName(body.name);
  if (!name) return { error: 'bad name' };
  if (typeof time !== 'number' || !Number.isFinite(time) || time < MIN_TIME || time > MAX_TIME) return { error: 'time out of range' };
  const boards = [];
  if (daily !== null && daily !== undefined) {
    if (!dailyOk(daily, now)) return { error: 'that daily is closed' };
    boards.push(`d-${daily}`);
  }
  if (allTime === true) boards.push('all');
  if (!boards.length) return { error: 'no board for this run' };
  return { pid, name, time: Math.round(time * 10) / 10, look: LOOKS.includes(look) ? look : 'accent', boards };
}

export const boardOk = board => board === 'all' || /^d-\d{8}$/.test(board ?? '');
