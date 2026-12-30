import { CafeCardData, cafeThemes, splitQuestion } from './tableTalk';

const ink = '#151621';
const red = '#D93228';

function image(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

function lines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? row + ' ' + word : word;
    if (ctx.measureText(next).width <= width) {
      row = next;
      continue;
    }
    if (row) rows.push(row);
    row = word;
  }
  if (row) rows.push(row);
  return rows;
}

function drawQuestion(
  ctx: CanvasRenderingContext2D,
  data: CafeCardData,
  serif: string,
  sans: string
) {
  const pair = splitQuestion(data.question, data.choices);
  const centered = (text: string, y: number) => {
    const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } =
      ctx.measureText(text);
    ctx.fillText(text, 540, y + (up - down) / 2);
  };
  ctx.font = '700 37px ' + sans;
  if (pair && ctx.measureText(pair[0]).width <= 988) {
    const [setup, left, right] = pair;
    for (let size = 120; size >= 50; size -= 2) {
      ctx.font = '700 ' + size + 'px ' + serif;
      if (
        Math.max(ctx.measureText(left).width, ctx.measureText(right).width) >
        425
      )
        continue;
      const center = setup ? 315 : 287;
      const offset = size * 0.63 + 12;
      centered(left, center - offset);
      centered(right, center + offset);
      ctx.fillStyle = red;
      ctx.font = 'italic 700 ' + Math.round(size * 0.55) + 'px Georgia, serif';
      centered('or', center);
      ctx.fillStyle = ink;
      ctx.font = '700 37px ' + sans;
      if (setup) centered(setup, 130);
      return 336;
    }
  }

  // Leave a wider text column for long questions. Never shrink to fine print.
  const art = data.question.length > 70 ? 217 : 279;
  const width = 1080 - 2 * art - 30;
  for (let size = 89; size >= 35; size -= 2) {
    ctx.font = '700 ' + size + 'px ' + serif;
    const height = size * 1.09;
    const max = Math.floor(338 / height);
    const rows = lines(ctx, data.question, width);
    const overflow = rows.findIndex(
      (line) => ctx.measureText(line).width > width
    );
    if (rows.length > max || overflow >= 0) {
      if (size > 35) continue;
      rows.length = Math.min(max, overflow < 0 ? rows.length : overflow + 1);
      const last = Array.from(rows[rows.length - 1]);
      while (last.length && ctx.measureText(last.join('') + '…').width > width)
        last.pop();
      rows[rows.length - 1] = last.join('') + '…';
    }
    rows.forEach((line, i) =>
      ctx.fillText(
        line,
        540,
        289 + (i - (rows.length - 1) / 2) * height + size * 0.28
      )
    );
    break;
  }
  return art;
}

export async function renderCafeCard(
  data: CafeCardData,
  theme: (typeof cafeThemes)[number]
) {
  const styles = getComputedStyle(document.body);
  const serif =
    styles.getPropertyValue('--font-newsreader').trim() || 'Georgia, serif';
  const sans =
    styles.getPropertyValue('--font-dm_sans').trim() || 'Arial, sans-serif';
  const [logo, qr, art] = await Promise.all([
    image('/logo-brand.svg'),
    image(data.qr),
    image('/table-talk/' + theme.id + '.webp'),
    document.fonts.load('700 48px ' + serif).catch(() => []),
    document.fonts.load('700 38px ' + sans).catch(() => []),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 660;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#fff8ed';
  ctx.fillRect(0, 0, 1080, 660);
  ctx.drawImage(logo, 44, 32, 60, 49);
  ctx.fillStyle = ink;
  ctx.font = '700 38px ' + sans;
  ctx.fillText('Monkeys', 112, 70);
  ctx.textAlign = 'right';
  ctx.font = '700 23px ' + sans;
  ctx.letterSpacing = '4px';
  ctx.fillText(
    'TABLE TALK   ' + String(cafeThemes.indexOf(theme) + 1).padStart(2, '0'),
    1038,
    65
  );
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'center';
  const size = drawQuestion(ctx, data, serif, sans);
  // Each WebP contains exactly two square engravings on white.
  ctx.globalCompositeOperation = 'multiply';
  ctx.imageSmoothingQuality = 'high';
  for (const side of [0, 1]) {
    ctx.drawImage(
      art,
      side * 512,
      0,
      512,
      512,
      side * (1080 - size),
      318 - size / 2,
      size,
      size
    );
  }

  // Keep the QR and its four-module quiet zone clear of the engravings.
  ctx.drawImage(qr, 294, 462, 196, 196);
  ctx.textAlign = 'left';
  ctx.font = '700 35px ' + sans;
  ctx.fillStyle = red;
  ctx.fillText('Make your case.', 505, 548);
  ctx.fillText(data.poll ? '← Scan to vote' : '← Scan to join in', 505, 590);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG unavailable'))),
      'image/png'
    )
  );
}
