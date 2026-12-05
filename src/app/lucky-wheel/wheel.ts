export const MIN_ITEMS = 2;
export const MAX_ITEMS = 16;
export const MAX_LABEL_LENGTH = 60;
export const MAX_CUSTOM_WHEELS = 12;
export const MAX_WHEEL_NAME_LENGTH = 40;

export const WHEEL_COLORS: readonly string[] = [
  '#ef88ae',
  '#b89bea',
  '#f5b37d',
  '#78c8b5',
  '#edc568',
  '#e69ac2',
  '#9bc4e2',
  '#f29a86',
];

export interface WheelPreset {
  id: string;
  label: string;
  items: readonly string[];
}

export const WHEEL_PRESETS: readonly WheelPreset[] = [
  {
    id: 'food',
    label: 'Hôm nay ăn gì?',
    items: [
      'Bún bò Huế',
      'Lẩu nóng',
      'Sushi / Đồ Nhật',
      'Đồ nướng BBQ',
      'Phở / Bún chả',
      'Pizza & Mì Ý',
      'Cơm nhà tự nấu',
      'Trà sữa & Ăn vặt',
    ],
  },
  {
    id: 'date',
    label: 'Hẹn hò đi đâu?',
    items: [
      'Quán cà phê yên tĩnh',
      'Đi xem phim',
      'Đi dạo công viên',
      'Chụp ảnh cùng nhau',
      'Chơi board game',
      'Ngắm hoàng hôn',
      'Khám phá quán mới',
      'Nấu ăn ở nhà',
    ],
  },
  {
    id: 'dare',
    label: 'Thử thách ngọt ngào',
    items: [
      'Ôm thật chặt 15 giây',
      'Khen người ấy 3 điều',
      'Kể kỷ niệm thích nhất',
      'Hát một đoạn nhạc',
      'Massage vai 5 phút',
      'Chụp 1 tấm ảnh dễ thương',
      'Mua món người ấy thích',
      'Nắm tay đi dạo tối',
    ],
  },
  {
    id: 'chores',
    label: 'Ai làm việc này?',
    items: [
      'Anh rửa chén',
      'Em rửa chén',
      'Cùng làm chung',
      'Anh pha nước',
      'Em chọn phim tối nay',
      'Anh đấm lưng 5 phút',
    ],
  },
];

export interface WheelSlice {
  index: number;
  label: string;
  shortLabel: string;
  color: string;
  path: string;
  textX: number;
  textY: number;
  textAngle: number;
}

const CENTER = 150;
const RADIUS = 140;
const LABEL_RADIUS = 92;

function toSvgPoint(degFromTop: number, radius: number): [number, number] {
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  return [
    Number((CENTER + radius * Math.cos(rad)).toFixed(2)),
    Number((CENTER + radius * Math.sin(rad)).toFixed(2)),
  ];
}

function truncateLabel(label: string, max = 16): string {
  const clean = label.trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function buildSlices(items: readonly string[]): WheelSlice[] {
  if (items.length === 0) return [];
  const step = 360 / items.length;
  const largeArc = step > 180 ? 1 : 0;

  return items.map((label, index) => {
    const startDeg = index * step;
    const endDeg = (index + 1) * step;
    const midDeg = (index + 0.5) * step;
    const [x1, y1] = toSvgPoint(startDeg, RADIUS);
    const [x2, y2] = toSvgPoint(endDeg, RADIUS);
    const [textX, textY] = toSvgPoint(midDeg, LABEL_RADIUS);
    const colorIndex =
      items.length > 1 && index === items.length - 1 && index % WHEEL_COLORS.length === 0
        ? 1
        : index % WHEEL_COLORS.length;

    return {
      index,
      label,
      shortLabel: truncateLabel(label),
      color: WHEEL_COLORS[colorIndex],
      path: `M ${CENTER} ${CENTER} L ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${x2} ${y2} Z`,
      textX,
      textY,
      textAngle: Number((midDeg > 180 ? midDeg + 90 : midDeg - 90).toFixed(2)),
    };
  });
}

export function winnerAtRotation(rotation: number, count: number): number {
  if (count <= 0) return -1;
  const orig = (((360 - (rotation % 360)) % 360) + 360) % 360;
  return Math.floor(orig / (360 / count)) % count;
}

export function pickSpinTarget(
  currentRotation: number,
  count: number,
  randomFloat: number,
  jitterFloat = 0.5,
  extraTurns = 6,
): { index: number; nextRotation: number } {
  const clamped = Math.min(Math.max(randomFloat, 0), 0.999999999999);
  const clampedJitter = Math.min(Math.max(jitterFloat, 0), 1);
  const index = Math.floor(clamped * count);
  const step = 360 / count;
  const jitter = (clampedJitter - 0.5) * step * 0.6;
  const targetAngle = (index + 0.5) * step + jitter;
  const desiredMod = (((360 - targetAngle) % 360) + 360) % 360;
  const currentMod = ((currentRotation % 360) + 360) % 360;
  const delta = (desiredMod - currentMod + 360) % 360;
  return {
    index,
    nextRotation: currentRotation + extraTurns * 360 + delta,
  };
}

export function shuffleItems(
  items: readonly string[],
  random: () => number = Math.random,
): string[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function parseWheelItems(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.slice(0, MAX_LABEL_LENGTH))
    .slice(0, MAX_ITEMS);
}

export function sanitizeCustomWheels(input: unknown): WheelPreset[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const valid: WheelPreset[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== 'object') continue;
    const { id, label, items } = entry as Partial<WheelPreset>;
    if (typeof id !== 'string' || !id.startsWith('custom-') || id.length <= 7 || seen.has(id)) {
      continue;
    }
    if (typeof label !== 'string' || !label.trim()) continue;
    if (!Array.isArray(items)) continue;
    const cleanItems = items
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim().slice(0, MAX_LABEL_LENGTH))
      .slice(0, MAX_ITEMS);
    if (cleanItems.length < MIN_ITEMS) continue;
    seen.add(id);
    valid.push({
      id,
      label: label.trim().slice(0, MAX_WHEEL_NAME_LENGTH),
      items: cleanItems,
    });
    if (valid.length >= MAX_CUSTOM_WHEELS) break;
  }
  return valid;
}
