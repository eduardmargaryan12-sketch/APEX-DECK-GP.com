import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  FlipVertical2,
  Grid,
  PaintBucket,
  Palette,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  PIXEL_PALETTE,
  computeLiverySummaryColors,
  createEmptyPixels,
  createTemplatePixels,
} from '../game/customLivery';
import {
  CAR_LIVERIES,
  CUSTOM_LIVERY_COLS,
  CUSTOM_LIVERY_ROWS,
  type CarLivery,
  type CarModelId,
  type CustomLiveryData,
} from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';

type EditorTool = 'brush' | 'eraser' | 'fill';

interface ProfileSettingsModalProps {
  driverName: string;
  liveryId: string;
  customLivery: CustomLiveryData;
  carModel?: CarModelId;
  extraLiveries?: CarLivery[];
  onSaveProfile: (params: {
    driverName: string;
    liveryId: string;
    customLivery: CustomLiveryData;
  }) => void;
  onClose: () => void;
}

export function ProfileSettingsModal({
  driverName,
  liveryId,
  customLivery,
  carModel = 'apex_gt',
  extraLiveries = [],
  onSaveProfile,
  onClose,
}: ProfileSettingsModalProps) {
  const [draftName, setDraftName] = useState(driverName);
  const [modeTab, setModeTab] = useState<'CUSTOM' | 'PRESET'>(
    liveryId === 'custom' ? 'CUSTOM' : 'CUSTOM'
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    liveryId === 'custom' ? CAR_LIVERIES[0].id : liveryId
  );

  const [draftLivery, setDraftLivery] = useState<CustomLiveryData>(() => ({
    baseColor: customLivery.baseColor,
    pixels: [...customLivery.pixels],
  }));
  const [undoStack, setUndoStack] = useState<CustomLiveryData[]>([]);
  const [tool, setTool] = useState<EditorTool>('brush');
  const [brushColor, setBrushColor] = useState<string>(PIXEL_PALETTE[3]);
  const [mirrorY, setMirrorY] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(true);

  const isPaintingRef = useRef(false);
  const strokeButtonRef = useRef<number>(0);
  const strokePushedHistoryRef = useRef(false);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const allPresets = useMemo(
    () => [...CAR_LIVERIES, ...extraLiveries],
    [extraLiveries]
  );

  const selectedPreset = useMemo(
    () => allPresets.find((l) => l.id === selectedPresetId) ?? CAR_LIVERIES[0],
    [allPresets, selectedPresetId]
  );

  const customSummary = useMemo(
    () => computeLiverySummaryColors(draftLivery),
    [draftLivery]
  );

  const pushUndoSnapshot = useCallback((snapshot: CustomLiveryData) => {
    setUndoStack((prev) => [
      ...prev.slice(-24),
      { baseColor: snapshot.baseColor, pixels: [...snapshot.pixels] },
    ]);
  }, []);

  const applyCellAction = useCallback(
    (col: number, row: number, activeTool: EditorTool, pushHistory: boolean) => {
      if (
        col < 0 ||
        col >= CUSTOM_LIVERY_COLS ||
        row < 0 ||
        row >= CUSTOM_LIVERY_ROWS
      ) {
        return;
      }

      setDraftLivery((prev) => {
        const idx = row * CUSTOM_LIVERY_COLS + col;

        if (activeTool === 'fill') {
          const targetColor = prev.pixels[idx];
          const fillColor = brushColor.toLowerCase();
          if (targetColor === fillColor) return prev;

          if (pushHistory) {
            pushUndoSnapshot(prev);
          }

          const nextPixels = [...prev.pixels];
          const queue: Array<[number, number]> = [[col, row]];
          const visited = new Set<number>();

          while (queue.length > 0) {
            const [cx, cy] = queue.shift()!;
            const cIdx = cy * CUSTOM_LIVERY_COLS + cx;
            if (visited.has(cIdx)) continue;
            visited.add(cIdx);
            if (nextPixels[cIdx] !== targetColor) continue;
            nextPixels[cIdx] = fillColor;
            if (mirrorY) {
              const mirrorRow = CUSTOM_LIVERY_ROWS - 1 - cy;
              nextPixels[mirrorRow * CUSTOM_LIVERY_COLS + cx] = fillColor;
            }
            if (cx > 0) queue.push([cx - 1, cy]);
            if (cx < CUSTOM_LIVERY_COLS - 1) queue.push([cx + 1, cy]);
            if (cy > 0) queue.push([cx, cy - 1]);
            if (cy < CUSTOM_LIVERY_ROWS - 1) queue.push([cx, cy + 1]);
          }
          return { ...prev, pixels: nextPixels };
        }

        const nextColor = activeTool === 'eraser' ? '' : brushColor.toLowerCase();
        const mirrorRow = CUSTOM_LIVERY_ROWS - 1 - row;
        const mirrorIdx = mirrorRow * CUSTOM_LIVERY_COLS + col;

        const mainChanged = prev.pixels[idx] !== nextColor;
        const mirrorChanged = mirrorY && prev.pixels[mirrorIdx] !== nextColor;
        if (!mainChanged && !mirrorChanged) return prev;

        if (pushHistory) {
          pushUndoSnapshot(prev);
        }

        const nextPixels = [...prev.pixels];
        nextPixels[idx] = nextColor;
        if (mirrorY) {
          nextPixels[mirrorIdx] = nextColor;
        }
        return { ...prev, pixels: nextPixels };
      });
    },
    [brushColor, mirrorY, pushUndoSnapshot]
  );

  const getCellFromPointer = (clientX: number, clientY: number): [number, number] | null => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX >= rect.right ||
      clientY < rect.top ||
      clientY >= rect.bottom
    ) {
      return null;
    }
    const col = Math.floor(((clientX - rect.left) / rect.width) * CUSTOM_LIVERY_COLS);
    const row = Math.floor(((clientY - rect.top) / rect.height) * CUSTOM_LIVERY_ROWS);
    if (
      col < 0 ||
      col >= CUSTOM_LIVERY_COLS ||
      row < 0 ||
      row >= CUSTOM_LIVERY_ROWS
    ) {
      return null;
    }
    return [col, row];
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;

    const effectiveTool: EditorTool = e.button === 2 ? 'eraser' : tool;
    if (effectiveTool === 'fill') {
      applyCellAction(cell[0], cell[1], 'fill', true);
      return;
    }

    isPaintingRef.current = true;
    strokeButtonRef.current = e.button;
    strokePushedHistoryRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    applyCellAction(cell[0], cell[1], effectiveTool, true);
    strokePushedHistoryRef.current = true;
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPaintingRef.current) return;
    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;
    const effectiveTool: EditorTool = strokeButtonRef.current === 2 ? 'eraser' : tool;
    if (effectiveTool === 'fill') return;
    applyCellAction(cell[0], cell[1], effectiveTool, !strokePushedHistoryRef.current);
    strokePushedHistoryRef.current = true;
  };

  const handleGridPointerUp = () => {
    isPaintingRef.current = false;
    strokePushedHistoryRef.current = false;
  };

  const handleUndo = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setDraftLivery({ baseColor: last.baseColor, pixels: [...last.pixels] });
      return prev.slice(0, -1);
    });
  };

  const handleClearCanvas = () => {
    pushUndoSnapshot(draftLivery);
    setDraftLivery((prev) => ({ ...prev, pixels: createEmptyPixels() }));
  };

  const handleApplyTemplate = (
    template: 'stripes' | 'checker' | 'bolt' | 'flames' | 'blank'
  ) => {
    pushUndoSnapshot(draftLivery);
    const tpl = createTemplatePixels(template, draftLivery.baseColor, brushColor);
    setDraftLivery(tpl);
  };

  const handleBaseColorChange = (color: string) => {
    pushUndoSnapshot(draftLivery);
    setDraftLivery((prev) => ({ ...prev, baseColor: color.toLowerCase() }));
  };

  const handleSave = () => {
    const cleanName = draftName.trim().slice(0, 14) || 'Driver';
    onSaveProfile({
      driverName: cleanName,
      liveryId: modeTab === 'CUSTOM' ? 'custom' : selectedPresetId,
      customLivery: draftLivery,
    });
  };

  const paintedPixelCount = draftLivery.pixels.filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1017]/92 p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto rounded-2xl bg-slate-900 border border-slate-700/90 p-5 sm:p-6 animate-pop-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="text-xs font-medium text-emerald-400 mb-0.5">
              Profile Settings · Car Paint Studio
            </div>
            <h2 className="font-display text-3xl font-extrabold italic text-white leading-none">
              Driver Profile & Pixel Livery
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
            aria-label="Close Profile Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Driver Name + Mode Switch Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 py-4 border-b border-slate-800/80">
          <div className="flex-1 max-w-xs">
            <label
              htmlFor="profile-driver-name"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Driver Name
            </label>
            <input
              id="profile-driver-name"
              type="text"
              maxLength={14}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Your driver name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setModeTab('CUSTOM')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                modeTab === 'CUSTOM'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Custom Pixel Art</span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('PRESET')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                modeTab === 'PRESET'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Preset Colors ({allPresets.length})
            </button>
          </div>
        </div>

        {modeTab === 'CUSTOM' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 py-5">
            {/* Left: Pixel Canvas & Drawing Tools */}
            <div className="lg:col-span-7 space-y-3.5">
              {/* Drawing Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setTool('brush')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      tool === 'brush'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Draw</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('fill')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      tool === 'fill'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <PaintBucket className="w-3.5 h-3.5" />
                    <span>Fill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('eraser')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      tool === 'eraser'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Erase</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMirrorY((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      mirrorY
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                    title="Mirror strokes symmetrically across top and bottom halves of the car"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    <span>Mirror</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGuide((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      showGuide
                        ? 'bg-slate-800 border-slate-600 text-slate-200'
                        : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                    }`}
                    title="Toggle car windshield and chassis guide overlay"
                  >
                    <Grid className="w-3.5 h-3.5" />
                    <span>Guide</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={undoStack.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                    title="Undo last stroke"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 hover:border-rose-500/40 cursor-pointer whitespace-nowrap shrink-0"
                    title="Clear painted pixels"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Orientation & Grid Canvas */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 mb-2">
                  <span>Rear Wing</span>
                  <span className="font-mono-num">
                    {CUSTOM_LIVERY_COLS} × {CUSTOM_LIVERY_ROWS} px · {paintedPixelCount} painted
                  </span>
                  <span className="text-emerald-400">Front Nose →</span>
                </div>

                <div
                  ref={gridRef}
                  onPointerDown={handleGridPointerDown}
                  onPointerMove={handleGridPointerMove}
                  onPointerUp={handleGridPointerUp}
                  onPointerCancel={handleGridPointerUp}
                  onContextMenu={(e) => e.preventDefault()}
                  className="relative w-full aspect-[16/10] grid grid-cols-16 grid-rows-10 rounded-lg overflow-hidden border border-slate-700 select-none touch-none cursor-crosshair"
                  style={{
                    gridTemplateColumns: `repeat(${CUSTOM_LIVERY_COLS}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${CUSTOM_LIVERY_ROWS}, minmax(0, 1fr))`,
                    backgroundColor: draftLivery.baseColor,
                  }}
                >
                  {draftLivery.pixels.map((cellColor, idx) => (
                    <div
                      key={idx}
                      className="border-[0.5px] border-slate-950/25"
                      style={{
                        backgroundColor: cellColor || 'transparent',
                      }}
                    />
                  ))}

                  {/* Subtle chassis / canopy reference guide */}
                  {showGuide && (
                    <svg
                      viewBox="0 0 160 100"
                      className="pointer-events-none absolute inset-0 w-full h-full"
                      aria-hidden="true"
                    >
                      {/* Center symmetry line */}
                      <line
                        x1="0"
                        y1="50"
                        x2="160"
                        y2="50"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="0.7"
                        strokeDasharray="3 3"
                      />
                      {/* Canopy window outline matching drawCar */}
                      <rect
                        x="54"
                        y="16"
                        width="60"
                        height="68"
                        rx="12"
                        fill="rgba(15,23,42,0.16)"
                        stroke="rgba(255,255,255,0.38)"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                      />
                      {/* Nose taper guide */}
                      <path
                        d="M110 2 L156 16 L158 50 L156 84 L110 98"
                        fill="none"
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth="1"
                      />
                    </svg>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Click or drag to paint · Right-click erases</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500">Templates:</span>
                    {(
                      [
                        ['stripes', 'Stripes'],
                        ['checker', 'Checker'],
                        ['bolt', 'Bolt'],
                        ['flames', 'Flames'],
                      ] as const
                    ).map(([tplKey, label]) => (
                      <button
                        key={tplKey}
                        type="button"
                        onClick={() => handleApplyTemplate(tplKey)}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Live Car Preview & Color Palettes */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Live Top-Down Preview */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-slate-300">Live Track Preview</span>
                  <span className="text-[11px] text-slate-400 truncate max-w-[140px]">
                    {draftName.trim() || 'Driver'}
                  </span>
                </div>
                <div className="rounded-lg overflow-hidden border border-slate-800 flex items-center justify-center bg-[#0f172a]">
                  <CarPreviewCanvas
                    carModel={carModel}
                    bodyColor={customSummary.bodyColor}
                    trimColor={customSummary.trimColor}
                    customLivery={draftLivery}
                    width={300}
                    height={118}
                    scale={3.0}
                  />
                </div>
              </div>

              {/* Brush Color Palette */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">Brush Color</span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-slate-300 cursor-pointer">
                    <span>Custom</span>
                    <input
                      type="color"
                      value={brushColor}
                      onChange={(e) => {
                        setBrushColor(e.target.value);
                        if (tool === 'eraser') setTool('brush');
                      }}
                      className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                      aria-label="Pick custom brush hex color"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {PIXEL_PALETTE.map((hex) => {
                    const active = brushColor.toLowerCase() === hex.toLowerCase() && tool !== 'eraser';
                    const isDark = hex === '#09090b' || hex === '#1e293b' || hex === '#475569';
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          setBrushColor(hex);
                          if (tool === 'eraser') setTool('brush');
                        }}
                        className={`h-8 rounded-lg border-2 flex items-center justify-center transition-transform cursor-pointer ${
                          active ? 'border-white scale-105' : 'border-slate-700 hover:border-slate-500'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Select color ${hex}`}
                      >
                        {active && (
                          <Check
                            className={`w-3.5 h-3.5 stroke-[3] ${
                              isDark ? 'text-white' : 'text-slate-950'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Base Chassis Coat */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Chassis Base Coat
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-slate-300 cursor-pointer">
                    <span>Custom</span>
                    <input
                      type="color"
                      value={draftLivery.baseColor}
                      onChange={(e) => handleBaseColorChange(e.target.value)}
                      className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                      aria-label="Pick custom base coat hex color"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {PIXEL_PALETTE.slice(0, 7)
                    .concat(['#ffffff', '#1e293b', '#09090b'])
                    .map((hex) => {
                      const active = draftLivery.baseColor.toLowerCase() === hex.toLowerCase();
                      const isDark = hex === '#09090b' || hex === '#1e293b';
                      return (
                        <button
                          key={`base_${hex}`}
                          type="button"
                          onClick={() => handleBaseColorChange(hex)}
                          className={`h-7 rounded-lg border-2 flex items-center justify-center transition-transform cursor-pointer ${
                            active
                              ? 'border-white scale-105'
                              : 'border-slate-700 hover:border-slate-500'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Set base coat ${hex}`}
                        >
                          {active && (
                            <Check
                              className={`w-3 h-3 stroke-[3] ${
                                isDark ? 'text-white' : 'text-slate-950'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-5">
            <div className="text-xs text-slate-400 mb-3">
              Choose a preset factory or unlocked Daily Challenge livery, or switch to Custom Pixel Art to draw your own design.
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {allPresets.map((liv) => {
                const active = selectedPreset.id === liv.id;
                return (
                  <button
                    key={liv.id}
                    type="button"
                    onClick={() => setSelectedPresetId(liv.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-400'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="rounded-lg overflow-hidden mb-2 border border-slate-800 flex items-center justify-center bg-[#0f172a]">
                      <CarPreviewCanvas
                        carModel={carModel}
                        bodyColor={liv.bodyColor}
                        trimColor={liv.trimColor}
                        width={160}
                        height={74}
                        scale={2.0}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{liv.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <div className="text-xs text-slate-400">
            Applies to Solo Grand Prix, Daily Challenge, and Online Multiplayer
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>
                {modeTab === 'CUSTOM' ? 'Save & Equip Custom Livery' : 'Save Profile'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
