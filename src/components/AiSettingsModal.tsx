import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { MIND_THEMES } from '../domain/themes';
import type { MindTheme } from '../domain/types';

interface AiSettingsModalProps {
  open: boolean;
  theme: MindTheme;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onClose: () => void;
}

export function AiSettingsModal({
  open,
  theme,
  apiKey,
  onSaveApiKey,
  onClose,
}: AiSettingsModalProps) {
  const palette = MIND_THEMES[theme];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(apiKey);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setDraft(apiKey);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, apiKey]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="ai-settings-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(28rem,92vw)] rounded-2xl border p-0 shadow-2xl"
      style={{
        backgroundColor: palette.surfaceBg,
        borderColor: palette.surfaceBorder,
        color: palette.textPrimary,
      }}
    >
      <div
        className="flex items-center justify-between border-b px-5 py-3.5"
        style={{ borderColor: palette.surfaceBorder }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: palette.accentBg }} />
          <h1 id="ai-settings-title" className="text-base font-bold">
            AI 靈感引擎設定
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉 AI 設定"
          className="flex h-8 w-8 items-center justify-center rounded-lg border"
          style={{
            backgroundColor: palette.surfaceMutedBg,
            borderColor: palette.surfaceBorder,
          }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveApiKey(draft.trim());
          onClose();
        }}
        className="space-y-4 px-5 py-4 text-xs"
      >
        <p className="leading-relaxed" style={{ color: palette.textSecondary }}>
          未填寫金鑰時，系統會自動使用內建的繁體中文結構化靈感框架；若填入您自己的 Gemini API 金鑰（僅暫存於本次瀏覽器分頁記憶體，不會寫入雲端資料庫），即可啟用即時 AI 腦力激盪與備註生成。
        </p>

        <div>
          <label
            htmlFor="gemini-api-key-input"
            className="mb-1.5 block font-semibold"
          >
            Gemini API Key（選填）
          </label>
          <input
            id="gemini-api-key-input"
            type="password"
            autoComplete="off"
            placeholder="AIza..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-xs"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
              color: palette.textPrimary,
            }}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          {apiKey && (
            <button
              type="button"
              onClick={() => {
                setDraft('');
                onSaveApiKey('');
                onClose();
              }}
              className="mr-auto rounded-xl border px-3 py-2 text-xs font-semibold text-red-500"
              style={{ borderColor: palette.surfaceBorder }}
            >
              清除金鑰
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-3.5 py-2 font-semibold"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            取消
          </button>
          <button
            type="submit"
            className="rounded-xl px-4 py-2 font-semibold"
            style={{
              backgroundColor: palette.accentBg,
              color: palette.accentText,
            }}
          >
            套用設定
          </button>
        </div>
      </form>
    </dialog>
  );
}
