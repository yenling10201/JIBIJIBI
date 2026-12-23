import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ImagePlus,
  Link2,
  Loader2,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { sanitizeUrl, type NodePatch } from '../domain/mindMapOps';
import {
  FONT_SIZE_OPTIONS,
  MIND_THEMES,
  NODE_COLOR_SWATCHES,
  PRIORITY_OPTIONS,
  QUICK_EMOJIS,
} from '../domain/themes';
import type { MindNode, MindTheme } from '../domain/types';
import { compressImageFile } from '../export/exportMindMap';

interface NodeInspectorModalProps {
  node: MindNode | null;
  theme: MindTheme;
  open: boolean;
  aiNotesLoading: boolean;
  onClose: () => void;
  onPatchNode: (nodeId: string, patch: NodePatch) => void;
  onGenerateAiNotes: (nodeId: string) => void;
}

export function NodeInspectorModal({
  node,
  theme,
  open,
  aiNotesLoading,
  onClose,
  onPatchNode,
  onGenerateAiNotes,
}: NodeInspectorModalProps) {
  const palette = MIND_THEMES[theme];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tagInput, setTagInput] = useState('');
  const [linkDraft, setLinkDraft] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && node) {
      if (!dialog.open) {
        dialog.showModal();
      }
      setLinkDraft(node.link);
      setLinkError(null);
      setImageError(null);
      setTagInput('');
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, node]);

  const handleAddTag = () => {
    if (!node) return;
    const clean = tagInput.trim();
    if (!clean) return;
    if (!node.tags.includes(clean)) {
      onPatchNode(node.id, { tags: [...node.tags, clean] });
    }
    setTagInput('');
  };

  const handleCommitLink = () => {
    if (!node) return;
    const trimmed = linkDraft.trim();
    if (!trimmed) {
      setLinkError(null);
      onPatchNode(node.id, { link: '' });
      return;
    }
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const valid = sanitizeUrl(candidate);
    if (!valid) {
      setLinkError('請輸入有效的 http:// 或 https:// 網址');
      return;
    }
    setLinkError(null);
    setLinkDraft(valid);
    onPatchNode(node.id, { link: valid });
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!node) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError(null);
    try {
      const compressed = await compressImageFile(file);
      onPatchNode(node.id, { imageDataUrl: compressed });
    } catch (err) {
      setImageError(err instanceof Error ? err.message : '圖片處理失敗');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="inspector-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto w-[min(34rem,94vw)] max-h-[88dvh] rounded-2xl border p-0 shadow-2xl"
      style={{
        backgroundColor: palette.surfaceBg,
        borderColor: palette.surfaceBorder,
        color: palette.textPrimary,
      }}
    >
      {open && node && (
        <div className="flex max-h-[88dvh] flex-col">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: palette.surfaceBorder }}
          >
            <h1 id="inspector-title" className="text-base font-bold">
              節點詳情與自訂樣式
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉節點詳情"
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: palette.surfaceMutedBg,
                borderColor: palette.surfaceBorder,
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 overflow-y-auto px-5 py-4 text-sm">
            {/* Node title */}
            <div>
              <label
                htmlFor="inspector-node-text"
                className="mb-1 block text-xs font-semibold"
                style={{ color: palette.textSecondary }}
              >
                節點文字
              </label>
              <input
                id="inspector-node-text"
                type="text"
                autoFocus
                maxLength={200}
                value={node.text}
                onChange={(e) => onPatchNode(node.id, { text: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-sm font-medium"
                style={{
                  backgroundColor: palette.surfaceMutedBg,
                  borderColor: palette.surfaceBorder,
                  color: palette.textPrimary,
                }}
              />
            </div>

            {/* Emoji picker */}
            <div>
              <span
                className="mb-1.5 block text-xs font-semibold"
                style={{ color: palette.textSecondary }}
              >
                Emoji 圖示
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPatchNode(node.id, { emoji: '' })}
                  className="rounded-lg border px-2 py-1 text-xs"
                  style={{
                    backgroundColor: !node.emoji
                      ? palette.accentBg
                      : palette.surfaceMutedBg,
                    color: !node.emoji ? palette.accentText : palette.textPrimary,
                    borderColor: palette.surfaceBorder,
                  }}
                >
                  無
                </button>
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onPatchNode(node.id, { emoji: em })}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border text-base transition-transform hover:scale-110"
                    style={{
                      backgroundColor:
                        node.emoji === em
                          ? palette.accentBg
                          : palette.surfaceMutedBg,
                      borderColor:
                        node.emoji === em
                          ? palette.selectedRing
                          : palette.surfaceBorder,
                    }}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {/* Priority & Font Size */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: palette.textSecondary }}
                >
                  優先級徽章
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PRIORITY_OPTIONS.map((opt) => {
                    const active = node.priority === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onPatchNode(node.id, { priority: opt.value })
                        }
                        className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                        style={
                          active
                            ? {
                                backgroundColor:
                                  opt.value === 'none'
                                    ? palette.accentBg
                                    : opt.badgeBg,
                                color:
                                  opt.value === 'none'
                                    ? palette.accentText
                                    : opt.badgeText,
                                borderColor: 'transparent',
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
                    );
                  })}
                </div>
              </div>

              <div>
                <span
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: palette.textSecondary }}
                >
                  字體大小
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {FONT_SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onPatchNode(node.id, { fontSize: opt.value })
                      }
                      className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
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
            </div>

            {/* Individual node color */}
            <div>
              <span
                className="mb-1.5 block text-xs font-semibold"
                style={{ color: palette.textSecondary }}
              >
                單獨節點顏色
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {NODE_COLOR_SWATCHES.map((swatch) => {
                  const active = node.color === swatch.value;
                  return (
                    <button
                      key={swatch.label}
                      type="button"
                      onClick={() =>
                        onPatchNode(node.id, { color: swatch.value })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
                      style={{
                        backgroundColor: active
                          ? palette.surfaceMutedBg
                          : 'transparent',
                        borderColor: active
                          ? palette.selectedRing
                          : palette.surfaceBorder,
                      }}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border"
                        style={{
                          backgroundColor: swatch.value ?? palette.nodeBg,
                          borderColor: palette.surfaceBorder,
                        }}
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs">
                  <span>自訂</span>
                  <input
                    type="color"
                    aria-label="自訂節點顏色"
                    value={node.color ?? '#2563eb'}
                    onChange={(e) =>
                      onPatchNode(node.id, { color: e.target.value })
                    }
                    className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            </div>

            {/* Tags */}
            <div>
              <label
                htmlFor="inspector-tag-input"
                className="mb-1.5 flex items-center gap-1 text-xs font-semibold"
                style={{ color: palette.textSecondary }}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>標籤（Tags）</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="inspector-tag-input"
                  type="text"
                  maxLength={24}
                  placeholder="輸入標籤後按 Enter（例如：考試重點）"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  className="flex-1 rounded-xl border px-3 py-1.5 text-xs"
                  style={{
                    backgroundColor: palette.surfaceMutedBg,
                    borderColor: palette.surfaceBorder,
                    color: palette.textPrimary,
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="rounded-xl px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: palette.accentBg,
                    color: palette.accentText,
                  }}
                >
                  加入
                </button>
              </div>
              {node.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {node.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: palette.surfaceMutedBg,
                        color: palette.textPrimary,
                      }}
                    >
                      #{tag}
                      <button
                        type="button"
                        aria-label={`移除標籤 ${tag}`}
                        onClick={() =>
                          onPatchNode(node.id, {
                            tags: node.tags.filter((t) => t !== tag),
                          })
                        }
                        className="hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Long-form notes with AI Note Generator */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="inspector-notes"
                  className="text-xs font-semibold"
                  style={{ color: palette.textSecondary }}
                >
                  備註與長文說明
                </label>
                <button
                  type="button"
                  disabled={aiNotesLoading}
                  onClick={() => onGenerateAiNotes(node.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-60"
                  style={{
                    backgroundColor: palette.accentBg,
                    color: palette.accentText,
                  }}
                >
                  {aiNotesLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{aiNotesLoading ? '生成中...' : 'AI 生成備註'}</span>
                </button>
              </div>
              <textarea
                id="inspector-notes"
                rows={5}
                maxLength={2000}
                placeholder="記錄讀書摘錄、想法補充或參考細節..."
                value={node.notes}
                onChange={(e) =>
                  onPatchNode(node.id, { notes: e.target.value })
                }
                className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed"
                style={{
                  backgroundColor: palette.surfaceMutedBg,
                  borderColor: palette.surfaceBorder,
                  color: palette.textPrimary,
                }}
              />
            </div>

            {/* Hyperlink */}
            <div>
              <label
                htmlFor="inspector-link"
                className="mb-1.5 flex items-center gap-1 text-xs font-semibold"
                style={{ color: palette.textSecondary }}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>超連結（URL）</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="inspector-link"
                  type="url"
                  placeholder="https://example.com"
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  onBlur={handleCommitLink}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      e.preventDefault();
                      handleCommitLink();
                    }
                  }}
                  className="flex-1 rounded-xl border px-3 py-1.5 text-xs"
                  style={{
                    backgroundColor: palette.surfaceMutedBg,
                    borderColor: palette.surfaceBorder,
                    color: palette.textPrimary,
                  }}
                />
                <button
                  type="button"
                  onClick={handleCommitLink}
                  className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: palette.surfaceMutedBg,
                    borderColor: palette.surfaceBorder,
                  }}
                >
                  套用
                </button>
              </div>
              {linkError && (
                <p className="mt-1 text-xs text-red-500" role="alert">
                  {linkError}
                </p>
              )}
            </div>

            {/* Compressed image upload */}
            <div>
              <span
                className="mb-1.5 flex items-center gap-1 text-xs font-semibold"
                style={{ color: palette.textSecondary }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>插入圖片（自動壓縮優化同步）</span>
              </span>
              {node.imageDataUrl ? (
                <div className="space-y-2">
                  <img
                    src={node.imageDataUrl}
                    alt="節點附圖預覽"
                    className="max-h-40 rounded-xl border object-contain"
                    style={{ borderColor: palette.surfaceBorder }}
                  />
                  <button
                    type="button"
                    onClick={() => onPatchNode(node.id, { imageDataUrl: '' })}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-red-500"
                    style={{ borderColor: palette.surfaceBorder }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>移除圖片</span>
                  </button>
                </div>
              ) : (
                <label
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-3.5 py-2 text-xs font-medium hover:opacity-80"
                  style={{
                    backgroundColor: palette.surfaceMutedBg,
                    borderColor: palette.surfaceBorder,
                  }}
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>選擇圖片上傳</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              )}
              {imageError && (
                <p className="mt-1 text-xs text-red-500" role="alert">
                  {imageError}
                </p>
              )}
            </div>
          </div>

          <div
            className="flex justify-end border-t px-5 py-3"
            style={{ borderColor: palette.surfaceBorder }}
          >
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: palette.accentBg,
                color: palette.accentText,
              }}
            >
              完成
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
