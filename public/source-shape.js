const pixelIndex = (x, y, width) => (y * width + x) * 4;

function backgroundColor(pixels, width, frame) {
  const { left, top, right, bottom } = frame;
  const edge = [];
  for (let x = left; x <= right; x++) {
    edge.push(pixelIndex(x, top, width), pixelIndex(x, bottom, width));
  }
  for (let y = top + 1; y < bottom; y++) {
    edge.push(pixelIndex(left, y, width), pixelIndex(right, y, width));
  }
  const opaque = edge.filter((index) => pixels[index + 3] >= 180);
  if (opaque.length < edge.length * 0.8) return undefined;
  const color = [0, 1, 2].map((channel) =>
    opaque.map((index) => pixels[index + channel]).sort((a, b) => a - b)[Math.floor(opaque.length / 2)]);
  return opaque.filter((index) => nearColor(pixels, index, color)).length >= opaque.length * 0.84
    ? color : null;
}

function nearColor(pixels, index, color) {
  return Math.abs(pixels[index] - color[0]) <= 34 &&
    Math.abs(pixels[index + 1] - color[1]) <= 34 &&
    Math.abs(pixels[index + 2] - color[2]) <= 34;
}

function neighbors(index, width, length, visit) {
  const x = index % width;
  if (x > 0) visit(index - 1);
  if (x < width - 1) visit(index + 1);
  if (index >= width) visit(index - width);
  if (index < length - width) visit(index + width);
}

function removeSpecks(ink, width) {
  const visited = new Uint8Array(ink.length);
  const components = [];
  let largest = 0;
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i] || visited[i]) continue;
    const component = [i];
    visited[i] = 1;
    for (let j = 0; j < component.length; j++) {
      neighbors(component[j], width, ink.length, (neighbor) => {
        if (!ink[neighbor] || visited[neighbor]) return;
        visited[neighbor] = 1;
        component.push(neighbor);
      });
    }
    components.push(component);
    largest = Math.max(largest, component.length);
  }
  const minimum = Math.max(2, Math.min(5, Math.ceil(largest * 0.002)));
  for (const component of components) {
    if (component.length < minimum) for (const i of component) ink[i] = 0;
  }
}

export function extractSilhouette(pixels, width, height, frame) {
  // The raster includes a one-pixel transparent border for the exterior flood fill.
  const background = frame ? backgroundColor(pixels, width, frame) : undefined;
  if (background === null) return null;
  const ink = new Uint8Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (pixels[i * 4 + 3] < 62) continue;
      const insidePhoto = background && x >= frame.left - 2 && x <= frame.right + 2 &&
        y >= frame.top - 2 && y <= frame.bottom + 2;
      if (!insidePhoto || !nearColor(pixels, i * 4, background)) ink[i] = 1;
    }
  }
  removeSpecks(ink, width);

  // White space enclosed by ink belongs to the character in an outlined drawing.
  const exterior = new Uint8Array(ink.length);
  const queue = [0];
  exterior[0] = 1;
  for (let i = 0; i < queue.length; i++) {
    neighbors(queue[i], width, ink.length, (neighbor) => {
      if (ink[neighbor] || exterior[neighbor]) return;
      exterior[neighbor] = 1;
      queue.push(neighbor);
    });
  }

  const bounds = { left: width, top: height, right: 0, bottom: 0 };
  for (let i = 0; i < ink.length; i++) {
    if (!frame || background) ink[i] = 1 - exterior[i];
    if (!ink[i]) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    bounds.left = Math.min(bounds.left, x);
    bounds.top = Math.min(bounds.top, y);
    bounds.right = Math.max(bounds.right, x);
    bounds.bottom = Math.max(bounds.bottom, y);
  }
  if (bounds.right - bounds.left < 5 || bounds.bottom - bounds.top < 5) return null;
  return { mask: ink, width, height, bounds };
}

function toRasterFrame(frame, width, height) {
  if (!frame) return null;
  return {
    left: Math.min(width - 1, Math.ceil(frame.x * width) + 2),
    top: Math.min(height - 1, Math.ceil(frame.y * height) + 2),
    right: Math.max(2, Math.floor((frame.x + frame.width) * width) - 1),
    bottom: Math.max(2, Math.floor((frame.y + frame.height) * height) - 1),
  };
}

export function prepareArtwork({ source, frame }) {
  const ratio = Math.min(1, 128 / Math.max(source.width, source.height));
  const width = Math.round(source.width * ratio);
  const height = Math.round(source.height * ratio);
  const raster = document.createElement('canvas');
  raster.width = width + 2;
  raster.height = height + 2;
  const context = raster.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 1, 1, width, height);
  const pixels = context.getImageData(0, 0, raster.width, raster.height).data;
  const upload = toRasterFrame(frame, width, height);
  const silhouette = upload && (upload.left > upload.right || upload.top > upload.bottom)
    ? null : extractSilhouette(pixels, raster.width, raster.height, upload);

  const flattened = document.createElement('canvas');
  flattened.width = source.width;
  flattened.height = source.height;
  const output = flattened.getContext('2d');
  output.fillStyle = '#fff';
  output.fillRect(0, 0, flattened.width, flattened.height);
  output.drawImage(source, 0, 0);
  const original = flattened.toDataURL('image/png');
  if (!silhouette) return { original, promptImage: original };

  // The recognition crop gives small sketches more of the model's input pixels.
  const { left, top, right, bottom } = silhouette.bounds;
  const pad = Math.max(3, Math.ceil(Math.max(right - left, bottom - top) * 0.07));
  const x = Math.max(0, Math.floor((left - 1 - pad) * source.width / width));
  const y = Math.max(0, Math.floor((top - 1 - pad) * source.height / height));
  const endX = Math.min(source.width, Math.ceil((right + pad) * source.width / width));
  const endY = Math.min(source.height, Math.ceil((bottom + pad) * source.height / height));
  const crop = document.createElement('canvas');
  crop.width = endX - x;
  crop.height = endY - y;
  crop.getContext('2d').drawImage(flattened, x, y, crop.width, crop.height, 0, 0, crop.width, crop.height);
  return { original, promptImage: crop.toDataURL('image/png') };
}
