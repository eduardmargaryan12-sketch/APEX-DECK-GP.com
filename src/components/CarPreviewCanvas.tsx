import { useEffect, useRef } from 'react';
import { drawCarChassis } from '../game/carRenderer';
import type { CarModelId, CustomLiveryData } from '../game/types';

interface CarPreviewCanvasProps {
  carModel?: CarModelId;
  bodyColor: string;
  trimColor: string;
  customLivery?: CustomLiveryData | null;
  carNumber?: string;
  width?: number;
  height?: number;
  scale?: number;
  showAsphalt?: boolean;
  className?: string;
}

export function CarPreviewCanvas({
  carModel = 'apex_gt',
  bodyColor,
  trimColor,
  customLivery,
  carNumber = '01',
  width = 180,
  height = 96,
  scale = 2.4,
  showAsphalt = true,
  className = '',
}: CarPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (showAsphalt) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.scale(scale, scale);

    drawCarChassis(ctx, {
      carModel,
      bodyColor,
      trimColor,
      customLivery,
      number: carNumber,
      steerAngle: 0,
    });

    ctx.restore();
  }, [carModel, bodyColor, trimColor, customLivery, carNumber, width, height, scale, showAsphalt]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={className}
      aria-label="Car livery preview"
    />
  );
}
