import { Color } from 'three';
import { galleryEye, part } from '../public/creature-parts.js';

const palettes = {
  fire: ['#ED754A', '#A94354'],
  water: ['#46BFBA', '#367F9E'],
  thunder: ['#EFB453', '#8865BA'],
  grass: ['#82AD68', '#40785B'],
  earth: ['#B48D65', '#79658A'],
  wind: ['#9A82D5', '#6258A0'],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const components = ({ x, y, z }) => [x, y, z];
const mix = (first, second, amount) => '#' + new Color(first).lerp(new Color(second), amount).getHexString();

function galleryColor(color, fallback, isLineArt) {
  if (!isLineArt) return color;
  const { s, l } = new Color(color).getHSL({});
  return s < 0.17 || l < 0.12 || l > 0.94 ? fallback : color;
}

function frontAt(part, x, y) {
  const angle = part.rotation.z * Math.PI / 180;
  const dx = x - part.position.x;
  const dy = y - part.position.y;
  const u = (dx * Math.cos(angle) + dy * Math.sin(angle)) * 2 / part.size.x;
  const v = (dy * Math.cos(angle) - dx * Math.sin(angle)) * 2 / part.size.y;
  const planar = part.shape === 'roundedBox' || part.shape === 'box';
  const inset = planar ? Math.max(u ** 6, v ** 6) : u ** 2 + v ** 2;
  if (inset > 1.08) return null;
  return part.position.z + part.size.z * Math.sqrt(Math.max(0.15, 1 - inset)) / 2;
}

function attachFace(part, supports) {
  const { x, y, z } = part.position;
  const surfaces = supports.map((support) => frontAt(support, x, y)).filter((depth) => depth !== null);
  return surfaces.length ? Math.max(...surfaces) : z;
}

function placeIntegratedFace(parts, body) {
  const head = parts.find((part) => part.role === 'head');
  if (!head) return parts;
  return parts.filter((part) => part.role !== 'head').map((part) => {
    const { x, y } = part.position;
    const isFace = part.role === 'eye' || part.role === 'mouth';
    const isCrown = ['ear', 'horn'].includes(part.role) && y >= head.position.y &&
      Math.abs(x - head.position.x) <= head.size.x * 0.65;
    if (!isFace && !isCrown) return part;
    const scaleX = clamp(body.size.x / head.size.x, 0.7, 1.5);
    const scaleY = clamp(body.size.y / head.size.y, 0.7, 1.5);
    return {
      ...part,
      position: {
        x: body.position.x + (x - head.position.x) * scaleX,
        y: body.position.y + (y - head.position.y) * scaleY,
        z: body.position.z + part.position.z - head.position.z,
      },
    };
  });
}

function stylizeFeature(feature, accent, main, isLineArt) {
  const fallback = ['body', 'head'].includes(feature.role) ? main : accent;
  const color = galleryColor(feature.color, fallback, isLineArt);
  const [x, y, z] = components(feature.position);
  const [width, height, depth] = components(feature.size);
  const rotation = components(feature.rotation);
  const solid = ['body', 'head', 'shell'].includes(feature.role);
  const oval = solid && feature.shape === 'capsule' && width >= height && Math.abs(rotation[2]) < 30;
  const shape = feature.shape === 'box' ? 'roundedBox' : oval ? 'sphere' : feature.shape;
  const hornBase = feature.role === 'horn' ? height * 0.31 : 0;
  const thickness = solid ? Math.max(depth, Math.min(width, height) * 0.64) : Math.max(depth, hornBase);
  const outer = part(feature.role, shape, color, [x, y, z], [Math.max(width, hornBase), height, thickness], rotation);
  if (feature.role !== 'ear' || width < 8 || height < 8) return [outer];

  const inside = part('detail', shape, mix(color, '#FFD4AF', 0.65),
    [x, y + height * 0.015, z + thickness * 0.37],
    [width * 0.54, height * 0.63, thickness * 0.41], rotation);
  return [outer, inside];
}

function stylizeEye(eye, supports, expression, iris) {
  const { x, y } = eye.position;
  const width = clamp(eye.size.x * 1.13, 10, 34);
  const z = attachFace(eye, supports);
  const angle = eye.rotation.z;
  if ((eye.shape === 'arc' && expression !== 'angry') || expression === 'sleepy') {
    return [part('eye', 'arc', '#452B48', [x, y, z + 1.4], [width, clamp(eye.size.y, 6, 14), 5], [0, 0, angle])];
  }
  const height = clamp(eye.size.y * 1.22, 13, 39);
  const depth = clamp(width * 0.56, 6, 15);
  const parts = galleryEye({ x, y, z: z - depth * 0.22, iris, width, height, depth });
  if (expression === 'angry') {
    const face = supports[0];
    const direction = Math.sign(x - face.position.x) || 1;
    const slant = Math.abs(angle) > 8 ? angle : direction * 24;
    parts.push(part('detail', 'capsule', '#603746', [x, y + height * 0.36, z + depth * 0.42],
      [height * 0.19, width * 1.03, depth * 0.43], [0, 0, 90 + slant]));
  }
  return parts;
}

function stylizeMouth(mouth, supports, expression) {
  const { x, y } = mouth.position;
  const width = clamp(mouth.size.x, 8, 43);
  const height = clamp(mouth.size.y, 4, 19);
  const z = attachFace(mouth, supports);
  const shape = ['happy', 'angry', 'sad'].includes(expression) ? 'arc' : 'sphere';
  const angle = expression === 'happy' ? 180 : 0;
  return part('mouth', shape, '#603445', [x, y, z + 1.9], [width, height, 4], [0, 0, angle]);
}

export function styleGalleryModel(model, element) {
  const isLineArt = model.colorMode === 'line-art';
  const [base, accent] = palettes[element];
  const originalBody = model.parts.find((part) => part.role === 'body');
  const main = galleryColor(originalBody.color, base, isLineArt);
  const features = model.headPlacement === 'integrated' ? placeIntegratedFace(model.parts, originalBody) : model.parts;
  const shape = features.filter((part) => part.role !== 'eye' && part.role !== 'mouth')
    .flatMap((part) => stylizeFeature(part, accent, main, isLineArt));
  const supports = shape.filter((part) => part.role === 'head' || part.role === 'body');
  const mouth = features.find((part) => part.role === 'mouth');
  const eyes = features.filter((part) => part.role === 'eye');
  if (mouth) {
    const { x, y } = mouth.position;
    const center = attachFace(mouth, supports);
    const body = supports.find((part) => frontAt(part, x, y) === center) ?? supports[0];
    const width = Math.min(body.size.x * 0.62, Math.max(mouth.size.x * 1.46, body.size.x * 0.40));
    const height = Math.min(body.size.y * 0.31, Math.max(14, mouth.size.y * 1.44));
    const panel = part('detail', 'sphere', mix(body.color, '#FFE1AD', 0.55),
      [x, y, center - 1], [width, height, 9]);
    shape.push(panel);
    supports.push(panel);
    shape.push(stylizeMouth(mouth, supports, model.expression));
  }
  for (const eye of eyes) {
    const iris = galleryColor(eye.color, isLineArt ? '#AF7648' : accent, isLineArt);
    shape.push(...stylizeEye(eye, supports, model.expression, iris));
    if (model.expression === 'happy' && eyes.length === 2) {
      const side = Math.sign(eye.position.x - originalBody.position.x);
      const x = eye.position.x + side * eye.size.x * 0.28;
      const y = eye.position.y - eye.size.y * 0.72;
      const cheek = attachFace({ position: { x, y, z: eye.position.z } }, supports);
      const width = clamp(eye.size.x * 0.48, 6, 14);
      shape.push(part('detail', 'sphere', mix(main, '#F29D8B', 0.73),
        [x, y, cheek], [width, width * 0.48, 5]));
    }
  }
  return { parts: shape };
}
