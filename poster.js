const CENTER_COLORS = {
  heart: '#9b3348',
  head: '#1e3a8a',
  gut: '#245c49',
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function wrapLines(ctx, text, maxWidth, maxLines = 3) {
  const lines = [];
  let current = '';
  for (const ch of text) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawCoverTop(ctx, img, dx, dy, dw, dh) {
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = dw / dh;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = 0; // Keep top/face intact for portrait anime images
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export async function renderPosterCanvas(canvas, payload) {
  const W = 900;
  const H = 1200;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const accent = CENTER_COLORS[payload.center] || '#141414';

  // Paper canvas
  ctx.fillStyle = '#f7f7f4';
  ctx.fillRect(0, 0, W, H);

  // Outer gallery hairline frame
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header metadata
  ctx.fillStyle = '#525252';
  ctx.font = '500 20px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText('内在罗盘 · ENNEAGRAM × ACGN', 72, 92);
  ctx.textAlign = 'right';
  ctx.fillText(payload.serial, W - 72, 92);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, 114);
  ctx.lineTo(W - 72, 114);
  ctx.stroke();

  // Archival museum mat frame for real anime character portrait
  const frameW = 456;
  const frameH = 608;
  const frameX = (W - frameW) / 2;
  const frameY = 144;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(frameX, frameY, frameW, frameH);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  const pad = 12;
  try {
    const img = await loadImage(payload.plate);
    drawCoverTop(ctx, img, frameX + pad, frameY + pad, frameW - pad * 2, frameH - pad * 2);
  } catch {
    ctx.strokeStyle = '#d8d7d2';
    ctx.strokeRect(frameX + pad, frameY + pad, frameW - pad * 2, frameH - pad * 2);
  }

  // Character name micro-caption right below mat
  ctx.fillStyle = '#7a7a7a';
  ctx.font = '500 16px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`FIG 0${payload.group} // ${payload.activeChara}`, W / 2, frameY + frameH + 28);
  ctx.textAlign = 'left';

  // Title
  ctx.fillStyle = '#141414';
  ctx.font = '600 50px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillText(payload.title, 72, 846);

  // Formula subtitle
  ctx.fillStyle = accent;
  ctx.font = '600 22px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(payload.formula, 72, 888);

  // Vermilion left-rule field note
  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(72, 918, 4, 112);

  ctx.fillStyle = '#404040';
  ctx.font = '400 21px "PingFang SC", "Noto Sans SC", sans-serif';
  const noteLines = wrapLines(ctx, payload.note, W - 172, 3);
  noteLines.forEach((line, i) => {
    ctx.fillText(line, 96, 948 + i * 34);
  });

  // Footer rule
  ctx.strokeStyle = '#d8d7d2';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, 1068);
  ctx.lineTo(W - 72, 1068);
  ctx.stroke();

  // Footer character resonance & badge
  ctx.fillStyle = '#141414';
  ctx.font = '600 20px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(`同频角色：${payload.characters}`, 72, 1108);

  ctx.fillStyle = '#7a7a7a';
  ctx.font = '400 18px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(payload.bonusBadge || 'INNER COMPASS · SELF-EXPLORATION', 72, 1140);

  // Minimal serial stamp box on bottom right
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(W - 168, 1082, 96, 60);
  ctx.fillStyle = '#141414';
  ctx.font = '600 24px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`0${payload.group}`, W - 120, 1120);
  ctx.textAlign = 'left';
}

export async function downloadPosterPng(payload) {
  const canvas = document.createElement('canvas');
  await renderPosterCanvas(canvas, payload);
  const link = document.createElement('a');
  link.download = `inner-compass-type${payload.group}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
