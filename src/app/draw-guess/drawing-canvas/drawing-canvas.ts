import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  BRUSH_SIZES,
  DRAW_COLORS,
  type BrushSize,
  type Lang,
} from '../draw-guess-data';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  color: string;
  size: number;
}

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 450;

const FALLBACK_DRAWING_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">' +
      '<rect width="600" height="450" fill="#fffaf8"/>' +
      '<text x="300" y="232" text-anchor="middle" font-size="28" fill="#a93969" font-family="serif">♥</text>' +
      '</svg>',
  );

@Component({
  selector: 'app-drawing-canvas',
  templateUrl: './drawing-canvas.html',
  styleUrl: './drawing-canvas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawingCanvas implements AfterViewInit {
  readonly lang = input.required<Lang>();
  private readonly pad = viewChild<ElementRef<HTMLCanvasElement>>('pad');

  protected readonly colors = DRAW_COLORS;
  protected readonly sizes = BRUSH_SIZES;
  protected readonly activeColor = signal(DRAW_COLORS[0]);
  protected readonly activeSize = signal<BrushSize>('md');
  protected readonly eraser = signal(false);
  protected readonly strokes = signal<Stroke[]>([]);

  private currentStroke: Stroke | null = null;
  private activePointerId: number | null = null;

  ngAfterViewInit(): void {
    this.redraw();
  }

  protected t(vi: string, en: string): string {
    return this.lang() === 'vi' ? vi : en;
  }

  protected selectColor(color: string): void {
    this.activeColor.set(color);
    this.eraser.set(false);
  }

  protected selectSize(size: BrushSize): void {
    this.activeSize.set(size);
  }

  protected toggleEraser(): void {
    this.eraser.update((value) => !value);
  }

  protected undo(): void {
    if (this.strokes().length === 0) return;
    this.strokes.update((list) => list.slice(0, -1));
    this.redraw();
  }

  clear(): void {
    this.currentStroke = null;
    this.activePointerId = null;
    this.strokes.set([]);
    this.redraw();
  }

  exportImage(): string {
    const canvas = this.pad()?.nativeElement;
    if (!canvas) return FALLBACK_DRAWING_URL;
    try {
      const webp = canvas.toDataURL('image/webp', 0.82);
      if (webp && webp.startsWith('data:image/webp')) return webp;
      const png = canvas.toDataURL('image/png');
      return png && png !== 'data:,' ? png : FALLBACK_DRAWING_URL;
    } catch {
      return FALLBACK_DRAWING_URL;
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const point = this.toCanvasPoint(event);
    if (!point) return;

    this.activePointerId = event.pointerId;
    (event.currentTarget as HTMLCanvasElement).setPointerCapture?.(event.pointerId);

    const basePx = this.sizes.find((s) => s.id === this.activeSize())?.px ?? 9;
    const stroke: Stroke = {
      points: [point],
      color: this.eraser() ? '#ffffff' : this.activeColor(),
      size: this.eraser() ? Math.round(basePx * 1.7) : basePx,
    };
    this.currentStroke = stroke;
    this.drawSegment(stroke, point, point);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.currentStroke || this.activePointerId !== event.pointerId) return;
    const point = this.toCanvasPoint(event);
    if (!point) return;
    const prev = this.currentStroke.points[this.currentStroke.points.length - 1];
    this.currentStroke.points.push(point);
    this.drawSegment(this.currentStroke, prev, point);
  }

  protected onPointerEnd(event: PointerEvent): void {
    if (!this.currentStroke || this.activePointerId !== event.pointerId) return;
    const committed = this.currentStroke;
    this.currentStroke = null;
    this.activePointerId = null;
    this.strokes.update((list) => [...list, committed]);
  }

  private toCanvasPoint(event: PointerEvent): Point | null {
    const canvas = this.pad()?.nativeElement;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  }

  private getCtx(): CanvasRenderingContext2D | null {
    const canvas = this.pad()?.nativeElement;
    if (!canvas) return null;
    try {
      return canvas.getContext('2d');
    } catch {
      return null;
    }
  }

  private drawSegment(stroke: Stroke, from: Point, to: Point): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    ctx.save();
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (from.x === to.x && from.y === to.y) {
      ctx.beginPath();
      ctx.arc(from.x, from.y, stroke.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private redraw(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    for (const stroke of this.strokes()) {
      if (stroke.points.length === 1) {
        this.drawSegment(stroke, stroke.points[0], stroke.points[0]);
        continue;
      }
      for (let i = 1; i < stroke.points.length; i++) {
        this.drawSegment(stroke, stroke.points[i - 1], stroke.points[i]);
      }
    }
  }
}
