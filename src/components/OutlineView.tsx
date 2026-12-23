import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  IndentDecrease,
  IndentIncrease,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { countDescendants } from '../domain/mindMapOps';
import { MIND_THEMES, PRIORITY_OPTIONS } from '../domain/themes';
import type { MindMap, MindNode } from '../domain/types';

interface OutlineViewProps {
  map: MindMap;
  selectedNodeId: string;
  searchMatchIds: Set<string>;
  aiLoadingNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateNodeText: (nodeId: string, text: string) => void;
  onAddChild: (parentId: string) => void;
  onAddSibling: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onIndent: (nodeId: string) => void;
  onOutdent: (nodeId: string) => void;
  onMoveSibling: (nodeId: string, direction: 'up' | 'down') => void;
  onRemoveNode: (nodeId: string) => void;
  onOpenInspector: (nodeId: string) => void;
  onAiBrainstorm: (nodeId: string) => void;
}

interface FlatOutlineItem {
  node: MindNode;
  depth: number;
  hiddenCount: number;
}

function flattenOutline(map: MindMap): FlatOutlineItem[] {
  const result: FlatOutlineItem[] = [];
  const visited = new Set<string>();

  const walk = (nodeId: string, depth: number) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = map.nodes[nodeId];
    if (!node) return;

    const hiddenCount = node.collapsed
      ? countDescendants(map.nodes, nodeId)
      : 0;
    result.push({ node, depth, hiddenCount });

    if (!node.collapsed) {
      for (const childId of node.childrenIds) {
        walk(childId, depth + 1);
      }
    }
  };

  walk(map.rootId, 0);
  return result;
}

export function OutlineView({
  map,
  selectedNodeId,
  searchMatchIds,
  aiLoadingNodeId,
  onSelectNode,
  onUpdateNodeText,
  onAddChild,
  onAddSibling,
  onToggleCollapse,
  onIndent,
  onOutdent,
  onMoveSibling,
  onRemoveNode,
  onOpenInspector,
  onAiBrainstorm,
}: OutlineViewProps) {
  const palette = MIND_THEMES[map.theme];
  const items = flattenOutline(map);

  return (
    <div
      data-testid="outline-view"
      className="flex-1 overflow-y-auto px-3 pt-4 pb-28 sm:px-6"
      style={{
        backgroundColor: palette.canvasBg,
        color: palette.textPrimary,
      }}
    >
      <div className="mx-auto max-w-3xl">
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: palette.surfaceBg,
            borderColor: palette.surfaceBorder,
            color: palette.textSecondary,
          }}
        >
          <span>
            文字大綱模式與心智圖即時雙向同步：按 <kbd className="rounded border px-1 py-0.5 font-mono text-[11px]">Enter</kbd> 新增同層、<kbd className="rounded border px-1 py-0.5 font-mono text-[11px]">Tab</kbd> 縮排為子節點
          </span>
          <span className="font-semibold" style={{ color: palette.textPrimary }}>
            共 {Object.keys(map.nodes).length} 個節點
          </span>
        </div>

        <ul className="space-y-1.5">
          {items.map(({ node, depth, hiddenCount }) => {
            const isRoot = node.id === map.rootId;
            const isSelected = selectedNodeId === node.id;
            const isMatch = searchMatchIds.has(node.id);
            const hasChildren = node.childrenIds.length > 0;
            const priorityMeta = PRIORITY_OPTIONS.find(
              (p) => p.value === node.priority,
            );
            const isBusy = aiLoadingNodeId === node.id;

            return (
              <li
                key={node.id}
                style={{ paddingLeft: `${Math.min(depth, 6) * 20}px` }}
              >
                <div
                  onClick={() => onSelectNode(node.id)}
                  className="rounded-xl border p-2.5 transition-shadow"
                  style={{
                    backgroundColor: palette.surfaceBg,
                    borderColor: isSelected
                      ? palette.selectedRing
                      : isMatch
                        ? '#f59e0b'
                        : palette.surfaceBorder,
                    boxShadow: isSelected
                      ? `0 0 0 2px ${palette.selectedRing}33`
                      : undefined,
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    {hasChildren ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleCollapse(node.id);
                        }}
                        aria-label={node.collapsed ? '展開子分支' : '收合子分支'}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:opacity-75"
                        style={{ color: palette.textSecondary }}
                      >
                        {node.collapsed ? (
                          <ChevronRight className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    ) : (
                      <span
                        className="mx-2.5 h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: node.color ?? palette.accentBg,
                        }}
                      />
                    )}

                    {node.emoji && (
                      <span className="shrink-0 text-base" aria-hidden="true">
                        {node.emoji}
                      </span>
                    )}

                    <input
                      type="text"
                      aria-label={isRoot ? '中心主題文字' : '節點文字'}
                      value={node.text}
                      maxLength={200}
                      onFocus={() => onSelectNode(node.id)}
                      onChange={(e) => onUpdateNodeText(node.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                          e.preventDefault();
                          if (isRoot) onAddChild(node.id);
                          else onAddSibling(node.id);
                        } else if (e.key === 'Tab') {
                          e.preventDefault();
                          if (e.shiftKey) {
                            onOutdent(node.id);
                          } else if (!isRoot) {
                            onIndent(node.id);
                          } else {
                            onAddChild(node.id);
                          }
                        }
                      }}
                      className={`min-w-0 flex-1 bg-transparent outline-none ${
                        isRoot ? 'text-base font-bold' : 'text-sm font-medium'
                      }`}
                      style={{ color: palette.textPrimary }}
                    />

                    {node.collapsed && hiddenCount > 0 && (
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: palette.surfaceMutedBg,
                          color: palette.textSecondary,
                        }}
                      >
                        +{hiddenCount}
                      </span>
                    )}
                  </div>

                  {/* Metadata row */}
                  {(node.priority !== 'none' ||
                    node.tags.length > 0 ||
                    node.notes.trim() ||
                    node.link ||
                    node.imageDataUrl) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-8">
                      {priorityMeta && priorityMeta.value !== 'none' && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: priorityMeta.badgeBg,
                            color: priorityMeta.badgeText,
                          }}
                        >
                          {priorityMeta.label}
                        </span>
                      )}
                      {node.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full px-2 py-0.5 text-[10px]"
                          style={{
                            backgroundColor: palette.surfaceMutedBg,
                            color: palette.textSecondary,
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                      {node.notes.trim() && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px]"
                          style={{ color: palette.textSecondary }}
                        >
                          <FileText className="h-3 w-3" />
                          <span className="max-w-[200px] truncate">
                            {node.notes.trim()}
                          </span>
                        </span>
                      )}
                      {node.link && (
                        <a
                          href={node.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-0.5 text-[11px] underline"
                          style={{ color: palette.accentBg }}
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>連結</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* Quick row actions */}
                  {isSelected && (
                    <div
                      className="mt-2 flex flex-wrap items-center gap-1 border-t pt-2 pl-7"
                      style={{ borderColor: palette.surfaceBorder }}
                    >
                      <button
                        type="button"
                        onClick={() => onAddChild(node.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
                        style={{
                          backgroundColor: palette.surfaceMutedBg,
                          color: palette.textPrimary,
                        }}
                      >
                        <Plus className="h-3 w-3" />
                        <span>子節點</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAiBrainstorm(node.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                        style={{
                          backgroundColor: palette.accentBg,
                          color: palette.accentText,
                        }}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{isBusy ? '生成中...' : 'AI 靈感'}</span>
                      </button>
                      {!isRoot && (
                        <>
                          <button
                            type="button"
                            onClick={() => onMoveSibling(node.id, 'up')}
                            aria-label="向上移動"
                            className="rounded-md p-1"
                            style={{ backgroundColor: palette.surfaceMutedBg }}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveSibling(node.id, 'down')}
                            aria-label="向下移動"
                            className="rounded-md p-1"
                            style={{ backgroundColor: palette.surfaceMutedBg }}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onIndent(node.id)}
                            aria-label="縮排為子節點"
                            title="縮排為子節點"
                            className="rounded-md p-1"
                            style={{ backgroundColor: palette.surfaceMutedBg }}
                          >
                            <IndentIncrease className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOutdent(node.id)}
                            aria-label="提升階層"
                            title="提升階層"
                            className="rounded-md p-1"
                            style={{ backgroundColor: palette.surfaceMutedBg }}
                          >
                            <IndentDecrease className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenInspector(node.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
                        style={{ backgroundColor: palette.surfaceMutedBg }}
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>詳情</span>
                      </button>
                      {!isRoot && (
                        <button
                          type="button"
                          onClick={() => onRemoveNode(node.id)}
                          aria-label="刪除節點"
                          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-red-500"
                          style={{ backgroundColor: palette.surfaceMutedBg }}
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>刪除</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
