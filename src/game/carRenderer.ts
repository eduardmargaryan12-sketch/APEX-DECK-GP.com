import {
  CUSTOM_LIVERY_COLS,
  CUSTOM_LIVERY_ROWS,
  type CarModelId,
  type CustomLiveryData,
} from './types';

const customLiveryCanvasCache = new Map<string, HTMLCanvasElement>();

export function getCustomLiveryCanvas(livery: CustomLiveryData): HTMLCanvasElement {
  const key = `${livery.baseColor}|${livery.pixels.join(',')}`;
  const cached = customLiveryCanvasCache.get(key);
  if (cached) return cached;

  if (customLiveryCanvasCache.size > 24) {
    const firstKey = customLiveryCanvasCache.keys().next().value;
    if (firstKey !== undefined) customLiveryCanvasCache.delete(firstKey);
  }

  const canvas = document.createElement('canvas');
  canvas.width = CUSTOM_LIVERY_COLS;
  canvas.height = CUSTOM_LIVERY_ROWS;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = livery.baseColor || '#10b981';
    ctx.fillRect(0, 0, CUSTOM_LIVERY_COLS, CUSTOM_LIVERY_ROWS);
    for (let r = 0; r < CUSTOM_LIVERY_ROWS; r++) {
      for (let c = 0; c < CUSTOM_LIVERY_COLS; c++) {
        const px = livery.pixels[r * CUSTOM_LIVERY_COLS + c];
        if (px) {
          ctx.fillStyle = px;
          ctx.fillRect(c, r, 1, 1);
        }
      }
    }
  }
  customLiveryCanvasCache.set(key, canvas);
  return canvas;
}

export interface DrawCarChassisOptions {
  carModel?: CarModelId;
  bodyColor: string;
  trimColor: string;
  customLivery?: CustomLiveryData | null;
  number: string;
  steerAngle?: number;
  hitFlash?: boolean;
  isDark?: boolean;
  boostTimer?: number;
  slowTimer?: number;
  slowSourceName?: string;
  raceElapsed?: number;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildBodyPath(ctx: CanvasRenderingContext2D, model: CarModelId): void {
  ctx.beginPath();
  switch (model) {
    case 'owner_car': {
      ctx.moveTo(-25, -9);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-4, -11);
      ctx.lineTo(8, -13);
      ctx.lineTo(18, -9);
      ctx.lineTo(27, -4);
      ctx.quadraticCurveTo(29, 0, 27, 4);
      ctx.lineTo(18, 9);
      ctx.lineTo(8, 13);
      ctx.lineTo(-4, 11);
      ctx.lineTo(-14, 12);
      ctx.lineTo(-25, 9);
      ctx.lineTo(-19, 0);
      ctx.closePath();
      break;
    }
    case 'blade_f1': {
      // Narrow needle-nose F1 tub + flared sidepods
      ctx.moveTo(-20, -6.5);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-4, -10.5);
      ctx.lineTo(5, -9.5);
      ctx.lineTo(9, -4.2);
      ctx.lineTo(23, -2.5);
      ctx.lineTo(25, 0);
      ctx.lineTo(23, 2.5);
      ctx.lineTo(9, 4.2);
      ctx.lineTo(5, 9.5);
      ctx.lineTo(-4, 10.5);
      ctx.lineTo(-10, 8);
      ctx.lineTo(-20, 6.5);
      ctx.closePath();
      break;
    }
    case 'venom_hyper': {
      // Sharp angular wedge hypercar
      ctx.moveTo(-22, -11.5);
      ctx.lineTo(-7, -13);
      ctx.lineTo(8, -11.5);
      ctx.lineTo(22, -7.5);
      ctx.lineTo(26, 0);
      ctx.lineTo(22, 7.5);
      ctx.lineTo(8, 11.5);
      ctx.lineTo(-7, 13);
      ctx.lineTo(-22, 11.5);
      ctx.lineTo(-19.5, 0);
      ctx.closePath();
      break;
    }
    case 'drift_coupe': {
      // Widebody tuner coupe with flared wheel arches
      ctx.moveTo(-22, -11.5);
      ctx.lineTo(-16, -13.5);
      ctx.lineTo(-8, -13.5);
      ctx.lineTo(-4, -11.5);
      ctx.lineTo(8, -11.5);
      ctx.lineTo(12, -13.5);
      ctx.lineTo(19, -12.5);
      ctx.lineTo(23, -8.5);
      ctx.quadraticCurveTo(24.5, 0, 23, 8.5);
      ctx.lineTo(19, 12.5);
      ctx.lineTo(12, 13.5);
      ctx.lineTo(8, 11.5);
      ctx.lineTo(-4, 11.5);
      ctx.lineTo(-8, 13.5);
      ctx.lineTo(-16, 13.5);
      ctx.lineTo(-22, 11.5);
      ctx.closePath();
      break;
    }
    case 'cyber_proto': {
      // Futuristic LMP teardrop prototype enclosing fenders
      ctx.moveTo(-23, -10.5);
      ctx.lineTo(-16, -13);
      ctx.lineTo(14, -13);
      ctx.quadraticCurveTo(25.5, -9, 25.5, 0);
      ctx.quadraticCurveTo(25.5, 9, 14, 13);
      ctx.lineTo(-16, 13);
      ctx.lineTo(-23, 10.5);
      ctx.closePath();
      break;
    }
    case 'titan_muscle': {
      // Broad squared-off classic V8 muscle interceptor
      ctx.moveTo(-23, -12);
      ctx.lineTo(21, -12.5);
      ctx.lineTo(23.5, -10);
      ctx.lineTo(23.5, 10);
      ctx.lineTo(21, 12.5);
      ctx.lineTo(-23, 12);
      ctx.closePath();
      break;
    }
    case 'rally_buggy': {
      // Compact off-road desert buggy tub with tapered nose & wide rear cage
      ctx.moveTo(-20, -10.5);
      ctx.lineTo(-4, -10.5);
      ctx.lineTo(10, -7.5);
      ctx.lineTo(22, -4.5);
      ctx.lineTo(24, 0);
      ctx.lineTo(22, 4.5);
      ctx.lineTo(10, 7.5);
      ctx.lineTo(-4, 10.5);
      ctx.lineTo(-20, 10.5);
      ctx.closePath();
      break;
    }
    case 'retro_wedge': {
      // Sharp 80s wedge supercar with straight flat nose & flared rear haunches
      ctx.moveTo(-22.5, -13);
      ctx.lineTo(-2, -12);
      ctx.lineTo(23.5, -9);
      ctx.lineTo(24.5, 0);
      ctx.lineTo(23.5, 9);
      ctx.lineTo(-2, 12);
      ctx.lineTo(-22.5, 13);
      ctx.closePath();
      break;
    }
    case 'twin_catamaran': {
      // Twin-hull catamaran with split nose pontoons & center nose recess
      ctx.moveTo(-22, -11.5);
      ctx.lineTo(4, -12.5);
      ctx.lineTo(24.5, -10.5);
      ctx.lineTo(25, -5.5);
      ctx.lineTo(10, -4.5);
      ctx.lineTo(14, 0);
      ctx.lineTo(10, 4.5);
      ctx.lineTo(25, 5.5);
      ctx.lineTo(24.5, 10.5);
      ctx.lineTo(4, 12.5);
      ctx.lineTo(-22, 11.5);
      ctx.closePath();
      break;
    }
    case 'armored_truck': {
      // Heavy armored rig cab + reinforced flat rear deck
      ctx.moveTo(-23.5, -12.5);
      ctx.lineTo(20, -12.5);
      ctx.lineTo(23, -10.5);
      ctx.lineTo(23, 10.5);
      ctx.lineTo(20, 12.5);
      ctx.lineTo(-23.5, 12.5);
      ctx.closePath();
      break;
    }
    case 'stealth_jet': {
      // Faceted stealth delta-wing fighter car
      ctx.moveTo(-22, -13.5);
      ctx.lineTo(-8, -14);
      ctx.lineTo(4, -8.5);
      ctx.lineTo(14, -10);
      ctx.lineTo(17, -4.5);
      ctx.lineTo(26, 0);
      ctx.lineTo(17, 4.5);
      ctx.lineTo(14, 10);
      ctx.lineTo(4, 8.5);
      ctx.lineTo(-8, 14);
      ctx.lineTo(-22, 13.5);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      break;
    }
    case 'crown_royale': {
      // Sleek sculpted long-tail luxury hyper-tourer
      ctx.moveTo(-24, -9.5);
      ctx.quadraticCurveTo(-14, -13, 4, -12.5);
      ctx.quadraticCurveTo(22, -10.5, 25.5, 0);
      ctx.quadraticCurveTo(22, 10.5, 4, 12.5);
      ctx.quadraticCurveTo(-14, 13, -24, 9.5);
      ctx.closePath();
      break;
    }
    case 'nova_kart': {
      // Compact sprint kart frame with stepped sidepods & stub nose fairing
      ctx.moveTo(-18, -7.5);
      ctx.lineTo(-9, -11.5);
      ctx.lineTo(5, -11.5);
      ctx.lineTo(8, -5.5);
      ctx.lineTo(19, -5.5);
      ctx.quadraticCurveTo(22, 0, 19, 5.5);
      ctx.lineTo(8, 5.5);
      ctx.lineTo(5, 11.5);
      ctx.lineTo(-9, 11.5);
      ctx.lineTo(-18, 7.5);
      ctx.closePath();
      break;
    }
    case 'gt_le_mans': {
      // Muscular endurance GT3 wide-fender silhouette
      ctx.moveTo(-22.5, -12.5);
      ctx.lineTo(13, -13);
      ctx.lineTo(22.5, -10);
      ctx.quadraticCurveTo(25.5, 0, 22.5, 10);
      ctx.lineTo(13, 13);
      ctx.lineTo(-22.5, 12.5);
      ctx.closePath();
      break;
    }
    case 'monza_speedster': {
      // Coke-bottle open speedster with rounded nose & tapered tail
      ctx.moveTo(-22, -10);
      ctx.quadraticCurveTo(-10, -13, 0, -11);
      ctx.quadraticCurveTo(12, -13, 22, -8);
      ctx.quadraticCurveTo(25, 0, 22, 8);
      ctx.quadraticCurveTo(12, 13, 0, 11);
      ctx.quadraticCurveTo(-10, 13, -22, 10);
      ctx.closePath();
      break;
    }
    case 'hyper_vortex': {
      // Sculpted hourglass hypercar with deep venturi channels
      ctx.moveTo(-23, -12);
      ctx.lineTo(-10, -13.5);
      ctx.lineTo(0, -10);
      ctx.lineTo(12, -13);
      ctx.lineTo(23.5, -7);
      ctx.lineTo(26, 0);
      ctx.lineTo(23.5, 7);
      ctx.lineTo(12, 13);
      ctx.lineTo(0, 10);
      ctx.lineTo(-10, 13.5);
      ctx.lineTo(-23, 12);
      ctx.lineTo(-20, 0);
      ctx.closePath();
      break;
    }
    case 'phantom_zero': {
      // Razor stealth arrowhead with notched wingtips
      ctx.moveTo(-23, -14);
      ctx.lineTo(-12, -14.5);
      ctx.lineTo(-4, -9.5);
      ctx.lineTo(8, -9);
      ctx.lineTo(26.5, 0);
      ctx.lineTo(8, 9);
      ctx.lineTo(-4, 9.5);
      ctx.lineTo(-12, 14.5);
      ctx.lineTo(-23, 14);
      ctx.lineTo(-17, 0);
      ctx.closePath();
      break;
    }
    case 'chrono_hover': {
      // Wheelless anti-gravity hovercraft pod with twin front prongs
      ctx.moveTo(-22, -10);
      ctx.quadraticCurveTo(-12, -13.5, 6, -12.5);
      ctx.lineTo(24.5, -9.5);
      ctx.lineTo(25, -4.5);
      ctx.lineTo(14, -3.5);
      ctx.lineTo(16, 0);
      ctx.lineTo(14, 3.5);
      ctx.lineTo(25, 4.5);
      ctx.lineTo(24.5, 9.5);
      ctx.lineTo(6, 12.5);
      ctx.quadraticCurveTo(-12, 13.5, -22, 10);
      ctx.closePath();
      break;
    }
    case 'inferno_demon': {
      // Aggressive spiked hot-rod interceptor wedge
      ctx.moveTo(-23, -13);
      ctx.lineTo(6, -12);
      ctx.lineTo(19, -9.5);
      ctx.lineTo(25.5, -6);
      ctx.lineTo(23, 0);
      ctx.lineTo(25.5, 6);
      ctx.lineTo(19, 9.5);
      ctx.lineTo(6, 12);
      ctx.lineTo(-23, 13);
      ctx.lineTo(-20, 0);
      ctx.closePath();
      break;
    }
    case 'omega_prism': {
      // Faceted hexagonal diamond-prism prototype
      ctx.moveTo(-23, -8.5);
      ctx.lineTo(-12, -14);
      ctx.lineTo(10, -13.5);
      ctx.lineTo(25, -5.5);
      ctx.lineTo(26.5, 0);
      ctx.lineTo(25, 5.5);
      ctx.lineTo(10, 13.5);
      ctx.lineTo(-12, 14);
      ctx.lineTo(-23, 8.5);
      ctx.closePath();
      break;
    }
    case 'apex_gt':
    default: {
      ctx.moveTo(-22, -11);
      ctx.lineTo(10, -12.5);
      ctx.lineTo(23, -8.5);
      ctx.quadraticCurveTo(25, 0, 23, 8.5);
      ctx.lineTo(10, 12.5);
      ctx.lineTo(-22, 11);
      ctx.closePath();
      break;
    }
  }
}

export function drawCarChassis(
  ctx: CanvasRenderingContext2D,
  opts: DrawCarChassisOptions
): void {
  const model: CarModelId = opts.carModel ?? 'apex_gt';
  const steerAngle = opts.steerAngle ?? 0;
  const boostTimer = opts.boostTimer ?? 0;
  const slowTimer = opts.slowTimer ?? 0;
  const raceElapsed = opts.raceElapsed ?? 0;

  // Soft drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  drawRoundedRectPath(ctx, -21, -11, 47, 28, 7);
  ctx.fill();
  if (model === 'owner_car') {
    const ownerGlow = 0.18 + Math.sin(raceElapsed * 5) * 0.05;
    const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 31);
    glow.addColorStop(0, `rgba(250, 204, 21, ${ownerGlow})`);
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.1)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.fill();
  }

  // Suspension wishbones for Formula Blade, Dune Raider & Apex Kart Pro
  if (model === 'blade_f1' || model === 'rally_buggy' || model === 'nova_kart') {
    ctx.strokeStyle = model === 'rally_buggy' ? '#475569' : '#334155';
    ctx.lineWidth = model === 'rally_buggy' ? 2.4 : 2;
    ctx.beginPath();
    ctx.moveTo(-13, -14.5);
    ctx.lineTo(-10, -5);
    ctx.moveTo(-13, 14.5);
    ctx.lineTo(-10, 5);
    ctx.moveTo(13, -14);
    ctx.lineTo(10, -3.5);
    ctx.moveTo(13, 14);
    ctx.lineTo(10, 3.5);
    ctx.stroke();
  }

  // 4 wheels (or anti-grav repulsor pads on Chrono Mag-Lev)
  const drawWheel = (
    wx: number,
    wy: number,
    wAngle: number,
    len = 12,
    width = 6.8
  ) => {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(wAngle);
    ctx.fillStyle = '#09090b';
    drawRoundedRectPath(ctx, -len * 0.5, -width * 0.5, len, width, 2);
    ctx.fill();
    ctx.fillStyle =
      model === 'cyber_proto' || model === 'twin_catamaran' || model === 'hyper_vortex'
        ? '#38bdf8'
        : model === 'crown_royale' || model === 'omega_prism' || model === 'owner_car'
          ? '#fbbf24'
          : model === 'phantom_zero'
            ? '#a855f7'
            : model === 'inferno_demon'
              ? '#ef4444'
              : '#64748b';
    ctx.fillRect(-len * 0.22, -width * 0.18, len * 0.44, width * 0.36);
    ctx.restore();
  };

  if (model === 'chrono_hover') {
    const pulse = 0.72 + Math.sin(raceElapsed * 8) * 0.2;
    for (const [rx, ry] of [
      [-13, -13.5],
      [-13, 13.5],
      [13, -13.5],
      [13, 13.5],
    ]) {
      ctx.fillStyle = `rgba(34, 211, 238, ${0.32 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 7, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(rx, ry, 3.6, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (model === 'blade_f1') {
    drawWheel(-14, -14.5, 0, 13, 7.6);
    drawWheel(-14, 14.5, 0, 13, 7.6);
    drawWheel(13, -14, steerAngle, 12, 7);
    drawWheel(13, 14, steerAngle, 12, 7);
  } else if (model === 'nova_kart') {
    drawWheel(-12.5, -13.8, 0, 10.5, 7.2);
    drawWheel(-12.5, 13.8, 0, 10.5, 7.2);
    drawWheel(12, -13.2, steerAngle, 9.5, 6.2);
    drawWheel(12, 13.2, steerAngle, 9.5, 6.2);
  } else if (model === 'rally_buggy') {
    drawWheel(-13, -14.5, 0, 13.5, 8.2);
    drawWheel(-13, 14.5, 0, 13.5, 8.2);
    drawWheel(12.5, -14, steerAngle, 12.5, 7.6);
    drawWheel(12.5, 14, steerAngle, 12.5, 7.6);
  } else if (model === 'armored_truck') {
    drawWheel(-14, -14, 0, 15, 8.4);
    drawWheel(-14, 14, 0, 15, 8.4);
    drawWheel(13, -13.8, steerAngle, 12.5, 7.5);
    drawWheel(13, 13.8, steerAngle, 12.5, 7.5);
  } else if (model === 'titan_muscle' || model === 'retro_wedge' || model === 'inferno_demon') {
    drawWheel(-13, -14, 0, 13.5, 7.8);
    drawWheel(-13, 14, 0, 13.5, 7.8);
    drawWheel(13, -13.5, steerAngle, 12, 6.8);
    drawWheel(13, 13.5, steerAngle, 12, 6.8);
  } else {
    drawWheel(-13, -13.5, 0);
    drawWheel(-13, 13.5, 0);
    drawWheel(13, -13.5, steerAngle);
    drawWheel(13, 13.5, steerAngle);
  }

  // Wide F1 front wing / bullbar / Kart bumper underneath nose
  if (model === 'blade_f1') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(19, -15, 5, 30);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(22.5, -15, 2, 30);
  } else if (model === 'armored_truck') {
    // Steel front bullbar bumper
    ctx.fillStyle = '#475569';
    ctx.fillRect(22.5, -11.5, 3, 23);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(24.5, -9, 1.5, 18);
  } else if (model === 'nova_kart') {
    // Wraparound kart nerf bars & front crash hoop
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, -9);
    ctx.lineTo(22.5, -6);
    ctx.lineTo(22.5, 6);
    ctx.lineTo(18, 9);
    ctx.stroke();
  } else if (model === 'inferno_demon') {
    // Spiked twin-prong interceptor splitter
    ctx.fillStyle = '#09090b';
    ctx.fillRect(21.5, -9.5, 3.5, 19);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(24, -8, 2.2, 3);
    ctx.fillRect(24, 5, 2.2, 3);
  }

  // Sculpted chassis paint or clipped custom pixel livery
  if (opts.hitFlash) {
    ctx.fillStyle = '#ffffff';
    buildBodyPath(ctx, model);
    ctx.fill();
  } else if (opts.customLivery) {
    ctx.save();
    buildBodyPath(ctx, model);
    ctx.clip();
    const pxCanvas = getCustomLiveryCanvas(opts.customLivery);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pxCanvas, -23, -13.5, 49, 27);
    ctx.imageSmoothingEnabled = true;

    const shadeGrad = ctx.createLinearGradient(0, -13, 0, 13);
    shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    shadeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    shadeGrad.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(-24, -14, 51, 28);
    ctx.restore();
  } else {
    const bodyGrad = ctx.createLinearGradient(-22, -12, 22, 12);
    bodyGrad.addColorStop(0, opts.bodyColor);
    bodyGrad.addColorStop(0.55, opts.bodyColor);
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyGrad;
    buildBodyPath(ctx, model);
    ctx.fill();
  }

  // Subtle chassis outline for crisp contrast (glowing outline for Phantom X-0 & Omega Prism)
  ctx.strokeStyle =
    model === 'phantom_zero'
      ? 'rgba(168, 85, 247, 0.9)'
      : model === 'omega_prism'
        ? 'rgba(250, 204, 21, 0.85)'
      : model === 'owner_car'
        ? 'rgba(254, 240, 138, 0.95)'
        : 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = model === 'phantom_zero' || model === 'omega_prism' || model === 'owner_car' ? 1.8 : 1.1;
  buildBodyPath(ctx, model);
  ctx.stroke();

  // Racing stripes for preset solid liveries
  if (!opts.customLivery) {
    ctx.fillStyle = opts.trimColor;
    if (model === 'blade_f1' || model === 'rally_buggy' || model === 'nova_kart') {
      ctx.fillRect(-15, -1.6, 33, 3.2);
    } else if (model === 'titan_muscle' || model === 'armored_truck' || model === 'inferno_demon') {
      ctx.fillRect(-21, -4.5, 42, 3.1);
      ctx.fillRect(-21, 1.4, 42, 3.1);
    } else if (model === 'cyber_proto' || model === 'crown_royale' || model === 'hyper_vortex') {
      ctx.fillRect(-20, -1.5, 41, 3);
      ctx.fillStyle = model === 'crown_royale' ? 'rgba(251,191,36,0.55)' : 'rgba(255,255,255,0.45)';
      ctx.fillRect(-10, -11, 22, 1.5);
      ctx.fillRect(-10, 9.5, 22, 1.5);
    } else if (model === 'twin_catamaran' || model === 'chrono_hover') {
      ctx.fillRect(-16, -9.5, 38, 2);
      ctx.fillRect(-16, 7.5, 38, 2);
    } else if (model === 'stealth_jet' || model === 'phantom_zero') {
      ctx.fillStyle = model === 'phantom_zero' ? '#a855f7' : opts.trimColor;
      ctx.fillRect(-18, -1.4, 41, 2.8);
    } else if (model === 'omega_prism') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-20, -1.3, 43, 2.6);
    } else {
      ctx.fillRect(-19, -3.5, 40, 2.2);
      ctx.fillRect(-19, 1.3, 40, 2.2);
    }
  }

  // Model-specific aero details, hood vents, grilles & splitters
  switch (model) {
    case 'blade_f1': {
      // Halo bar + compact open-cockpit helmet
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -7, -4.5, 13, 9, 4);
      ctx.fill();
      ctx.fillStyle = opts.trimColor;
      ctx.beginPath();
      ctx.arc(-1, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-2, -4.2);
      ctx.moveTo(6, 0);
      ctx.lineTo(-2, 4.2);
      ctx.stroke();
      break;
    }
    case 'owner_car': {
      // Gold signature cockpit, crown spine, side fins, and white-hot light strips
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -9, -8, 21, 16, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.beginPath();
      ctx.moveTo(4, -6.5);
      ctx.lineTo(10, 0);
      ctx.lineTo(4, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-12, -9);
      ctx.lineTo(-4, -11);
      ctx.lineTo(6, -9);
      ctx.moveTo(-12, 9);
      ctx.lineTo(-4, 11);
      ctx.lineTo(6, 9);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(7, -1.5, 14, 3);
      ctx.fillRect(18, -7.5, 3.5, 3);
      ctx.fillRect(18, 4.5, 3.5, 3);
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(-9, -7);
      ctx.lineTo(-7, -1);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-7, 1);
      ctx.lineTo(-9, 7);
      ctx.lineTo(-3, 2);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-7, -4);
      ctx.lineTo(-2, -2);
      ctx.lineTo(1, 0);
      ctx.lineTo(-2, 2);
      ctx.lineTo(-7, 4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'venom_hyper': {
      // Carbon front splitter + dual NACA hood ducts + dorsal spine + sculpted cockpit
      ctx.fillStyle = '#09090b';
      ctx.fillRect(20, -8, 3.5, 16);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(9, -6.5, 6, 3);
      ctx.fillRect(9, 3.5, 6, 3);
      ctx.fillRect(-19, -1.5, 13, 3); // central aero spine

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-7, -7.5);
      ctx.lineTo(11, -6);
      ctx.lineTo(15, 0);
      ctx.lineTo(11, 6);
      ctx.lineTo(-7, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.beginPath();
      ctx.moveTo(4, -5.5);
      ctx.lineTo(12, 0);
      ctx.lineTo(4, 5.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'drift_coupe': {
      // Front aero canards + vented hood louvers + widebody side vents
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(20, -9.5, 3, 19);
      ctx.fillStyle = opts.trimColor;
      ctx.fillRect(19, -12, 3.5, 2);
      ctx.fillRect(19, 10, 3.5, 2);

      // Hood louver slats
      ctx.fillStyle = '#09090b';
      for (const lx of [10, 14]) {
        ctx.fillRect(lx, -6.5, 2.2, 4.5);
        ctx.fillRect(lx, 2, 2.2, 4.5);
      }

      // Canopy
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -7, -8.5, 16, 17, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.fillRect(2, -6.8, 5.5, 13.6);
      break;
    }
    case 'cyber_proto': {
      // Glowing nose light-bar + bubble canopy + shark fin
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -6, -7.5, 19, 15, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      drawRoundedRectPath(ctx, 2, -5.8, 9, 11.6, 5);
      ctx.fill();

      // Rear shark-fin stabilizer
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-22, -1.6, 16, 3.2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(21.5, -8.5, 2.2, 17);
      break;
    }
    case 'titan_muscle': {
      // Chrome grille + prominent supercharger hood blower + side exhaust tips
      ctx.fillStyle = '#09090b';
      ctx.fillRect(21, -10.5, 2.8, 21);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(22.5, -8, 1.5, 16);

      // Side-exit exhaust pipes
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-7, -14, 5, 2);
      ctx.fillRect(-7, 12, 5, 2);

      // Supercharger intake scoop
      ctx.fillStyle = '#1e293b';
      drawRoundedRectPath(ctx, 8, -4.5, 9, 9, 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(15.5, -3.5, 2, 7);

      // Muscle fastback glass
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -10, -8.5, 16, 17, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
      ctx.fillRect(0, -7, 4.5, 14);
      break;
    }
    case 'rally_buggy': {
      // Exposed tubular roll cage + roof rally lights + spare rear wheel
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, -6, -6.5, 14, 13, 3);
      ctx.stroke();

      // Roof light bar (4 amber lamps)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, -7, 3, 14);
      ctx.fillStyle = '#fde047';
      for (const ly of [-5, -1.8, 1.4, 4.6]) {
        ctx.fillRect(4.5, ly - 0.8, 1.8, 1.6);
      }

      // Rear-mounted spare off-road tire
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(-15, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(-15, 0, 2.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'retro_wedge': {
      // Pop-up headlight housings + triangular side intakes + louvered engine deck
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(15, -9.5, 5, 4.5);
      ctx.fillRect(15, 5, 5, 4.5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(-1, -11.8, 7, 2.4);
      ctx.fillRect(-1, 9.4, 7, 2.4);

      // Louvered rear engine deck slats
      ctx.fillStyle = '#09090b';
      for (const lx of [-18, -14.5, -11]) {
        ctx.fillRect(lx, -7, 2, 14);
      }

      // Angular wedge windshield & cockpit
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-7, -8);
      ctx.lineTo(13, -6.5);
      ctx.lineTo(15, 0);
      ctx.lineTo(13, 6.5);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.fillRect(5, -6, 6, 12);
      break;
    }
    case 'twin_catamaran': {
      // Central suspended cockpit pod + twin neon aero channels + rear bridge
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -7, -5.5, 19, 11, 5.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(6, 182, 212, 0.45)';
      drawRoundedRectPath(ctx, 1, -4, 9, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(16, -9.2, 6, 1.6);
      ctx.fillRect(16, 7.6, 6, 1.6);
      break;
    }
    case 'armored_truck': {
      // Heavy armored windshield visor + roof hatches + twin exhaust stacks
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, 2, -9.5, 12, 19, 2.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.fillRect(9.5, -7.8, 3.2, 15.6);

      // Twin exhaust stacks & armored cargo deck slats
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(-3, -10.5, 2.1, 0, Math.PI * 2);
      ctx.arc(-3, 10.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      for (const lx of [-18, -13, -8]) {
        ctx.fillRect(lx, -8.5, 2.8, 17);
      }
      break;
    }
    case 'stealth_jet': {
      // Faceted fighter canopy + angled V-tail fins + glowing intake trims
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(-4, -5.5);
      ctx.lineTo(14, -3.8);
      ctx.lineTo(19, 0);
      ctx.lineTo(14, 3.8);
      ctx.lineTo(-4, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(129, 140, 248, 0.48)';
      ctx.beginPath();
      ctx.moveTo(4, -3.8);
      ctx.lineTo(15, 0);
      ctx.lineTo(4, 3.8);
      ctx.closePath();
      ctx.fill();

      // Angled twin stabilizer fins
      ctx.fillStyle = opts.trimColor;
      ctx.fillRect(-20, -10.5, 9, 2);
      ctx.fillRect(-20, 8.5, 9, 2);
      break;
    }
    case 'crown_royale': {
      // Panoramic teardrop canopy + prestige crest grille + gold exhaust finisher
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(21.5, -7.5, 2.4, 15);
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -9, -8, 22, 16, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 243, 199, 0.34)';
      drawRoundedRectPath(ctx, -2, -6.2, 12, 12.4, 5.5);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-19, -2.5, 7, 5);
      break;
    }
    case 'nova_kart': {
      // Exposed kart engine block + racing bucket seat + steering column
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -9, -5, 13, 10, 3);
      ctx.fill();
      ctx.fillStyle = opts.trimColor;
      ctx.beginPath();
      ctx.arc(-2, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-15, -7, 4.5, 4.5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, -4, 7, 8);
      break;
    }
    case 'gt_le_mans': {
      // Carbon splitter + fender louvers + roof snorkel + endurance canopy
      ctx.fillStyle = '#09090b';
      ctx.fillRect(20, -10, 3.5, 20);
      ctx.fillStyle = '#0f172a';
      for (const lx of [12, 15.5]) {
        ctx.fillRect(lx, -10.5, 2, 3.2);
        ctx.fillRect(lx, 7.3, 2, 3.2);
      }
      drawRoundedRectPath(ctx, -7, -8.5, 18, 17, 4.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(147, 197, 253, 0.4)';
      drawRoundedRectPath(ctx, 2, -6.5, 7, 13, 3);
      ctx.fill();
      // Roof air snorkel
      ctx.fillStyle = opts.trimColor;
      ctx.fillRect(-12, -2, 8, 4);
      break;
    }
    case 'monza_speedster': {
      // Open-cockpit barchetta: twin aero windscreens, two seats, twin roll hoops
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -7, -8.5, 13, 17, 4);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      drawRoundedRectPath(ctx, -5, -7, 8, 5.5, 2);
      ctx.fill();
      drawRoundedRectPath(ctx, -5, 1.5, 8, 5.5, 2);
      ctx.fill();
      // Dual roll hoops & aero screens
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-6, -4.2, 2.8, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, 4.2, 2.8, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.fillRect(4.5, -7.2, 2.2, 5.8);
      ctx.fillRect(4.5, 1.4, 2.2, 5.8);
      break;
    }
    case 'hyper_vortex': {
      // Tear-drop canopy + glowing twin tailfin edges + active diffuser
      ctx.fillStyle = '#09090b';
      drawRoundedRectPath(ctx, -7, -7, 19, 14, 6.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(192, 132, 252, 0.42)';
      drawRoundedRectPath(ctx, 1, -5.2, 9, 10.4, 4.5);
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(-20, -10.5, 11, 1.8);
      ctx.fillRect(-20, 8.7, 11, 1.8);
      break;
    }
    case 'phantom_zero': {
      // Shadow-ops cockpit + violet plasma trim conduits
      ctx.fillStyle = '#050509';
      ctx.beginPath();
      ctx.moveTo(-5, -5.5);
      ctx.lineTo(13, -3.5);
      ctx.lineTo(18, 0);
      ctx.lineTo(13, 3.5);
      ctx.lineTo(-5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.52)';
      ctx.beginPath();
      ctx.moveTo(3, -3.5);
      ctx.lineTo(15, 0);
      ctx.lineTo(3, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(-16, -11.5, 8, 1.8);
      ctx.fillRect(-16, 9.7, 8, 1.8);
      break;
    }
    case 'chrono_hover': {
      // Anti-gravity glass pod + core reactor glow
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -8, -6.5, 20, 13, 6.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.5)';
      drawRoundedRectPath(ctx, 0, -4.8, 10, 9.6, 4.5);
      ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(-13, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'inferno_demon': {
      // Dual blower scoop + crimson engine glow vents + armored visor
      ctx.fillStyle = '#09090b';
      drawRoundedRectPath(ctx, 7, -5, 10, 10, 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(15.5, -3.8, 2.4, 7.6);
      ctx.fillRect(-19, -9, 9, 2);
      ctx.fillRect(-19, 7, 9, 2);
      ctx.fillStyle = '#0f172a';
      drawRoundedRectPath(ctx, -10, -8.5, 15, 17, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.fillRect(-1, -6.8, 4.5, 13.6);
      break;
    }
    case 'omega_prism': {
      // Geometric faceted crystal canopy + gold prism seams
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-12, -14);
      ctx.lineTo(0, 0);
      ctx.lineTo(-12, 14);
      ctx.moveTo(10, -13.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(10, 13.5);
      ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(-7, -7);
      ctx.lineTo(6, -6);
      ctx.lineTo(14, 0);
      ctx.lineTo(6, 6);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.beginPath();
      ctx.moveTo(0, -4.8);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 4.8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'apex_gt':
    default: {
      // Front splitter & sidepod vents
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(19, -9, 3.5, 18);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(-8, -11.5, 11, 2.5);
      ctx.fillRect(-8, 9, 11, 2.5);

      // Tinted glass canopy & specular highlight
      ctx.fillStyle = opts.customLivery ? 'rgba(15, 23, 42, 0.78)' : '#0f172a';
      drawRoundedRectPath(ctx, -6, -8.5, 18, 17, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.beginPath();
      ctx.moveTo(4, -7);
      ctx.lineTo(10, -6);
      ctx.lineTo(7, 5);
      ctx.lineTo(2, 5);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  // Car number on hood (positioned cleanly per silhouette)
  if (
    model !== 'titan_muscle' &&
    model !== 'inferno_demon' &&
    model !== 'blade_f1' &&
    model !== 'twin_catamaran' &&
    model !== 'stealth_jet' &&
    model !== 'phantom_zero' &&
    model !== 'chrono_hover'
  ) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '800 8px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.number, model === 'nova_kart' ? 13.5 : 16.5, 0.5);
  } else if (model === 'titan_muscle' || model === 'inferno_demon') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = '800 7.5px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.number, -15, 0.5);
  }

  // Rear spoiler wing tailored to each car model
  if (model === 'blade_f1') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-24.5, -14.5, 6, 29);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(-24.5, -14.5, 2.2, 29);
  } else if (model === 'nova_kart') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-20.5, -10.5, 3.5, 21);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(-20.5, -10.5, 1.5, 21);
  } else if (
    model === 'venom_hyper' ||
    model === 'stealth_jet' ||
    model === 'hyper_vortex' ||
    model === 'phantom_zero' ||
    model === 'owner_car'
  ) {
    // Split twin-blade spoiler
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-23.5, -13, 5, 10.5);
    ctx.fillRect(-23.5, 2.5, 5, 10.5);
    ctx.fillStyle = model === 'phantom_zero' ? '#a855f7' : model === 'owner_car' ? '#facc15' : opts.trimColor;
    ctx.fillRect(-23.5, -13, 2, 10.5);
    ctx.fillRect(-23.5, 2.5, 2, 10.5);
  } else if (
    model === 'drift_coupe' ||
    model === 'retro_wedge' ||
    model === 'gt_le_mans'
  ) {
    // Wide GT wing with endplates
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-24, -15.5, 5.5, 31);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(-24, -15.5, 2, 31);
    ctx.fillRect(-24.5, -16, 6.5, 2);
    ctx.fillRect(-24.5, 14, 6.5, 2);
  } else if (
    model === 'cyber_proto' ||
    model === 'twin_catamaran' ||
    model === 'chrono_hover'
  ) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-24, -13.5, 5, 27);
    ctx.fillStyle = model === 'chrono_hover' ? '#22d3ee' : '#38bdf8';
    ctx.fillRect(-24, -13.5, 1.8, 27);
  } else if (
    model === 'titan_muscle' ||
    model === 'armored_truck' ||
    model === 'inferno_demon'
  ) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-23.5, -12, 3.5, 24);
    ctx.fillStyle = model === 'inferno_demon' ? '#ef4444' : opts.trimColor;
    ctx.fillRect(-23.5, -12, 1.5, 24);
  } else if (model === 'rally_buggy' || model === 'monza_speedster') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-22.5, -11, 4, 22);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(-22.5, -11, 1.6, 22);
  } else if (model === 'crown_royale' || model === 'omega_prism') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-24.5, -12.5, 4.5, 25);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-24.5, -12.5, 1.8, 25);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-23.5, -13.5, 5.5, 27);
    ctx.fillStyle = opts.trimColor;
    ctx.fillRect(-23.5, -13.5, 2, 27);
  }

  // Headlights & glowing red brake taillights (with asphalt rear glow in dark weather)
  if (opts.isDark) {
    for (const ty of [-7, 7]) {
      const tailGlow = ctx.createRadialGradient(-24, ty, 1, -28, ty, 22);
      tailGlow.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
      tailGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = tailGlow;
      ctx.beginPath();
      ctx.arc(-28, ty, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (model !== 'blade_f1' && model !== 'nova_kart') {
    ctx.fillStyle =
      model === 'cyber_proto' || model === 'chrono_hover'
        ? '#bae6fd'
        : model === 'phantom_zero'
          ? '#d8b4fe'
          : model === 'owner_car'
            ? '#facc15'
          : '#fef9c3';
    ctx.fillRect(19.5, -9.5, 3, 4.5);
    ctx.fillRect(19.5, 5, 3, 4.5);
  }
  ctx.fillStyle =
    model === 'phantom_zero'
      ? '#c084fc'
      : model === 'chrono_hover'
        ? '#22d3ee'
        : model === 'owner_car'
          ? '#facc15'
          : '#ef4444';
  if (model === 'cyber_proto' || model === 'hyper_vortex') {
    ctx.fillRect(-22.5, -9.5, 2.2, 19);
  } else if (model === 'blade_f1' || model === 'nova_kart') {
    // Central rain/brake LED
    ctx.fillRect(model === 'nova_kart' ? -18.5 : -22.5, -2, 2.5, 4);
  } else {
    ctx.fillRect(-22.5, -9, 2.5, 4);
    ctx.fillRect(-22.5, 5, 2.5, 4);
  }

  // Twin Nitro Boost flame cones
  if (boostTimer > 0) {
    const flicker = 12 + Math.sin(raceElapsed * 48) * 5;
    for (const fyOff of model === 'blade_f1' ? [0] : [-5, 5]) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-23, fyOff - 3.5);
      ctx.lineTo(-23 - flicker * 1.35, fyOff);
      ctx.lineTo(-23, fyOff + 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-23, fyOff - 1.8);
      ctx.lineTo(-23 - flicker * 0.75, fyOff);
      ctx.lineTo(-23, fyOff + 1.8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Slowed aura tint
  if (slowTimer > 0) {
    ctx.strokeStyle = opts.slowSourceName === 'Frost' ? '#38bdf8' : '#f97316';
    ctx.lineWidth = 2.5;
    drawRoundedRectPath(ctx, -24, -14.5, 48, 29, 7);
    ctx.stroke();
  }
}
