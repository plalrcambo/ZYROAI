import { useEffect, useRef } from 'react';

const GLYPHS = ['.', '·', ':', '-', '=', '+', '*', '#'] as const;

interface AsciiWaveCanvasProps {
  className?: string;
}

interface Ripple {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strength: number;
}

/**
 * Lightweight interactive ASCII/dot-matrix wave background.
 * Tiny monochrome glyphs drift in soft waves and gently follow/ripple around mouse & touch movement.
 */
export function AsciiWaveCanvas({ className = '' }: AsciiWaveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;

    // Smooth pointer state + drifting trail particles so glyphs playfully chase cursor movement
    const pointer = { x: -9999, y: -9999, prevX: -9999, prevY: -9999, active: false };
    const ripples: Ripple[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (pointer.active) {
        const vx = Math.max(-24, Math.min(24, x - pointer.prevX));
        const vy = Math.max(-24, Math.min(24, y - pointer.prevY));
        if (Math.hypot(vx, vy) > 1.2) {
          ripples.push({ x, y, vx, vy, strength: 1 });
          if (ripples.length > 26) ripples.shift();
        }
      }
      pointer.prevX = x;
      pointer.prevY = y;
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;
    };

    const handleMouseMove = (e: MouseEvent) => onPointerMove(e.clientX, e.clientY);
    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) onPointerMove(touch.clientX, touch.clientY);
    };
    const handlePointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('touchend', handlePointerLeave);

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // Decay trailing cursor ripples
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const r = ripples[i];
        r.x += r.vx * 0.25;
        r.y += r.vy * 0.25;
        r.vx *= 0.9;
        r.vy *= 0.9;
        r.strength -= 0.022;
        if (r.strength <= 0.02) {
          ripples.splice(i, 1);
        }
      }

      const cellX = width < 640 ? 15 : 16;
      const cellY = width < 640 ? 15 : 16;
      const cols = Math.ceil(width / cellX) + 1;
      const rows = Math.ceil(height / cellY) + 1;
      const fontSize = width < 640 ? 11 : 12;

      ctx.font = `500 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const centerX = width * 0.5;
      const centerY = height * 0.48;
      const clearRadius = Math.min(width, height) * 0.2;

      for (let r = 0; r < rows; r += 1) {
        const baseY = r * cellY + cellY * 0.5;
        for (let c = 0; c < cols; c += 1) {
          const baseX = c * cellX + cellX * 0.5;

          // Layered organic horizontal drift waves matching subtle KHQR dot-matrix aesthetic
          const n1 = Math.sin(c * 0.14 + timeSec * 0.72 + Math.cos(r * 0.11 - timeSec * 0.4) * 1.4);
          const n2 = Math.cos(r * 0.18 - timeSec * 0.55 + Math.sin(c * 0.09 + timeSec * 0.35) * 1.5);
          const n3 = Math.sin((c + r) * 0.08 - timeSec * 0.42);
          let energy = (n1 * 0.42 + n2 * 0.35 + n3 * 0.23 + 1) * 0.5;

          // Softly clear right behind the center QR card so the card pops cleanly
          const distCenter = Math.hypot(baseX - centerX, baseY - centerY);
          const centerFade = Math.min(1, Math.max(0.18, (distCenter - clearRadius * 0.65) / (clearRadius * 1.35)));
          energy *= centerFade;

          let offsetX = 0;
          let offsetY = 0;
          let boost = 0;

          // Direct pointer pull / trailing particles following cursor smoothly
          if (pointer.active) {
            const dx = pointer.x - baseX;
            const dy = pointer.y - baseY;
            const dist = Math.hypot(dx, dy);
            if (dist < 135) {
              const force = (1 - dist / 135) ** 1.6;
              offsetX += dx * force * 0.18;
              offsetY += dy * force * 0.18;
              boost = Math.max(boost, force * 0.85);
            }
          }

          for (let i = 0; i < ripples.length; i += 1) {
            const rp = ripples[i];
            const dx = rp.x - baseX;
            const dy = rp.y - baseY;
            const dist = Math.hypot(dx, dy);
            const radius = 92;
            if (dist < radius) {
              const force = (1 - dist / radius) * rp.strength;
              offsetX += rp.vx * force * 0.35 + dx * force * 0.08;
              offsetY += rp.vy * force * 0.35 + dy * force * 0.08;
              boost = Math.max(boost, force * 0.72);
            }
          }

          const finalEnergy = Math.min(1, energy + boost);
          const glyphIdx = Math.min(
            GLYPHS.length - 1,
            Math.max(0, Math.floor(finalEnergy * (GLYPHS.length - 0.01)))
          );

          const alpha =
            boost > 0.08
              ? Math.min(0.68, 0.24 + boost * 0.44)
              : 0.08 + finalEnergy * 0.2;

          ctx.fillStyle = `rgba(100, 116, 139, ${alpha.toFixed(3)})`;
          ctx.fillText(GLYPHS[glyphIdx], baseX + offsetX, baseY + offsetY);
        }
      }
    };

    if (prefersReduced) {
      drawFrame(1.4);
    } else {
      const tick = (now: number) => {
        if (!lastTime) lastTime = now;
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += dt;
        drawFrame(elapsed);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('touchend', handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-full h-full pointer-events-none select-none ${className}`}
    />
  );
}
