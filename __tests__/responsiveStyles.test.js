import fs from 'fs';
import path from 'path';

const gameCss = fs.readFileSync(path.resolve(__dirname, '..', 'styles', 'game.css'), 'utf8');
const homeCss = fs.readFileSync(path.resolve(__dirname, '..', 'styles', 'home.css'), 'utf8');
const modalCss = fs.readFileSync(path.resolve(__dirname, '..', 'styles', 'modals.css'), 'utf8');

function ruleFrom(css, selector) {
  const start = css.indexOf(selector + ' {');
  if (start === -1) {throw new Error('Missing rule: ' + selector);}
  return css.slice(start, css.indexOf('}', start) + 1);
}

function blockFrom(css, marker) {
  const start = css.indexOf(marker);
  if (start === -1) {throw new Error('Missing block: ' + marker);}
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === '{') {depth++;}
    if (css[i] === '}') {
      depth--;
      if (depth === 0) {return css.slice(start, i + 1);}
    }
  }
  throw new Error('Unclosed block: ' + marker);
}

describe('responsive style rules that make the game fit different screens', () => {
  test('sideways phones: landscape media query (max-height 500px, min-width 410px) puts stats beside the board', () => {
    const block = blockFrom(
      gameCss,
      '@media (orientation: landscape) and (max-height: 500px) and (min-width: 410px)'
    );

    expect(block).toMatch(/#game-board-container\s*\{[^}]*flex-direction:\s*row/);
    expect(block).toMatch(/#score-moves-wrapper\s*\{/);
  });

  test('narrow zoomed windows: every sideways query needs a width of at least 410px', () => {
    const queries = [gameCss, homeCss, modalCss].flatMap(css =>
      css.match(/@media[^{]*orientation:\s*landscape[^{]*/g) || []
    );

    expect(queries.length).toBeGreaterThan(0);
    for (const query of queries) {
      const minWidth = query.match(/min-width:\s*(\d+)px/);
      expect(minWidth).not.toBeNull();
      expect(Number(minWidth[1])).toBeGreaterThanOrEqual(410);
    }
  });

  test('board size: #gameBoard width and height are the same and use both cqmin and the maximum width', () => {
    const boardRule = ruleFrom(gameCss, '#gameBoard');
    const width = boardRule.match(/width:\s*([^;]+);/);
    const height = boardRule.match(/height:\s*([^;]+);/);

    expect(width).not.toBeNull();
    expect(height).not.toBeNull();
    expect(width[1]).toBe(height[1]);
    expect(width[1]).toMatch(/100cqmin/);
    expect(width[1]).toMatch(/var\(--board-max-width\)/);
  });

  test('smallest board: tiles are never under 24px, and the game screen scrolls instead', () => {
    const px = (css, property) => Number(css.match(new RegExp(property + ':\\s*(\\d+)px'))[1]);
    const root = ruleFrom(gameCss, ':root');
    const phoneRoot = ruleFrom(blockFrom(gameCss, '@media (max-width: 480px)'), ':root');
    const border = px(ruleFrom(gameCss, '#gameBoard'), 'border');
    const aroundTiles = 6 * px(root, '--board-gap') + 2 * px(root, '--board-padding') + 2 * border;
    const smallestTile = css => (px(css, '--board-min-size') - aroundTiles) / 7;

    expect(smallestTile(root)).toBeGreaterThanOrEqual(24);
    expect(smallestTile(phoneRoot)).toBeGreaterThanOrEqual(24);

    expect(ruleFrom(gameCss, '#game-board-wrapper')).toMatch(/min-height:\s*calc\(var\(--board-min-size\)/);
    expect(ruleFrom(gameCss, '.container.game-active')).toMatch(/overflow:\s*hidden auto;/);
  });

  test('dialogs: .modal has overflow-y auto so long dialogs scroll', () => {
    const modalRule = ruleFrom(modalCss, '.modal');
    expect(modalRule).toMatch(/overflow-y:\s*auto/);
  });

  test('dialogs: .modal h2 caps font size and can break long titles', () => {
    const titleRule = ruleFrom(modalCss, '.modal h2');
    expect(titleRule).toMatch(/overflow-wrap:\s*anywhere/);
    expect(titleRule).toMatch(/font-size:\s*min\(1\.5rem,\s*9vw\)/);
  });

  test('dialogs: .modal-content and #keepGoingModal .modal-content cap width in pixels as well as 100%', () => {
    for (const selector of ['.modal-content', '#keepGoingModal .modal-content']) {
      const maxWidth = ruleFrom(modalCss, selector).match(/max-width:\s*([^;]+);/);

      expect(maxWidth).not.toBeNull();
      expect(maxWidth[1]).toMatch(/min\(/);
      expect(maxWidth[1]).toMatch(/\d+px/);
      expect(maxWidth[1]).toMatch(/100%/);
    }
  });

  test('notches: home and game screens use all the safe-area-inset values they use today', () => {
    const gameRule = ruleFrom(gameCss, '.container.game-active');
    expect(gameRule).toMatch(/env\(\s*safe-area-inset-top/);
    expect(gameRule).toMatch(/env\(\s*safe-area-inset-right/);
    expect(gameRule).toMatch(/env\(\s*safe-area-inset-bottom/);
    expect(gameRule).toMatch(/env\(\s*safe-area-inset-left/);

    const homeRule = ruleFrom(homeCss, '.home-active.container');
    expect(homeRule).toMatch(/env\(\s*safe-area-inset-top/);
    expect(homeRule).toMatch(/env\(\s*safe-area-inset-bottom/);
  });

  test('leaderboard: cells do not break inside words and scores stay on one line', () => {
    const tableRule = ruleFrom(modalCss, '.leaderboard-table');
    const cellRule = ruleFrom(modalCss, '.leaderboard-table td');
    const scoreRule = ruleFrom(modalCss, '.leaderboard-table td:nth-child(2)');

    expect(cellRule).not.toMatch(/overflow-wrap:\s*anywhere/);
    expect(scoreRule).toMatch(/white-space:\s*nowrap/);
    expect(tableRule).not.toMatch(/overflow-x:/);
  });

  test('leaderboard: phone layout shrinks text and side padding at 480px and under', () => {
    const block = blockFrom(modalCss, '@media (max-width: 480px)');
    const dialogRule = ruleFrom(block, '#leaderboardModal .modal-content');
    const tableRule = ruleFrom(block, '.leaderboard-table');
    const cellRule = ruleFrom(block, '.leaderboard-table td');

    expect(dialogRule).toMatch(/padding-inline:\s*12px/);
    expect(tableRule).toMatch(/font-size:\s*0\.875rem/);
    expect(cellRule).toMatch(/padding-inline:\s*3px/);
  });

  test('leaderboard: table sits in a sideways-scrolling wrapper for larger text', () => {
    const indexHtml = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
    const wrapper = doc.getElementById('leaderboardTable').parentElement;
    const wrapRule = ruleFrom(modalCss, '.leaderboard-table-wrap');

    expect(wrapper.localName).toBe('div');
    expect(wrapper.classList.contains('leaderboard-table-wrap')).toBe(true);
    expect(wrapRule).toMatch(/overflow-x:\s*auto/);
    expect(wrapRule).toMatch(/max-width:\s*100%/);
  });

  test('top bar: .top-bar-custom wraps and #livesDisplay does not shrink below its text', () => {
    const topBarRule = ruleFrom(gameCss, '.top-bar-custom');
    const livesRule = ruleFrom(gameCss, '#livesDisplay');

    expect(topBarRule).toMatch(/flex-wrap:\s*wrap;/);
    expect(livesRule).toMatch(/flex-shrink:\s*0;/);
    expect(gameCss.match(/^#livesDisplay\s*\{/gm)).toHaveLength(1);
  });

  test('home page on mobile: scrolls as one page without container height clipping', () => {
    const mobileBlock = blockFrom(homeCss, '@media (max-width: 600px)');
    const containerRule = ruleFrom(mobileBlock, '.container');
    const homeContainerRule = ruleFrom(mobileBlock, '.home-active.container');

    expect(containerRule).not.toMatch(/height:\s*100dvh;/);
    expect(containerRule).not.toMatch(/overflow:\s*hidden;/);
    expect(homeContainerRule).toMatch(/max-height:\s*none;/);
    expect(homeContainerRule).toMatch(/overflow:\s*visible;/);
    // #804: the home column must not stretch to fill the phone height, or
    // the spare space collects between Level timer and the footer links.
    expect(homeContainerRule).toMatch(/flex:\s*0 0 auto;/);
    expect(homeContainerRule).not.toMatch(/flex:\s*1 0 auto;/);

    // The spare height is shared above the title and below the footer via
    // auto margins, in a phone block after the margin: 0 auto rule so the
    // auto top margin is not overridden by it.
    const lateMobileBlock = blockFrom(
      homeCss.slice(homeCss.lastIndexOf('@media (max-width: 600px)')),
      '@media (max-width: 600px)'
    );
    expect(ruleFrom(lateMobileBlock, '.home-active.container:not(.game-active)'))
      .toMatch(/margin-top:\s*auto;/);
    expect(lateMobileBlock).toMatch(/\.site-footer\s*\{[^}]*margin-bottom:\s*auto;/);
    expect(homeCss.lastIndexOf('@media (max-width: 600px)'))
      .toBeGreaterThan(homeCss.indexOf('--color-primary-soft'));
  });
});
