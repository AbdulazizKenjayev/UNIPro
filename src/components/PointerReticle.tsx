import { useEffect, useRef } from 'react';

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(target.closest('button, a, input, textarea, select, [role="dialog"], [data-ui-interactive]'))
  );
}

/**
 * High-frequency desktop-only pointer reticle updated directly via translate3d on DOM refs
 * (zero React state re-renders on pointermove). Expands subtly when hovering the 3D lion.
 */
export function PointerReticle() {
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (isCoarse || reducedMotion) return;

    const el = reticleRef.current;
    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!el || !ring || !dot) return;

    let rafId = 0;
    let targetX = -100;
    let targetY = -100;
    let currX = -100;
    let currY = -100;
    let visible = false;
    let isLionHovered = false;

    const tick = () => {
      rafId = 0;
      currX += (targetX - currX) * 0.32;
      currY += (targetY - currY) * 0.32;
      el.style.transform = `translate3d(${currX.toFixed(1)}px, ${currY.toFixed(1)}px, 0)`;

      const viewport = document.querySelector<HTMLElement>('[data-testid="unipro-3d-viewport"]');
      const nextHover = viewport?.dataset.hoverTarget === 'lion';
      if (nextHover !== isLionHovered) {
        isLionHovered = nextHover;
        if (isLionHovered) {
          ring.style.transform = 'translate(-50%, -50%) scale(1.42)';
          ring.style.borderColor = 'rgba(125, 211, 252, 0.85)';
          dot.style.backgroundColor = 'rgba(186, 230, 253, 0.95)';
          dot.style.transform = 'translate(-50%, -50%) scale(1.35)';
        } else {
          ring.style.transform = 'translate(-50%, -50%) scale(1)';
          ring.style.borderColor = 'rgba(56, 189, 248, 0.32)';
          dot.style.backgroundColor = 'rgba(125, 211, 252, 0.65)';
          dot.style.transform = 'translate(-50%, -50%) scale(1)';
        }
      }

      if (visible && (Math.abs(targetX - currX) > 0.25 || Math.abs(targetY - currY) > 0.25)) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const hidden = isInteractiveTarget(e.target);
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        currX = targetX;
        currY = targetY;
      }
      visible = !hidden;
      el.style.opacity = hidden ? '0' : '1';
      scheduleTick();
    };

    const onLeave = () => {
      visible = false;
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, []);

  return (
    <div
      ref={reticleRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-40 hidden opacity-0 transition-opacity duration-200 md:block"
      style={{ willChange: 'transform, opacity' }}
    >
      <div
        ref={ringRef}
        className="h-6 w-6 rounded-full border transition-transform duration-200 ease-out"
        style={{
          transform: 'translate(-50%, -50%) scale(1)',
          borderColor: 'rgba(56, 189, 248, 0.32)',
        }}
      />
      <div
        ref={dotRef}
        className="absolute left-0 top-0 h-1 w-1 rounded-full transition-transform duration-150 ease-out"
        style={{
          transform: 'translate(-50%, -50%) scale(1)',
          backgroundColor: 'rgba(125, 211, 252, 0.65)',
        }}
      />
    </div>
  );
}
