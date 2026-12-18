import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Check,
  Coins,
  KeyRound,
  Lock,
  Palette,
  PaintBucket,
  SprayCan,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BUYABLE_CARS,
  CAR_CATALOG,
  SECRET_CARS,
  getCarModelDef,
  type GarageStoreState,
} from '../game/garage';
import type { CarModelId, CustomLiveryData } from '../game/types';
import { PIXEL_PALETTE } from '../game/customLivery';
import { CarPreviewCanvas } from './CarPreviewCanvas';

interface GarageModalProps {
  garageStore: GarageStoreState;
  bodyColor: string;
  trimColor: string;
  customLivery: CustomLiveryData | null;
  driverName: string;
  onPurchaseCar: (carId: CarModelId) => void;
  onEquipCar: (carId: CarModelId) => void;
  onSprayPaint: (color: string) => void;
  onTriggerSecretVault: () => boolean;
  onOwnerUnlock: (secret: string) => Promise<void>;
  onOpenPaintStudio: () => void;
  onClose: () => void;
}

type GarageFilter = 'ALL' | 'BUYABLE' | 'SECRET';

export function GarageModal({
  garageStore,
  bodyColor,
  trimColor,
  customLivery,
  driverName,
  onPurchaseCar,
  onEquipCar,
  onSprayPaint,
  onTriggerSecretVault,
  onOwnerUnlock,
  onOpenPaintStudio,
  onClose,
}: GarageModalProps) {
  const [selectedCarId, setSelectedCarId] = useState<CarModelId>(
    garageStore.equippedCar
  );
  const [filter, setFilter] = useState<GarageFilter>('ALL');
  const [vaultClicks, setVaultClicks] = useState(0);
  const [coloringOpen, setColoringOpen] = useState(false);
  const [paintColor, setPaintColor] = useState(bodyColor);
  const [lastSprayedColor, setLastSprayedColor] = useState<string | null>(null);
  const [ownerPanelOpen, setOwnerPanelOpen] = useState(false);
  const [ownerSecret, setOwnerSecret] = useState('');
  const [ownerUnlockError, setOwnerUnlockError] = useState('');
  const [ownerUnlocking, setOwnerUnlocking] = useState(false);
  const [ownerUnlockComplete, setOwnerUnlockComplete] = useState(false);
  const [sprayEffect, setSprayEffect] = useState<{
    id: number;
    color: string;
  } | null>(null);
  const [isSpraying, setIsSpraying] = useState(false);
  const sprayEffectId = useRef(0);
  const sprayHoldTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!coloringOpen) {
      setPaintColor(bodyColor);
    }
  }, [bodyColor, coloringOpen]);

  useEffect(() => () => {
    if (sprayHoldTimerRef.current !== null) {
      window.clearTimeout(sprayHoldTimerRef.current);
    }
  }, []);

  const startSpraying = () => {
    if (isLockedSecret) return;
    if (sprayHoldTimerRef.current !== null) {
      window.clearTimeout(sprayHoldTimerRef.current);
    }
    sprayEffectId.current += 1;
    setIsSpraying(true);
    setSprayEffect({ id: sprayEffectId.current, color: paintColor });
    sprayHoldTimerRef.current = window.setTimeout(() => {
      onSprayPaint(paintColor);
      setLastSprayedColor(paintColor);
      setIsSpraying(false);
      sprayHoldTimerRef.current = null;
    }, 850);
  };

  const stopSpraying = () => {
    if (sprayHoldTimerRef.current !== null) {
      window.clearTimeout(sprayHoldTimerRef.current);
      sprayHoldTimerRef.current = null;
    }
    setIsSpraying(false);
  };

  const selectedDef = getCarModelDef(selectedCarId);
  const isUnlocked = garageStore.unlockedCars.includes(selectedCarId);
  const isEquipped = garageStore.equippedCar === selectedCarId;
  const isLockedSecret = Boolean(selectedDef.isSecret && !isUnlocked);
  const canAfford = !selectedDef.isSecret && garageStore.credits >= selectedDef.price;
  const missingCredits = Math.max(0, selectedDef.price - garageStore.credits);

  const unlockedSecretCount = SECRET_CARS.filter((c) =>
    garageStore.unlockedCars.includes(c.id)
  ).length;

  const visibleCars =
    filter === 'BUYABLE'
      ? BUYABLE_CARS
      : filter === 'SECRET'
        ? SECRET_CARS
        : CAR_CATALOG;

  // Secret keyboard code "APEX" inside the Garage unlocks Omega Prism
  useEffect(() => {
    let buffer = '';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        buffer = (buffer + e.key.toUpperCase()).slice(-4);
        if (buffer === 'APEX') {
          const unlocked = onTriggerSecretVault();
          if (unlocked) {
            setSelectedCarId('omega_prism');
          }
          buffer = '';
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onTriggerSecretVault]);

  const handleVaultTap = () => {
    const next = vaultClicks + 1;
    if (next >= 5) {
      setVaultClicks(0);
      const unlocked = onTriggerSecretVault();
      if (unlocked) {
        setSelectedCarId('omega_prism');
      }
    } else {
      setVaultClicks(next);
    }
  };

  const handleOwnerUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOwnerUnlocking(true);
    setOwnerUnlockError('');
    try {
      await onOwnerUnlock(ownerSecret);
      setOwnerSecret('');
      setOwnerUnlockComplete(true);
    } catch (error) {
      setOwnerUnlockError(
        error instanceof Error ? error.message : 'Owner unlock failed. Please try again.'
      );
    } finally {
      setOwnerUnlocking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1017]/92 p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl my-auto rounded-2xl bg-slate-900 border border-slate-700/90 p-5 sm:p-6 animate-pop-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="text-xs font-medium text-emerald-400 mb-0.5">
              Custom Garage · Cosmetic Chassis & Secret Vault
            </div>
            <h2 className="font-display text-3xl font-extrabold italic text-white leading-none">
              Custom Car Collection
            </h2>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                setOwnerPanelOpen((open) => !open);
                setOwnerUnlockError('');
              }}
              aria-expanded={ownerPanelOpen}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800/90 border border-amber-500/40 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
              title="Owner-only unlocks"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>Owner Access</span>
            </button>
            <button
              type="button"
              onClick={handleVaultTap}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800/90 border border-purple-500/40 text-xs font-semibold text-purple-300 transition-colors cursor-pointer"
              title="Garage Vault Seal"
            >
              <KeyRound className="w-3.5 h-3.5 text-purple-400" />
              <span className="font-mono-num">
                Vault {unlockedSecretCount}/{SECRET_CARS.length}
              </span>
            </button>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950 border border-amber-400/40 font-mono-num">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-extrabold text-amber-300">
                {garageStore.credits.toLocaleString()} CR
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
              aria-label="Close Custom Garage"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {ownerPanelOpen && (
          <form
            onSubmit={handleOwnerUnlock}
            className="mt-4 p-4 rounded-xl bg-amber-950/25 border border-amber-500/30 space-y-3"
          >
            <div>
              <div className="text-sm font-bold text-amber-100">Owner-only free unlock</div>
              <p className="text-xs text-slate-300 mt-1">
                Server-verified. Unlocks every car and achievement in this browser only.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={ownerSecret}
                onChange={(event) => setOwnerSecret(event.target.value)}
                autoComplete="off"
                maxLength={256}
                aria-label="Owner secret"
                placeholder="Enter your owner secret"
                className="min-w-0 flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={ownerUnlocking || ownerSecret.length === 0}
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 text-sm font-bold cursor-pointer"
              >
                {ownerUnlocking ? 'Verifying…' : 'Unlock Everything'}
              </button>
            </div>
            {ownerUnlockError && (
              <p className="text-xs text-rose-300" role="alert">{ownerUnlockError}</p>
            )}
            {ownerUnlockComplete && (
              <p className="text-xs text-emerald-300" role="status">
                All cars and achievements are unlocked for this browser.
              </p>
            )}
          </form>
        )}

        {/* Fair Play / Filter Bar */}
        <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-200 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Owner Car: fastest in the game and immune to rival abilities. Unlock it with 25 wins.
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer font-mono-num ${
                filter === 'ALL'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              All ({CAR_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('BUYABLE')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer font-mono-num ${
                filter === 'BUYABLE'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              Showroom ({BUYABLE_CARS.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('SECRET')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer font-mono-num ${
                filter === 'SECRET'
                  ? 'bg-purple-400 text-slate-950'
                  : 'bg-slate-900 text-purple-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>
                Secret ({unlockedSecretCount}/{SECRET_CARS.length})
              </span>
            </button>
          </div>
        </div>

        {/* Showroom Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 py-5">
          {/* Left: Selected Car Inspector */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-xl bg-slate-950/85 border border-slate-800 p-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span
                  className="text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1"
                  style={{ color: selectedDef.accentHex }}
                >
                  {selectedDef.isSecret && <Sparkles className="w-3.5 h-3.5" />}
                  {isLockedSecret ? 'Classified Secret' : selectedDef.category}
                </span>
                <span className="text-xs text-slate-400 truncate max-w-[140px]">
                  {driverName}
                </span>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0f172a] flex items-center justify-center mb-4">
                <div className={isLockedSecret ? 'brightness-0 opacity-30 blur-[2px] select-none' : ''}>
                  <CarPreviewCanvas
                    carModel={selectedCarId}
                    bodyColor={coloringOpen ? paintColor : bodyColor}
                    trimColor={trimColor}
                    customLivery={coloringOpen ? null : customLivery}
                    width={340}
                    height={146}
                    scale={3.5}
                  />
                </div>
                {sprayEffect && !isLockedSecret && (
                  <div
                    key={sprayEffect.id}
                    className="garage-spray-effect"
                    style={{
                      '--spray-color': sprayEffect.color,
                    } as CSSProperties}
                    onAnimationEnd={() => setSprayEffect(null)}
                    aria-hidden="true"
                  >
                    <span className="garage-spray-stream" />
                    <span className="garage-spray-can" aria-hidden="true">
                      <span className="garage-spray-nozzle" />
                      <SprayCan className="w-7 h-7" />
                    </span>
                    {Array.from({ length: 18 }, (_, index) => (
                      <span
                        key={index}
                        className="garage-spray-particle"
                        style={{
                          '--particle-index': index,
                        } as CSSProperties}
                      />
                    ))}
                  </div>
                )}
                {isLockedSecret && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/45">
                    <div className="w-10 h-10 rounded-full bg-slate-900/95 border border-purple-400/50 flex items-center justify-center text-purple-300">
                      <Lock className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold tracking-widest uppercase text-purple-200">
                      Classified Prototype
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <h3 className="font-display text-2xl font-extrabold italic text-white">
                  {isLockedSecret ? '??? · Secret Chassis' : selectedDef.name}
                </h3>
                <span className="font-mono-num text-sm font-bold text-amber-300">
                  {selectedDef.isSecret
                    ? isUnlocked
                      ? 'Secret'
                      : 'Locked'
                    : selectedDef.price === 0
                      ? 'Starter'
                      : `${selectedDef.price} CR`}
                </span>
              </div>

              {isLockedSecret ? (
                <div className="mt-2 p-3 rounded-lg bg-purple-500/10 border border-purple-500/30">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300 mb-1">
                    Unlock Clue
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {selectedDef.secretClue}
                  </p>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {selectedDef.tagline}
                </p>
              )}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
              {isEquipped ? (
                <div className="w-full py-3 px-4 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-sm font-bold flex items-center justify-center gap-2">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Equipped for Races</span>
                </div>
              ) : isUnlocked ? (
                <button
                  type="button"
                  onClick={() => onEquipCar(selectedCarId)}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-slate-950 text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Equip {selectedDef.name}</span>
                </button>
              ) : selectedDef.isSecret ? (
                <div className="w-full py-3 px-4 rounded-xl bg-purple-950/40 border border-purple-500/35 text-purple-200 text-xs font-semibold flex items-center justify-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-purple-400" />
                  <span>Secret Car · Complete unlock feat to claim</span>
                </div>
              ) : canAfford ? (
                <button
                  type="button"
                  onClick={() => onPurchaseCar(selectedCarId)}
                  className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 text-sm font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2 font-mono-num"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Buy & Equip · {selectedDef.price} CR</span>
                </button>
              ) : (
                <div className="w-full py-3 px-4 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-xs font-semibold flex items-center justify-center gap-2 font-mono-num">
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                  <span>Need {missingCredits} more CR · Race to earn credits</span>
                </div>
              )}

              <button
                type="button"
                onClick={onOpenPaintStudio}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Palette className="w-3.5 h-3.5 text-emerald-400" />
                <span>Customize Paint & Pixel Livery</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaintColor(bodyColor);
                  setColoringOpen((open) => !open);
                }}
                aria-expanded={coloringOpen}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-sky-200 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <PaintBucket className="w-3.5 h-3.5 text-sky-400" />
                <span>{coloringOpen ? 'Close Coloring' : 'Coloring'}</span>
              </button>

              {coloringOpen && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div>
                    <label
                      htmlFor="garage-paint-color"
                      className="block text-xs font-semibold text-slate-200 mb-1.5"
                    >
                      1. Choose a body color
                    </label>
                    <div className="grid grid-cols-7 gap-2 mb-3">
                      {PIXEL_PALETTE.map((color) => {
                        const active = paintColor.toLowerCase() === color.toLowerCase();
                        return (
                          <button
                            type="button"
                            key={color}
                            onClick={() => {
                              setPaintColor(color);
                              setLastSprayedColor(null);
                            }}
                            className={`h-8 rounded-md border transition-transform cursor-pointer ${
                              active
                                ? 'border-white scale-105 ring-2 ring-sky-400'
                                : 'border-slate-600 hover:scale-105'
                            }`}
                            style={{ backgroundColor: color }}
                            aria-label={`Choose ${color}`}
                            aria-pressed={active}
                            title={color}
                          />
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-semibold text-slate-400">Custom</span>
                      <input
                        id="garage-paint-color"
                        type="color"
                        value={paintColor}
                        onChange={(event) => {
                          setPaintColor(event.target.value);
                          setLastSprayedColor(null);
                        }}
                        className="h-10 w-14 rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                      />
                      <span className="font-mono-num text-sm font-bold uppercase text-slate-200">
                        {paintColor}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Spraying coats the whole car body in one color and replaces any pixel-art pattern.
                  </p>
                  <button
                    type="button"
                    onClick={(event) => {
                      if (event.detail === 0) startSpraying();
                    }}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      startSpraying();
                    }}
                    onPointerUp={stopSpraying}
                    onPointerCancel={stopSpraying}
                    onContextMenu={(event) => event.preventDefault()}
                    className={`w-full py-3 px-4 rounded-xl text-slate-950 text-sm font-extrabold transition-all cursor-crosshair select-none flex items-center justify-center gap-2 active:scale-[0.98] ${
                      isSpraying
                        ? 'bg-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.45)]'
                        : 'bg-sky-500 hover:bg-sky-400'
                    }`}
                    style={{ touchAction: 'none' }}
                  >
                    <SprayCan className="w-4 h-4" />
                    <span>{isSpraying ? 'Spraying… hold steady' : '2. Hold Spray Can &amp; Paint Car'}</span>
                  </button>
                  {lastSprayedColor && (
                    <p
                      className="text-center text-xs font-semibold text-emerald-300"
                      aria-live="polite"
                    >
                      Paint applied: {lastSprayedColor}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: 20-Car Catalog Grid */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start lg:max-h-[455px] lg:overflow-y-auto lg:pr-1.5">
            {visibleCars.map((car) => {
              const owned = garageStore.unlockedCars.includes(car.id);
              const equipped = garageStore.equippedCar === car.id;
              const selected = selectedCarId === car.id;
              const lockedSecret = Boolean(car.isSecret && !owned);
              const affordable = !car.isSecret && garageStore.credits >= car.price;

              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => setSelectedCarId(car.id)}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col gap-2 ${
                    selected
                      ? car.isSecret
                        ? 'bg-slate-800/95 border-purple-400'
                        : 'bg-slate-800/95 border-emerald-400'
                      : lockedSecret
                        ? 'bg-slate-950/70 border-purple-500/25 hover:border-purple-400/50'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-[#0f172a] flex items-center justify-center">
                    <div className={lockedSecret ? 'brightness-0 opacity-25 blur-[1.5px]' : ''}>
                      <CarPreviewCanvas
                        carModel={car.id}
                        bodyColor={bodyColor}
                        trimColor={trimColor}
                        customLivery={customLivery}
                        width={220}
                        height={76}
                        scale={2.05}
                      />
                    </div>
                    {lockedSecret && (
                      <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-slate-950/35 text-purple-300">
                        <Lock className="w-4 h-4" />
                        <span className="text-[11px] font-bold tracking-widest uppercase">
                          Secret
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                        {car.isSecret && (
                          <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                        )}
                        <span className="truncate">
                          {lockedSecret ? '??? · Classified' : car.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {lockedSecret ? car.secretUnlockLabel ?? 'Hidden Unlock' : car.category}
                      </div>
                    </div>

                    <div className="shrink-0 font-mono-num text-xs font-bold pt-0.5">
                      {equipped ? (
                        <span className="text-emerald-400">EQUIPPED</span>
                      ) : owned ? (
                        <span className={car.isSecret ? 'text-purple-300' : 'text-slate-300'}>
                          {car.isSecret ? 'UNLOCKED' : 'OWNED'}
                        </span>
                      ) : car.isSecret ? (
                        <span className="text-purple-400">SECRET</span>
                      ) : (
                        <span
                          className={
                            affordable ? 'text-amber-300' : 'text-slate-500'
                          }
                        >
                          {car.price} CR
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800 text-xs text-slate-400">
          <span>
            Unlocked {garageStore.unlockedCars.length}/{CAR_CATALOG.length} · Payouts: 1st 250 CR · 2nd 160 CR · 3rd 110 CR · 4th 75 CR
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
