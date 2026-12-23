import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import { computeRadialLayout } from '../domain/layout';
import { isDescendant } from '../domain/mindMapOps';
import {
  getFontSizePx,
  getReadableTextColor,
  MIND_THEMES,
  PRIORITY_OPTIONS,
} from '../domain/themes';
import type { MindMap, PositionedNode } from '../domain/types';

interface MindMapCanvasProps {
  map: MindMap;
  selectedNodeId: string;
  editingNodeId: string | null;
  searchMatchIds: Set<string>;
  focusRequest: { nodeId: string; nonce: number } | null;
  onSelectNode: (nodeId: string) => void;
  onStartEditNode: (nodeId: string) => void;
  onFinishEditNode: (nodeId: string, nextText: string) => void;
  onCancelEditNode: () => void;
  onToggleCollapse: (nodeId: string) => void;
  onReparentNode: (nodeId: string, newParentId: string) => void;
  onOpenInspector: (nodeId: string) => void;
}

const MIN_SCALE = 0.32;
const MAX_SCALE = 2.4;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function MindMapCanvas({
  map,
  selectedNodeId,
  editingNodeId,
  searchMatchIds,
  focusRequest,
  onSelectNode,
  onStartEditNode,
  onFinishEditNode,
  onCancelEditNode,
  onToggleCollapse,
  onReparentNode,
  onOpenInspector,
}: MindMapCanvasProps) {
  const palette = MIND_THEMES[map.theme];
  const layout = useMemo(() => computeRadialLayout(map), [map]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [initializedForMapId, setInitializedForMapId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [expandedNoteIds, setExpandedNoteIds] = useState<Set<string>>(() => new Set());
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dragCursor, setDragCursor] = useState<{ x: number; y: number } | null>(null);

  // Active pointers for single-finger pan + two-finger pinch-to-zoom
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panStartRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const pinchStartRef = useRef<{
    distance: number;
    scale: number;
    midX: number;
    midY: number;
    tx: number;
    ty: number;
  } | null>(null);
  const dragOriginRef = useRef<{
    nodeId: string;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (editingNodeId) {
      setDraftText(map.nodes[editingNodeId]?.text ?? '');
    }
  }, [editingNodeId, map.nodes]);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const padX = Math.min(80, rect.width * 0.12);
    const padY = Math.min(110, rect.height * 0.16);
    const availW = Math.max(120, rect.width - padX * 2);
    const availH = Math.max(120, rect.height - padY * 2);

    const scale = clamp(
      Math.min(availW / layout.bounds.width, availH / layout.bounds.height, 1.05),
      MIN_SCALE,
      1.15,
    );

    const centerX = layout.bounds.minX + layout.bounds.width / 2;
    const centerY = layout.bounds.minY + layout.bounds.height / 2;

    setTransform({
      x: rect.width / 2 - centerX * scale,
      y: rect.height / 2 - centerY * scale - 16,
      scale,
    });
  }, [layout.bounds]);

  useEffect(() => {
    if (initializedForMapId !== map.id) {
      fitToView();
      setInitializedForMapId(map.id);
    }
  }, [map.id, initializedForMapId, fitToView]);

  // Smoothly focus node when requested by search jump
  useEffect(() => {
    if (!focusRequest) return;
    const pos = layout.nodeMap[focusRequest.nodeId];
    const el = containerRef.current;
    if (!pos || !el) return;
    const rect = el.getBoundingClientRect();
    setTransform((prev) => ({
      ...prev,
      x: rect.width / 2 - (pos.x + pos.width / 2) * prev.scale,
      y: rect.height / 2 - (pos.y + pos.height / 2) * prev.scale,
    }));
  }, [focusRequest, layout.nodeMap]);

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Only pan on background clicks (not buttons/inputs/nodes)
    const target = e.target as HTMLElement;
    if (target.closest('[data-mind-node="true"]') || target.closest('button') || target.closest('input')) {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        tx: transform.x,
        ty: transform.y,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      const distance = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const rect = e.currentTarget.getBoundingClientRect();
      pinchStartRef.current = {
        distance: Math.max(10, distance),
        scale: transform.scale,
        midX: (p1.x + p2.x) / 2 - rect.left,
        midY: (p1.y + p2.y) / 2 - rect.top,
        tx: transform.x,
        ty: transform.y,
      };
      panStartRef.current = null;
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Handle node reparenting drag
    if (dragOriginRef.current) {
      const origin = dragOriginRef.current;
      const dist = Math.hypot(e.clientX - origin.startX, e.clientY - origin.startY);
      if (!origin.moved && dist > 10) {
        origin.moved = true;
        setDraggingNodeId(origin.nodeId);
      }
      if (origin.moved) {
        setDragCursor({ x: e.clientX, y: e.clientY });
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const worldX = (e.clientX - rect.left - transform.x) / transform.scale;
          const worldY = (e.clientY - rect.top - transform.y) / transform.scale;
          let foundTarget: string | null = null;
          for (const candidate of layout.nodes) {
            if (candidate.id === origin.nodeId) continue;
            if (isDescendant(map.nodes, origin.nodeId, candidate.id)) continue;
            if (
              worldX >= candidate.x - 10 &&
              worldX <= candidate.x + candidate.width + 10 &&
              worldY >= candidate.y - 10 &&
              worldY <= candidate.y + candidate.height + 10
            ) {
              foundTarget = candidate.id;
              break;
            }
          }
          setDropTargetId(foundTarget);
        }
      }
      return;
    }

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const start = pinchStartRef.current;
      const nextScale = clamp(start.scale * (dist / start.distance), MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / start.scale;
      setTransform({
        scale: nextScale,
        x: start.midX - (start.midX - start.tx) * ratio,
        y: start.midY - (start.midY - start.ty) * ratio,
      });
    } else if (pointersRef.current.size === 1 && panStartRef.current) {
      const start = panStartRef.current;
      setTransform((prev) => ({
        ...prev,
        x: start.tx + (e.clientX - start.x),
        y: start.ty + (e.clientY - start.y),
      }));
    }
  };

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current) {
      const origin = dragOriginRef.current;
      if (origin.moved && dropTargetId) {
        onReparentNode(origin.nodeId, dropTargetId);
      }
      dragOriginRef.current = null;
      setDraggingNodeId(null);
      setDropTargetId(null);
      setDragCursor(null);
    }

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      panStartRef.current = null;
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;

    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      setTransform((prev) => {
        const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
        const ratio = nextScale / prev.scale;
        return {
          scale: nextScale,
          x: pointerX - (pointerX - prev.x) * ratio,
          y: pointerY - (pointerY - prev.y) * ratio,
        };
      });
    }
  };

  const zoomBy = (factor: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setTransform((prev) => {
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const toggleExpandedNote = (nodeId: string) => {
    setExpandedNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const canvasPatternClass =
    palette.canvasPattern === 'dots'
      ? 'mf-canvas-dots'
      : palette.canvasPattern === 'lined'
        ? 'mf-canvas-lined'
        : palette.canvasPattern === 'grid'
          ? 'mf-canvas-grid'
          : 'mf-canvas-clean';

  const nodeShadowClass = `mf-node-${map.theme}`;

  const renderNodeCard = (pos: PositionedNode) => {
    const { node } = pos;
    const isRoot = pos.depth === 0;
    const isSelected = selectedNodeId === node.id;
    const isEditing = editingNodeId === node.id;
    const isMatch = searchMatchIds.has(node.id);
    const isDropTarget = dropTargetId === node.id;
    const isDragging = draggingNodeId === node.id;
    const fontPx = getFontSizePx(node.fontSize, isRoot);

    const fill = node.color ?? (isRoot ? palette.rootBg : palette.nodeBg);
    const textColor = node.color
      ? getReadableTextColor(node.color)
      : isRoot
        ? palette.rootText
        : palette.nodeText;
    const borderColor = isDropTarget
      ? '#10b981'
      : isSelected
        ? palette.selectedRing
        : node.color ?? (isRoot ? palette.rootBorder : pos.branchColor);

    const priorityMeta = PRIORITY_OPTIONS.find((p) => p.value === node.priority);
    const hasNotes = node.notes.trim().length > 0;
    const noteExpanded = expandedNoteIds.has(node.id);

    return (
      <div
        key={node.id}
        data-mind-node="true"
        data-node-id={node.id}
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        aria-label={`${node.emoji ? `${node.emoji} ` : ''}${node.text}`}
        onPointerDown={(e) => {
          if (isEditing) return;
          if ((e.target as HTMLElement).closest('button, a, input')) return;
          e.stopPropagation();
          onSelectNode(node.id);
          if (!isRoot && e.button === 0) {
            dragOriginRef.current = {
              nodeId: node.id,
              startX: e.clientX,
              startY: e.clientY,
              moved: false,
            };
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectNode(node.id);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onStartEditNode(node.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !isEditing) {
            e.preventDefault();
            onSelectNode(node.id);
          }
        }}
        className={`absolute select-none transition-shadow ${nodeShadowClass}`}
        style={{
          left: pos.x,
          top: pos.y,
          width: pos.width,
          minHeight: pos.height,
          borderRadius: `${palette.nodeRadius}px`,
          backgroundColor: fill,
          color: textColor,
          border: `${isRoot || palette.id === 'business' || isSelected || isDropTarget ? 2 : 1.5}px solid ${borderColor}`,
          boxShadow: isDropTarget
            ? '0 0 0 4px rgba(16, 185, 129, 0.35)'
            : isSelected
              ? `0 0 0 3px ${palette.selectedRing}44`
              : isMatch
                ? '0 0 0 3px rgba(245, 158, 11, 0.65)'
                : undefined,
          opacity: isDragging ? 0.55 : 1,
          cursor: isRoot ? 'pointer' : isDragging ? 'grabbing' : 'grab',
          padding: isRoot ? '11px 16px' : '9px 14px',
        }}
      >
        {node.imageDataUrl && (
          <img
            src={node.imageDataUrl}
            alt={node.text}
            className="mb-2 h-20 w-full rounded-lg object-cover"
            draggable={false}
          />
        )}

        {isEditing ? (
          <input
            type="text"
            aria-label="編輯節點內容"
            value={draftText}
            autoFocus
            maxLength={200}
            onChange={(e) => setDraftText(e.target.value)}
            onBlur={() => onFinishEditNode(node.id, draftText)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                onFinishEditNode(node.id, draftText);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onCancelEditNode();
              }
            }}
            className="w-full rounded border bg-white/95 px-1.5 py-0.5 text-center text-slate-900 outline-none"
            style={{ fontSize: `${fontPx}px` }}
          />
        ) : (
          <div
            className="flex items-center justify-center gap-1.5 text-center leading-snug break-words"
            style={{
              fontSize: `${fontPx}px`,
              fontWeight: isRoot ? 700 : 600,
            }}
          >
            {node.emoji && <span aria-hidden="true">{node.emoji}</span>}
            <span>{node.text || '未命名節點'}</span>
          </div>
        )}

        {/* Meta row: priority badge, tags, notes preview trigger, external link */}
        {(node.priority !== 'none' ||
          node.tags.length > 0 ||
          hasNotes ||
          node.link) && (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
            {priorityMeta && priorityMeta.value !== 'none' && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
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
                className="rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none"
                style={{
                  backgroundColor:
                    node.color || isRoot
                      ? 'rgba(255,255,255,0.2)'
                      : palette.surfaceMutedBg,
                  color:
                    node.color || isRoot ? textColor : palette.textSecondary,
                }}
              >
                #{tag}
              </span>
            ))}
            {hasNotes && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpandedNote(node.id);
                }}
                aria-label="展開或摺疊節點備註"
                title="點擊展開備註"
                className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor:
                    node.color || isRoot
                      ? 'rgba(255,255,255,0.22)'
                      : palette.surfaceMutedBg,
                  color:
                    node.color || isRoot ? textColor : palette.textSecondary,
                }}
              >
                <FileText className="h-2.5 w-2.5" />
                <span>備註</span>
              </button>
            )}
            {node.link && (
              <a
                href={node.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                aria-label="開啟節點超連結"
                title={node.link}
                className="inline-flex items-center rounded-full p-1"
                style={{
                  backgroundColor:
                    node.color || isRoot
                      ? 'rgba(255,255,255,0.22)'
                      : palette.surfaceMutedBg,
                  color:
                    node.color || isRoot ? textColor : palette.accentBg,
                }}
              >
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            )}
          </div>
        )}

        {/* Collapsible inline notes popover */}
        {hasNotes && noteExpanded && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-2 rounded-lg border p-2 text-left text-xs whitespace-pre-wrap leading-relaxed"
            style={{
              backgroundColor: palette.surfaceBg,
              borderColor: palette.surfaceBorder,
              color: palette.textPrimary,
            }}
          >
            {node.notes}
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={() => onOpenInspector(node.id)}
                className="text-[11px] font-semibold underline"
                style={{ color: palette.accentBg }}
              >
                編輯詳情
              </button>
            </div>
          </div>
        )}

        {/* Collapse / expand branch handle */}
        {node.childrenIds.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(node.id);
            }}
            aria-label={node.collapsed ? '展開子分支' : '收合子分支'}
            title={
              node.collapsed
                ? `展開 ${pos.hiddenDescendantCount} 個子節點`
                : '收合子分支'
            }
            className="absolute top-1/2 flex h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded-full border px-1 text-[10px] font-bold shadow-xs transition-transform hover:scale-110"
            style={{
              ...(pos.side === 'left'
                ? { left: -14 }
                : { right: -14 }),
              backgroundColor: node.collapsed ? pos.branchColor : palette.surfaceBg,
              color: node.collapsed
                ? getReadableTextColor(pos.branchColor)
                : palette.textPrimary,
              borderColor: pos.branchColor,
            }}
          >
            {node.collapsed ? (
              <span>+{pos.hiddenDescendantCount}</span>
            ) : pos.side === 'left' ? (
              <ChevronRight className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      data-testid="mindmap-canvas"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
      onWheel={handleWheel}
      className={`relative h-full w-full flex-1 touch-none overflow-hidden ${canvasPatternClass}`}
    >
      {/* Transformed world layer */}
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      >
        <svg
          className="pointer-events-none overflow-visible"
          width="1"
          height="1"
          style={{ position: 'absolute', left: 0, top: 0 }}
        >
          {layout.edges.map((edge) => (
            <path
              key={edge.id}
              d={edge.path}
              fill="none"
              stroke={edge.color}
              strokeWidth={edge.depth === 1 ? 3 : 2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={palette.edgeStyle === 'sketch' ? '6 3' : undefined}
              className={palette.edgeStyle === 'glow' ? 'mf-edge-glow' : undefined}
            />
          ))}
        </svg>

        {layout.nodes.map(renderNodeCard)}
      </div>

      {/* Drag ghost indicator when reparenting */}
      {draggingNodeId && dragCursor && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-lg"
          style={{
            left: dragCursor.x,
            top: dragCursor.y - 24,
            backgroundColor: palette.accentBg,
            color: palette.accentText,
            borderColor: palette.surfaceBorder,
          }}
        >
          {dropTargetId
            ? `放開以移動到「${map.nodes[dropTargetId]?.text ?? ''}」底下`
            : `拖曳節點「${map.nodes[draggingNodeId]?.text ?? ''}」至目標節點`}
        </div>
      )}

      {/* Subtle shortcut & gesture hint */}
      <div
        className="pointer-events-none absolute top-3 left-3 hidden rounded-lg border px-2.5 py-1.5 text-[11px] backdrop-blur-xs md:block"
        style={{
          backgroundColor: `${palette.surfaceBg}d9`,
          borderColor: palette.surfaceBorder,
          color: palette.textSecondary,
        }}
      >
        雙擊編輯 · Tab 子節點 · Enter 同層 · 拖曳節點改階層 · 滾輪縮放
      </div>

      {/* Zoom controls */}
      <div
        className="absolute right-3 bottom-20 z-20 flex items-center gap-1 rounded-xl border p-1 shadow-md sm:bottom-24"
        style={{
          backgroundColor: palette.surfaceBg,
          borderColor: palette.surfaceBorder,
          color: palette.textPrimary,
        }}
      >
        <button
          type="button"
          onClick={() => zoomBy(0.85)}
          aria-label="縮小畫布"
          className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-75"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-11 text-center text-xs font-semibold tabular-nums">
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          aria-label="放大畫布"
          className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-75"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={fitToView}
          aria-label="置中並適應畫面"
          title="置中並適應畫面"
          className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-75"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
