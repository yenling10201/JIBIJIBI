import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  GitBranchPlus,
  Loader2,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  FONT_SIZE_OPTIONS,
  MIND_THEMES,
  NODE_COLOR_SWATCHES,
} from '../domain/themes';
import type { MindNode, MindTheme, NodeFontSize } from '../domain/types';

interface NodeActionBarProps {
  node: MindNode;
  isRoot: boolean;
  theme: MindTheme;
  aiLoading: boolean;
  onAddChild: () => void;
  onAddSibling: () => void;
  onAiBrainstorm: () => void;
  onChangeColor: (color: string | null) => void;
  onChangeFontSize: (fontSize: NodeFontSize) => void;
  onToggleCollapse: () => void;
  onOpenInspector: () => void;
  onDelete: () => void;
}

export function NodeActionBar({
  node,
  isRoot,
  theme,
  aiLoading,
  onAddChild,
  onAddSibling,
  onAiBrainstorm,
  onChangeColor,
  onChangeFontSize,
  onToggleCollapse,
  onOpenInspector,
  onDelete,
}: NodeActionBarProps) {
  const palette = MIND_THEMES[theme];
  const [showStyleTray, setShowStyleTray] = useState(false);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-3">
      {showStyleTray && (
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border px-3.5 py-2.5 shadow-xl"
          style={{
            backgroundColor: palette.surfaceBg,
            borderColor: palette.surfaceBorder,
            color: palette.textPrimary,
          }}
        >
          <div className="flex items-center gap-1.5">
            <span
              className="text-[11px] font-semibold"
              style={{ color: palette.textSecondary }}
            >
              節點顏色
            </span>
            {NODE_COLOR_SWATCHES.map((swatch) => {
              const selected = node.color === swatch.value;
              return (
                <button
                  key={swatch.label}
                  type="button"
                  onClick={() => onChangeColor(swatch.value)}
                  aria-label={`節點顏色：${swatch.label}`}
                  title={swatch.label}
                  className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: swatch.value ?? palette.nodeBg,
                    borderColor: selected
                      ? palette.selectedRing
                      : palette.surfaceBorder,
                  }}
                />
              );
            })}
          </div>

          <div
            className="hidden h-5 w-px sm:block"
            style={{ backgroundColor: palette.surfaceBorder }}
          />

          <div className="flex items-center gap-1">
            <span
              className="text-[11px] font-semibold"
              style={{ color: palette.textSecondary }}
            >
              字體
            </span>
            {FONT_SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeFontSize(opt.value)}
                className="rounded-md border px-2 py-0.5 text-xs font-medium"
                style={
                  node.fontSize === opt.value
                    ? {
                        backgroundColor: palette.accentBg,
                        color: palette.accentText,
                        borderColor: palette.accentBg,
                      }
                    : {
                        backgroundColor: palette.surfaceMutedBg,
                        borderColor: palette.surfaceBorder,
                        color: palette.textPrimary,
                      }
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        role="toolbar"
        aria-label="節點快速操作列"
        className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border px-2 py-1.5 shadow-xl"
        style={{
          backgroundColor: palette.surfaceBg,
          borderColor: palette.surfaceBorder,
          color: palette.textPrimary,
        }}
      >
        <button
          type="button"
          onClick={onAddChild}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
          style={{
            backgroundColor: palette.surfaceMutedBg,
          }}
        >
          <GitBranchPlus className="h-4 w-4" />
          <span>子節點</span>
        </button>

        {!isRoot && (
          <button
            type="button"
            onClick={onAddSibling}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
            style={{
              backgroundColor: palette.surfaceMutedBg,
            }}
          >
            <CornerDownRight className="h-4 w-4" />
            <span>同層</span>
          </button>
        )}

        <button
          type="button"
          disabled={aiLoading}
          onClick={onAiBrainstorm}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{
            backgroundColor: palette.accentBg,
            color: palette.accentText,
          }}
        >
          {aiLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          <span>{aiLoading ? '靈感生成中' : 'AI 靈感'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowStyleTray((v) => !v)}
          aria-pressed={showStyleTray}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
          style={{
            backgroundColor: showStyleTray
              ? palette.selectedRing
              : palette.surfaceMutedBg,
            color: showStyleTray ? '#ffffff' : palette.textPrimary,
          }}
        >
          <Palette className="h-4 w-4" />
          <span>外觀</span>
        </button>

        {node.childrenIds.length > 0 && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
            style={{
              backgroundColor: palette.surfaceMutedBg,
            }}
          >
            {node.collapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
            <span>{node.collapsed ? '展開' : '收合'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenInspector}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
          style={{
            backgroundColor: palette.surfaceMutedBg,
          }}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>詳情</span>
        </button>

        {!isRoot && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="刪除節點"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-500 transition-opacity hover:opacity-85"
            style={{
              backgroundColor: palette.surfaceMutedBg,
            }}
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden sm:inline">刪除</span>
          </button>
        )}
      </div>
    </div>
  );
}
