const vector = ([x, y, z]) => ({ x, y, z });

export function part(role, shape, color, position, size, rotation = [0, 0, 0]) {
  return { role, shape, color, position: vector(position), size: vector(size), rotation: vector(rotation) };
}

export function galleryEye({ x, y, z, iris, width = 19, height = 23, depth = 13 }) {
  const unitX = width / 19;
  const unitY = height / 23;
  const unitZ = depth / 13;
  return [
    part('eye', 'sphere', '#FFF1D8', [x, y, z], [width, height, depth]),
    part('eye', 'sphere', iris, [x - unitX, y, z + 5 * unitZ], [12 * unitX, 19 * unitY, 8 * unitZ]),
    part('eye', 'sphere', '#23182D', [x - 2 * unitX, y, z + 8 * unitZ], [7 * unitX, 14 * unitY, 6 * unitZ]),
    part('eye', 'sphere', '#FFFFFF', [x - 4 * unitX, y + 4 * unitY, z + 11 * unitZ], [4 * unitX, 5 * unitY, 3 * unitZ]),
  ];
}
