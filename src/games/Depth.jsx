import { Component, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Pause, Play, X } from 'lucide-react';
import { GameButton, SoundButton } from './GameChrome.jsx';
import { blip, drone, note } from '../lib/sound.js';
import { formatNumber } from '../data/content.js';
import { useLang } from '../lib/lang.js';
import { text as strings } from './text/depth.js';
import './games.css';
import './depth.css';

// Depth: ride a simulated order book. Price levels run left to right, time runs into the
// distance, and each bar is the size resting at that price. Bids are green, asks red,
// and the spread between them is the valley you follow. Fills glow in the valley and add
// to your capital; walls take it away. Six levels of about 25 seconds each, then the close.

const SMALL = typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches;
const LEVELS = SMALL ? 40 : 56;
const ROWS = SMALL ? 56 : 72;
const DX = 0.42;
const DZ = 0.55;
const ORB_Z = -3;
// The first rows sit behind the camera, so a row leaving the book is never seen popping out.
const BEHIND = 7;
const ORB_Y = 0.42;
const HALF = (LEVELS - 1) / 2;

const BID = new THREE.Color('#3f7258');
const ASK = new THREE.Color('#8a4a4a');
const WALL_BID = new THREE.Color('#7cc79c');
const WALL_ASK = new THREE.Color('#d48888');
const MID_BID = BID.clone().lerp(WALL_BID, 0.45);
const MID_ASK = ASK.clone().lerp(WALL_ASK, 0.45);

const START_CAPITAL = 10000;
const LEVEL_SECONDS = 25;
// The first rows of every level after the first print no new walls: a short breather.
const BREATHER = 14;
const IDLE_SPEED = 3;
const FILL_VALUE = 60;
// What a bump costs at level 1: an ordinary bar, a wall, a big wall. A rich account pays a
// share of its capital instead when that is more, so a big lead never makes walls harmless.
const COST = [350, 800, 1500];
const COST_SHARE = [0.03, 0.06, 0.1];
const MAGNET_SECONDS = 8;
const SLOW_SECONDS = 6;
const POWERS = ['shield', 'magnet', 'slow'];
const POWER_COLOR = { shield: '#8ab4ff', magnet: '#f2c46d', slow: '#c39bff' };

// Each level: scroll speed, how hard the mid wanders (vol) and how fast it may drift, how
// often walls appear and how many of them are big, how close to the valley they sit, how
// often a big order lands inside the spread, and the spread itself.
// Drift stays below what the orb can follow: drift × DX × speed / DZ ≈ 2.1 units/s at level 6,
// against an orb top speed near 5.7. Speed stays far below DZ / 0.05, where rows would be skipped.
const STAGES = [
  { speed: 3.0, vol: 0.2, drift: 0.32, wall: 0.04, big: 0.15, near: 4, block: 0, spread: 1.6, swing: 0.6, fill: 0.16 },
  { speed: 3.6, vol: 0.3, drift: 0.38, wall: 0.05, big: 0.25, near: 3.5, block: 0, spread: 1.4, swing: 0.7, fill: 0.16 },
  { speed: 4.2, vol: 0.3, drift: 0.4, wall: 0.07, big: 0.35, near: 3, block: 0.02, spread: 1.9, swing: 0.9, fill: 0.17 },
  { speed: 4.8, vol: 0.34, drift: 0.42, wall: 0.09, big: 0.45, near: 2.5, block: 0.022, spread: 1.05, swing: 0.45, fill: 0.17 },
  { speed: 5.4, vol: 0.38, drift: 0.44, wall: 0.13, big: 0.6, near: 2.2, block: 0.026, spread: 1.5, swing: 1.0, fill: 0.18 },
  { speed: 6.0, vol: 0.42, drift: 0.46, wall: 0.15, big: 0.7, near: 2, block: 0.032, spread: 1.1, swing: 0.8, fill: 0.18 },
].map((s) => ({ ...s, depth: 1 }));
const CALM = STAGES.map((s) => ({ ...s, wall: 0, block: 0, vol: s.vol * 0.6, spread: s.spread + 0.6 }));
// After the last level the book drains and the valley opens up: the session is closing.
const CLOSED = { ...STAGES[0], vol: 0.08, drift: 0.15, wall: 0, block: 0, spread: 3.4, swing: 0.3, fill: 0, depth: 0.35 };
// The row serial at which each level ends, counted from the row under the orb at the start.
const LEVEL_END = STAGES.reduce((ends, s) => {
  ends.push((ends.at(-1) ?? 0) + Math.round((LEVEL_SECONDS * s.speed) / DZ));
  return ends;
}, []);

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The combo multiplier: one step up every six fills in a row, up to ×4.
const multOf = (combo) => Math.min(4, 1 + Math.floor(combo / 6));
const orbRow = (sim) => Math.round((sim.offset - ORB_Z) / DZ) + BEHIND;

/** A toy limit-order-book generator: a drifting mid, depth that grows away from it, and walls. */
function createBook() {
  let mid = HALF;
  let vel = 0;
  let t = 0;
  let spreadBase = STAGES[0].spread;
  let swing = STAGES[0].swing;
  let depth = 1;
  let block = null;
  let blockCool = 30;
  const walls = [];
  return function nextRow(cfg) {
    t += 1;
    // Settings ease in over a few dozen rows, so a new level never leaves a step in the valley.
    spreadBase += (cfg.spread - spreadBase) * 0.05;
    swing += (cfg.swing - swing) * 0.05;
    depth += (cfg.depth - depth) * 0.04;
    vel += (Math.random() - 0.5) * cfg.vol + (HALF - mid) * 0.0016;
    vel = clamp(vel * 0.93, -cfg.drift, cfg.drift);
    if (block && block.lead <= 0) vel *= 0.6;
    mid = clamp(mid + vel, 9, LEVELS - 10);
    let spread = Math.max(1, spreadBase + swing * Math.abs(Math.sin(t * 0.021)) + Math.abs(vel) * 1.4);

    // A big order can land inside the spread. The valley opens for a few rows before it, so
    // there is a lane on at least one side, then the order sits there for a while.
    blockCool -= 1;
    if (!block && blockCool <= 0 && Math.random() < cfg.block) {
      block = { lead: 4, off: rand(-0.6, 0.6), wide: Math.random() < 0.35, life: Math.round(rand(5, 9)) };
    }
    let slab = -1;
    let side = 1;
    let wide = false;
    if (block) {
      const open = block.wide ? 3.3 : 2.8;
      if (block.lead > 0) {
        spread = Math.max(spread, open * (1 - block.lead / 5));
        block.lead -= 1;
      } else {
        spread = Math.max(spread, open);
        slab = Math.round(mid + block.off);
        side = block.off < 0 ? -1 : 1;
        wide = block.wide;
        block.life -= 1;
        if (block.life <= 0) {
          block = null;
          blockCool = 22;
        }
      }
    }

    if (Math.random() < cfg.wall && walls.length < 7) {
      const big = Math.random() < cfg.big;
      walls.push({
        off: (Math.random() < 0.5 ? -1 : 1) * rand(cfg.near, 12),
        size: big ? rand(2.8, 4.4) : rand(1.1, 2),
        big,
        life: Math.round(rand(10, 34)),
      });
    }

    const heights = new Float32Array(LEVELS);
    // 0 an ordinary bar, 1 a wall, 2 a big wall.
    const wall = new Uint8Array(LEVELS);
    for (let i = 0; i < LEVELS; i++) {
      const ad = Math.abs(i - mid);
      if (ad < spread) continue; // the spread: nothing resting here
      const base = 0.18 + 2.1 * (1 - Math.exp(-(ad - spread) / 7));
      heights[i] = base * (0.5 + Math.random() ** 2 * 0.95) * depth;
    }
    for (const w of walls) {
      const at = Math.round(mid + w.off);
      const tier = w.big ? 2 : 1;
      for (const [d, k] of [
        [0, 1],
        [-1, 0.55],
        [1, 0.55],
      ]) {
        const i = at + d;
        if (i < 0 || i >= LEVELS || Math.abs(i - mid) < spread) continue;
        heights[i] += w.size * k * depth;
        wall[i] = Math.max(wall[i], d === 0 ? tier : tier - 1);
      }
      w.life -= 1;
    }
    for (let i = walls.length - 1; i >= 0; i--) if (walls[i].life <= 0) walls.splice(i, 1);

    if (slab >= 0) {
      for (const i of wide ? [slab, slab + side] : [slab]) {
        if (i < 0 || i >= LEVELS) continue;
        heights[i] = 1.7 + Math.random() * 0.2;
        wall[i] = 2;
      }
    }

    let fill = null;
    if (Math.random() < cfg.fill) {
      // Beside a big order the fill waits in the open lane, so going around it pays.
      const at = slab >= 0 ? slab - side * 2 : Math.round(mid);
      fill = { x: at, taken: false };
    }
    return { heights, wall, mid, fill, power: null, slab: slab >= 0, stage: 0, serial: 0 };
  };
}

function pickPower(sim) {
  const options = POWERS.filter((p) => p !== sim.lastPower);
  sim.lastPower = options[Math.floor(Math.random() * options.length)];
  return sim.lastPower;
}

/** Prints the next row, tagged with the level it belongs to. Levels are counted in rows, not
 *  seconds, so a level's book, its speed and its banner all arrive at the orb together. */
function printRow(sim) {
  const serial = sim.serial++;
  let stage = 0;
  let into = 0;
  if (sim.state === 'play') {
    const rel = serial - sim.startSerial;
    stage = LEVEL_END.findIndex((end) => rel < end);
    if (stage < 0) stage = STAGES.length;
    into = rel - (stage > 0 ? LEVEL_END[stage - 1] : 0);
  }
  let cfg = STAGES[0];
  if (sim.won || stage >= STAGES.length) cfg = CLOSED;
  else if (stage > 0 && into < BREATHER) cfg = CALM[stage];
  else cfg = STAGES[stage];

  const row = sim.nextRow(cfg);
  row.serial = serial;
  row.stage = stage;
  sim.sincePower += 1;
  if (
    sim.state === 'play' &&
    stage < STAGES.length &&
    into >= BREATHER &&
    sim.sincePower > 50 &&
    !row.slab &&
    Math.random() < 0.03
  ) {
    row.power = { kind: pickPower(sim), x: row.mid, taken: false };
    row.fill = null;
    sim.sincePower = 0;
  }
  return row;
}

function createSim() {
  const nextRow = createBook();
  // Warm the book up so the first frame already has history in it.
  for (let i = 0; i < 40; i++) nextRow(STAGES[0]);
  const sim = {
    nextRow,
    rows: [],
    serial: 0,
    offset: 0,
    speed: IDLE_SPEED,
    base: IDLE_SPEED,
    slowMix: 1,
    time: 0,
    orbX: 0,
    orbV: 0,
    bumpCool: 0,
    shake: 0,
    dirty: true,
    // intro (start screen) → play → done (game over or the close)
    state: 'intro',
    run: 0,
    won: false,
    startSerial: 0,
    level: 0,
    capital: START_CAPITAL,
    peak: START_CAPITAL,
    fills: 0,
    combo: 0,
    maxCombo: 0,
    shield: false,
    magnet: 0,
    slow: 0,
    magnetId: 0,
    slowId: 0,
    grace: 0,
    sincePower: 0,
    lastPower: null,
  };
  for (let i = 0; i < ROWS; i++) sim.rows.push(printRow(sim));
  // A handle for poking at the game from the console while developing.
  if (import.meta.env.DEV) window.__depth = sim;
  return sim;
}

function startRun(sim, run) {
  const k = orbRow(sim);
  Object.assign(sim, {
    state: 'play',
    run,
    won: false,
    startSerial: sim.rows[k].serial,
    level: 0,
    capital: START_CAPITAL,
    peak: START_CAPITAL,
    fills: 0,
    combo: 0,
    maxCombo: 0,
    shield: false,
    magnet: 0,
    slow: 0,
    bumpCool: 0,
    grace: 1.5,
    sincePower: 0,
    orbX: (sim.rows[k].mid - HALF) * DX,
    orbV: 0,
  });
  // The first power-up waits a few seconds ahead, so it is met early.
  const first = sim.rows[k + 24];
  if (first && !first.slab) {
    first.power = { kind: pickPower(sim), x: first.mid, taken: false };
    first.fill = null;
  }
}

const hudOf = (sim) => ({
  capital: sim.capital,
  peak: sim.peak,
  fills: sim.fills,
  combo: sim.combo,
  mult: multOf(sim.combo),
  maxCombo: sim.maxCombo,
  level: Math.min(sim.level + 1, STAGES.length),
  shield: sim.shield,
  magnet: Math.ceil(sim.magnet),
  slow: Math.ceil(sim.slow),
  magnetId: sim.magnetId,
  slowId: sim.slowId,
});

const FRESH_HUD = {
  capital: START_CAPITAL,
  peak: START_CAPITAL,
  fills: 0,
  combo: 0,
  mult: 1,
  maxCombo: 0,
  level: 1,
  shield: false,
  magnet: 0,
  slow: 0,
  magnetId: 0,
  slowId: 0,
};

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,248,232,1)');
  grad.addColorStop(0.18, 'rgba(255,240,214,0.55)');
  grad.addColorStop(1, 'rgba(255,240,214,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const Scene = memo(function Scene({ phase, run, paused, input, onEvent }) {
  const bars = useRef();
  const fills = useRef();
  const shieldMesh = useRef();
  const magnetMesh = useRef();
  const slowMesh = useRef();
  const group = useRef();
  const orb = useRef();
  const bubble = useRef();
  const ring = useRef();
  const light = useRef();
  const dust = useRef();
  const priceLine = useRef();

  // Mutable simulation state lives in a ref: it changes every frame and never drives a render.
  const simRef = useRef(null);

  const glow = useMemo(() => glowTexture(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  const dustGeo = useMemo(() => {
    const n = SMALL ? 260 : 520;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = rand(-14, 14);
      pos[i * 3 + 1] = rand(0.1, 6);
      pos[i * 3 + 2] = rand(-40, 8);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * 3), 3));
    return g;
  }, []);

  useEffect(
    () => () => {
      glow.dispose();
      dustGeo.dispose();
      lineGeo.dispose();
    },
    [glow, dustGeo, lineGeo],
  );

  function rebuild(sim) {
    const mesh = bars.current;
    const line = priceLine.current.geometry.attributes.position;
    let n = 0;
    for (let k = 0; k < ROWS; k++) {
      const row = sim.rows[k];
      const z = (BEHIND - k) * DZ;
      for (let i = 0; i < LEVELS; i++) {
        const h = row.heights[i];
        dummy.position.set((i - HALF) * DX, h / 2, z);
        dummy.scale.set(h > 0 ? 1 : 0, Math.max(h, 0.0001), h > 0 ? 1 : 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        const bid = i < row.mid;
        const tier = row.wall[i];
        if (tier === 2) color.copy(bid ? WALL_BID : WALL_ASK);
        else if (tier === 1) color.copy(bid ? MID_BID : MID_ASK);
        else color.copy(bid ? BID : ASK).multiplyScalar(0.45 + Math.min(h, 2.5) * 0.16);
        mesh.setColorAt(n, color);
        n++;
      }
      line.setXYZ(k, (row.mid - HALF) * DX, 0.02, z);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    line.needsUpdate = true;
    sim.dirty = false;
  }

  useFrame((state, rawDt) => {
    if (!bars.current) return;
    let sim = simRef.current;
    if (!sim) sim = simRef.current = createSim();
    // A new run: the first one keeps the idle book, a restart prints a fresh one.
    if (phase === 'play' && sim.run !== run) {
      if (sim.state !== 'intro') sim = simRef.current = createSim();
      startRun(sim, run);
    }
    const emit = (type, extra) => onEvent(type, { hud: hudOf(sim), ...extra });
    const finish = (won) => {
      sim.state = 'done';
      sim.won = won;
      sim.shield = false;
      sim.magnet = 0;
      sim.slow = 0;
      emit('end', { won });
    };

    const playing = sim.state === 'play';
    const dt = paused ? 0 : Math.min(rawDt, 0.05);
    const clock = state.clock.elapsedTime;
    sim.time += dt;

    // Power-up timers run on game time, so pausing stops them. The HUD hears about whole seconds only.
    if (playing) {
      for (const kind of ['magnet', 'slow']) {
        if (sim[kind] <= 0) continue;
        const before = Math.ceil(sim[kind]);
        sim[kind] = Math.max(0, sim[kind] - dt);
        const after = Math.ceil(sim[kind]);
        if (after !== before) emit(after === 0 ? 'expire' : 'tick', { kind });
      }
    }

    // Speed: the level sets it, Slow halves it. Both ease so the ride never lurches.
    const target = playing ? STAGES[Math.min(sim.level, STAGES.length - 1)].speed : IDLE_SPEED;
    sim.base += (target - sim.base) * Math.min(1, dt * 1.2);
    sim.slowMix += ((sim.slow > 0 ? 0.5 : 1) - sim.slowMix) * Math.min(1, dt * 5);
    sim.speed = sim.base * sim.slowMix;

    // Scroll time toward the viewer; every row's worth of travel, a new row is printed far away.
    sim.offset += sim.speed * dt;
    while (sim.offset >= DZ) {
      sim.offset -= DZ;
      sim.rows.shift();
      sim.rows.push(printRow(sim));
      sim.dirty = true;
    }
    // Redraw before moving the group back, in this same frame; doing it a frame later made
    // the whole book jump by one row every time a new row was printed.
    if (sim.dirty) rebuild(sim);
    group.current.position.z = sim.offset;

    const k = orbRow(sim);

    // Steering: keys push, a finger or mouse pulls toward a target. On the start and end
    // screens the orb follows the valley by itself.
    const limit = HALF * DX - 0.3;
    if (playing) {
      if (input.current.target != null) {
        const aim = clamp(input.current.target * limit, -limit, limit);
        sim.orbV += (aim - sim.orbX) * 28 * dt;
      }
      sim.orbV += input.current.dir * 34 * dt;
    } else {
      const ahead = sim.rows[k + 2] ?? sim.rows[k];
      sim.orbV += ((ahead.mid - HALF) * DX - sim.orbX) * 20 * dt;
    }
    sim.orbV *= Math.pow(0.0025, dt);
    sim.orbX = clamp(sim.orbX + sim.orbV * dt, -limit, limit);

    const bob = Math.sin(clock * 2.2) * 0.04;
    orb.current.position.set(sim.orbX, ORB_Y + bob, ORB_Z);
    light.current.position.set(sim.orbX, ORB_Y + 0.6, ORB_Z + 0.2);

    // What is under the orb right now?
    const lv = sim.orbX / DX + HALF;
    const level = Math.round(lv);
    const here = sim.rows[k];
    sim.bumpCool = Math.max(0, sim.bumpCool - dt);
    sim.grace = Math.max(0, sim.grace - dt);

    if (playing && here && here.stage > sim.level) {
      if (here.stage >= STAGES.length) finish(true);
      else {
        sim.level = here.stage;
        emit('level', { level: sim.level + 1 });
      }
    }

    if (sim.state === 'play') {
      // Magnet: fills a little ahead slide toward the orb.
      if (sim.magnet > 0) {
        for (let kk = k - 1; kk <= k + 10; kk++) {
          const f = sim.rows[kk]?.fill;
          if (!f || f.taken) continue;
          const dx = lv - f.x;
          if (Math.abs(dx) < 7) f.x += dx * Math.min(1, dt * 4.5);
        }
      }
      const reach = sim.magnet > 0 ? 1.6 : 1.25;
      for (let kk = k - 1; kk <= k + 1; kk++) {
        const row = sim.rows[kk];
        if (!row) continue;
        if (row.fill && !row.fill.taken && Math.abs(row.fill.x - lv) <= reach) {
          row.fill.taken = true;
          sim.combo += 1;
          sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
          sim.fills += 1;
          const gain = Math.round((FILL_VALUE * multOf(sim.combo) * (1 + 0.15 * sim.level)) / 5) * 5;
          sim.capital += gain;
          sim.peak = Math.max(sim.peak, sim.capital);
          emit('fill', { gain, combo: sim.combo });
        }
        const p = row.power;
        if (p && !p.taken && Math.abs(p.x - lv) <= 1.4) {
          p.taken = true;
          if (p.kind === 'shield') sim.shield = true;
          else if (p.kind === 'magnet') {
            sim.magnet = MAGNET_SECONDS;
            sim.magnetId += 1;
          } else {
            sim.slow = SLOW_SECONDS;
            sim.slowId += 1;
          }
          emit('power', { kind: p.kind });
        }
      }

      if (
        here &&
        level >= 0 &&
        level < LEVELS &&
        here.heights[level] > ORB_Y + 0.05 &&
        sim.bumpCool === 0 &&
        sim.grace === 0
      ) {
        sim.bumpCool = 0.7;
        // Bounce toward the nearest open level, or back to the valley if none is close.
        let dir = 0;
        for (let d = 1; d <= 3 && !dir; d++) {
          const left = level - d >= 0 && here.heights[level - d] <= ORB_Y;
          const right = level + d < LEVELS && here.heights[level + d] <= ORB_Y;
          if (left && right) dir = here.mid < lv ? -1 : 1;
          else if (left) dir = -1;
          else if (right) dir = 1;
        }
        if (!dir) dir = here.mid < lv ? -1 : 1;
        sim.orbV = dir * 8;
        if (sim.shield) {
          sim.shield = false;
          sim.shake = 0.5;
          emit('shield');
        } else {
          const tier = here.wall[level];
          const cost = Math.round(Math.max(COST[tier] * (1 + 0.25 * sim.level), COST_SHARE[tier] * sim.capital) / 25) * 25;
          sim.capital = Math.max(0, sim.capital - cost);
          sim.combo = 0;
          sim.shake = tier === 2 ? 1.4 : 1;
          emit('bump', { cost, tier });
          if (sim.capital <= 0) finish(false);
        }
      }
    } else {
      // Off duty the orb glides through fills without scoring them.
      for (let kk = k - 1; kk <= k + 1; kk++) {
        const f = sim.rows[kk]?.fill;
        if (f && !f.taken && Math.abs(f.x - lv) <= 1.25) f.taken = true;
      }
    }

    // Fills spin above the valley; power-ups turn slowly above them.
    const powerMesh = { shield: shieldMesh.current, magnet: magnetMesh.current, slow: slowMesh.current };
    const fm = fills.current;
    let m = 0;
    const used = { shield: 0, magnet: 0, slow: 0 };
    for (let kk = 0; kk < ROWS; kk++) {
      const row = sim.rows[kk];
      const z = (BEHIND - kk) * DZ;
      if (row.fill && !row.fill.taken) {
        dummy.position.set((row.fill.x - HALF) * DX, 0.42 + Math.sin(clock * 3 + kk) * 0.05, z);
        dummy.rotation.set(0, clock * 2 + kk, Math.PI / 4);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        fm.setMatrixAt(m++, dummy.matrix);
      }
      const p = row.power;
      if (p && !p.taken && used[p.kind] < 3) {
        const mesh = powerMesh[p.kind];
        dummy.position.set((p.x - HALF) * DX, 0.55 + Math.sin(clock * 2.4 + kk) * 0.07, z);
        dummy.rotation.set(clock * 0.9, clock * 1.6, 0);
        dummy.scale.setScalar(1 + Math.sin(clock * 5) * 0.1);
        dummy.updateMatrix();
        mesh.setMatrixAt(used[p.kind]++, dummy.matrix);
      }
    }
    fm.count = m;
    fm.instanceMatrix.needsUpdate = true;
    for (const kind of POWERS) {
      const mesh = powerMesh[kind];
      mesh.count = used[kind];
      mesh.instanceMatrix.needsUpdate = true;
    }
    dummy.rotation.set(0, 0, 0);

    // The orb wears what it holds: a bubble for the shield, a turning ring for the magnet.
    bubble.current.visible = sim.shield;
    bubble.current.rotation.y = clock * 0.8;
    ring.current.visible = sim.magnet > 0;
    ring.current.rotation.z = clock * 2;
    ring.current.scale.setScalar(1 + Math.sin(clock * 6) * 0.06);

    // Dust drifts with time.
    const pos = dust.current.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let z = pos.getZ(i) + sim.speed * dt * 0.6;
      if (z > 8) z -= 48;
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;

    // Camera follows the orb, with a small shake after a bump.
    sim.shake = Math.max(0, sim.shake - dt * 2.4);
    const cam = state.camera;
    const sx = (Math.random() - 0.5) * 0.12 * sim.shake;
    const sy = (Math.random() - 0.5) * 0.12 * sim.shake;
    cam.position.x += (sim.orbX * 0.55 + sx - cam.position.x) * Math.min(1, dt * 3 + 0.02);
    cam.position.y = 3.3 + sy;
    cam.position.z = ORB_Z + 5.6;
    cam.lookAt(sim.orbX * 0.75, 0, ORB_Z - 5);
  });

  return (
    <>
      <color attach="background" args={['#000']} />
      <fog attach="fog" args={['#000', 5, 26]} />
      <ambientLight intensity={0.06} />
      <hemisphereLight args={['#b8c4ff', '#000000', 0.14]} />
      <directionalLight position={[-3, 9, -6]} intensity={0.12} />
      <pointLight ref={light} color="#fff1dc" intensity={9} distance={6.5} decay={1.7} />

      <group ref={group}>
        <instancedMesh ref={bars} args={[undefined, undefined, LEVELS * ROWS]} frustumCulled={false}>
          <boxGeometry args={[DX * 0.82, 1, DZ * 0.78]} />
          <meshStandardMaterial roughness={0.75} metalness={0.05} />
        </instancedMesh>
        <instancedMesh ref={fills} args={[undefined, undefined, ROWS]} frustumCulled={false}>
          <octahedronGeometry args={[0.09, 0]} />
          <meshBasicMaterial color="#bff2d2" toneMapped={false} />
        </instancedMesh>
        <instancedMesh ref={shieldMesh} args={[undefined, undefined, 3]} frustumCulled={false}>
          <icosahedronGeometry args={[0.15, 0]} />
          <meshBasicMaterial color={POWER_COLOR.shield} toneMapped={false} />
        </instancedMesh>
        <instancedMesh ref={magnetMesh} args={[undefined, undefined, 3]} frustumCulled={false}>
          <torusGeometry args={[0.13, 0.045, 8, 24]} />
          <meshBasicMaterial color={POWER_COLOR.magnet} toneMapped={false} />
        </instancedMesh>
        <instancedMesh ref={slowMesh} args={[undefined, undefined, 3]} frustumCulled={false}>
          <boxGeometry args={[0.19, 0.19, 0.19]} />
          <meshBasicMaterial color={POWER_COLOR.slow} toneMapped={false} />
        </instancedMesh>
        <line ref={priceLine} geometry={lineGeo}>
          <lineBasicMaterial color="#ffffff" transparent opacity={0.35} />
        </line>
      </group>

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.001, -14]}>
        <planeGeometry args={[60, 70]} />
        <meshStandardMaterial color="#050505" roughness={1} />
      </mesh>

      <group ref={orb}>
        <mesh>
          <sphereGeometry args={[0.1, 24, 24]} />
          <meshBasicMaterial color="#fffaf0" toneMapped={false} />
        </mesh>
        <mesh ref={bubble}>
          <icosahedronGeometry args={[0.22, 1]} />
          <meshBasicMaterial color={POWER_COLOR.shield} wireframe transparent opacity={0.6} toneMapped={false} />
        </mesh>
        <mesh ref={ring} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.34, 0.012, 6, 48]} />
          <meshBasicMaterial color={POWER_COLOR.magnet} transparent opacity={0.75} toneMapped={false} />
        </mesh>
        <sprite scale={[1.3, 1.3, 1]}>
          <spriteMaterial map={glow} transparent depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>

      <points ref={dust} geometry={dustGeo}>
        <pointsMaterial color="#8d8a87" size={0.035} transparent opacity={0.55} sizeAttenuation depthWrite={false} />
      </points>
    </>
  );
});

class WebGLBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Inline sounds, built from the shared synth.
const sfx = {
  start() {
    blip(523, { dur: 0.12, type: 'triangle', gain: 0.07 });
    blip(784, { dur: 0.2, type: 'triangle', gain: 0.07, delay: 0.08 });
  },
  fill(combo) {
    blip(note(combo - 1, 523), { dur: 0.16, type: 'sine', gain: 0.1 });
  },
  bump(tier) {
    if (tier === 2) {
      blip(82, { dur: 0.5, type: 'sawtooth', gain: 0.07, slide: -40 });
      blip(55, { dur: 0.45, type: 'square', gain: 0.03 });
    } else blip(110, { dur: 0.3, type: 'sawtooth', gain: 0.05, slide: -50 });
  },
  shield() {
    blip(1046, { dur: 0.25, type: 'triangle', gain: 0.07, slide: -500 });
    blip(1568, { dur: 0.18, type: 'sine', gain: 0.04, delay: 0.04 });
  },
  power() {
    [0, 2, 4].forEach((s, i) => blip(note(s, 659), { dur: 0.14, type: 'triangle', gain: 0.07, delay: i * 0.06 }));
  },
  expire() {
    blip(440, { dur: 0.22, type: 'sine', gain: 0.05, slide: -160 });
  },
  level() {
    [0, 1, 2, 3, 5].forEach((s, i) => blip(note(s, 392), { dur: 0.2, type: 'triangle', gain: 0.08, delay: i * 0.07 }));
  },
  over() {
    blip(220, { dur: 0.7, type: 'sawtooth', gain: 0.06, slide: -140 });
    blip(147, { dur: 0.9, type: 'triangle', gain: 0.06, delay: 0.18, slide: -60 });
  },
  won() {
    [0, 2, 4, 5, 7, 10].forEach((s, i) => blip(note(s, 392), { dur: 0.3, type: 'triangle', gain: 0.08, delay: i * 0.09 }));
  },
};

function readBest() {
  try {
    const v = Number(localStorage.getItem('depth-best'));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

const DPR = [1, 1.5];
const CAMERA = { fov: 50, near: 0.1, far: 60, position: [0, 3.3, ORB_Z + 5.6] };
const GL = { antialias: true, powerPreference: 'high-performance' };

export default function Depth({ onExit }) {
  const { lang, c } = useLang();
  const t = c.depth;
  const g = c.games;
  const x = strings[lang];
  const milestones = c.milestones;
  const num = (n) => formatNumber(n, lang);
  const dollars = (n) => t.money('', num(n));
  const signed = (n) => t.money(n < 0 ? '−' : '+', num(Math.abs(n)));

  const input = useRef({ dir: 0, target: null });
  // The phase as handlers see it right now; the state copy drives rendering.
  const phaseRef = useRef('intro');
  const endAt = useRef(0);
  const ids = useRef(0);
  const [phase, setPhase] = useState('intro'); // intro | play | over | won
  const [run, setRun] = useState(0);
  const [on, setOn] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState(FRESH_HUD);
  const [banner, setBanner] = useState(null);
  const [pop, setPop] = useState(null);
  const [result, setResult] = useState(null);
  const [best, setBest] = useState(readBest);
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [glFailed, setGlFailed] = useState(false);
  const glDead = useRef(false);

  const leave = useCallback(() => {
    setLeaving(true);
    setTimeout(onExit, 450);
  }, [onExit]);

  // Start from the start screen, or restart from an end screen once it has been up a moment.
  const start = useCallback(() => {
    const p = phaseRef.current;
    if (glDead.current || p === 'play' || (p !== 'intro' && performance.now() < endAt.current)) return;
    phaseRef.current = 'play';
    input.current.dir = 0;
    input.current.target = null;
    setPhase('play');
    setRun((r) => r + 1);
    setPaused(false);
    setHud(FRESH_HUD);
    setResult(null);
    setPop(null);
    setBanner({ level: 1, id: ++ids.current });
    sfx.start();
  }, []);

  useEffect(() => {
    const a = setTimeout(() => setOn(true), 500);
    const stop = drone();
    return () => {
      clearTimeout(a);
      stop();
    };
  }, []);

  useEffect(() => {
    // Letters are read by physical key (e.code), so they also work on a Persian keyboard.
    const steerKey = (e) => {
      if (e.key === 'ArrowLeft' || e.code === 'KeyA') return -1;
      if (e.key === 'ArrowRight' || e.code === 'KeyD') return 1;
      return 0;
    };
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key;
      const p = phaseRef.current;
      // A button reached with Tab keeps Space and Enter for itself (Quit, sound, restart).
      if ((k === ' ' || k === 'Enter') && e.target.matches?.('button:focus-visible')) return;
      const dir = steerKey(e);
      if (dir) {
        input.current.dir = dir;
        input.current.target = null;
      } else if (k === 'Escape') leave();
      else if (k === ' ' || k === 'Enter') {
        // Always swallowed, so a focused button is never pressed by accident mid-game.
        if (!e.repeat && p !== 'play') start();
      } else if (e.code === 'KeyR') {
        if (!e.repeat && (p === 'over' || p === 'won')) start();
      } else if (e.code === 'KeyP') {
        if (!e.repeat && p === 'play') setPaused((v) => !v);
      } else return;
      e.preventDefault();
    };
    const onUp = (e) => {
      const dir = steerKey(e);
      if (dir && input.current.dir === dir) input.current.dir = 0;
    };
    const onBlur = () => {
      input.current.dir = 0;
    };
    const onHidden = () => {
      if (document.hidden && phaseRef.current === 'play') setPaused(true);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [leave, start]);

  // The mouse steers by hovering and a finger by dragging; pressing a key hands control back.
  const steer = (e) => {
    input.current.target = (e.clientX / window.innerWidth) * 2 - 1;
  };

  // Everything the scene reports. It calls this only on events, never every frame.
  const onEvent = useCallback((type, s) => {
    setHud(s.hud);
    switch (type) {
      case 'fill':
        setPop({ tone: 'up', amount: s.gain, id: ++ids.current });
        sfx.fill(s.combo);
        break;
      case 'bump':
        setPop({ tone: 'down', amount: -s.cost, id: ++ids.current });
        sfx.bump(s.tier);
        break;
      case 'shield':
        setPop({ tone: 'shield', id: ++ids.current });
        sfx.shield();
        break;
      case 'power':
        sfx.power();
        break;
      case 'expire':
        sfx.expire();
        break;
      case 'level':
        setBanner({ level: s.level, id: ++ids.current });
        sfx.level();
        break;
      case 'end': {
        // The record is the best capital a session ended with; going broke never sets one.
        const prev = readBest();
        const score = s.hud.capital;
        const fresh = score > prev;
        if (fresh) {
          try {
            localStorage.setItem('depth-best', String(score));
          } catch {
            // Private browsing can refuse storage; the record just isn't kept.
          }
        }
        setBest(Math.max(prev, score));
        setResult({ ...s.hud, won: s.won, fresh });
        setBanner(null);
        setPop(null);
        setPaused(false);
        endAt.current = performance.now() + 600;
        phaseRef.current = s.won ? 'won' : 'over';
        setPhase(phaseRef.current);
        if (s.won) sfx.won();
        else sfx.over();
        break;
      }
      default:
    }
  }, []);

  const failed = (
    <p className="game-msg" role="status">
      {g.webgl}
    </p>
  );

  const playing = phase === 'play';
  const ended = phase === 'over' || phase === 'won';
  // Without WebGL there is no game to start: only the fallback message and quit remain.
  const showOverlay = on && !leaving && !glFailed;
  // Each run starts the milestones somewhere new, so replays surface the rest of the CV.
  const milestoneFor = (level) => milestones[((run - 1) * STAGES.length + level - 1) % milestones.length];
  const capSign = hud.capital > START_CAPITAL ? 'up' : hud.capital < START_CAPITAL ? 'down' : undefined;

  return (
    <div className="game" data-game="depth" data-phase={phase} data-paused={paused || undefined}>
      <div
        className="depth-stage"
        data-on={on || undefined}
        data-leaving={leaving || undefined}
        onPointerMove={steer}
        onPointerDown={steer}
      >
        <WebGLBoundary fallback={failed} onFail={() => {
              glDead.current = true;
              setGlFailed(true);
            }}>
          <Canvas dpr={DPR} camera={CAMERA} gl={GL}>
            <Scene phase={phase} run={run} paused={paused} input={input} onEvent={onEvent} />
          </Canvas>
        </WebGLBoundary>
      </div>

      <div className="game-hud" role="group" aria-label={g.depth.name}>
        <div className="game-stats" aria-live="off">
          {playing && (
            <>
              <span className="depth-stat">
                <span className="depth-label">{x.capital}</span>{' '}
                <span className="depth-cap">
                  <bdi className="depth-money game-score" data-sign={capSign}>
                    {dollars(hud.capital)}
                  </bdi>
                  {pop && (
                    <bdi key={pop.id} className="depth-pop" data-tone={pop.tone}>
                      {pop.tone === 'shield' ? x.blocked : signed(pop.amount)}
                    </bdi>
                  )}
                </span>
              </span>
              <span className="depth-stat">
                {x.level} <span className="game-score">{num(hud.level)}</span>
              </span>
              <span className="depth-stat depth-combo" data-hot={hud.mult > 1 || undefined}>
                <span className="depth-label depth-combo-label">{x.combo}</span>{' '}
                <bdi dir="ltr" className="game-score">
                  ×{num(hud.mult)}
                </bdi>
              </span>
              <span className="depth-stat depth-fills">{t.fills(num(hud.fills))}</span>
            </>
          )}
        </div>
        <div className="game-buttons">
          <SoundButton text={g} />
          {playing && (
            <GameButton
              keyLabel="P"
              icon={paused ? Play : Pause}
              label={paused ? g.resumeLabel : g.pauseLabel}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? g.resume : g.pause}
            </GameButton>
          )}
          <GameButton keyLabel="esc" icon={X} label={t.quitLabel} onClick={leave}>
            {g.quit}
          </GameButton>
        </div>
      </div>

      {playing && (hud.shield || hud.magnet > 0 || hud.slow > 0) && (
        <ul className="depth-powers" aria-live="polite">
          {hud.shield && (
            <li data-power="shield">
              <span className="depth-swatch" aria-hidden="true" />
              {x.powers.shield.name}
              <span className="depth-power-left">{x.ready}</span>
            </li>
          )}
          {hud.magnet > 0 && (
            <li key={`m${hud.magnetId}`} data-power="magnet" style={{ '--dur': `${MAGNET_SECONDS}s` }}>
              <span className="depth-swatch" aria-hidden="true" />
              {x.powers.magnet.name}
              <span className="depth-power-left">{x.seconds(num(hud.magnet))}</span>
              <span className="depth-drain" aria-hidden="true" />
            </li>
          )}
          {hud.slow > 0 && (
            <li key={`s${hud.slowId}`} data-power="slow" style={{ '--dur': `${SLOW_SECONDS}s` }}>
              <span className="depth-swatch" aria-hidden="true" />
              {x.powers.slow.name}
              <span className="depth-power-left">{x.seconds(num(hud.slow))}</span>
              <span className="depth-drain" aria-hidden="true" />
            </li>
          )}
        </ul>
      )}

      {playing && paused && (
        <p className="game-msg" role="status">
          {g.paused}
        </p>
      )}

      {/* Level banners carry a CV milestone, so the milestones show between levels, not over the action. */}
      {playing && banner && (
        <div
          key={banner.id}
          className="depth-banner"
          role="status"
          onAnimationEnd={(e) => e.target === e.currentTarget && setBanner(null)}
        >
          <p className="depth-banner-level">
            {x.levelBanner(num(banner.level))} · {x.taglines[banner.level - 1]}
          </p>
          <p className="depth-banner-note">{milestoneFor(banner.level)}</p>
        </div>
      )}

      {showOverlay && phase === 'intro' && (
        <div className="depth-overlay" data-kind="start" onClick={start}>
          <section className="depth-panel" aria-labelledby="depth-title">
            <h2 id="depth-title" className="depth-title">
              {g.depth.name}
            </h2>
            <p className="depth-lede">{x.howTo(dollars(START_CAPITAL))}</p>
            <ul className="depth-legend">
              {POWERS.map((kind) => (
                <li key={kind} data-power={kind}>
                  <span className="depth-swatch" aria-hidden="true" />
                  <span className="depth-legend-name">{x.powers[kind].name}</span>
                  <span className="depth-legend-note">
                    {x.powers[kind].note(num(kind === 'magnet' ? MAGNET_SECONDS : SLOW_SECONDS))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="depth-best">
              {x.best} <bdi className="depth-money">{best ? dollars(best) : x.noBest}</bdi>
            </p>
            <button type="button" className="depth-cta" onClick={start}>
              {!coarse && <kbd className="key">space</kbd>}
              {x.start}
            </button>
            <p className="depth-keys">{coarse ? t.hintTouch : t.hintKeys}</p>
          </section>
        </div>
      )}

      {showOverlay && ended && result && (
        <div className="depth-overlay" data-kind={phase}>
          <section className="depth-panel" role="status" aria-labelledby="depth-end-title">
            <h2 id="depth-end-title" className="depth-title">
              {result.won ? x.won : x.over}
            </h2>
            <p className="depth-lede">{result.won ? x.wonNote : x.overNote}</p>
            <p className="depth-final">
              <span className="depth-final-label">{x.finalCapital}</span>
              <bdi
                className="depth-final-value depth-money"
                data-sign={result.capital >= START_CAPITAL ? 'up' : 'down'}
              >
                {dollars(result.capital)}
              </bdi>
            </p>
            <dl className="depth-stats">
              <div>
                <dt>{t.pnl}</dt>
                <dd>
                  <bdi
                    className="depth-money"
                    data-sign={result.capital > START_CAPITAL ? 'up' : result.capital < START_CAPITAL ? 'down' : undefined}
                  >
                    {signed(result.capital - START_CAPITAL)}
                  </bdi>
                </dd>
              </div>
              <div>
                <dt>{x.peak}</dt>
                <dd>
                  <bdi className="depth-money">{dollars(result.peak)}</bdi>
                </dd>
              </div>
              <div>
                <dt>{x.best}</dt>
                <dd>
                  <bdi className="depth-money">{dollars(best)}</bdi>
                  {result.fresh && <span className="depth-new">{x.newBest}</span>}
                </dd>
              </div>
              <div>
                <dt>{x.fills}</dt>
                <dd>{num(result.fills)}</dd>
              </div>
              <div>
                <dt>{x.maxCombo}</dt>
                <dd>{num(result.maxCombo)}</dd>
              </div>
              <div>
                <dt>{x.levelReached}</dt>
                <dd>{x.levelOf(num(result.level), num(STAGES.length))}</dd>
              </div>
            </dl>
            <div className="depth-actions">
              <button type="button" className="depth-cta" onClick={start}>
                {!coarse && <kbd className="key">space</kbd>}
                {x.restart}
              </button>
              <button type="button" className="depth-ghost" onClick={leave}>
                {!coarse && <kbd className="key">esc</kbd>}
                {x.quit}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
