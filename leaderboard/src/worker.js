// The Backyard to Mars leaderboard: a Cloudflare Worker over a D1 (SQLite) database.
//
//   GET  /top?board=all|d-YYYYMMDD[&pid=…]   the ten fastest times on a board, your own rows marked
//   POST /score                        { pid, name, time, daily, look, allTime } → your rank on each board
//
// Times are seconds to Mars, so lower is better. Only finished runs are sent. A browser game can't
// prove a time is honest; this keeps out impossible times, junk and floods, which is what's possible.

import { TOP_N, validate, boardOk, json, HEADERS } from './rules.js';

const COOLDOWN_MS = 20_000;             // one submission per player address every 20 s

async function ipHash(request, salt) {
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(bytes).slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// The top of a board. With the asking player's id, their rows are marked and their own rank comes
// along even when it's outside the top ten. Ids themselves are never sent out.
async function top(db, board, pid) {
  const { results } = await db.prepare('SELECT pid, name, time, look, at FROM scores WHERE board = ? ORDER BY time ASC, at ASC LIMIT ?').bind(board, TOP_N).all();
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE board = ?').bind(board).first();
  const scores = results.map(({ pid: id, ...row }) => ({ ...row, me: !!pid && id === pid }));
  let me = null;
  if (pid) {
    const mine = await db.prepare('SELECT time FROM scores WHERE board = ? AND pid = ?').bind(board, pid).first();
    if (mine) me = { time: mine.time, rank: (await db.prepare('SELECT COUNT(*) + 1 AS r FROM scores WHERE board = ? AND time < ?').bind(board, mine.time).first()).r };
  }
  return { board, total: n, scores, me };
}

async function submit(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); }
  const now = Date.now();
  const v = validate(body, now);
  if (v.error) return json({ error: v.error }, 400);

  const db = env.DB, ip = await ipHash(request, env.SALT ?? 'backyard-to-mars');
  // Check the cooldown and claim it in one statement, so two requests at the same moment can't both pass.
  const claim = await db.prepare('INSERT INTO recent (ip, at) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM recent WHERE ip = ? AND at > ?)')
    .bind(ip, now, ip, now - COOLDOWN_MS).run();
  if (claim.meta.changes === 0) return json({ error: 'too many submissions, try again in a few seconds' }, 429);

  const ranks = {};
  const writes = [db.prepare('DELETE FROM recent WHERE at < ?').bind(now - 3600_000)];
  for (const board of v.boards) {
    // keep each player's best time on each board; a slower run changes nothing but the name
    writes.push(db.prepare(`INSERT INTO scores (board, pid, name, time, look, at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (board, pid) DO UPDATE SET
        name = excluded.name, look = excluded.look,
        at   = CASE WHEN excluded.time < scores.time THEN excluded.at ELSE scores.at END,
        time = MIN(scores.time, excluded.time)`).bind(board, v.pid, v.name, v.time, v.look, now));
  }
  await db.batch(writes);
  for (const board of v.boards) {
    const mine = await db.prepare('SELECT time FROM scores WHERE board = ? AND pid = ?').bind(board, v.pid).first();
    const { r } = await db.prepare('SELECT COUNT(*) + 1 AS r FROM scores WHERE board = ? AND time < ?').bind(board, mine.time).first();
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE board = ?').bind(board).first();
    ranks[board] = { rank: r, total: n, best: mine.time };
  }
  return json({ ok: true, ranks });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
    try {
      if (request.method === 'GET' && url.pathname === '/top') {
        const board = url.searchParams.get('board') ?? 'all';
        if (!boardOk(board)) return json({ error: 'bad board' }, 400);
        const pid = url.searchParams.get('pid');
        return json(await top(env.DB, board, pid && /^[a-z0-9]{16,40}$/.test(pid) ? pid : null));
      }
      if (request.method === 'POST' && url.pathname === '/score') return await submit(request, env);
      if (url.pathname === '/') return json({ ok: true, game: 'Backyard to Mars', endpoints: ['GET /top?board=all|d-YYYYMMDD', 'POST /score'] });
      return json({ error: 'not found' }, 404);
    } catch (error) {
      console.error(error);
      return json({ error: 'server error' }, 500);
    }
  },
};
