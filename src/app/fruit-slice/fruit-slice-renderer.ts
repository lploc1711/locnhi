import {
  BLADE_LIFE_MS,
  FruitEntity,
  FruitHalf,
  FruitKind,
  FruitSliceState,
  SPECIAL_COLORS,
  SpecialKind,
  SplatterDecal,
} from './fruit-slice-engine';

export class FruitSliceRenderer {
  private bgCanvas: HTMLCanvasElement | null = null;
  private bgWidth = 0;
  private bgHeight = 0;

  render(
    ctx: CanvasRenderingContext2D,
    state: FruitSliceState,
    nowMs: number,
  ): void {
    const w = state.width;
    const h = state.height;

    ctx.save();
    if (state.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * state.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * state.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // 1. Cached wooden dojo background
    this.drawDojoBackground(ctx, w, h);

    // 2. Translucent juice splatter decals on the wood
    for (let i = 0; i < state.splatters.length; i++) {
      this.drawSplatter(ctx, state.splatters[i]);
    }

    // 3. Split fruit halves
    for (let i = 0; i < state.halves.length; i++) {
      this.drawHalf(ctx, state.halves[i]);
    }

    // 4. Intact fruits, special bananas, and bombs
    for (let i = 0; i < state.entities.length; i++) {
      const e = state.entities[i];
      if (!e.sliced) this.drawEntity(ctx, e, nowMs);
    }

    // 5. Particles (juice, sparks, explosion, smoke)
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Brief cut flash lines
    for (let i = 0; i < state.flashes.length; i++) {
      const f = state.flashes[i];
      const alpha = Math.max(0, 1 - f.age / f.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Tapered glowing blade trail
    this.drawBladeTrail(ctx, state, nowMs);

    // 8. Bottom miss markers (Classic mode)
    for (let i = 0; i < state.missMarkers.length; i++) {
      const m = state.missMarkers[i];
      const alpha = Math.max(0, 1 - m.age / m.maxAge);
      const lift = Math.min(1, m.age * 4) * 32;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const y = h - 22 - lift;
      ctx.beginPath();
      ctx.moveTo(m.x - 12, y - 12);
      ctx.lineTo(m.x + 12, y + 12);
      ctx.moveTo(m.x + 12, y - 12);
      ctx.lineTo(m.x - 12, y + 12);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Floating combo & score popups
    for (let i = 0; i < state.popups.length; i++) {
      const pop = state.popups[i];
      const progress = pop.age / pop.maxAge;
      const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
      const bounce = progress < 0.14 ? 0.6 + (progress / 0.14) * 0.52 : 1.0;
      ctx.save();
      ctx.translate(pop.x, pop.y);
      ctx.scale(pop.scale * bounce, pop.scale * bounce);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 26px system-ui, -apple-system, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2d1609';
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      if (pop.subtext) {
        ctx.font = '800 18px system-ui, -apple-system, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeText(pop.subtext, 0, 24);
        ctx.fillStyle = '#fff';
        ctx.fillText(pop.subtext, 0, 24);
      }
      ctx.restore();
    }

    ctx.restore();

    // 10. Power-up border overlays
    if (state.freezeTimer > 0) {
      this.drawBorderGlow(ctx, w, h, 'rgba(92, 214, 255, 0.58)', Math.min(1, state.freezeTimer));
    } else if (state.frenzyTimer > 0) {
      const pulse = 0.75 + Math.sin(nowMs * 0.02) * 0.25;
      this.drawBorderGlow(ctx, w, h, `rgba(255, 81, 47, ${0.42 * pulse})`, 1);
    } else if (state.doubleTimer > 0) {
      this.drawBorderGlow(ctx, w, h, 'rgba(255, 212, 59, 0.42)', Math.min(1, state.doubleTimer));
    }

    // 11. Bomb explosion white flash
    if (state.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, state.flashAlpha)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  private drawDojoBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (typeof document === 'undefined') {
      ctx.fillStyle = '#5a351c';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (!this.bgCanvas || this.bgWidth !== w || this.bgHeight !== h) {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      if (!octx) {
        ctx.fillStyle = '#5a351c';
        ctx.fillRect(0, 0, w, h);
        return;
      }

      const plankCount = Math.max(6, Math.round(h / 78));
      const plankH = h / plankCount;
      const plankShades = ['#6d4124', '#744627', '#663c20', '#794a29', '#61381d'];

      for (let i = 0; i < plankCount; i++) {
        const py = i * plankH;
        const grad = octx.createLinearGradient(0, py, 0, py + plankH);
        grad.addColorStop(0, plankShades[i % plankShades.length]);
        grad.addColorStop(0.5, plankShades[(i + 1) % plankShades.length]);
        grad.addColorStop(1, '#4b2a14');
        octx.fillStyle = grad;
        octx.fillRect(0, py, w, plankH + 1);

        // Subtle horizontal grain lines
        octx.strokeStyle = 'rgba(42, 20, 8, 0.2)';
        octx.lineWidth = 1.2;
        for (let g = 0; g < 4; g++) {
          const gy = py + (g + 0.6) * (plankH / 4.4);
          octx.beginPath();
          octx.moveTo(0, gy);
          octx.bezierCurveTo(
            w * 0.3,
            gy + ((i + g) % 2 === 0 ? 4 : -4),
            w * 0.7,
            gy + ((i + g) % 2 === 0 ? -4 : 4),
            w,
            gy,
          );
          octx.stroke();
        }

        // Plank seam
        octx.fillStyle = 'rgba(26, 12, 4, 0.55)';
        octx.fillRect(0, py, w, 2);

        // Decorative wood nail studs near edges
        const nailX1 = 22;
        const nailX2 = w - 22;
        octx.fillStyle = 'rgba(34, 18, 9, 0.5)';
        for (const nx of [nailX1, nailX2]) {
          octx.beginPath();
          octx.arc(nx, py + plankH * 0.5, 3.2, 0, Math.PI * 2);
          octx.fill();
        }
      }

      // Warm overhead vignette
      const vig = octx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      vig.addColorStop(0, 'rgba(255, 224, 178, 0.09)');
      vig.addColorStop(0.7, 'rgba(26, 12, 4, 0.14)');
      vig.addColorStop(1, 'rgba(18, 8, 2, 0.55)');
      octx.fillStyle = vig;
      octx.fillRect(0, 0, w, h);

      this.bgCanvas = off;
      this.bgWidth = w;
      this.bgHeight = h;
    }

    ctx.drawImage(this.bgCanvas, 0, 0, w, h);
  }

  private drawSplatter(ctx: CanvasRenderingContext2D, s: SplatterDecal): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.alpha);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius * 0.65, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < s.blobs.length; i++) {
      const b = s.blobs[i];
      ctx.beginPath();
      ctx.arc(s.x + b.dx, s.y + b.dy, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBorderGlow(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    color: string,
    strength: number,
  ): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, strength));
    ctx.strokeStyle = color;
    ctx.lineWidth = 26;
    ctx.shadowColor = color;
    ctx.shadowBlur = 34;
    ctx.strokeRect(0, 0, w, h);
    ctx.restore();
  }

  private drawBladeTrail(
    ctx: CanvasRenderingContext2D,
    state: FruitSliceState,
    nowMs: number,
  ): void {
    const pts = state.bladePoints;
    if (pts.length < 2) return;

    const glowColor =
      state.freezeTimer > 0
        ? '#5cd6ff'
        : state.frenzyTimer > 0
          ? '#ff6b35'
          : state.doubleTimer > 0
            ? '#ffd43b'
            : '#8cf0ff';

    const leftPts: { x: number; y: number }[] = [];
    const rightPts: { x: number; y: number }[] = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const idxRatio = i / (pts.length - 1);
      const ageRatio = Math.max(0, 1 - (nowMs - p.t) / BLADE_LIFE_MS);
      const halfWidth = 10 * idxRatio * ageRatio;

      leftPts.push({ x: p.x + nx * halfWidth, y: p.y + ny * halfWidth });
      rightPts.push({ x: p.x - nx * halfWidth, y: p.y - ny * halfWidth });
    }

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16;
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
    for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
    ctx.closePath();
    ctx.fill();

    // Bright white inner core
    ctx.shadowBlur = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < pts.length; i++) {
      const r = i / (pts.length - 1);
      ctx.lineWidth = Math.max(1, 5.5 * r);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawEntity(ctx: CanvasRenderingContext2D, e: FruitEntity, nowMs: number): void {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.rotation);

    if (e.kind === 'bomb') {
      this.drawBomb(ctx, e.radius, nowMs);
    } else if (e.kind === 'special' && e.specialType) {
      this.drawSpecialBanana(ctx, e.radius, e.specialType, nowMs);
    } else {
      this.drawWholeFruit(ctx, e.fruitType, e.radius);
    }
    ctx.restore();
  }

  private drawHalf(ctx: CanvasRenderingContext2D, h: FruitHalf): void {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rotation);

    ctx.beginPath();
    const r = h.radius * 1.65;
    if (h.side < 0) {
      ctx.rect(-r, -r, r * 2, r);
    } else {
      ctx.rect(-r, 0, r * 2, r);
    }
    ctx.clip();

    if (h.specialType) {
      this.drawSpecialBanana(ctx, h.radius, h.specialType, 0);
    } else {
      this.drawFruitCrossSection(ctx, h.fruitType, h.radius);
    }

    // Bright cut seam edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-h.radius, 0);
    ctx.lineTo(h.radius, 0);
    ctx.stroke();

    ctx.restore();
  }

  private drawWholeFruit(ctx: CanvasRenderingContext2D, kind: FruitKind, r: number): void {
    switch (kind) {
      case 'watermelon': {
        ctx.fillStyle = '#1f7a32';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = '#6bd46e';
        ctx.lineWidth = r * 0.17;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(i * r * 0.36, 0, r * 0.24, r * 1.15, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        this.drawGloss(ctx, -r * 0.32, -r * 0.32, r * 0.28);
        break;
      }
      case 'orange': {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ffc857');
        g.addColorStop(0.7, '#ff8811');
        g.addColorStop(1, '#d95d00');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(180, 72, 0, 0.28)';
        for (let i = 0; i < 10; i++) {
          const a = i * 2.3999;
          const d = r * 0.55 * Math.sqrt((i + 1) / 10);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#3c8c2a';
        ctx.beginPath();
        ctx.ellipse(r * 0.12, -r * 0.94, r * 0.24, r * 0.1, -0.4, 0, Math.PI * 2);
        ctx.fill();
        this.drawGloss(ctx, -r * 0.3, -r * 0.3, r * 0.22);
        break;
      }
      case 'apple': {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.25, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ff6670');
        g.addColorStop(0.7, '#d72638');
        g.addColorStop(1, '#8c1020');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(-r * 0.16, r * 0.04, r * 0.78, 0, Math.PI * 2);
        ctx.arc(r * 0.16, r * 0.04, r * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5c3317';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.7);
        ctx.quadraticCurveTo(r * 0.08, -r * 1.05, r * 0.18, -r * 1.12);
        ctx.stroke();
        ctx.fillStyle = '#47a832';
        ctx.beginPath();
        ctx.ellipse(r * 0.32, -r * 0.92, r * 0.28, r * 0.12, -0.45, 0, Math.PI * 2);
        ctx.fill();
        this.drawGloss(ctx, -r * 0.34, -r * 0.24, r * 0.22);
        break;
      }
      case 'banana': {
        this.drawBananaShape(ctx, r, '#ffd93d', '#e5ad00', '#543510');
        break;
      }
      case 'kiwi': {
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#b58450');
        g.addColorStop(1, '#6e4621');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.86, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4a2d12';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.56, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'dragonfruit': {
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ff66ab');
        g.addColorStop(0.75, '#d61c72');
        g.addColorStop(1, '#9c0d52');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.9, r * 1.02, 0, 0, Math.PI * 2);
        ctx.fill();
        // Green-tipped scales
        ctx.fillStyle = '#7ad64b';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.save();
          ctx.rotate(a);
          ctx.beginPath();
          ctx.moveTo(r * 0.72, -5);
          ctx.lineTo(r * 1.08, 0);
          ctx.lineTo(r * 0.72, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        this.drawGloss(ctx, -r * 0.28, -r * 0.34, r * 0.22);
        break;
      }
    }
  }

  private drawFruitCrossSection(ctx: CanvasRenderingContext2D, kind: FruitKind, r: number): void {
    switch (kind) {
      case 'watermelon': {
        ctx.fillStyle = '#1f7a32';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dff5d5';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff3858';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#29151a';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, 3.2, 1.8, a, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'orange': {
        ctx.fillStyle = '#ff8811';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5dc';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9c24';
        for (let i = 0; i < 8; i++) {
          const a1 = (i / 8) * Math.PI * 2 + 0.06;
          const a2 = ((i + 1) / 8) * Math.PI * 2 - 0.06;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r * 0.79, a1, a2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#fff5dc';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'apple': {
        ctx.fillStyle = '#d72638';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff6de';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c3317';
        ctx.beginPath();
        ctx.ellipse(-r * 0.14, 0, 3, 5.5, 0.2, 0, Math.PI * 2);
        ctx.ellipse(r * 0.14, 0, 3, 5.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'banana': {
        this.drawBananaShape(ctx, r, '#fff3b0', '#e5ad00', '#543510');
        break;
      }
      case 'kiwi': {
        ctx.fillStyle = '#784c23';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6ed138';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#effcd2';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.34, r * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d1d1b';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.42, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'dragonfruit': {
        ctx.fillStyle = '#d61c72';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5fa';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#241a20';
        for (let i = 0; i < 20; i++) {
          const a = i * 2.3999;
          const d = r * 0.7 * Math.sqrt((i + 1) / 20);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  }

  private drawBananaShape(
    ctx: CanvasRenderingContext2D,
    r: number,
    fill: string,
    outline: string,
    tip: string,
  ): void {
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, -r * 0.45);
    ctx.quadraticCurveTo(0, r * 1.15, r * 0.95, -r * 0.35);
    ctx.quadraticCurveTo(r * 0.1, r * 0.32, -r * 0.9, -r * 0.45);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.arc(-r * 0.9, -r * 0.45, 4, 0, Math.PI * 2);
    ctx.arc(r * 0.95, -r * 0.35, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawSpecialBanana(
    ctx: CanvasRenderingContext2D,
    r: number,
    kind: SpecialKind,
    nowMs: number,
  ): void {
    const color = SPECIAL_COLORS[kind];
    const pulse = 1 + Math.sin(nowMs * 0.01) * 0.08;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.scale(pulse, pulse);
    const fill = kind === 'freeze' ? '#c9f3ff' : kind === 'frenzy' ? '#ffb380' : '#fff08a';
    const tip = kind === 'freeze' ? '#0b6d94' : kind === 'frenzy' ? '#8c1a00' : '#805f00';
    this.drawBananaShape(ctx, r * 1.05, fill, color, tip);
    ctx.restore();

    ctx.fillStyle = '#fff';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const badge = kind === 'freeze' ? '❄' : kind === 'frenzy' ? '🔥' : '2×';
    ctx.fillText(badge, 0, -r * 0.18);
  }

  private drawBomb(ctx: CanvasRenderingContext2D, r: number, nowMs: number): void {
    // Radial metallic spikes
    ctx.fillStyle = '#2d3138';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(r * 0.78, -6);
      ctx.lineTo(r * 1.24, 0);
      ctx.lineTo(r * 0.78, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Fuse cord
    ctx.strokeStyle = '#c2a67d';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.35, -r * 0.75);
    ctx.quadraticCurveTo(r * 0.78, -r * 1.15, r * 0.68, -r * 1.38);
    ctx.stroke();

    // Glowing fuse tip
    const sparkPulse = 6 + Math.sin(nowMs * 0.04) * 2.5;
    ctx.save();
    ctx.shadowColor = '#ffaa00';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fff4a3';
    ctx.beginPath();
    ctx.arc(r * 0.68, -r * 1.38, sparkPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bomb sphere
    const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#5a606b');
    g.addColorStop(0.55, '#1e2126');
    g.addColorStop(1, '#090a0d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle red danger ring / X
    ctx.strokeStyle = 'rgba(255, 72, 72, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.28);
    ctx.lineTo(r * 0.28, r * 0.28);
    ctx.moveTo(r * 0.28, -r * 0.28);
    ctx.lineTo(-r * 0.28, r * 0.28);
    ctx.stroke();
  }

  private drawGloss(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
