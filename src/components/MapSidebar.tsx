import { useEffect, useRef, useState } from 'react';
import { FilePlus2, Pencil, Trash2, X } from 'lucide-react';
import { MIND_THEMES } from '../domain/themes';
import type { MindMap, MindTheme } from '../domain/types';

interface MapSidebarProps {
  maps: MindMap[];
  activeMapId: string;
  theme: MindTheme;
  desktopOpen: boolean;
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  onSelectMap: (mapId: string) => void;
  onCreateMap: () => void;
  onRenameMap: (mapId: string, title: string) => void;
  onDeleteMap: (mapId: string) => void;
}

function MapListContent({
  maps,
  activeMapId,
  theme,
  onSelectMap,
  onCreateMap,
  onRenameMap,
  onDeleteMap,
  onCloseMobile,
}: {
  maps: MindMap[];
  activeMapId: string;
  theme: MindTheme;
  onSelectMap: (mapId: string) => void;
  onCreateMap: () => void;
  onRenameMap: (mapId: string, title: string) => void;
  onDeleteMap: (mapId: string) => void;
  onCloseMobile?: () => void;
}) {
  const palette = MIND_THEMES[theme];
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startRename = (map: MindMap) => {
    setRenamingId(map.id);
    setDraftName(map.title);
    setConfirmDeleteId(null);
  };

  const commitRename = (mapId: string) => {
    if (draftName.trim()) {
      onRenameMap(mapId, draftName.trim());
    }
    setRenamingId(null);
  };

  return (
    <div
      className="flex h-full flex-col"
      style={{
        backgroundColor: palette.surfaceBg,
        color: palette.textPrimary,
      }}
    >
      <div
        className="flex items-center justify-between border-b px-3.5 py-3"
        style={{ borderColor: palette.surfaceBorder }}
      >
        <div>
          <h2 className="text-sm font-bold">我的心智圖</h2>
          <p className="text-[11px]" style={{ color: palette.textSecondary }}>
            共 {maps.length} 張，不同主題分開管理
          </p>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="關閉心智圖側邊欄"
            autoFocus
            className="flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: palette.surfaceMutedBg,
              borderColor: palette.surfaceBorder,
            }}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onCreateMap();
            onCloseMobile?.();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold shadow-xs transition-opacity hover:opacity-90"
          style={{
            backgroundColor: palette.accentBg,
            color: palette.accentText,
          }}
        >
          <FilePlus2 className="h-4 w-4" />
          <span>新增空白心智圖</span>
        </button>
      </div>

      <ul className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
        {maps.map((map) => {
          const isActive = map.id === activeMapId;
          const mapPalette = MIND_THEMES[map.theme];
          const nodeCount = Object.keys(map.nodes).length;

          return (
            <li
              key={map.id}
              className="rounded-xl border transition-colors"
              style={{
                backgroundColor: isActive
                  ? palette.surfaceMutedBg
                  : 'transparent',
                borderColor: isActive
                  ? palette.selectedRing
                  : palette.surfaceBorder,
              }}
            >
              {renamingId === map.id ? (
                <div className="p-2">
                  <input
                    type="text"
                    aria-label="心智圖名稱"
                    value={draftName}
                    autoFocus
                    maxLength={120}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => commitRename(map.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        e.preventDefault();
                        commitRename(map.id);
                      } else if (e.key === 'Escape') {
                        setRenamingId(null);
                      }
                    }}
                    className="w-full rounded-md border px-2 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: palette.surfaceBg,
                      borderColor: palette.selectedRing,
                      color: palette.textPrimary,
                    }}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1 p-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMap(map.id);
                      onCloseMobile?.();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: mapPalette.rootBg }}
                        title={mapPalette.name}
                      />
                      <span className="truncate text-xs font-semibold">
                        {map.title}
                      </span>
                    </div>
                    <div
                      className="mt-1 text-[11px]"
                      style={{ color: palette.textSecondary }}
                    >
                      {nodeCount} 個節點 · {mapPalette.shortName}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => startRename(map)}
                      aria-label={`重新命名 ${map.title}`}
                      className="rounded-md p-1.5 opacity-70 hover:opacity-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === map.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteMap(map.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-md bg-red-600 px-2 py-1 text-[11px] font-semibold text-white"
                      >
                        確認刪除
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(map.id)}
                        aria-label={`刪除 ${map.title}`}
                        className="rounded-md p-1.5 text-red-500 opacity-75 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function MapSidebar({
  maps,
  activeMapId,
  theme,
  desktopOpen,
  mobileDrawerOpen,
  onCloseMobileDrawer,
  onSelectMap,
  onCreateMap,
  onRenameMap,
  onDeleteMap,
}: MapSidebarProps) {
  const palette = MIND_THEMES[theme];
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mobileDrawerOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [mobileDrawerOpen]);

  return (
    <>
      {desktopOpen && (
        <aside
          aria-label="心智圖清單"
          className="hidden w-64 shrink-0 border-r lg:block"
          style={{ borderColor: palette.surfaceBorder }}
        >
          <MapListContent
            maps={maps}
            activeMapId={activeMapId}
            theme={theme}
            onSelectMap={onSelectMap}
            onCreateMap={onCreateMap}
            onRenameMap={onRenameMap}
            onDeleteMap={onDeleteMap}
          />
        </aside>
      )}

      <dialog
        ref={dialogRef}
        aria-label="心智圖管理選單"
        onCancel={(e) => {
          e.preventDefault();
          onCloseMobileDrawer();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            onCloseMobileDrawer();
          }
        }}
        className="m-0 h-dvh max-h-none w-[min(19rem,84vw)] max-w-none border-0 bg-transparent p-0 shadow-2xl lg:hidden"
      >
        {mobileDrawerOpen && (
          <MapListContent
            maps={maps}
            activeMapId={activeMapId}
            theme={theme}
            onSelectMap={onSelectMap}
            onCreateMap={onCreateMap}
            onRenameMap={onRenameMap}
            onDeleteMap={onDeleteMap}
            onCloseMobile={onCloseMobileDrawer}
          />
        )}
      </dialog>
    </>
  );
}
