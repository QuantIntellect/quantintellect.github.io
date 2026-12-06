import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Navigation2, Pause, Play, X } from 'lucide-react';
import { GameButton, SoundButton } from './GameChrome.jsx';
import { BOUND, height, LANDMARKS, rng, SPAWN, WORLD } from './kavirWorld.js';
import { text as TEXT } from './text/kavir.js';
import { digits } from '../data/content.js';
import { useLang } from '../lib/lang.js';
import { blip, note, wind } from '../lib/sound.js';
import './games.css';
import './kavir.css';

// Kavir: a night walk across a salt desert. Eight landmarks stand for eight chapters of the
// CV; walk up to one and its story appears. Everything is built from primitives, so the
// whole world ships as code, with no models or textures to download.

const SAND = new THREE.Color('#8c7a63');
const SALT = new THREE.Color('#c8c2b5');
const FOG = '#0a1020';
const FIND_RADIUS = 8;
const CARD_RADIUS = 11;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The running game's mutable state, shared by the render loop and the shell. It changes every
// frame and never drives a React render, so it lives outside React, set while Kavir is mounted.
const live = { game: null, compass: null };
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* ───────────────────────── Ground, sky and scatter ───────────────────────── */

function Terrain() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD, WORLD, 200, 200);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = height(x, z);
      pos.setY(i, h);
      // Low ground is salt crust, high ground is sand.
      c.copy(SALT).lerp(SAND, clamp((h - 0.6) / 2.6, 0, 1));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} flatShading />
    </mesh>
  );
}

function Rocks() {
  const ref = useRef();
  const COUNT = 220;
  useLayoutEffect(() => {
    const random = rng(7);
    const m = new THREE.Object3D();
    for (let i = 0; i < COUNT; i++) {
      let x;
      let z;
      do {
        x = (random() - 0.5) * WORLD * 0.85;
        z = (random() - 0.5) * WORLD * 0.85;
      } while (
        Math.hypot(x - SPAWN.x, z - SPAWN.z) < 8 ||
        LANDMARKS.some((l) => Math.hypot(x - l.x, z - l.z) < l.r + 4)
      );
      const s = 0.2 + random() ** 3 * 1.6;
      m.position.set(x, height(x, z) + s * 0.25, z);
      m.rotation.set(random() * 3, random() * 3, random() * 3);
      m.scale.set(s * (0.8 + random() * 0.6), s * (0.5 + random() * 0.4), s);
      m.updateMatrix();
      ref.current.setMatrixAt(i, m.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#4a4038" roughness={1} flatShading />
    </instancedMesh>
  );
}

function Mountains() {
  const peaks = useMemo(() => {
    const random = rng(21);
    return Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * Math.PI * 2 + random() * 0.2;
      const r = 132 + random() * 22;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: 14 + random() * 26, w: 16 + random() * 18, rot: random() * 3 };
    });
  }, []);
  return peaks.map((p, i) => (
    <mesh key={i} position={[p.x, p.h / 2 - 2, p.z]} rotation={[0, p.rot, 0]}>
      <coneGeometry args={[p.w, p.h, 5]} />
      <meshStandardMaterial color="#1a1d2b" roughness={1} flatShading />
    </mesh>
  ));
}

function Sky() {
  return (
    <>
      <color attach="background" args={[FOG]} />
      <fog attach="fog" args={[FOG, 28, 175]} />
      <ambientLight intensity={0.06} />
      <hemisphereLight args={['#4c5c8c', '#1a140e', 0.5]} />
      <directionalLight position={[-60, 80, -50]} intensity={1.15} color="#aebcff" />
      <Stars radius={190} depth={40} count={2600} factor={5} saturation={0} fade speed={0.4} />
      <mesh position={[-90, 70, -140]}>
        <sphereGeometry args={[6, 32, 32]} />
        <meshBasicMaterial color="#f1ecdf" fog={false} />
      </mesh>
    </>
  );
}

function Dust() {
  const ref = useRef();
  const geometry = useMemo(() => {
    const random = rng(3);
    const n = 700;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (random() - 0.5) * 60;
      p[i * 3 + 1] = random() * 6;
      p[i * 3 + 2] = (random() - 0.5) * 60;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, dt) => {
    const pts = ref.current;
    const game = live.game;
    if (!pts || !game) return;
    const { x, z } = game.player;
    const a = pts.geometry.attributes.position;
    const step = game.paused ? 0 : Math.min(dt, 0.05);
    const y0 = height(x, z);
    // Dust lives in world space. Each grain drifts with the wind, and only a grain that ends
    // up more than 30 m from the walker is moved to the far side of the box, out of view in
    // the fog, so nothing visibly jumps.
    for (let i = 0; i < a.count; i++) {
      let px = a.getX(i) + step * (2.2 + (i % 5) * 0.4);
      let pz = a.getZ(i) + step * 0.6;
      if (px - x > 30) px -= 60;
      else if (px - x < -30) px += 60;
      if (pz - z > 30) pz -= 60;
      else if (pz - z < -30) pz += 60;
      a.setX(i, px);
      a.setZ(i, pz);
    }
    a.needsUpdate = true;
    pts.position.y = y0;
  });
  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial color="#d8cfbf" size={0.05} transparent opacity={0.45} depthWrite={false} />
    </points>
  );
}

/* ───────────────────────── Landmarks ───────────────────────── */

const MUD = '#8a7660';
const WOOD = '#3d3029';
const STEEL = '#5e646d';

function Pylon() {
  const wire = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 7.6, 0),
      new THREE.Vector3(5, 5.8, -1),
      new THREE.Vector3(10, 7.6, -2),
    );
    return new THREE.TubeGeometry(curve, 24, 0.03, 4, false);
  }, []);
  useEffect(() => () => wire.dispose(), [wire]);
  const pole = (x, z, tilt) => (
    <group position={[x, 0, z]} rotation={[0, 0, tilt]}>
      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[0.13, 0.18, 8, 6]} />
        <meshStandardMaterial color={WOOD} roughness={1} />
      </mesh>
      <mesh position={[0, 7.4, 0]}>
        <boxGeometry args={[2.2, 0.14, 0.14]} />
        <meshStandardMaterial color={WOOD} roughness={1} />
      </mesh>
      {[-0.9, 0, 0.9].map((d) => (
        <mesh key={d} position={[d, 7.6, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.25, 6]} />
          <meshStandardMaterial color="#9fb0a8" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
  return (
    <group>
      {pole(0, 0, 0)}
      {pole(10, -2, 0.08)}
      {[-0.9, 0, 0.9].map((d) => (
        <mesh key={d} geometry={wire} position={[d, 0, 0]}>
          <meshStandardMaterial color="#20202a" />
        </mesh>
      ))}
    </group>
  );
}

function Car() {
  return (
    <group rotation={[0.05, 0.6, -0.08]} position={[0, -0.15, 0]}>
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[4.2, 0.8, 1.9]} />
        <meshStandardMaterial color="#6e4535" roughness={0.85} metalness={0.2} flatShading />
      </mesh>
      <mesh position={[-0.2, 1.45, 0]}>
        <boxGeometry args={[2.2, 0.7, 1.7]} />
        <meshStandardMaterial color="#5d3a2d" roughness={0.85} metalness={0.2} flatShading />
      </mesh>
      <mesh position={[-0.2, 1.47, 0]}>
        <boxGeometry args={[2.25, 0.45, 1.72]} />
        <meshStandardMaterial color="#14161c" roughness={0.3} metalness={0.4} />
      </mesh>
      {[
        [1.35, 0.95],
        [-1.35, 0.95],
        [1.35, -0.95],
        [-1.35, -0.95],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.38, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.38, 0.38, 0.28, 12]} />
          <meshStandardMaterial color="#16161a" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Caravanserai() {
  const wall = (pos, size) => (
    <mesh position={pos}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={MUD} roughness={1} flatShading />
    </mesh>
  );
  return (
    <group rotation={[0, 0.3, 0]}>
      {wall([0, 1.6, -6], [12, 3.2, 0.9])}
      {wall([-6, 1.3, 0], [0.9, 2.6, 12])}
      {wall([6, 1.0, 1], [0.9, 2.0, 10])}
      {wall([-3.9, 1.6, 6], [4.2, 3.2, 0.9])}
      {wall([3.9, 1.6, 6], [4.2, 3.2, 0.9])}
      {/* Gate arch over the gap in the front wall. */}
      <mesh position={[0, 2.6, 6]}>
        <torusGeometry args={[1.85, 0.42, 6, 16, Math.PI]} />
        <meshStandardMaterial color={MUD} roughness={1} flatShading />
      </mesh>
      {wall([0, 4.3, 6], [4.4, 1.0, 0.9])}
      {[
        [-6, -6],
        [6, -6],
        [-6, 6],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 2, z]}>
          <cylinderGeometry args={[0.9, 1.05, 4, 8]} />
          <meshStandardMaterial color="#7d6a55" roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Monolith() {
  const strips = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    strips.current.forEach((m, i) => {
      if (m) m.emissiveIntensity = 0.5 + 0.9 * Math.max(0, Math.sin(t * 2.4 + i * 1.7));
    });
  });
  return (
    <group rotation={[0, -0.4, 0]}>
      <mesh position={[0, 3.6, 0]}>
        <boxGeometry args={[2.2, 7.2, 0.7]} />
        <meshStandardMaterial color="#111317" roughness={0.35} metalness={0.6} />
      </mesh>
      {[1.4, 2.4, 3.4, 4.4, 5.4, 6.4].map((y, i) => (
        <mesh key={y} position={[0, y, 0.36]}>
          <planeGeometry args={[1.6, 0.05]} />
          <meshStandardMaterial
            ref={(m) => {
              strips.current[i] = m;
            }}
            color="#0d1a24"
            emissive="#9fd0ff"
            emissiveIntensity={1}
          />
        </mesh>
      ))}
      <pointLight position={[0, 3.5, 1.4]} color="#9fd0ff" intensity={4} distance={9} decay={1.8} />
    </group>
  );
}

function Lift() {
  const cabin = useRef();
  useFrame(({ clock }) => {
    if (cabin.current) cabin.current.position.y = 6.5 + Math.sin(clock.elapsedTime * 0.35) * 5;
  });
  const post = (x, z) => (
    <mesh position={[x, 7, z]}>
      <boxGeometry args={[0.14, 14, 0.14]} />
      <meshStandardMaterial color={STEEL} roughness={0.6} metalness={0.5} />
    </mesh>
  );
  return (
    <group rotation={[0, 0.5, 0]}>
      {post(-1.2, -1.2)}
      {post(1.2, -1.2)}
      {post(-1.2, 1.2)}
      {post(1.2, 1.2)}
      {[1, 3, 5, 7, 9, 11, 13].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[2.5, 0.1, 2.5]} />
          <meshStandardMaterial color={STEEL} roughness={0.6} metalness={0.5} wireframe />
        </mesh>
      ))}
      <group ref={cabin}>
        <mesh>
          <boxGeometry args={[1.8, 2.2, 1.8]} />
          <meshStandardMaterial color="#2a2d33" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.91]}>
          <planeGeometry args={[1.2, 1.5]} />
          <meshStandardMaterial color="#3a2a12" emissive="#ffcf8a" emissiveIntensity={1.4} />
        </mesh>
        <pointLight color="#ffcf8a" intensity={3} distance={7} decay={1.8} />
      </group>
    </group>
  );
}

function Crane() {
  const jib = useRef();
  const hook = useRef();
  const lamp = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (jib.current) jib.current.rotation.y = t * 0.06;
    if (hook.current) hook.current.rotation.z = Math.sin(t * 0.9) * 0.06;
    if (lamp.current) lamp.current.visible = Math.sin(t * 3) > 0.2;
  });
  return (
    <group>
      {[-0.5, 0.5].flatMap((x) =>
        [-0.5, 0.5].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 9, z]}>
            <boxGeometry args={[0.12, 18, 0.12]} />
            <meshStandardMaterial color="#b58a2e" roughness={0.7} metalness={0.3} />
          </mesh>
        )),
      )}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[0, 1 + i * 2, 0]} rotation={[0, 0, i % 2 ? 0.7 : -0.7]}>
          <boxGeometry args={[1.4, 0.06, 0.06]} />
          <meshStandardMaterial color="#b58a2e" roughness={0.7} metalness={0.3} />
        </mesh>
      ))}
      <group ref={jib} position={[0, 18.2, 0]}>
        <mesh position={[5, 0, 0]}>
          <boxGeometry args={[14, 0.5, 0.5]} />
          <meshStandardMaterial color="#b58a2e" roughness={0.7} metalness={0.3} />
        </mesh>
        <mesh position={[-3.2, -0.3, 0]}>
          <boxGeometry args={[2, 1.1, 1.1]} />
          <meshStandardMaterial color="#3b3d42" roughness={0.9} />
        </mesh>
        <group ref={hook} position={[9, 0, 0]}>
          <mesh position={[0, -4, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 8, 4]} />
            <meshStandardMaterial color="#202024" />
          </mesh>
          <mesh position={[0, -8.2, 0]}>
            <boxGeometry args={[0.5, 0.6, 0.5]} />
            <meshStandardMaterial color="#c9a23f" roughness={0.6} />
          </mesh>
        </group>
        <mesh ref={lamp} position={[11.8, 0.4, 0]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshBasicMaterial color="#ff5a4a" />
        </mesh>
      </group>
    </group>
  );
}

function IBeam({ position, rotation }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={[0.08, 0.42, 6]} />
        <meshStandardMaterial color={STEEL} roughness={0.5} metalness={0.7} />
      </mesh>
      {[0.21, -0.21].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[0.42, 0.06, 6]} />
          <meshStandardMaterial color={STEEL} roughness={0.5} metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function Beams() {
  return (
    <group rotation={[0, 0.9, 0]}>
      {[0, 1, 2].flatMap((layer) =>
        [-1.2, -0.4, 0.4, 1.2].map((o) => (
          <IBeam
            key={`${layer}${o}`}
            position={layer % 2 ? [0, 0.25 + layer * 0.46, o] : [o, 0.25 + layer * 0.46, 0]}
            rotation={layer % 2 ? [0, Math.PI / 2, 0] : [0, 0, 0]}
          />
        )),
      )}
    </group>
  );
}

const CANDLES = [
  [1.2, 0.6],
  [1.7, -0.5],
  [1.1, 0.8],
  [2.4, 1.1],
  [3.1, -0.4],
  [2.7, 0.9],
  [3.6, 1.0],
];

function Candles() {
  return (
    <group rotation={[0, -0.3, 0]}>
      {CANDLES.map(([top, body], i) => {
        const up = body > 0;
        const h = Math.abs(body) * 1.6;
        const color = up ? '#3f8f63' : '#a85454';
        return (
          <group key={i} position={[(i - 3) * 1.1, 0, 0]}>
            <mesh position={[0, top - h / 2 + 0.6, 0]}>
              <boxGeometry args={[0.6, h, 0.6]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.6} />
            </mesh>
            <mesh position={[0, top / 2 + 0.6, 0]}>
              <boxGeometry args={[0.06, top + 1.2, 0.06]} />
              <meshStandardMaterial color={color} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

const STRUCTURES = {
  pylon: Pylon,
  car: Car,
  caravanserai: Caravanserai,
  monolith: Monolith,
  lift: Lift,
  crane: Crane,
  beams: Beams,
  candles: Candles,
};

/** A faint column of light over a landmark until it is found. */
function Beacon({ id }) {
  const mat = useRef();
  useFrame((_, dt) => {
    if (!mat.current || !live.game) return;
    const target = live.game.found.has(id) ? 0 : 0.075;
    mat.current.opacity += (target - mat.current.opacity) * Math.min(1, dt * 1.5);
  });
  return (
    <mesh position={[0, 20, 0]}>
      <cylinderGeometry args={[0.55, 0.9, 40, 12, 1, true]} />
      <meshBasicMaterial
        ref={mat}
        color="#ffe6c2"
        transparent
        opacity={0.075}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        fog={false}
      />
    </mesh>
  );
}

function Landmarks() {
  return LANDMARKS.map((l) => {
    const Structure = STRUCTURES[l.id];
    return (
      <group key={l.id} position={[l.x, height(l.x, l.z), l.z]}>
        <Structure />
        <Beacon id={l.id} />
      </group>
    );
  });
}

/* ───────────────────────── The walker ───────────────────────── */

const FOOTPRINTS = 90;

function Walker({ onFound, onNear, onAllFound }) {
  const body = useRef();
  const legL = useRef();
  const legR = useRef();
  const armL = useRef();
  const armR = useRef();
  const orb = useRef();
  const prints = useRef();

  useFrame((state, rawDt) => {
    const g = live.game;
    if (!g) return;
    const p = g.player;
    const dt = g.paused ? 0 : Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const input = g.input;

    let moving = 0;
    if (!g.started) {
      g.yaw += dt * 0.07; // a slow look around while the title is up
    } else {
      g.yaw -= input.lookDX * 0.005 + (input.turn + input.joyX) * dt * 1.9;
      g.pitch = clamp(g.pitch + input.lookDY * 0.003, -0.1, 0.65);
      input.lookDX = 0;
      input.lookDY = 0;

      const forward = clamp(input.fwd + input.joyY, -1, 1);
      const speed = input.run ? 10.5 : 5.5;
      const fx = -Math.sin(g.yaw);
      const fz = -Math.cos(g.yaw);
      const k = Math.min(1, dt * 7);
      p.vx += (fx * forward * speed - p.vx) * k;
      p.vz += (fz * forward * speed - p.vz) * k;
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      // Walk around structures, and turn back at the edge of the world.
      for (const l of LANDMARKS) {
        const dx = p.x - l.x;
        const dz = p.z - l.z;
        const d = Math.hypot(dx, dz);
        const min = l.r * 0.7;
        if (d < min && d > 0.001) {
          p.x = l.x + (dx / d) * min;
          p.z = l.z + (dz / d) * min;
        }
      }
      const r = Math.hypot(p.x, p.z);
      if (r > BOUND) {
        p.x *= BOUND / r;
        p.z *= BOUND / r;
      }

      const v = Math.hypot(p.vx, p.vz);
      moving = clamp(v / 5.5, 0, 1.6);
      g.speed = v;
      if (v > 0.4) {
        const want = Math.atan2(p.vx, p.vz);
        p.heading += wrapAngle(want - p.heading) * Math.min(1, dt * 10);
        const before = p.phase;
        p.phase += dt * v * 1.55;
        // A footstep each half stride: a soft thud and a print in the sand.
        if (Math.floor(before / Math.PI) !== Math.floor(p.phase / Math.PI)) {
          blip(70 + Math.random() * 20, { dur: 0.06, type: 'triangle', gain: 0.035 });
          const side = Math.floor(p.phase / Math.PI) % 2 ? 1 : -1;
          const i = g.printIndex++ % FOOTPRINTS;
          g.prints[i] = {
            x: p.x + Math.cos(p.heading) * 0.16 * side,
            z: p.z - Math.sin(p.heading) * 0.16 * side,
            a: p.heading,
            born: t,
          };
        }
      }
    }

    const y = height(p.x, p.z);
    const bob = Math.abs(Math.sin(p.phase)) * 0.06 * moving;
    if (body.current) {
      body.current.position.set(p.x, y + bob, p.z);
      body.current.rotation.y = p.heading;
      const swing = Math.sin(p.phase) * 0.65 * Math.min(1, moving);
      legL.current.rotation.x = swing;
      legR.current.rotation.x = -swing;
      armL.current.rotation.x = -swing * 0.8;
      armR.current.rotation.x = swing * 0.8;
    }

    // The companion light floats at the walker's shoulder.
    if (orb.current) {
      const ox = p.x + Math.cos(p.heading) * 0.7 - Math.sin(p.heading) * 0.2;
      const oz = p.z - Math.sin(p.heading) * 0.7 - Math.cos(p.heading) * 0.2;
      const o = orb.current.position;
      const k = Math.min(1, dt * 4 + 0.02);
      o.x += (ox - o.x) * k;
      o.z += (oz - o.z) * k;
      o.y += (y + 2.35 + Math.sin(t * 2.1) * 0.12 - o.y) * k;
    }

    // Footprints shrink away over twelve seconds.
    const mesh = prints.current;
    if (mesh) {
      const m = g.matrix;
      for (let i = 0; i < FOOTPRINTS; i++) {
        const f = g.prints[i];
        const life = f ? 1 - (t - f.born) / 12 : 0;
        if (life <= 0) {
          m.makeScale(0, 0, 0);
        } else {
          g.dummy.position.set(f.x, height(f.x, f.z) + 0.03, f.z);
          g.dummy.rotation.set(-Math.PI / 2, 0, f.a);
          g.dummy.scale.setScalar(life);
          g.dummy.updateMatrix();
          m.copy(g.dummy.matrix);
        }
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Camera: behind and above, never under a dune. Portrait screens get a wider lens and a
    // longer arm, so the walker doesn't fill a phone.
    const cam = state.camera;
    const portrait = state.size.height > state.size.width;
    const fov = portrait ? 70 : 55;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const dist = portrait ? 9.4 : 7.6;
    const cx = p.x + Math.sin(g.yaw) * dist * Math.cos(g.pitch);
    const cz = p.z + Math.cos(g.yaw) * dist * Math.cos(g.pitch);
    const cy = Math.max(y + 2.2 + Math.sin(g.pitch) * dist, height(cx, cz) + 1.2);
    const ck = g.snap ? 1 : Math.min(1, rawDt * 5);
    g.snap = false;
    cam.position.x += (cx - cam.position.x) * ck;
    cam.position.y += (cy - cam.position.y) * ck;
    cam.position.z += (cz - cam.position.z) * ck;
    cam.lookAt(p.x, y + 1.5, p.z);

    // Landmarks: find, show the nearest story, and point the compass at the next one.
    let nearestId = null;
    let nearestD = Infinity;
    let targetId = null;
    let targetD = Infinity;
    for (const l of LANDMARKS) {
      const d = Math.hypot(l.x - p.x, l.z - p.z);
      if (d < nearestD) {
        nearestD = d;
        nearestId = l.id;
      }
      if (!g.found.has(l.id) && d < targetD) {
        targetD = d;
        targetId = l.id;
      }
      if (g.started && d < FIND_RADIUS && !g.found.has(l.id)) {
        g.found.add(l.id);
        onFound(g.found.size);
        [0, 2, 4, 7].forEach((s, i) => blip(note(s + g.found.size, 330), { dur: 0.5, gain: 0.07, delay: i * 0.11 }));
        if (g.found.size === LANDMARKS.length) onAllFound();
      }
    }
    const near = g.started && nearestD < CARD_RADIUS ? nearestId : null;
    if (near !== g.near) {
      g.near = near;
      onNear(near);
    }
    const arrow = live.compass;
    if (arrow?.icon) {
      if (targetId) {
        const target = LANDMARKS.find((l) => l.id === targetId);
        const fb = Math.atan2(-Math.sin(g.yaw), -Math.cos(g.yaw));
        const tb = Math.atan2(target.x - p.x, target.z - p.z);
        arrow.icon.style.transform = `rotate(${wrapAngle(fb - tb)}rad)`;
        if (t - g.lastDistance > 0.25) {
          g.lastDistance = t;
          arrow.label.textContent = arrow.format(Math.round(targetD));
        }
      } else {
        arrow.root.hidden = true;
      }
    }
  });

  return (
    <>
      <group ref={body}>
        <group ref={legL} position={[-0.16, 0.9, 0]}>
          <mesh position={[0, -0.45, 0]}>
            <boxGeometry args={[0.16, 0.9, 0.18]} />
            <meshStandardMaterial color="#25283a" roughness={0.9} />
          </mesh>
        </group>
        <group ref={legR} position={[0.16, 0.9, 0]}>
          <mesh position={[0, -0.45, 0]}>
            <boxGeometry args={[0.16, 0.9, 0.18]} />
            <meshStandardMaterial color="#25283a" roughness={0.9} />
          </mesh>
        </group>
        <mesh position={[0, 1.38, 0]}>
          <cylinderGeometry args={[0.26, 0.44, 1.05, 10]} />
          <meshStandardMaterial color="#3b3552" roughness={0.85} flatShading />
        </mesh>
        <group ref={armL} position={[-0.36, 1.78, 0]}>
          <mesh position={[0, -0.34, 0]}>
            <boxGeometry args={[0.12, 0.68, 0.14]} />
            <meshStandardMaterial color="#3b3552" roughness={0.85} />
          </mesh>
        </group>
        <group ref={armR} position={[0.36, 1.78, 0]}>
          <mesh position={[0, -0.34, 0]}>
            <boxGeometry args={[0.12, 0.68, 0.14]} />
            <meshStandardMaterial color="#3b3552" roughness={0.85} />
          </mesh>
        </group>
        <mesh position={[0, 1.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.19, 0.075, 8, 16]} />
          <meshStandardMaterial color="#9e3a2c" roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.1, 0.03]}>
          <sphereGeometry args={[0.16, 16, 12]} />
          <meshStandardMaterial color="#d9c8b4" roughness={0.7} />
        </mesh>
        {/* Hood: an open shell around the head, a little behind it so the face shows. */}
        <mesh position={[0, 2.14, -0.04]} rotation={[-0.25, 0, 0]}>
          <sphereGeometry args={[0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color="#3b3552" roughness={0.85} side={THREE.DoubleSide} flatShading />
        </mesh>
      </group>

      <group ref={orb} position={[SPAWN.x, 3, SPAWN.z]}>
        <mesh>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshBasicMaterial color="#fff1d6" />
        </mesh>
        <pointLight color="#ffd9a6" intensity={7} distance={11} decay={1.6} />
      </group>

      <instancedMesh ref={prints} args={[undefined, undefined, FOOTPRINTS]} frustumCulled={false}>
        <circleGeometry args={[0.11, 10]} />
        <meshBasicMaterial color="#5a4c3c" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
    </>
  );
}

class WebGLBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/* ───────────────────────── The game shell ───────────────────────── */

function createGame() {
  return {
    started: false,
    paused: false,
    snap: true,
    yaw: 0,
    pitch: 0.18,
    speed: 0,
    near: null,
    found: new Set(),
    lastDistance: 0,
    prints: [],
    printIndex: 0,
    dummy: new THREE.Object3D(),
    matrix: new THREE.Matrix4(),
    player: { x: SPAWN.x, z: SPAWN.z, vx: 0, vz: 0, heading: Math.PI, phase: 0 },
    input: { fwd: 0, turn: 0, run: false, joyX: 0, joyY: 0, lookDX: 0, lookDY: 0 },
  };
}

// Physical keys (e.code), so W A S D work on any keyboard layout, Persian included.
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};
const keyOf = (e) => (e.key.startsWith('Arrow') ? e.key : e.code);

export default function Kavir({ onExit }) {
  const { lang, c } = useLang();
  const t = TEXT[lang];
  const g = c.games;
  const game = useRef(null);
  if (game.current === null) game.current = createGame();
  const iconRef = useRef(null);
  const labelRef = useRef(null);
  const compassRoot = useRef(null);
  const [started, setStarted] = useState(false);
  const [on, setOn] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [found, setFound] = useState(0);
  const [near, setNear] = useState(null);
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(false);
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches);

  const leave = useCallback(() => {
    setLeaving(true);
    setTimeout(onExit, 450);
  }, [onExit]);

  const start = useCallback(() => {
    if (game.current.started) return;
    game.current.started = true;
    setStarted(true);
    setHint(true);
    blip(220, { dur: 0.6, gain: 0.05, slide: 110 });
  }, []);

  useEffect(() => {
    const a = setTimeout(() => setOn(true), 400);
    return () => clearTimeout(a);
  }, []);

  useEffect(() => {
    if (!hint) return;
    const h = setTimeout(() => setHint(false), 7000);
    return () => clearTimeout(h);
  }, [hint]);

  useEffect(() => {
    if (!done) return;
    const h = setTimeout(() => setDone(false), 8000);
    return () => clearTimeout(h);
  }, [done]);

  // Wind follows how fast you move.
  useEffect(() => {
    if (!started) return;
    const w = wind();
    w.set(0);
    const timer = setInterval(() => {
      const s = game.current.paused ? 0 : clamp(game.current.speed / 10, 0, 1);
      w.set(s);
    }, 400);
    return () => {
      clearInterval(timer);
      w.stop();
    };
  }, [started]);

  useLayoutEffect(() => {
    live.game = game.current;
    return () => {
      live.game = null;
    };
  }, []);

  // The compass is updated straight from the render loop, without React renders.
  useLayoutEffect(() => {
    live.compass = {
      root: compassRoot.current,
      icon: iconRef.current,
      label: labelRef.current,
      format: (m) => digits(t.metres(m), lang),
    };
    return () => {
      live.compass = null;
    };
  }, [t, lang, started]);

  useEffect(() => {
    game.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    const held = new Set();
    const sync = () => {
      const input = game.current.input;
      const has = (list) => list.some((k) => held.has(k));
      input.fwd = (has(KEYS.forward) ? 1 : 0) - (has(KEYS.back) ? 1 : 0);
      input.turn = (has(KEYS.right) ? 1 : 0) - (has(KEYS.left) ? 1 : 0);
      input.run = held.has('ShiftLeft') || held.has('ShiftRight');
    };
    const onDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') return leave();
      if (e.code === 'KeyP') return setPaused((v) => !v);
      if (!game.current.started && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        return start();
      }
      const all = [...KEYS.forward, ...KEYS.back, ...KEYS.left, ...KEYS.right, 'ShiftLeft', 'ShiftRight'];
      const k = keyOf(e);
      if (!all.includes(k)) return;
      e.preventDefault();
      held.add(k);
      sync();
    };
    const onUp = (e) => {
      held.delete(keyOf(e));
      sync();
    };
    const onBlur = () => {
      held.clear();
      sync();
    };
    const onHidden = () => document.hidden && setPaused(true);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [leave, start]);

  // Pointer: drag to look; on touch, the left half is a joystick.
  const drag = useRef(null);
  const onPointerDown = (e) => {
    if (!game.current.started) return;
    const joy = e.pointerType === 'touch' && e.clientX < window.innerWidth / 2;
    drag.current = { id: e.pointerId, joy, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a nicety; dragging still works without it.
    }
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const input = game.current.input;
    if (d.joy) {
      input.joyX = clamp((e.clientX - d.x0) / 60, -1, 1);
      input.joyY = clamp(-(e.clientY - d.y0) / 60, -1, 1);
    } else {
      input.lookDX += e.clientX - d.x;
      input.lookDY += e.clientY - d.y;
    }
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onPointerUp = (e) => {
    if (drag.current?.id !== e.pointerId) return;
    if (drag.current.joy) {
      game.current.input.joyX = 0;
      game.current.input.joyY = 0;
    }
    drag.current = null;
  };

  const onFound = useCallback((n) => setFound(n), []);
  const onNear = useCallback((id) => setNear(id), []);
  const onAllFound = useCallback(() => setDone(true), []);

  const card = near ? t.landmarks[near] : null;
  const total = LANDMARKS.length;

  return (
    <div className="game kavir" data-paused={paused || undefined}>
      <div
        className="depth-stage kavir-stage"
        data-on={on || undefined}
        data-leaving={leaving || undefined}
        data-started={started || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <WebGLBoundary
          fallback={
            <p className="game-msg" role="status">
              {g.webgl}
            </p>
          }
        >
          <Canvas
            dpr={[1, 1.5]}
            camera={{ fov: 55, near: 0.1, far: 400, position: [SPAWN.x, 4, SPAWN.z + 8] }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <Sky />
            <Terrain />
            <Mountains />
            <Rocks />
            <Landmarks />
            <Dust />
            <Walker onFound={onFound} onNear={onNear} onAllFound={onAllFound} />
          </Canvas>
        </WebGLBoundary>
      </div>

      <div className="game-hud" role="group" aria-label={g.kavir.name}>
        <div className="game-stats">
          {started && (
            <>
              <span className="game-score" aria-live="polite">
                {digits(t.found(found, total), lang)}
              </span>
              <span className="kavir-compass" ref={compassRoot} title={t.toNearest}>
                <span className="kavir-arrow" ref={iconRef} aria-hidden="true">
                  <Navigation2 size={13} strokeWidth={1.8} />
                </span>
                <span ref={labelRef} />
              </span>
            </>
          )}
        </div>
        <div className="game-buttons">
          <SoundButton text={g} />
          {started && (
            <GameButton
              keyLabel="P"
              icon={paused ? Play : Pause}
              label={paused ? g.resumeLabel : g.pauseLabel}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? g.resume : g.pause}
            </GameButton>
          )}
          <GameButton keyLabel="esc" icon={X} label={t.quitLabel} onClick={leave}>
            {g.quit}
          </GameButton>
        </div>
      </div>

      {!started && on && (
        <section className="kavir-intro" aria-labelledby="kavir-title">
          <h2 id="kavir-title">{t.title}</h2>
          <p>{t.tagline}</p>
          <div className="kavir-start-row">
            <button type="button" className="kavir-start" onClick={start}>
              {t.start}
            </button>
            {!coarse && <span className="kavir-start-key">{t.startKey}</span>}
          </div>
          <p className="kavir-sound">{t.sound}</p>
        </section>
      )}

      {card && !paused && (
        <article key={near} className="kavir-card" aria-live="polite">
          <span className="kavir-card-year">{card.year}</span>
          <h3>{card.title}</h3>
          <p>{card.text}</p>
        </article>
      )}

      {paused ? (
        <p className="game-msg" role="status">
          {g.paused}
        </p>
      ) : done ? (
        <p className="game-msg" role="status">
          {t.allFound}
        </p>
      ) : (
        hint &&
        !card && (
          <p className="game-msg" role="status">
            {coarse ? t.hintTouch : t.hintKeys}
          </p>
        )
      )}
    </div>
  );
}
