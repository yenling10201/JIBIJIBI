import { computeRadialLayout } from '../domain/layout';
import {
  getFontSizePx,
  getReadableTextColor,
  MIND_THEMES,
  PRIORITY_OPTIONS,
} from '../domain/themes';
import type { MindMap } from '../domain/types';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const chars = Array.from(text || '未命名節點');
  const lines: string[] = [];
  let current = '';
  let units = 0;

  for (const ch of chars) {
    const code = ch.codePointAt(0) ?? 0;
    const weight = code > 0x2e80 ? 1 : 0.6;
    if (units + weight > maxCharsPerLine && current) {
      lines.push(current);
      current = ch;
      units = weight;
    } else {
      current += ch;
      units += weight;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

export function buildMindMapSvgString(map: MindMap): string {
  const layout = computeRadialLayout(map);
  const palette = MIND_THEMES[map.theme];
  const padding = 72;

  const viewMinX = Math.floor(layout.bounds.minX - padding);
  const viewMinY = Math.floor(layout.bounds.minY - padding);
  const width = Math.ceil(layout.bounds.width + padding * 2);
  const height = Math.ceil(layout.bounds.height + padding * 2);

  let patternDefs = '';
  let patternFill = '';
  if (palette.canvasPattern === 'dots') {
    patternDefs = `<pattern id="bg-pat" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="${palette.patternColor}" opacity="0.7"/></pattern>`;
    patternFill = `<rect x="${viewMinX}" y="${viewMinY}" width="${width}" height="${height}" fill="url(#bg-pat)"/>`;
  } else if (palette.canvasPattern === 'lined') {
    patternDefs = `<pattern id="bg-pat" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M 0 31.5 L 32 31.5" stroke="${palette.patternColor}" stroke-width="1"/></pattern>`;
    patternFill = `<rect x="${viewMinX}" y="${viewMinY}" width="${width}" height="${height}" fill="url(#bg-pat)"/>`;
  } else if (palette.canvasPattern === 'grid') {
    patternDefs = `<pattern id="bg-pat" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M 32 0 L 0 0 0 32" fill="none" stroke="${palette.patternColor}" stroke-width="1"/></pattern>`;
    patternFill = `<rect x="${viewMinX}" y="${viewMinY}" width="${width}" height="${height}" fill="url(#bg-pat)"/>`;
  }

  const edgesMarkup = layout.edges
    .map((edge) => {
      const strokeWidth = edge.depth === 1 ? 3 : 2.2;
      const dash = palette.edgeStyle === 'sketch' ? ' stroke-dasharray="6 3"' : '';
      return `<path d="${edge.path}" fill="none" stroke="${edge.color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
    })
    .join('\n  ');

  const nodesMarkup = layout.nodes
    .map((pos) => {
      const { node } = pos;
      const isRoot = pos.depth === 0;
      const fill = node.color ?? (isRoot ? palette.rootBg : palette.nodeBg);
      const textFill = node.color
        ? getReadableTextColor(node.color)
        : isRoot
          ? palette.rootText
          : palette.nodeText;
      const stroke = node.color
        ? node.color
        : isRoot
          ? palette.rootBorder
          : pos.branchColor;
      const strokeWidth = isRoot ? 2.5 : palette.id === 'business' ? 2 : 1.75;
      const fontPx = getFontSizePx(node.fontSize, isRoot);
      const labelText = node.emoji ? `${node.emoji} ${node.text}` : node.text;
      const maxChars = Math.max(8, Math.floor((pos.width - 28) / fontPx));
      const lines = wrapTextLines(labelText, maxChars);
      const lineHeight = Math.round(fontPx * 1.38);

      let cursorY = pos.y + 14;
      const parts: string[] = [];

      parts.push(
        `<rect x="${pos.x}" y="${pos.y}" width="${pos.width}" height="${pos.height}" rx="${palette.nodeRadius}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`,
      );

      if (node.imageDataUrl) {
        parts.push(
          `<image href="${escapeXml(node.imageDataUrl)}" x="${pos.x + 12}" y="${cursorY}" width="${pos.width - 24}" height="80" preserveAspectRatio="xMidYMid slice"/>`,
        );
        cursorY += 88;
      }

      lines.forEach((line, idx) => {
        const y = cursorY + fontPx + idx * lineHeight;
        parts.push(
          `<text x="${pos.x + pos.width / 2}" y="${y}" text-anchor="middle" fill="${textFill}" font-size="${fontPx}" font-weight="${isRoot ? 700 : 600}" font-family="${escapeXml(palette.fontFamily)}">${escapeXml(line)}</text>`,
        );
      });
      cursorY += lines.length * lineHeight + 6;

      // Priority + tags badges row
      const priorityOpt = PRIORITY_OPTIONS.find((p) => p.value === node.priority);
      const badgeItems: { label: string; bg: string; fg: string }[] = [];
      if (priorityOpt && priorityOpt.value !== 'none') {
        badgeItems.push({
          label: priorityOpt.label,
          bg: priorityOpt.badgeBg,
          fg: priorityOpt.badgeText,
        });
      }
      for (const tag of node.tags.slice(0, 3)) {
        badgeItems.push({
          label: `#${tag}`,
          bg: palette.surfaceMutedBg,
          fg: palette.textSecondary,
        });
      }
      if (badgeItems.length > 0) {
        let bx = pos.x + 12;
        for (const badge of badgeItems) {
          const bw = Math.min(82, badge.label.length * 11 + 14);
          if (bx + bw > pos.x + pos.width - 8) break;
          parts.push(
            `<rect x="${bx}" y="${cursorY}" width="${bw}" height="18" rx="9" fill="${badge.bg}"/>`,
            `<text x="${bx + bw / 2}" y="${cursorY + 13}" text-anchor="middle" fill="${badge.fg}" font-size="10.5" font-family="${escapeXml(palette.fontFamily)}">${escapeXml(badge.label)}</text>`,
          );
          bx += bw + 5;
        }
      }

      return `<g>${parts.join('')}</g>`;
    })
    .join('\n  ');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewMinX} ${viewMinY} ${width} ${height}">`,
    patternDefs ? `  <defs>${patternDefs}</defs>` : '',
    `  <rect x="${viewMinX}" y="${viewMinY}" width="${width}" height="${height}" fill="${palette.canvasBg}"/>`,
    patternFill ? `  ${patternFill}` : '',
    `  ${edgesMarkup}`,
    `  ${nodesMarkup}`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(title: string, ext: string): string {
  const clean = title
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .slice(0, 48);
  return `${clean || 'mindflow'}.${ext}`;
}

export function downloadMindMapSvg(map: MindMap): void {
  const svg = buildMindMapSvgString(map);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, safeFilename(map.title, 'svg'));
}

export async function downloadMindMapPng(
  map: MindMap,
  scale = 2.5,
): Promise<void> {
  const svg = buildMindMapSvgString(map);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('無法載入心智圖影像進行匯出'));
      el.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    const maxDim = 4096;
    const targetW = Math.min(maxDim, Math.ceil(img.width * scale));
    const targetH = Math.min(maxDim, Math.ceil(img.height * scale));
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('瀏覽器不支援 Canvas 匯出');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG 編碼失敗'));
      }, 'image/png');
    });

    triggerDownload(pngBlob, safeFilename(map.title, 'png'));
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function compressImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('不支援的圖片格式'));
    el.src = dataUrl;
  });

  const maxSide = 360;
  const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * ratio));
  const height = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL('image/jpeg', 0.72);
}
