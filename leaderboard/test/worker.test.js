// Unit tests for the leaderboard's checks. The database side is tested end to end against `wrangler dev`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate, cleanName, dailyOk, boardOk, MIN_TIME } from '../src/rules.js';

const NOW = Date.UTC(2026, 11, 7, 12);           // 7 Dec 2026, noon UTC
const good = { pid: 'abcdefghijklmnop1234', name: 'Backyard Aerospace', time: 612.37, daily: 20261207, look: 'green', allTime: true };

test('a good run goes on the daily and the all-time board, time rounded to a tenth', () => {
  const v = validate(good, NOW);
  assert.deepEqual(v.boards, ['d-20261207', 'all']);
  assert.equal(v.time, 612.4);
  assert.equal(v.look, 'green');
});

test('a free-play run that took offline earnings goes nowhere', () => {
  assert.equal(validate({ ...good, daily: null, allTime: false }, NOW).error, 'no board for this run');
});

test('impossible times are turned away', () => {
  assert.ok(validate({ ...good, time: MIN_TIME - 1 }, NOW).error);
  assert.ok(validate({ ...good, time: Infinity }, NOW).error);
  assert.ok(validate({ ...good, time: '600' }, NOW).error);
  assert.equal(validate({ ...good, time: MIN_TIME }, NOW).error, undefined);
});

test('only yesterday, today and tomorrow (UTC) are open dailies', () => {
  assert.ok(dailyOk(20261206, NOW) && dailyOk(20261207, NOW) && dailyOk(20261208, NOW));
  assert.ok(!dailyOk(20261205, NOW) && !dailyOk(20261209, NOW) && !dailyOk('20261207', NOW));
  assert.equal(dailyOk(20270101, Date.UTC(2026, 11, 31, 23)), true);      // across a year end
});

test('names are tidied: control and direction characters go, spaces squeeze, 22 characters at most', () => {
  assert.equal(cleanName('  Rocket‮  Co\u0000  '), 'Rocket Co');
  assert.equal(cleanName('x'.repeat(40)).length, 22);
  assert.equal(cleanName('   '), null);
  assert.equal(cleanName(42), null);
  assert.equal(validate({ ...good, name: '​' }, NOW).error, 'bad name');
});

test('player ids and looks are checked', () => {
  assert.ok(validate({ ...good, pid: 'short' }, NOW).error);
  assert.ok(validate({ ...good, pid: "x'; DROP TABLE scores;--aaaa" }, NOW).error);
  assert.equal(validate({ ...good, look: '<script>' }, NOW).look, 'accent');
});

test('board names are checked before they reach the database', () => {
  assert.ok(boardOk('all') && boardOk('d-20261207'));
  assert.ok(!boardOk('d-2026') && !boardOk("all' OR 1=1") && !boardOk(null));
});

test('a body without `won` is a win from the first version of the game', () => {
  const v = validate(good, NOW);
  assert.equal(v.won, true);
  assert.equal(v.prog, 6);
});

test('a run in progress goes up with the missions it has flown', () => {
  const v = validate({ ...good, won: false, prog: 2, time: 140 }, NOW);
  assert.equal(v.error, undefined);
  assert.deepEqual([v.won, v.prog, v.time], [false, 2, 140]);
  assert.equal(validate({ ...good, won: false, prog: 0, time: 75 }, NOW).error, undefined);   // a lost run that never launched
});

test('progress must be possible: a whole number of missions, short of Mars, not too fast', () => {
  assert.equal(validate({ ...good, won: false, prog: 6, time: 900 }, NOW).error, 'bad progress');
  assert.equal(validate({ ...good, won: false, prog: 2.5, time: 900 }, NOW).error, 'bad progress');
  assert.equal(validate({ ...good, won: false, prog: -1, time: 900 }, NOW).error, 'bad progress');
  assert.equal(validate({ ...good, won: false, time: 900 }, NOW).error, 'bad progress');
  assert.equal(validate({ ...good, won: false, prog: 4, time: 60 }, NOW).error, 'time out of range');
  assert.equal(validate({ ...good, won: 'yes' }, NOW).error, 'bad result');
});
