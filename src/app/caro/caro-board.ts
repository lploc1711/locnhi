import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CaroState, Coord, canPlace, normalizeCoord } from './caro-engine';

const DEFAULT_ZOOM = 44;
const MIN_ZOOM = 20;
const MAX_ZOOM = 84;
const DRAG_THRESHOLD_PX = 6;
const MINIMAP_PAD = 4;

interface PointerPoint {
  x: number;
  y: number;
}

interface OffscreenInfo {
  arrow: string;
  coord: Coord;
}

interface MinimapTransform {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

@Component({
  selector: 'app-caro-board',
  templateUrl: './caro-board.html',
  styleUrl: './caro-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaroBoard implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly shellRef = viewChild<ElementRef<HTMLDivElement>>('shell');
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('boardCanvas');
  private readonly minimapRef = viewChild<ElementRef<HTMLCanvasElement>>('minimapCanvas');

  readonly state = input.required<CaroState>();
  readonly interactive = input(true);
  readonly confirmPlacement = input(false);
  readonly placeMove = output<Coord>();

  private readonly camX = signal(0);
  private readonly camY = signal(0);
  private readonly zoom = signal(DEFAULT_ZOOM);
  private readonly viewportW = signal(640);
  private readonly viewportH = signal(460);

  private readonly hoverCell = signal<Coord | null>(null);
  private readonly keyboardCursor = signal<Coord | null>(null);
  protected readonly pendingCell = signal<Coord | null>(null);

  protected readonly zoomPercent = computed(() => Math.round((this.zoom() / DEFAULT_ZOOM) * 100));

  protected readonly activeDisplayCoord = computed(
    () => this.pendingCell() ?? this.hoverCell() ?? this.keyboardCursor(),
  );

  protected readonly offscreenIndicator = computed<OffscreenInfo | null>(() => {
    const last = this.state().lastMove;
    if (!last) return null;
    const w = this.viewportW();
    const h = this.viewportH();
    const z = this.zoom();
    const sx = w / 2 + (last.x - this.camX()) * z;
    const sy = h / 2 + (last.y - this.camY()) * z;
    const margin = 20;
    if (sx >= margin && sx <= w - margin && sy >= margin && sy <= h - margin) {
      return null;
    }
    const dx = last.x - this.camX();
    const dy = last.y - this.camY();
    const angle = Math.atan2(dy, dx);
    const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
    const idx = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
    return { arrow: arrows[idx], coord: { x: last.x, y: last.y } };
  });

  private readonly pointers = new Map<number, PointerPoint>();
  private dragStart: PointerPoint | null = null;
  private dragCamStart: PointerPoint | null = null;
  private dragMoved = false;
  private pinchStartDist = 0;
  private pinchStartZoom = DEFAULT_ZOOM;
  private pinchWorldCenter: PointerPoint = { x: 0, y: 0 };

  private animFrameId: number | null = null;
  private animTarget: { x: number; y: number; zoom: number } | null = null;
  private popStartMs = 0;
  private lastAnimatedTurn = -1;
  private resizeObserver: ResizeObserver | null = null;
  private minimapTransform: MinimapTransform | null = null;

  constructor() {
    effect(() => {
      const s = this.state();
      const last = s.lastMove;
      this.pendingCell.set(null);

      if (last && last.turn !== this.lastAnimatedTurn) {
        this.lastAnimatedTurn = last.turn;
        this.popStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
        this.ensureCoordVisible(last.x, last.y);
      } else if (!last) {
        this.lastAnimatedTurn = -1;
      }

      this.scheduleRender();
    });

    effect(() => {
      this.camX();
      this.camY();
      this.zoom();
      this.viewportW();
      this.viewportH();
      this.hoverCell();
      this.keyboardCursor();
      this.pendingCell();
      this.interactive();
      this.scheduleRender();
    });

    this.destroyRef.onDestroy(() => {
      this.cancelAnimation();
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
    });
  }

  ngAfterViewInit(): void {
    this.syncViewportSize();
    const shell = this.shellRef()?.nativeElement;
    if (shell && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncViewportSize();
        this.scheduleRender();
      });
      this.resizeObserver.observe(shell);
    }
    this.scheduleRender();
  }

  recenterOnLastMove(): void {
    const last = this.state().lastMove;
    const tx = last ? last.x : 0;
    const ty = last ? last.y : 0;
    this.animateCameraTo(tx, ty, this.zoom());
  }

  fitZone(): void {
    const bounds = this.state().bounds;
    if (!bounds) {
      this.animateCameraTo(0, 0, DEFAULT_ZOOM);
      return;
    }
    const pad = 2.5;
    const spanX = bounds.width + pad * 2;
    const spanY = bounds.height + pad * 2;
    const w = this.viewportW();
    const h = this.viewportH();
    const targetZoom = this.clampZoom(Math.min(w / spanX, h / spanY));
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    this.animateCameraTo(cx, cy, targetZoom);
  }

  zoomIn(): void {
    this.animateCameraTo(this.camX(), this.camY(), this.clampZoom(this.zoom() * 1.2));
  }

  zoomOut(): void {
    this.animateCameraTo(this.camX(), this.camY(), this.clampZoom(this.zoom() / 1.2));
  }

  protected confirmPending(): void {
    const p = this.pendingCell();
    if (!p) return;
    this.pendingCell.set(null);
    this.emitPlace(p);
  }

  protected cancelPending(): void {
    this.pendingCell.set(null);
  }

  protected onPointerDown(event: PointerEvent): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    canvas.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without active pointer id.
    }

    this.animTarget = null;
    const pt = this.localPoint(event);
    this.pointers.set(event.pointerId, pt);

    if (this.pointers.size === 1) {
      this.dragStart = pt;
      this.dragCamStart = { x: this.camX(), y: this.camY() };
      this.dragMoved = false;
    } else if (this.pointers.size === 2) {
      const [p1, p2] = Array.from(this.pointers.values());
      this.pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
      this.pinchStartZoom = this.zoom();
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      this.pinchWorldCenter = this.screenToWorld(mid.x, mid.y);
      this.dragMoved = true;
    }
  }

  protected onPointerMove(event: PointerEvent): void {
    const pt = this.localPoint(event);

    if (!this.pointers.has(event.pointerId)) {
      if (this.interactive()) {
        this.hoverCell.set(this.screenToCell(pt.x, pt.y));
      }
      return;
    }

    this.pointers.set(event.pointerId, pt);

    if (this.pointers.size === 1 && this.dragStart && this.dragCamStart) {
      const dx = pt.x - this.dragStart.x;
      const dy = pt.y - this.dragStart.y;
      if (Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        const z = this.zoom();
        this.camX.set(this.dragCamStart.x - dx / z);
        this.camY.set(this.dragCamStart.y - dy / z);
      }
    } else if (this.pointers.size >= 2) {
      const [p1, p2] = Array.from(this.pointers.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
      const nextZoom = this.clampZoom(this.pinchStartZoom * (dist / this.pinchStartDist));
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const w = this.viewportW();
      const h = this.viewportH();
      this.zoom.set(nextZoom);
      this.camX.set(this.pinchWorldCenter.x - (mid.x - w / 2) / nextZoom);
      this.camY.set(this.pinchWorldCenter.y - (mid.y - h / 2) / nextZoom);
      this.dragMoved = true;
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    const pt = this.localPoint(event);
    const wasSingle = this.pointers.size === 1;
    this.pointers.delete(event.pointerId);

    if (wasSingle && !this.dragMoved && this.interactive()) {
      const cell = this.screenToCell(pt.x, pt.y);
      this.handleCellTap(cell);
    }

    if (this.pointers.size === 1) {
      const remaining = Array.from(this.pointers.values())[0];
      this.dragStart = remaining;
      this.dragCamStart = { x: this.camX(), y: this.camY() };
    } else if (this.pointers.size === 0) {
      this.dragStart = null;
      this.dragCamStart = null;
      this.dragMoved = false;
    }
  }

  protected onPointerCancel(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size === 0) {
      this.dragStart = null;
      this.dragCamStart = null;
      this.dragMoved = false;
    }
  }

  protected onPointerLeave(): void {
    this.hoverCell.set(null);
  }

  protected onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.animTarget = null;
    const pt = this.localPoint(event);
    const worldBefore = this.screenToWorld(pt.x, pt.y);
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextZoom = this.clampZoom(this.zoom() * factor);
    const w = this.viewportW();
    const h = this.viewportH();
    this.zoom.set(nextZoom);
    this.camX.set(worldBefore.x - (pt.x - w / 2) / nextZoom);
    this.camY.set(worldBefore.y - (pt.y - h / 2) / nextZoom);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const key = event.key;
    const moveDirs: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      w: [0, -1],
      W: [0, -1],
      ArrowDown: [0, 1],
      s: [0, 1],
      S: [0, 1],
      ArrowLeft: [-1, 0],
      a: [-1, 0],
      A: [-1, 0],
      ArrowRight: [1, 0],
      d: [1, 0],
      D: [1, 0],
    };

    const dir = moveDirs[key];
    if (dir) {
      event.preventDefault();
      const base =
        this.keyboardCursor() ??
        (this.state().lastMove
          ? { x: this.state().lastMove!.x, y: this.state().lastMove!.y }
          : normalizeCoord(this.camX(), this.camY()));
      const next = normalizeCoord(base.x + dir[0], base.y + dir[1]);
      this.keyboardCursor.set(next);
      this.ensureCoordVisible(next.x, next.y);
      return;
    }

    if (key === 'Enter' || key === ' ') {
      if (!this.interactive()) return;
      event.preventDefault();
      const target =
        this.pendingCell() ??
        this.keyboardCursor() ??
        (this.state().lastMove ? { x: this.state().lastMove!.x, y: this.state().lastMove!.y } : { x: 0, y: 0 });
      this.emitPlace(target);
      return;
    }

    if (key === '+' || key === '=') {
      event.preventDefault();
      this.zoomIn();
    } else if (key === '-' || key === '_') {
      event.preventDefault();
      this.zoomOut();
    } else if (key === 'c' || key === 'C') {
      event.preventDefault();
      this.recenterOnLastMove();
    }
  }

  protected onMinimapClick(event: MouseEvent): void {
    const tf = this.minimapTransform;
    const canvas = this.minimapRef()?.nativeElement;
    if (!tf || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const wx = tf.minX + (mx - tf.offsetX) / tf.scale;
    const wy = tf.minY + (my - tf.offsetY) / tf.scale;
    this.animateCameraTo(wx, wy, this.zoom());
  }

  private handleCellTap(cell: Coord): void {
    if (!canPlace(this.state(), cell.x, cell.y)) return;
    if (this.confirmPlacement()) {
      const current = this.pendingCell();
      if (current && current.x === cell.x && current.y === cell.y) {
        this.pendingCell.set(null);
        this.emitPlace(cell);
      } else {
        this.pendingCell.set(cell);
      }
      return;
    }
    this.emitPlace(cell);
  }

  private emitPlace(coord: Coord): void {
    const normalized = normalizeCoord(coord.x, coord.y);
    if (!canPlace(this.state(), normalized.x, normalized.y)) return;
    this.keyboardCursor.set(normalized);
    this.placeMove.emit(normalized);
  }

  private ensureCoordVisible(wx: number, wy: number): void {
    const w = this.viewportW();
    const h = this.viewportH();
    const z = this.zoom();
    const sx = w / 2 + (wx - this.camX()) * z;
    const sy = h / 2 + (wy - this.camY()) * z;
    const padX = w * 0.14;
    const padY = h * 0.14;
    if (sx < padX || sx > w - padX || sy < padY || sy > h - padY) {
      this.animateCameraTo(wx, wy, z);
    }
  }

  private animateCameraTo(targetX: number, targetY: number, targetZoom: number): void {
    this.animTarget = { x: targetX, y: targetY, zoom: this.clampZoom(targetZoom) };
    if (typeof requestAnimationFrame === 'undefined') {
      this.camX.set(this.animTarget.x);
      this.camY.set(this.animTarget.y);
      this.zoom.set(this.animTarget.zoom);
      this.animTarget = null;
      return;
    }
    this.scheduleRender();
  }

  private syncViewportSize(): void {
    const shell = this.shellRef()?.nativeElement;
    if (!shell) return;
    const w = Math.max(200, Math.round(shell.clientWidth));
    const h = Math.max(200, Math.round(shell.clientHeight));
    this.viewportW.set(w);
    this.viewportH.set(h);
  }

  private localPoint(event: MouseEvent | PointerEvent | WheelEvent): PointerPoint {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private screenToWorld(sx: number, sy: number): PointerPoint {
    const z = this.zoom();
    return {
      x: this.camX() + (sx - this.viewportW() / 2) / z,
      y: this.camY() + (sy - this.viewportH() / 2) / z,
    };
  }

  private screenToCell(sx: number, sy: number): Coord {
    const wp = this.screenToWorld(sx, sy);
    return normalizeCoord(Math.round(wp.x), Math.round(wp.y));
  }

  private clampZoom(z: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
  }

  private scheduleRender(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    if (this.animFrameId !== null) return;
    this.animFrameId = requestAnimationFrame(() => {
      this.animFrameId = null;
      const keepAnimating = this.stepAnimations();
      this.renderBoard();
      this.renderMinimap();
      if (keepAnimating) {
        this.scheduleRender();
      }
    });
  }

  private cancelAnimation(): void {
    if (this.animFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private stepAnimations(): boolean {
    let active = false;
    if (this.animTarget) {
      const lerp = 0.22;
      const dx = this.animTarget.x - this.camX();
      const dy = this.animTarget.y - this.camY();
      const dz = this.animTarget.zoom - this.zoom();
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 && Math.abs(dz) < 0.15) {
        this.camX.set(this.animTarget.x);
        this.camY.set(this.animTarget.y);
        this.zoom.set(this.animTarget.zoom);
        this.animTarget = null;
      } else {
        this.camX.set(this.camX() + dx * lerp);
        this.camY.set(this.camY() + dy * lerp);
        this.zoom.set(this.zoom() + dz * lerp);
        active = true;
      }
    }

    if (this.popStartMs > 0 && typeof performance !== 'undefined') {
      const elapsed = performance.now() - this.popStartMs;
      if (elapsed < 180) {
        active = true;
      } else {
        this.popStartMs = 0;
      }
    }

    return active;
  }

  private renderBoard(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = this.viewportW();
    const h = this.viewportH();
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#fff9fb';
    ctx.fillRect(0, 0, w, h);

    const z = this.zoom();
    const cx = this.camX();
    const cy = this.camY();
    const worldToScreenX = (wx: number) => w / 2 + (wx - cx) * z;
    const worldToScreenY = (wy: number) => h / 2 + (wy - cy) * z;

    const minCellX = Math.floor(cx - w / (2 * z)) - 1;
    const maxCellX = Math.ceil(cx + w / (2 * z)) + 1;
    const minCellY = Math.floor(cy - h / (2 * z)) - 1;
    const maxCellY = Math.ceil(cy + h / (2 * z)) + 1;

    // Grid lines at half-integers (cell centers sit on integer coords)
    for (let x = minCellX; x <= maxCellX + 1; x++) {
      const sx = worldToScreenX(x - 0.5);
      const isMajor = x % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.strokeStyle = isMajor ? '#e4bdd0' : '#f2dce7';
      ctx.lineWidth = isMajor ? 1.25 : 1;
      ctx.stroke();
    }
    for (let y = minCellY; y <= maxCellY + 1; y++) {
      const sy = worldToScreenY(y - 0.5);
      const isMajor = y % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.strokeStyle = isMajor ? '#e4bdd0' : '#f2dce7';
      ctx.lineWidth = isMajor ? 1.25 : 1;
      ctx.stroke();
    }

    // Subtle origin (0,0) diamond marker
    const ox = worldToScreenX(0);
    const oy = worldToScreenY(0);
    if (ox > -20 && ox < w + 20 && oy > -20 && oy < h + 20) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(181, 47, 104, 0.22)';
      const s = Math.max(3.5, z * 0.11);
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.restore();
    }

    const s = this.state();

    // Active Zone dashed halo around played bounds
    if (s.bounds) {
      const bx1 = worldToScreenX(s.bounds.minX - 1.5);
      const by1 = worldToScreenY(s.bounds.minY - 1.5);
      const bx2 = worldToScreenX(s.bounds.maxX + 1.5);
      const by2 = worldToScreenY(s.bounds.maxY + 1.5);
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(181, 47, 104, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = 'rgba(249, 224, 236, 0.16)';
      ctx.fillRect(bx1, by1, bx2 - bx1, by2 - by1);
      ctx.strokeRect(bx1, by1, bx2 - bx1, by2 - by1);
      ctx.restore();
    }

    // Winning cell highlight backgrounds
    const winSet = new Set(s.winningLine.map(c => `${c.x},${c.y}`));
    if (s.winningLine.length >= 5) {
      ctx.fillStyle = 'rgba(255, 221, 133, 0.45)';
      for (const c of s.winningLine) {
        const sx = worldToScreenX(c.x - 0.5);
        const sy = worldToScreenY(c.y - 0.5);
        ctx.fillRect(sx, sy, z, z);
      }
    }

    // Last move corner highlight
    if (s.lastMove) {
      const lx = worldToScreenX(s.lastMove.x - 0.5);
      const ly = worldToScreenY(s.lastMove.y - 0.5);
      ctx.fillStyle = 'rgba(181, 47, 104, 0.11)';
      ctx.fillRect(lx, ly, z, z);
      ctx.strokeStyle = '#b52f68';
      ctx.lineWidth = 2;
      const cl = Math.max(6, z * 0.22);
      ctx.beginPath();
      ctx.moveTo(lx + 2, ly + cl);
      ctx.lineTo(lx + 2, ly + 2);
      ctx.lineTo(lx + cl, ly + 2);
      ctx.moveTo(lx + z - cl, ly + 2);
      ctx.lineTo(lx + z - 2, ly + 2);
      ctx.lineTo(lx + z - 2, ly + cl);
      ctx.moveTo(lx + 2, ly + z - cl);
      ctx.lineTo(lx + 2, ly + z - 2);
      ctx.lineTo(lx + cl, ly + z - 2);
      ctx.moveTo(lx + z - cl, ly + z - 2);
      ctx.lineTo(lx + z - 2, ly + z - 2);
      ctx.lineTo(lx + z - 2, ly + z - cl);
      ctx.stroke();
    }

    // Keyboard / Hover / Pending preview
    const preview = this.pendingCell() ?? this.hoverCell() ?? this.keyboardCursor();
    if (preview && this.interactive() && canPlace(s, preview.x, preview.y)) {
      const px = worldToScreenX(preview.x);
      const py = worldToScreenY(preview.y);
      ctx.save();
      ctx.fillStyle = this.pendingCell()
        ? 'rgba(181, 47, 104, 0.18)'
        : 'rgba(181, 47, 104, 0.08)';
      ctx.fillRect(px - z / 2 + 1, py - z / 2 + 1, z - 2, z - 2);
      ctx.globalAlpha = this.pendingCell() ? 0.72 : 0.35;
      this.drawMark(ctx, s.currentTurn, px, py, z * 0.32, false);
      ctx.restore();
    }

    // Placed stones (culled to visible range)
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    const popProgress =
      this.popStartMs > 0 ? Math.min(1, (now - this.popStartMs) / 180) : 1;

    for (let i = 0; i < s.moves.length; i++) {
      const m = s.moves[i];
      if (m.x < minCellX || m.x > maxCellX || m.y < minCellY || m.y > maxCellY) continue;
      const sx = worldToScreenX(m.x);
      const sy = worldToScreenY(m.y);
      const isLast = s.lastMove?.turn === m.turn;
      const scale = isLast && popProgress < 1 ? 0.45 + 0.55 * (1 - Math.pow(1 - popProgress, 3)) : 1;
      const isWin = winSet.has(`${m.x},${m.y}`);
      this.drawMark(ctx, m.mark, sx, sy, z * 0.32 * scale, isWin);
    }

    // Winning line beam
    if (s.winningLine.length >= 5) {
      const first = s.winningLine[0];
      const last = s.winningLine[s.winningLine.length - 1];
      ctx.save();
      ctx.strokeStyle = 'rgba(227, 160, 20, 0.85)';
      ctx.lineWidth = Math.max(4, z * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(worldToScreenX(first.x), worldToScreenY(first.y));
      ctx.lineTo(worldToScreenX(last.x), worldToScreenY(last.y));
      ctx.stroke();
      ctx.restore();
    }

    // Sparse coordinate margin ticks
    if (z >= 26) {
      ctx.save();
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(128, 88, 109, 0.72)';
      const step = z < 36 ? 5 : 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (let x = minCellX; x <= maxCellX; x++) {
        if (x % step !== 0) continue;
        const sx = worldToScreenX(x);
        if (sx < 36 || sx > w - 36) continue;
        ctx.fillText(String(x), sx, h - 4);
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (let y = minCellY; y <= maxCellY; y++) {
        if (y % step !== 0) continue;
        const sy = worldToScreenY(y);
        if (sy < 44 || sy > h - 98) continue;
        ctx.fillText(String(y), 5, sy);
      }
      ctx.restore();
    }
  }

  private drawMark(
    ctx: CanvasRenderingContext2D,
    mark: 'X' | 'O',
    cx: number,
    cy: number,
    r: number,
    isWin: boolean,
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.6, r * 0.34);

    if (mark === 'X') {
      ctx.strokeStyle = isWin ? '#a61445' : '#c92a5e';
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r);
      ctx.lineTo(cx + r, cy + r);
      ctx.moveTo(cx + r, cy - r);
      ctx.lineTo(cx - r, cy + r);
      ctx.stroke();
    } else {
      ctx.strokeStyle = isWin ? '#0f507a' : '#1d6fa5';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderMinimap(): void {
    const canvas = this.minimapRef()?.nativeElement;
    const s = this.state();
    if (!canvas || !s.bounds) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mw = canvas.width;
    const mh = canvas.height;
    ctx.clearRect(0, 0, mw, mh);
    ctx.fillStyle = '#fff5f9';
    ctx.fillRect(0, 0, mw, mh);

    const minX = s.bounds.minX - MINIMAP_PAD;
    const maxX = s.bounds.maxX + MINIMAP_PAD;
    const minY = s.bounds.minY - MINIMAP_PAD;
    const maxY = s.bounds.maxY + MINIMAP_PAD;
    const spanX = Math.max(10, maxX - minX + 1);
    const spanY = Math.max(8, maxY - minY + 1);
    const scale = Math.min((mw - 8) / spanX, (mh - 8) / spanY);
    const offsetX = (mw - spanX * scale) / 2;
    const offsetY = (mh - spanY * scale) / 2;

    this.minimapTransform = { minX, maxX, minY, maxY, scale, offsetX, offsetY };

    // Stones
    const dotR = Math.max(1.8, Math.min(3.5, scale * 0.42));
    for (let i = 0; i < s.moves.length; i++) {
      const m = s.moves[i];
      const px = offsetX + (m.x - minX) * scale;
      const py = offsetY + (m.y - minY) * scale;
      ctx.fillStyle = m.mark === 'X' ? '#c92a5e' : '#1d6fa5';
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Current viewport rectangle
    const z = this.zoom();
    const halfW = this.viewportW() / (2 * z);
    const halfH = this.viewportH() / (2 * z);
    const vx = offsetX + (this.camX() - halfW - minX) * scale;
    const vy = offsetY + (this.camY() - halfH - minY) * scale;
    const vw = halfW * 2 * scale;
    const vh = halfH * 2 * scale;
    ctx.strokeStyle = 'rgba(78, 41, 61, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(vx, vy, vw, vh);
  }
}
