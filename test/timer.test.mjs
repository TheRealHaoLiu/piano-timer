import assert from 'node:assert/strict';
import test from 'node:test';
import { createTimer } from '../docs/timer.mjs';

test('initial silence uses no time and never starts a penalty countdown', () => {
  const timer = createTimer(120, 10, 30);
  timer.start();
  timer.tick(60000, false);
  assert.equal(timer.view(60000).hasPlayed, false);
  assert.equal(timer.view(60000).quietRemaining, 0);
  assert.equal(timer.view(60000).remaining, 120000);
  assert.equal(timer.view(60000).added, 0);
});

test('practice time holds during the grace period and the warning countdown', () => {
  const timer = createTimer(120, 10, 30);
  timer.start();
  for (let at = 1000; at <= 3000; at += 100) timer.tick(at, true);
  assert.equal(timer.view(3000).remaining, 118000);
  assert.equal(timer.view(3000).recentlyPlaying, true);

  timer.tick(4499, false);
  assert.equal(timer.view(4499).recentlyPlaying, true);
  assert.equal(timer.view(4499).remaining, 118000);
  timer.tick(4500, false);
  assert.equal(timer.view(4500).recentlyPlaying, false);

  timer.tick(7999, false);
  assert.equal(timer.view(7999).quietRemaining, 0);
  assert.equal(timer.view(7999).remaining, 118000);

  timer.tick(8000, false);
  assert.equal(timer.view(8000).quietRemaining, 10000);
  timer.tick(17999, false);
  assert.equal(timer.view(17999).quietRemaining, 1);
  assert.equal(timer.view(17999).remaining, 118000);

  timer.tick(18000, false);
  assert.equal(timer.view(18000).remaining, 148000);
  assert.equal(timer.view(18000).added, 30000);
  timer.tick(60000, false);
  assert.equal(timer.view(60000).remaining, 148000);
  assert.equal(timer.view(60000).added, 30000);

  timer.tick(61000, true);
  timer.tick(76000, false);
  assert.equal(timer.view(76000).remaining, 178000);
  assert.equal(timer.view(76000).added, 60000);
});

test('manual pause cancels the warning and resume waits for another note', () => {
  const timer = createTimer(120, 10, 30);
  timer.start();
  timer.tick(1000, true);
  timer.tick(1100, true);
  timer.tick(8100, false);
  assert.equal(timer.view(8100).quietRemaining, 8000);

  timer.pause();
  timer.tick(40000, false);
  assert.equal(timer.view(40000).remaining, 119900);
  assert.equal(timer.view(40000).added, 0);

  timer.start();
  timer.tick(60000, false);
  assert.equal(timer.view(60000).quietRemaining, 0);
  assert.equal(timer.view(60000).remaining, 119900);
  assert.equal(timer.view(60000).added, 0);
});

test('playing again resets the grace period even on the last warning tick', () => {
  const timer = createTimer(120, 2, 30);
  timer.start();
  timer.tick(0, true);
  timer.tick(7000, true);
  assert.equal(timer.view(7000).added, 0);
  timer.tick(11999, false);
  assert.equal(timer.view(11999).quietRemaining, 0);
  timer.tick(12000, false);
  assert.equal(timer.view(12000).quietRemaining, 2000);
});

test('only playing reaches the practice goal', () => {
  const timer = createTimer(1, 10, 30);
  timer.start();
  timer.tick(5000, false);
  assert.equal(timer.view(5000).state, 'running');
  assert.equal(timer.view(5000).remaining, 1000);

  for (let at = 6000; at <= 7000; at += 100) timer.tick(at, true);
  assert.equal(timer.view(7000).state, 'finished');
  assert.equal(timer.view(7000).progress, 1);
  timer.tick(28000, false);
  assert.equal(timer.view(28000).added, 0);
});
