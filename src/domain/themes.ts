import type { MindTheme, NodeFontSize, NodePriority } from './types';

export interface ThemePalette {
  id: MindTheme;
  name: string;
  shortName: string;
  description: string;
  colorScheme: 'light' | 'dark';
  canvasBg: string;
  canvasPattern: 'dots' | 'lined' | 'grid' | 'clean';
  patternColor: string;
  surfaceBg: string;
  surfaceMutedBg: string;
  surfaceBorder: string;
  textPrimary: string;
  textSecondary: string;
  accentBg: string;
  accentText: string;
  rootBg: string;
  rootText: string;
  rootBorder: string;
  nodeBg: string;
  nodeText: string;
  nodeBorder: string;
  selectedRing: string;
  branchColors: readonly string[];
  edgeStyle: 'smooth' | 'sketch' | 'glow' | 'sharp';
  fontFamily: string;
  nodeRadius: number;
}

export const MIND_THEMES: Record<MindTheme, ThemePalette> = {
  minimal: {
    id: 'minimal',
    name: '極簡現代風',
    shortName: '極簡現代',
    description: '清爽留白、細緻點陣底紋與柔和層次，專注思考。',
    colorScheme: 'light',
    canvasBg: '#f8fafc',
    canvasPattern: 'dots',
    patternColor: '#cbd5e1',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#f1f5f9',
    surfaceBorder: '#e2e8f0',
    textPrimary: '#0f172a',
    textSecondary: '#475569',
    accentBg: '#2563eb',
    accentText: '#ffffff',
    rootBg: '#1e293b',
    rootText: '#ffffff',
    rootBorder: '#0f172a',
    nodeBg: '#ffffff',
    nodeText: '#0f172a',
    nodeBorder: '#cbd5e1',
    selectedRing: '#2563eb',
    branchColors: ['#2563eb', '#0d9488', '#7c3aed', '#ea580c', '#db2777', '#059669'],
    edgeStyle: 'smooth',
    fontFamily: '"Iansui", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif',
    nodeRadius: 14,
  },
  notebook: {
    id: 'notebook',
    name: '溫馨手繪筆記風',
    shortName: '手繪筆記',
    description: '米白暖紙橫線與手繪溫潤色調，像在手帳上做讀書筆記。',
    colorScheme: 'light',
    canvasBg: '#fdf8ee',
    canvasPattern: 'lined',
    patternColor: '#e7dac2',
    surfaceBg: '#fffdf7',
    surfaceMutedBg: '#f6eedb',
    surfaceBorder: '#dfd0b4',
    textPrimary: '#3d2c1e',
    textSecondary: '#735942',
    accentBg: '#c25934',
    accentText: '#fffaf0',
    rootBg: '#c25934',
    rootText: '#fffdf7',
    rootBorder: '#8d3b1e',
    nodeBg: '#fffcf4',
    nodeText: '#3d2c1e',
    nodeBorder: '#c9b292',
    selectedRing: '#b45309',
    branchColors: ['#c25934', '#4d7c0f', '#b45309', '#0f766e', '#9d174d', '#6d28d9'],
    edgeStyle: 'sketch',
    fontFamily: '"Iansui", "Noto Serif TC", "Hiragino Mincho ProN", "PMingLiU", Georgia, serif',
    nodeRadius: 18,
  },
  tech: {
    id: 'tech',
    name: '科技深色風',
    shortName: '科技深色',
    description: '深曜石方格畫布與霓虹青藍線條，夜間發散靈感不刺眼。',
    colorScheme: 'dark',
    canvasBg: '#0b1120',
    canvasPattern: 'grid',
    patternColor: '#1e293b',
    surfaceBg: '#111827',
    surfaceMutedBg: '#1e293b',
    surfaceBorder: '#334155',
    textPrimary: '#f1f5f9',
    textSecondary: '#94a3b8',
    accentBg: '#06b6d4',
    accentText: '#082f49',
    rootBg: '#0ea5e9',
    rootText: '#020617',
    rootBorder: '#38bdf8',
    nodeBg: '#131d31',
    nodeText: '#f1f5f9',
    nodeBorder: '#334155',
    selectedRing: '#22d3ee',
    branchColors: ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#60a5fa'],
    edgeStyle: 'glow',
    fontFamily: '"Iansui", "Noto Sans TC", "JetBrains Mono", system-ui, sans-serif',
    nodeRadius: 12,
  },
  business: {
    id: 'business',
    name: '高對比商務風',
    shortName: '高對比商務',
    description: '俐落高對比配色與清晰結構邊框，適合簡報與嚴謹拆解。',
    colorScheme: 'light',
    canvasBg: '#ffffff',
    canvasPattern: 'clean',
    patternColor: '#e5e7eb',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#f3f4f6',
    surfaceBorder: '#1f2937',
    textPrimary: '#030712',
    textSecondary: '#374151',
    accentBg: '#111827',
    accentText: '#ffffff',
    rootBg: '#030712',
    rootText: '#ffffff',
    rootBorder: '#030712',
    nodeBg: '#ffffff',
    nodeText: '#030712',
    nodeBorder: '#111827',
    selectedRing: '#1d4ed8',
    branchColors: ['#1d4ed8', '#b91c1c', '#047857', '#6d28d9', '#b45309', '#0f766e'],
    edgeStyle: 'sharp',
    fontFamily: '"Iansui", "Noto Sans TC", "PingFang TC", system-ui, sans-serif',
    nodeRadius: 6,
  },
};

export const THEME_LIST: ThemePalette[] = [
  MIND_THEMES.minimal,
  MIND_THEMES.notebook,
  MIND_THEMES.tech,
  MIND_THEMES.business,
];

export const NODE_COLOR_SWATCHES = [
  { label: '預設', value: null },
  { label: '海洋藍', value: '#2563eb' },
  { label: '翡翠綠', value: '#059669' },
  { label: '暖陽橘', value: '#ea580c' },
  { label: '玫瑰粉', value: '#db2777' },
  { label: '星雲紫', value: '#7c3aed' },
  { label: '琥珀金', value: '#ca8a04' },
  { label: '石板灰', value: '#475569' },
] as const;

export const FONT_SIZE_OPTIONS: readonly { value: NodeFontSize; label: string; px: number }[] = [
  { value: 'sm', label: '小', px: 13 },
  { value: 'md', label: '標準', px: 15 },
  { value: 'lg', label: '大', px: 18 },
  { value: 'xl', label: '特大', px: 21 },
];

export const PRIORITY_OPTIONS: readonly {
  value: NodePriority;
  label: string;
  badgeBg: string;
  badgeText: string;
}[] = [
  { value: 'none', label: '無', badgeBg: 'transparent', badgeText: 'inherit' },
  { value: 'high', label: '高優先', badgeBg: '#dc2626', badgeText: '#ffffff' },
  { value: 'medium', label: '中優先', badgeBg: '#d97706', badgeText: '#ffffff' },
  { value: 'low', label: '低優先', badgeBg: '#0284c7', badgeText: '#ffffff' },
];

export const QUICK_EMOJIS = [
  '💡', '📚', '🎯', '✅', '🔥', '⭐', '🧠', '📝',
  '🚀', '🔍', '📌', '🎨', '⚡', '🌱', '🧩', '💬',
] as const;

export function getFontSizePx(size: NodeFontSize, isRoot: boolean): number {
  const base = FONT_SIZE_OPTIONS.find((item) => item.value === size)?.px ?? 15;
  return isRoot ? Math.max(base + 3, 18) : base;
}

export function isValidTheme(value: unknown): value is MindTheme {
  return value === 'minimal' || value === 'notebook' || value === 'tech' || value === 'business';
}

export function getReadableTextColor(hexColor: string): string {
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}
