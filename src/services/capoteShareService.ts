function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${src}`));
    img.src = src;
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function generateCapoteCardBlob(params: {
  name: string;
  avatarUrl?: string | null;
  capoteCount?: number;
  daysRemaining?: number;
}): Promise<Blob> {
  const width = 600;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível.');

  // Fundo corpo do capote
  const bodyImg = await loadImage('/capote-body.jpeg');
  ctx.drawImage(bodyImg, 0, 0, width, height);

  // Cabeça encaixada no pescoço (left 46.5%, top 21%, diâmetro 35% da largura)
  const cx = width * 0.465;
  const cy = height * 0.21;
  const radius = width * 0.175;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (params.avatarUrl) {
    try {
      const faceImg = await loadImage(params.avatarUrl);
      const side = Math.min(faceImg.naturalWidth, faceImg.naturalHeight);
      const sx = (faceImg.naturalWidth - side) / 2;
      const sy = (faceImg.naturalHeight - side) / 2;
      ctx.drawImage(
        faceImg,
        sx,
        sy,
        side,
        side,
        cx - radius,
        cy - radius,
        radius * 2,
        radius * 2,
      );
    } catch {
      ctx.fillStyle = '#D6E2F5';
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
  } else {
    ctx.fillStyle = '#D6E2F5';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#0B3D91';
    ctx.font = 'bold 76px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(params.name), cx, cy + 4);
  }
  ctx.restore();

  // Contorno sutil ao redor da cabeça
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.stroke();

  // Gradiente inferior
  const grad = ctx.createLinearGradient(0, height * 0.72, 0, height);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.68)');
  grad.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, height * 0.72, width, height * 0.28);

  // Badge superior vermelho
  const badgeText =
    (params.capoteCount ?? 1) > 1
      ? `${params.capoteCount}x CAPOTE (-7)`
      : 'TOMOU CAPOTE! (-7)';
  ctx.fillStyle = '#B7102A';
  ctx.beginPath();
  ctx.roundRect(24, 24, 285, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 44, 51);

  // Nome e assinatura embaixo
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(params.name, 28, height - 88);

  ctx.fillStyle = '#FFDAD6';
  ctx.font = 'bold 24px monospace';
  const sub =
    params.daysRemaining !== undefined
      ? `Sinuca é com Noizes • Faltam ${params.daysRemaining}d`
      : 'Sinuca é com Noizes';
  ctx.fillText(sub, 28, height - 38);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Erro ao gerar PNG.'))),
      'image/png',
    );
  });
}

export async function shareOrDownloadCapoteCard(params: {
  name: string;
  avatarUrl?: string | null;
  capoteCount?: number;
  daysRemaining?: number;
}): Promise<'shared' | 'downloaded'> {
  const blob = await generateCapoteCardBlob(params);
  const safeName = params.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/(^-|-$)/g, '');
  const filename = `capote-${safeName || 'jogador'}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title: `${params.name} tomou CAPOTE!`,
      text: `${params.name} tá no Mural do Capote (-7 pts) no Sinuca é com Noizes!`,
      files: [file],
    });
    return 'shared';
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
