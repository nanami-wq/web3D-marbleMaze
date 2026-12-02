/**
 * 主菜单 / 暂停 / 过关 / 失败 / 通关。只负责 DOM。
 */
export class Overlay {
  constructor() {
    this.screen = document.getElementById('screen');
    this.menu = document.getElementById('menu');
    this.card = document.getElementById('card');
    this.recordLine = document.getElementById('record-line');
    this.view = 'menu';
    this.mode = 'hard';

    this.onStart = () => {};
    this.onNext = () => {};
    this.onRetry = () => {};
    this.onReturn = () => {};
    this.onResume = () => {};
    this.onClearProgress = () => {};
    this.onToggleMode = () => {};

    this.modeButton = document.getElementById('btn-mode');
    this.modeLabel = document.getElementById('mode-label');

    document.getElementById('btn-start').addEventListener('click', () => this.onStart());
    this.modeButton.addEventListener('click', () => this.onToggleMode());
    document.getElementById('btn-help').addEventListener('click', () => this.showHelp());
    document.getElementById('btn-clear').addEventListener('click', () => this.onClearProgress());
  }

  /** @param {'hard'|'assist'} mode */
  setMode(mode) {
    this.mode = mode === 'assist' ? 'assist' : 'hard';
    this.modeLabel.textContent = this.mode === 'hard' ? '操作：硬核' : '操作：辅助';
  }

  /** @param {{unlocked:number,totalStars:number,totalStarCount:number,levelCount:number}} progress */
  showMenu({ unlocked = 1, totalStars = 0, totalStarCount = 0, levelCount = 6 } = {}) {
    this.view = 'menu';
    this.progress = { unlocked, totalStars, totalStarCount, levelCount };

    this.screen.className = 'menu-screen';
    this.menu.classList.remove('hidden');
    this.card.classList.add('hidden');
    this.recordLine.textContent = totalStars > 0 || unlocked > 1
      ? `已解锁 ${Math.min(unlocked, levelCount)} / ${levelCount} 关 · 星星 ${totalStars} / ${totalStarCount}`
      : '还没开始：滚到金色终点就算过关。';
    document.getElementById('btn-start').focus();
  }

  hide() {
    this.view = 'hidden';
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.screen.classList.add('hidden');
  }

  showPause() {
    this.#dialog('已暂停', [
      this.#button('继续游戏', () => this.onResume()),
      this.#button('返回主界面', () => this.onReturn(), 'btn secondary'),
    ], 'pause');
  }

  showHelp() {
    const body = document.createElement('div');
    body.className = 'instructions';
    const lines = [
      '硬核（默认）：方向键 / 拖动会保持倾斜，不会自动回正；按 C 回正。',
      '辅助：松开方向键 / 手指会自动回正，适合先熟悉手感。',
      '主菜单点「操作」可以在硬核 / 辅助之间切换。',
      '把钢珠滚到金色终点；黑色圆洞会掉下去，星星会记进进度。',
      '空格 开始 / 暂停 · Esc 暂停 · C 回正 · M 静音 · R 重开本关',
    ];
    for (const text of lines) {
      const p = document.createElement('p');
      p.textContent = text;
      body.append(p);
    }
    this.#dialog('玩法说明', [
      body,
      this.#button('返回主界面', () => this.showMenu(this.progress), 'btn secondary'),
    ], 'help');
  }

  /** @param {{levelName:string,time:number,stars:number,starTotal:number,isLast:boolean}} result */
  showClear({ levelName, time, stars, starTotal, isLast }) {
    this.#dialog('过 关 !', [
      this.#stats([
        [time.toFixed(1), '用时（秒）'],
        [`★ ${stars} / ${starTotal}`, '星星'],
      ]),
      this.#message(levelName, isLast),
      this.#button(isLast ? '查看总成绩' : '下一关', () => this.onNext()),
      this.#button('重玩本关', () => this.onRetry(), 'btn secondary'),
      this.#button('返回主界面', () => this.onReturn(), 'btn secondary'),
    ], 'clear');
  }

  /** @param {{levelName:string}} result */
  showFailed({ levelName }) {
    this.#dialog('掉进洞里了', [
      this.#message(levelName, false),
      this.#button('重试本关', () => this.onRetry()),
      this.#button('返回主界面', () => this.onReturn(), 'btn secondary'),
    ], 'failed');
  }

  /** @param {{totalStars:number,totalStarCount:number,totalTime:number,levelCount:number}} result */
  showFinished({ totalStars, totalStarCount, totalTime, levelCount = 6 }) {
    this.#dialog('全 部 通 关', [
      this.#stats([
        [`★ ${totalStars} / ${totalStarCount}`, '星星'],
        [totalTime.toFixed(1), '总用时（秒）'],
      ]),
      this.#message(`共 ${levelCount} 张棋盘都走完了。`, false),
      this.#button('再玩一遍', () => this.onStart()),
      this.#button('返回主界面', () => this.onReturn(), 'btn secondary'),
    ], 'finished');
  }

  #stats(entries) {
    const stats = document.createElement('div');
    stats.className = 'stats';
    for (const [value, label] of entries) {
      const box = document.createElement('div');
      const number = document.createElement('b');
      number.textContent = value;
      const caption = document.createElement('span');
      caption.textContent = label;
      box.append(number, caption);
      stats.append(box);
    }
    return stats;
  }

  #message(text, highlight) {
    const p = document.createElement('p');
    p.className = highlight ? 'record' : 'dim';
    p.textContent = text;
    return p;
  }

  /**
   * @param {string} title
   * @param {HTMLElement[]} children
   * @param {string} view
   */
  #dialog(title, children, view) {
    const heading = document.createElement('h2');
    heading.id = 'dialog-title';
    heading.textContent = title;
    this.card.replaceChildren(heading, ...children);
    this.view = view;
    this.menu.classList.add('hidden');
    this.card.classList.remove('hidden');
    this.screen.className = 'menu-screen';
    this.card.querySelector('button')?.focus();
  }

  #button(label, action, className = 'btn') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }
}
