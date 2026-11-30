import * as THREE from 'three';

const halfTurn = Math.PI;
const radians = Math.PI / 180;
const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => value * value * (3 - 2 * value);
const elementColors = {
  fire: 0xff8665, water: 0x65d7ff, thunder: 0xffda6e,
  grass: 0x94e89c, earth: 0xe2a78d, wind: 0xcab5ff,
};

function wingGeometry() {
  const outline = new THREE.Shape();
  outline.moveTo(-0.15, -0.5);
  outline.quadraticCurveTo(-0.67, 0.04, 0.14, 0.5);
  outline.quadraticCurveTo(0.64, 0.02, 0.28, -0.17);
  outline.quadraticCurveTo(0.41, -0.25, 0.16, -0.32);
  outline.quadraticCurveTo(0.2, -0.47, -0.15, -0.5);
  return new THREE.ExtrudeGeometry(outline, { depth: 0.15, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 9 });
}

function roundedBoxGeometry() {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 10, 10, 10);
  const position = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const vertex = new THREE.Vector3();
  const core = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const min = new THREE.Vector3(-0.34, -0.34, -0.34);
  const max = new THREE.Vector3(0.34, 0.34, 0.34);
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    core.copy(vertex).clamp(min, max);
    normal.subVectors(vertex, core).normalize();
    vertex.copy(core).addScaledVector(normal, 0.16);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geometry;
}

function arcGeometry() {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.44, -0.12, -0.1),
    new THREE.Vector3(0, 0.5, 0.1),
    new THREE.Vector3(0.44, -0.12, -0.1),
  );
  const segments = 24;
  const sides = 8;
  const geometry = new THREE.TubeGeometry(curve, segments, 0.08, sides);
  const positions = geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const center = curve.getPointAt(i / segments);
    const scale = Math.sin(Math.PI / 2 * Math.min(1, (i + 0.2) / 4, (segments - i + 0.2) / 4));
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j;
      vertex.fromBufferAttribute(positions, index).lerp(center, 1 - scale);
      positions.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
  }
  return geometry;
}

const geometries = {
  sphere: () => new THREE.SphereGeometry(0.5, 24, 16),
  capsule: () => new THREE.CapsuleGeometry(0.34, 0.55, 7, 20),
  box: () => new THREE.BoxGeometry(1, 1, 1),
  roundedBox: roundedBoxGeometry,
  cone: () => new THREE.ConeGeometry(0.5, 1, 24),
  diamond: () => new THREE.OctahedronGeometry(0.5, 0),
  wing: wingGeometry,
  ring: () => new THREE.TorusGeometry(0.38, 0.12, 10, 36),
  arc: arcGeometry,
};

function addPart(parent, part) {
  const geometry = geometries[part.shape]();
  geometry.computeBoundingBox();
  const dimensions = geometry.boundingBox.getSize(new THREE.Vector3());
  geometry.center();
  geometry.scale(
    part.size.x / dimensions.x / 100,
    part.size.y / dimensions.y / 100,
    part.size.z / dimensions.z / 100,
  );
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: part.color, roughness: part.role === 'eye' ? 0.24 : 0.52,
  }));
  mesh.rotation.set(part.rotation.x * radians, part.rotation.y * radians, part.rotation.z * radians);

  const pivot = new THREE.Group();
  const x = part.position.x / 100;
  const y = part.position.y / 100;
  const z = part.position.z / 100;
  const anchorX = part.role === 'wing' ? x * 0.64 : x;
  const anchorY = part.role === 'limb' ? y + part.size.y / 260 : y;
  const anchorZ = part.role === 'tail' ? z * 0.7 : z;
  pivot.position.set(anchorX, anchorY, anchorZ);
  mesh.position.set(x - anchorX, y - anchorY, z - anchorZ);
  pivot.add(mesh);
  parent.add(pivot);
  return { pivot, role: part.role, side: Math.sign(x) || 1 };
}

export function buildMonster(model) {
  const root = new THREE.Group();
  const pose = new THREE.Group();
  const body = new THREE.Group();
  root.add(pose);
  pose.add(body);
  const parts = model.parts.map((part) => addPart(body, part));
  const bounds = new THREE.Box3().setFromObject(body, true);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 2.12 / Math.max(size.x, size.y, size.z);
  body.scale.setScalar(scale);
  body.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  return { root, pose, parts, height: size.y * scale };
}

function lightScene(scene) {
  scene.add(new THREE.HemisphereLight(0xfff7eb, 0xa48ccf, 2.1));
  const key = new THREE.DirectionalLight(0xfff3d9, 2.7);
  key.position.set(-4, 7, 5);
  const rim = new THREE.DirectionalLight(0xc5b4ff, 2.2);
  rim.position.set(4, 4, -5);
  scene.add(key, rim);
}

function disposeScene(scene) {
  const materials = new Set();
  const geometry = new Set();
  scene.traverse((object) => {
    if (object.geometry) geometry.add(object.geometry);
    if (object.material) materials.add(object.material);
  });
  for (const item of geometry) item.dispose();
  for (const item of materials) item.dispose();
}

function attachRenderer(host, scene, camera, draw, frameCamera) {
  const canvas = document.createElement('canvas');
  canvas.className = 'model-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return null;
    renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  host.prepend(canvas);

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let visible = true;
  let ready = false;
  function invalidate() {
    if (frame === 0 && visible && ready) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    if (!host.isConnected || !visible || !ready) return;
    draw(now, motion.matches);
    renderer.render(scene, camera);
    if (!motion.matches) invalidate();
  }
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    ready = width > 0 && height > 0;
    if (!ready) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    frameCamera(camera);
    camera.updateProjectionMatrix();
    invalidate();
  });
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate();
  });
  resize.observe(host);
  intersection.observe(host);
  motion.addEventListener('change', invalidate);
  return {
    canvas,
    invalidate,
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      motion.removeEventListener('change', invalidate);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

function flatDisc(radius, color, opacity, y) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 64),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  disc.rotation.x = -halfTurn / 2;
  disc.position.y = y;
  return disc;
}

function floorRing(radius, color, opacity, y) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.014, radius + 0.014, 64),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  ring.rotation.x = -halfTurn / 2;
  ring.position.y = y;
  return ring;
}

function idleParts(monster, time, energy) {
  for (const { pivot, role, side } of monster.parts) {
    if (role === 'wing') pivot.rotation.y = side * (Math.sin(time * 5) * 0.13 + energy * 0.46);
    if (role === 'limb') pivot.rotation.x = Math.sin(time * 9 + side) * 0.32 * energy;
    if (role === 'tail') pivot.rotation.y = Math.sin(time * 3) * 0.12 + energy * 0.24;
  }
}

export function mountMonsterPreview(host, model) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 32);
  const monster = buildMonster(model);
  const contacts = [flatDisc(0.98, 0x291b4b, 0.12, 0.003), flatDisc(0.73, 0x291b4b, 0.13, 0.005)];
  for (const disc of contacts) disc.scale.y = 0.65;
  scene.add(monster.root, ...contacts);
  lightScene(scene);

  let angle = -0.39;
  let drag;
  const surface = attachRenderer(host, scene, camera, (now, reduced) => {
    const time = reduced ? 0 : now / 1000;
    monster.root.rotation.y = angle;
    monster.pose.position.y = reduced ? 0 : (Math.sin(time * 3) + 1) * 0.026;
    idleParts(monster, time, 0);
  }, (view) => {
    const target = monster.height / 2;
    const distance = Math.max(4.35, 3.95 / view.aspect);
    view.position.set(0, target + 0.69, distance);
    view.lookAt(0, target, 0);
  });
  if (!surface) {
    disposeScene(scene);
    return null;
  }

  const input = new AbortController();
  const options = { signal: input.signal };
  host.addEventListener('pointerdown', (event) => {
    if (drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, angle };
    host.setPointerCapture(event.pointerId);
  }, options);
  host.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    angle = drag.angle + (event.clientX - drag.x) * 0.014;
    surface.invalidate();
  }, options);
  host.addEventListener('lostpointercapture', () => { drag = null; }, options);
  host.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    angle += event.key === 'ArrowLeft' ? -0.26 : 0.26;
    surface.invalidate();
  }, options);
  return () => {
    input.abort();
    disposeScene(scene);
    surface.dispose();
  };
}

const fighterPositions = { A: -1.55, B: 1.55 };
const stageColors = { A: 0xc2a1ff, B: 0xffc589 };

function stageEffects(scene) {
  const group = new THREE.Group();
  group.visible = false;
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.025, 6, 32), material);
  const sparkGeometry = new THREE.OctahedronGeometry(0.072);
  const sparks = Array.from({ length: 9 }, () => new THREE.Mesh(sparkGeometry, material));
  group.add(ring, ...sparks);
  scene.add(group);
  return { group, ring, sparks, material };
}

function motionProgress(motion, now, reduced) {
  return motion && !reduced ? clamp((now - motion.start) / motion.duration) : 1;
}

function movementPulse(progress) {
  return progress < 0.34 ? ease(progress / 0.34) : 1 - ease((progress - 0.34) / 0.66);
}

export function mountArena(host, monsters) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  lightScene(scene);
  scene.add(flatDisc(3.35, 0x49395f, 0.88, -0.015), floorRing(3.31, 0xa793be, 0.29, -0.008),
    floorRing(2.85, 0xa793be, 0.19, -0.007), floorRing(0.42, 0xe4d1ff, 0.29, -0.006));

  const fighters = {};
  for (const [index, side] of ['A', 'B'].entries()) {
    const monster = buildMonster(monsters[index].model3d);
    const stand = flatDisc(1.09, stageColors[side], 0.21, 0.005);
    const rim = floorRing(1.08, stageColors[side], 0.64, 0.009);
    const shadow = flatDisc(0.82, 0x20182d, 0.42, 0.011);
    stand.position.x = rim.position.x = shadow.position.x = fighterPositions[side];
    shadow.scale.y = 0.69;
    const shield = new THREE.Mesh(new THREE.SphereGeometry(0.94, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xa6e9ff, transparent: true, opacity: 0.19, depthWrite: false }));
    shield.visible = false;
    scene.add(stand, rim, shadow, monster.root, shield);
    fighters[side] = {
      ...monster, shadow, shield, guarding: false, fx: stageEffects(scene), element: monsters[index].element,
    };
  }
  let winner = null;
  let victoryAt = 0;
  let victoryDuration = 660;
  const down = { A: false, B: false };

  function render(now, reduced) {
    const time = reduced ? 0 : now / 1000;
    for (const side of ['A', 'B']) {
      const fighter = fighters[side];
      const toward = side === 'A' ? 1 : -1;
      const action = fighter.action?.event;
      const impact = fighter.impact?.event;
      const progress = motionProgress(fighter.action, now, reduced);
      const incoming = motionProgress(fighter.impact, now, reduced);
      const charge = movementPulse(progress);
      const recoil = incoming > 0.34 ? Math.sin(halfTurn * (incoming - 0.34) / 0.66) : 0;
      const striking = action?.type === 'attack' || action?.type === 'dodge';
      const hit = impact?.type === 'attack';
      const dodge = impact?.type === 'dodge' ? movementPulse(incoming) : 0;
      const fall = down[side] ? ease(clamp((incoming - 0.34) / 0.47)) : 0;
      const bracing = fighter.guarding && !down[side];
      const victory = side === winner ? Math.sin(halfTurn * clamp((now - victoryAt) / victoryDuration)) : 0;
      fighter.root.position.set(
        fighterPositions[side] + (striking ? toward * charge * 1.16 : 0) -
          (hit ? toward * recoil * (impact.guarded ? 0.09 : 0.27) : 0),
        0,
        -dodge * 0.59,
      );
      fighter.root.rotation.y = toward * (0.78 + (striking ? charge * 0.51 : 0));
      fighter.pose.position.y = ((Math.sin(time * 4 + toward) + 1) * 0.028 +
        charge * (striking ? 0.17 : 0.26) + dodge * 0.39 +
        (reduced ? 0 : victory * 0.48)) * (1 - fall) + fall * 0.23;
      fighter.pose.rotation.x = (striking ? charge * 0.24 : 0) - (hit ? recoil * 0.22 : 0);
      fighter.pose.rotation.z = toward * fall * 1.43;
      fighter.pose.scale.y = bracing ? 0.9 : 1;
      fighter.shadow.position.x = fighter.root.position.x;
      fighter.shadow.position.z = fighter.root.position.z;
      fighter.shield.visible = bracing;
      fighter.shield.position.set(fighter.root.position.x, 0.78, fighter.root.position.z);
      idleParts(fighter, time, fall ? 0 : charge);
    }

    for (const fighter of Object.values(fighters)) {
      const event = fighter.action?.event;
      const progress = motionProgress(fighter.action, now, reduced);
      const impact = event?.type === 'attack';
      const casting = event?.type === 'heal' || event?.type === 'buff';
      const age = clamp((progress - (impact ? 0.28 : 0.13)) / 0.68);
      const { fx } = fighter;
      fx.group.visible = age > 0 && age < 1 && (impact || casting);
      if (!fx.group.visible) continue;
      const source = fighters[impact ? event.target : event.actor].root;
      fx.group.position.set(source.position.x, impact ? 0.99 : 0.18, source.position.z);
      fx.material.color.setHex(event.guarded ? 0xa6e9ff : event.type === 'heal' ? 0x9cffa6
        : event.type === 'buff' ? 0xffe183 : elementColors[fighter.element]);
      fx.material.opacity = Math.sin(halfTurn * age) * 0.92;
      fx.ring.rotation.x = impact ? -0.34 : -halfTurn / 2;
      fx.ring.scale.setScalar(0.32 + age * 1.55);
      fx.sparks.forEach((spark, index) => {
        const angle = index * halfTurn * 2 / fx.sparks.length;
        const spread = 0.3 + age * 0.66;
        spark.position.set(Math.cos(angle) * spread,
          impact ? Math.sin(angle) * spread : age * (1.12 + index % 3 * 0.18), Math.sin(angle) * 0.43);
        spark.rotation.y = angle + age * 3;
        spark.scale.setScalar(1 - age * 0.63);
      });
    }
  }

  const surface = attachRenderer(host, scene, camera, render, (view) => {
    const distance = Math.max(6.5, 6.8 / (2 * Math.tan(17 * radians) * view.aspect));
    view.position.set(0, 2.13 + distance * 0.18, distance);
    view.lookAt(0, 0.67, 0);
  });
  if (!surface) {
    disposeScene(scene);
    return null;
  }
  return {
    play(event, speed, animate, duration) {
      down.A = event.hpA === 0;
      down.B = event.hpB === 0;
      if (!animate || event.type === 'result') {
        for (const fighter of Object.values(fighters)) fighter.action = fighter.impact = null;
      } else if (event.type !== 'guard') {
        const motion = { event, start: performance.now(), duration };
        fighters[event.actor].action = motion;
        if (event.type === 'attack' || event.type === 'dodge') fighters[event.target].impact = motion;
      }
      if (event.type === 'result' && animate) {
        winner = event.winner;
        victoryAt = performance.now();
        victoryDuration = 660 / speed;
      }
      surface.invalidate();
    },
    setGuarding(side, enabled) {
      fighters[side].guarding = enabled;
      surface.invalidate();
    },
    dispose() {
      disposeScene(scene);
      surface.dispose();
    },
  };
}
