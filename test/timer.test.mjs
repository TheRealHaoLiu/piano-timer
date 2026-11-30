import assert from 'node:assert/strict';
import test from 'node:test';
import { createTimer } from '../docs/timer.mjs';

test('quiet time counts down before one penalty per quiet stretch', () => {
  const timer = createTimer(120, 10, 30);
  timer.start(0);
  timer.tick(9999, false);
  assert.equal(timer.view(9999).quietRemaining, 1);
  assert.equal(timer.view(9999).added, 0);

  timer.tick(10000, false);
  assert.equal(timer.view(10000).remaining, 140000);
  assert.equal(timer.view(10000).added, 30000);

  timer.tick(20000, false);
  assert.equal(timer.view(20000).added, 30000);
  timer.tick(21000, true);
  assert.equal(timer.view(21000).quietRemaining, 10000);
  timer.tick(31000, false);
  assert.equal(timer.view(31000).added, 60000);
});

test('paused time neither counts down nor adds a penalty', () => {
  const timer = createTimer(120, 10, 30);
  timer.start(0);
  timer.pause(9500);
  timer.tick(40000, false);
  assert.equal(timer.view(40000).remaining, 110500);
  assert.equal(timer.view(40000).added, 0);

  timer.start(40000);
  assert.equal(timer.view(40000).quietRemaining, 10000);
  timer.tick(49500, false);
  assert.equal(timer.view(49500).added, 0);
  timer.tick(50000, false);
  assert.equal(timer.view(50000).added, 30000);
});

test('a note resets the warning even on the last tick', () => {
  const timer = createTimer(120, 10, 30);
  timer.start(0);
  timer.tick(10000, true);
  assert.equal(timer.view(10000).added, 0);
  assert.equal(timer.view(10000).quietRemaining, 10000);
});

test('a penalty extends the timer if it falls due by the finish', () => {
  const timer = createTimer(10, 10, 30);
  timer.start(0);
  timer.tick(10100, false);
  assert.equal(timer.view(10100).state, 'running');
  assert.equal(timer.view(10100).remaining, 29900);
});

test('a timer that finishes before the penalty deadline stays complete', () => {
  const timer = createTimer(5, 10, 30);
  timer.start(0);
  timer.tick(11000, false);
  assert.equal(timer.view(11000).state, 'finished');
  assert.equal(timer.view(11000).progress, 1);
  assert.equal(timer.view(11000).added, 0);
});
