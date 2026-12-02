/**
 * 入口：只做组装。
 */
import './styles/main.css';

import { createApp } from './core/app.js';
import { Hud } from './ui/hud.js';
import { Overlay } from './ui/overlay.js';
import { Input } from './game/input.js';
import { audio } from './game/audio.js';
import { Game } from './game/game.js';

const app = createApp(document.getElementById('app'));

const hud = new Hud();
const overlay = new Overlay();
const input = new Input(app.renderer.domElement);

const game = new Game({
  scene: app.scene,
  camera: app.camera,
  hud,
  overlay,
  input,
  audio,
});

app.start((dt, time) => game.update(dt, time));

// 调试：__game.ball / __game.board / __game.state
window.__game = game;
