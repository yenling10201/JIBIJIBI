import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  ListTree,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Network,
  Palette,
  Redo2,
  Search,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { MIND_THEMES, THEME_LIST } from '../domain/themes';
import type { MindTheme, ViewMode } from '../domain/types';
import type { SyncStatus } from '../hooks/useMindMapWorkspace';

interface TopBarProps {
  mapTitle: string;
  theme: MindTheme;
  viewMode: ViewMode;
  canUndo: boolean;
  canRedo: boolean;
  searchQuery: string;
  searchMatchCount: number;
  activeSearchIndex: number;
  user: User | null;
  authLoading: boolean;
  syncStatus: SyncStatus;
  showOpenInBrowserHint: boolean;
  standaloneUrl: string;
  hasCustomGeminiKey: boolean;
  onToggleSidebar: () => void;
  onRenameActiveMap: (title: string) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangeTheme: (theme: MindTheme) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSearchChange: (q: string) => void;
  onSearchStep: (dir: 1 | -1) => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onOpenAiSettings: () => void;
  onSignInAndSync: () => void;
  onLogout: () => void;
}

export function TopBar({
  mapTitle,
  theme,
  viewMode,
  canUndo,
  canRedo,
  searchQuery,
  searchMatchCount,
  activeSearchIndex,
  user,
  authLoading,
  syncStatus,
  showOpenInBrowserHint,
  standaloneUrl,
  hasCustomGeminiKey,
  onToggleSidebar,
  onRenameActiveMap,
  onChangeViewMode,
  onChangeTheme,
  onUndo,
  onRedo,
  onSearchChange,
  onSearchStep,
  onExportSvg,
  onExportPng,
  onOpenAiSettings,
  onSignInAndSync,
  onLogout,
}: TopBarProps) {
  const palette = MIND_THEMES[theme];
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(mapTitle);
  const [openMenu, setOpenMenu] = useState<'theme' | 'export' | null>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftTitle(mapTitle);
  }, [mapTitle]);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        menuWrapRef.current &&
        !menuWrapRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  const commitTitle = () => {
    setEditingTitle(false);
    if (draftTitle.trim() && draftTitle.trim() !== mapTitle) {
      onRenameActiveMap(draftTitle.trim());
    } else {
      setDraftTitle(mapTitle);
    }
  };

  return (
    <header
      className="z-30 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 shadow-xs"
      style={{
        backgroundColor: palette.surfaceBg,
        borderColor: palette.surfaceBorder,
        color: palette.textPrimary,
      }}
    >
      {/* Left: Drawer button + brand + editable map title */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="切換心智圖列表"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-opacity hover:opacity-85"
          style={{
            backgroundColor: palette.surfaceMutedBg,
            borderColor: palette.surfaceBorder,
          }}
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <span
            className="hidden shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold tracking-wide sm:inline-flex"
            style={{
              backgroundColor: palette.accentBg,
              color: palette.accentText,
            }}
          >
            MindFlow
          </span>

          {editingTitle ? (
            <input
              type="text"
              aria-label="編輯心智圖標題"
              value={draftTitle}
              autoFocus
              maxLength={120}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  e.preventDefault();
                  commitTitle();
                } else if (e.key === 'Escape') {
                  setDraftTitle(mapTitle);
                  setEditingTitle(false);
                }
              }}
              className="w-36 rounded-md border px-2 py-1 text-sm font-semibold sm:w-48"
              style={{
                backgroundColor: palette.surfaceBg,
                borderColor: palette.selectedRing,
                color: palette.textPrimary,
              }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              title="點擊重新命名心智圖"
              className="max-w-[140px] truncate rounded-md px-1.5 py-1 text-left text-sm font-semibold hover:underline sm:max-w-[200px]"
            >
              {mapTitle}
            </button>
          )}
        </div>
      </div>

      {/* Center: View mode switch + Search bar */}
      <div className="order-3 flex w-full items-center gap-2 md:order-2 md:w-auto">
        <div
          role="tablist"
          aria-label="切換檢視模式"
          className="inline-flex shrink-0 rounded-lg border p-0.5"
          style={{
            backgroundColor: palette.surfaceMutedBg,
            borderColor: palette.surfaceBorder,
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'mindmap'}
            onClick={() => onChangeViewMode('mindmap')}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
            style={
              viewMode === 'mindmap'
                ? {
                    backgroundColor: palette.accentBg,
                    color: palette.accentText,
                  }
                : { color: palette.textSecondary }
            }
          >
            <Network className="h-3.5 w-3.5" />
            <span>心智圖</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'outline'}
            onClick={() => onChangeViewMode('outline')}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
            style={
              viewMode === 'outline'
                ? {
                    backgroundColor: palette.accentBg,
                    color: palette.accentText,
                  }
                : { color: palette.textSecondary }
            }
          >
            <ListTree className="h-3.5 w-3.5" />
            <span>文字大綱</span>
          </button>
        </div>

        <div
          className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border px-2 py-1 md:w-56 md:flex-none"
          style={{
            backgroundColor: palette.surfaceMutedBg,
            borderColor: palette.surfaceBorder,
          }}
        >
          <Search
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: palette.textSecondary }}
          />
          <input
            type="search"
            aria-label="搜尋節點關鍵字"
            placeholder="搜尋節點、標籤或備註..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.preventDefault();
                onSearchStep(e.shiftKey ? -1 : 1);
              }
            }}
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
            style={{ color: palette.textPrimary }}
          />
          {searchQuery && (
            <div className="flex shrink-0 items-center gap-0.5 text-[11px]">
              <span style={{ color: palette.textSecondary }}>
                {searchMatchCount > 0
                  ? `${activeSearchIndex + 1}/${searchMatchCount}`
                  : '0'}
              </span>
              {searchMatchCount > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="上一個搜尋結果"
                    onClick={() => onSearchStep(-1)}
                    className="rounded p-0.5 hover:opacity-75"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="下一個搜尋結果"
                    onClick={() => onSearchStep(1)}
                    className="rounded p-0.5 hover:opacity-75"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="清除搜尋"
                onClick={() => onSearchChange('')}
                className="rounded p-0.5 hover:opacity-75"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Undo/Redo + Theme + Export + AI Settings + Cloud Auth */}
      <div
        ref={menuWrapRef}
        className="order-2 flex items-center gap-1.5 md:order-3"
      >
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="復原"
            title="復原 (Ctrl/Cmd+Z)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-35"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="重做"
            title="重做 (Ctrl/Cmd+Shift+Z)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-35"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 4 Themes switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'theme' ? null : 'theme'))}
            aria-expanded={openMenu === 'theme'}
            aria-label="切換視覺風格"
            title="切換 4 種視覺風格"
            className="inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{palette.shortName}</span>
          </button>

          {openMenu === 'theme' && (
            <div
              className="absolute right-0 mt-1.5 w-64 rounded-xl border p-2 shadow-xl"
              style={{
                backgroundColor: palette.surfaceBg,
                borderColor: palette.surfaceBorder,
                color: palette.textPrimary,
              }}
            >
              <div
                className="px-2 py-1 text-[11px] font-semibold"
                style={{ color: palette.textSecondary }}
              >
                視覺風格（4 種模式）
              </div>
              <div className="mt-1 space-y-1">
                {THEME_LIST.map((item) => {
                  const active = item.id === theme;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onChangeTheme(item.id);
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg border p-2 text-left transition-colors"
                      style={{
                        backgroundColor: active
                          ? palette.surfaceMutedBg
                          : 'transparent',
                        borderColor: active
                          ? palette.selectedRing
                          : 'transparent',
                      }}
                    >
                      <span
                        className="mt-0.5 h-5 w-5 shrink-0 rounded-full border"
                        style={{
                          backgroundColor: item.canvasBg,
                          borderColor: item.rootBg,
                          boxShadow: `inset 0 0 0 3px ${item.rootBg}`,
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{item.name}</span>
                          {active && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <p
                          className="mt-0.5 text-[11px] leading-snug"
                          style={{ color: palette.textSecondary }}
                        >
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Export SVG / PNG */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((m) => (m === 'export' ? null : 'export'))
            }
            aria-expanded={openMenu === 'export'}
            aria-label="匯出心智圖"
            title="匯出高清 PNG 或 SVG"
            className="inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">匯出</span>
          </button>

          {openMenu === 'export' && (
            <div
              className="absolute right-0 mt-1.5 w-52 rounded-xl border p-1.5 shadow-xl"
              style={{
                backgroundColor: palette.surfaceBg,
                borderColor: palette.surfaceBorder,
                color: palette.textPrimary,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onExportPng();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:opacity-80"
                style={{ backgroundColor: palette.surfaceMutedBg }}
              >
                <span>高清圖片（PNG 2.5x）</span>
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onExportSvg();
                }}
                className="mt-1 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium hover:opacity-80"
              >
                <span>無損向量圖（SVG）</span>
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* AI settings button */}
        <button
          type="button"
          onClick={onOpenAiSettings}
          aria-label="AI 靈感引擎設定"
          title="AI 靈感引擎設定"
          className="inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium"
          style={{
            backgroundColor: hasCustomGeminiKey
              ? palette.accentBg
              : palette.surfaceMutedBg,
            color: hasCustomGeminiKey
              ? palette.accentText
              : palette.textPrimary,
            borderColor: palette.surfaceBorder,
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">AI</span>
        </button>

        {/* Cloud sync / Auth */}
        {authLoading ? (
          <span
            className="inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          </span>
        ) : user ? (
          <div className="flex items-center gap-1">
            <span
              className="hidden items-center gap-1 rounded-lg border px-2 py-1 text-xs sm:inline-flex"
              style={{
                backgroundColor: palette.surfaceMutedBg,
                borderColor: palette.surfaceBorder,
                color: palette.textSecondary,
              }}
              title={user.email ?? '已登入 Google 帳號'}
            >
              {syncStatus === 'syncing' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : syncStatus === 'error' ? (
                <CloudOff className="h-3.5 w-3.5 text-red-500" />
              ) : (
                <Cloud className="h-3.5 w-3.5 text-emerald-500" />
              )}
              <span className="max-w-[90px] truncate">
                {syncStatus === 'syncing'
                  ? '同步中'
                  : syncStatus === 'error'
                    ? '同步異常'
                    : '已同步'}
              </span>
            </span>
            <button
              type="button"
              onClick={onLogout}
              aria-label="登出帳號"
              title={`登出 (${user.email ?? 'Google'})`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: palette.surfaceMutedBg,
                borderColor: palette.surfaceBorder,
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : showOpenInBrowserHint ? (
          <a
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
            style={{
              backgroundColor: palette.accentBg,
              color: palette.accentText,
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open in Browser to Sign In</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={onSignInAndSync}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: palette.accentBg,
              color: palette.accentText,
            }}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">雲端同步登入</span>
            <span className="sm:hidden">登入</span>
          </button>
        )}
      </div>
    </header>
  );
}
