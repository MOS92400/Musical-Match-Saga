import fs from 'fs';
import path from 'path';
import { ZEN_MILESTONE_DURATION_MS } from '../src/constants.js';

const gameCss = fs.readFileSync(path.resolve(__dirname, '../styles/game.css'), 'utf8').replace(/\r\n/g, '\n');

describe('Zen milestone styles (#628)', () => {
  const rule = gameCss.match(/\n\.zen-milestone \{([^}]*)\}/)[1];

  test('the message lets taps through', () => {
    expect(rule).toMatch(/pointer-events:\s*none/);
  });

  test('the fade lasts as long as the message is shown', () => {
    expect(rule).toContain(`animation: zenMilestone ${ZEN_MILESTONE_DURATION_MS / 1000}s`);
  });

  test('the message does not fade with reduced motion', () => {
    expect(gameCss).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.zen-milestone \{\s*animation: none;/);
  });
});
