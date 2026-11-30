export function createDrawingBoard(board, onChange) {
  const canvas = board.querySelector('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const placeholder = board.querySelector('.canvas-placeholder');
  const status = board.querySelector('.ink-state');
  const pen = board.querySelector('[data-tool=pen]');
  const eraser = board.querySelector('[data-tool=eraser]');
  const undo = board.querySelector('[data-tool=undo]');
  const clear = board.querySelector('[data-tool=clear]');
  const upload = board.querySelector('[data-tool=upload]');
  const file = board.querySelector('input[type=file]');
  const color = board.querySelector('input[type=color]');
  const size = board.querySelector('input[type=range]');
  let tool = 'pen';
  let undoImage = null;
  let imageFrame = null;
  let stroke = null;
  let locked = false;
  let hasInk = false;

  function setTool(nextTool) {
    tool = nextTool;
    pen.setAttribute('aria-pressed', String(tool === 'pen'));
    eraser.setAttribute('aria-pressed', String(tool === 'eraser'));
  }

  function updateStatus() {
    // 橡皮擦會清掉像素；以畫布內容判定，全部擦掉後也能回到空白狀態。
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    hasInk = false;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] > 0 && (pixels[i] < 255 || pixels[i + 1] < 255 || pixels[i + 2] < 255)) {
        hasInk = true;
        break;
      }
    }
    status.textContent = hasInk ? '圖片已就緒' : '尚無圖片';
    status.classList.toggle('ready', hasInk);
    placeholder.hidden = hasInk;
    undo.disabled = locked || !undoImage;
    clear.disabled = locked || !hasInk;
    onChange();
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
  }

  function drawTo(next) {
    const { previous, width, ink, mode } = stroke;
    context.globalCompositeOperation = mode === 'eraser' ? 'destination-out' : 'source-over';
    context.strokeStyle = ink;
    context.fillStyle = ink;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    if (previous) {
      context.moveTo(previous.x, previous.y);
      context.lineTo(next.x, next.y);
      context.stroke();
    } else {
      context.arc(next.x, next.y, width / 2, 0, Math.PI * 2);
      context.fill();
    }
    stroke.previous = next;
    context.globalCompositeOperation = 'source-over';
  }

  function rememberDrawing() {
    undoImage = { pixels: context.getImageData(0, 0, canvas.width, canvas.height), frame: imageFrame };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (locked || stroke || event.button !== 0) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    rememberDrawing();
    stroke = { id: event.pointerId, mode: tool, width: Number(size.value), ink: color.value };
    placeholder.hidden = true;
    drawTo(point(event));
    onChange();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (stroke?.id === event.pointerId) drawTo(point(event));
  });

  function finishStroke(event) {
    if (stroke?.id !== event.pointerId) return;
    if (event.type === 'pointerup') drawTo(point(event));
    stroke = null;
    updateStatus();
  }

  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(eventName, finishStroke);
  }

  pen.addEventListener('click', () => setTool('pen'));
  eraser.addEventListener('click', () => setTool('eraser'));
  color.addEventListener('input', () => setTool('pen'));

  undo.addEventListener('click', () => {
    if (!undoImage || stroke) return;
    context.putImageData(undoImage.pixels, 0, 0);
    imageFrame = undoImage.frame;
    undoImage = null;
    updateStatus();
  });

  clear.addEventListener('click', () => {
    if (stroke) return;
    rememberDrawing();
    context.clearRect(0, 0, canvas.width, canvas.height);
    imageFrame = null;
    updateStatus();
  });

  function setLocked(value) {
    locked = value;
    pen.disabled = eraser.disabled = color.disabled = size.disabled = upload.disabled = value;
    undo.disabled = value || !undoImage;
    clear.disabled = value || !hasInk;
    canvas.classList.toggle('locked', value);
  }

  upload.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const image = file.files[0];
    file.value = '';
    if (!image || locked || stroke) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.type) || image.size > 12 * 1024 * 1024) {
      status.textContent = '請選擇 12 MB 以內的 PNG、JPEG 或 WebP。';
      return;
    }
    setLocked(true);
    status.textContent = '正在載入圖片…';
    onChange();
    let bitmap;
    let error = '';
    try {
      bitmap = await createImageBitmap(image);
      const scale = Math.min(canvas.width / bitmap.width, canvas.height / bitmap.height);
      const width = bitmap.width * scale;
      const height = bitmap.height * scale;
      const x = (canvas.width - width) / 2;
      const y = (canvas.height - height) / 2;
      rememberDrawing();
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, x, y, width, height);
      imageFrame = { x: x / canvas.width, y: y / canvas.height, width: width / canvas.width, height: height / canvas.height };
    } catch {
      error = '讀不到這張圖片，請重新選擇。';
    } finally {
      bitmap?.close();
      setLocked(false);
      updateStatus();
      if (error) status.textContent = error;
    }
  });

  return {
    get hasInk() { return hasInk && !stroke && !locked; },
    setLocked,
    reset() {
      context.clearRect(0, 0, canvas.width, canvas.height);
      undoImage = null;
      imageFrame = null;
      updateStatus();
    },
    exportArtwork() {
      const scaled = document.createElement('canvas');
      const ratio = Math.min(1, 512 / Math.max(canvas.width, canvas.height));
      scaled.width = Math.round(canvas.width * ratio);
      scaled.height = Math.round(canvas.height * ratio);
      scaled.getContext('2d').drawImage(canvas, 0, 0, scaled.width, scaled.height);
      return { source: scaled, frame: imageFrame };
    },
  };
}
