export type Lang = 'vi' | 'en';

export interface Bilingual {
  readonly vi: string;
  readonly en: string;
}

export type TopicCategory = 'romantic' | 'funny' | 'daily';
export type TopicPack = 'all' | TopicCategory;

export interface DrawTopic {
  readonly id: string;
  readonly category: TopicCategory;
  readonly text: Bilingual;
}

export interface PunishmentCard {
  readonly id: string;
  readonly text: Bilingual;
}

export type RoundOption = 4 | 6 | 8 | 10;
export type TimerOption = 30 | 60 | 90;
export type BrushSize = 'sm' | 'md' | 'lg';
export type GamePhase = 'setup' | 'handoff' | 'drawing' | 'guessing' | 'gallery';

export const DRAW_ROOM_CODE = /^[0-9a-f]{24}$/;

export interface RoomPlayer {
  uid: string;
  name: string;
}

export interface RoomSettings {
  rounds: RoundOption;
  timer: TimerOption;
  pack: TopicPack;
}

export type OnlineStage = 'drawing' | 'guessing' | 'revealed' | 'scored';

export interface OnlineGalleryEntry {
  turn: number;
  drawerSeat: 0 | 1;
  drawerName: string;
  guesserName: string;
  topicId: string;
  guessText: string;
  imageDataUrl: string;
  guessed: boolean;
  punishmentId?: string;
}

export interface OnlineRoomPublic {
  host: RoomPlayer;
  guest?: RoomPlayer;
  createdAt?: number;
  settings: RoomSettings;
  status: 'waiting' | 'playing' | 'finished';
  turn: number;
  drawerSeat: 0 | 1;
  stage: OnlineStage;
  scores: { 0: number; 1: number };
  usedTopics?: Record<string, boolean>;
  turnStartedAt?: number;
  rerollsUsed: number;
  drawingUrl?: string;
  guessText?: string;
  revealedTopicId?: string;
  outcome?: 'guessed' | 'missed';
  punishmentId?: string;
  gallery?: Record<string, OnlineGalleryEntry>;
}

export interface OnlineRoomSecret {
  turn: number;
  topicId: string;
}

export interface DrawingRecord {
  turn: number;
  drawerIndex: 0 | 1;
  guesserIndex: 0 | 1;
  drawerName: string;
  guesserName: string;
  topic: DrawTopic;
  imageDataUrl: string;
  guessed: boolean;
  punishment?: PunishmentCard;
}

export interface SavedFavorite {
  id: string;
  savedAt: number;
  drawerName: string;
  topic: DrawTopic;
  imageDataUrl: string;
}

export const ROUND_OPTIONS: readonly RoundOption[] = [4, 6, 8, 10];
export const TIMER_OPTIONS: readonly TimerOption[] = [30, 60, 90];

export const DRAW_COLORS: readonly string[] = [
  '#3b1e36',
  '#c93b6b',
  '#f06f66',
  '#f2a949',
  '#439a74',
  '#4e8fd9',
  '#8d6ad4',
  '#8c5a3c',
];

export const BRUSH_SIZES: readonly { id: BrushSize; px: number; label: Bilingual }[] = [
  { id: 'sm', px: 4, label: { vi: 'Nhỏ', en: 'S' } },
  { id: 'md', px: 9, label: { vi: 'Vừa', en: 'M' } },
  { id: 'lg', px: 16, label: { vi: 'Lớn', en: 'L' } },
];

export const TOPIC_PACKS: readonly { id: TopicPack; label: Bilingual }[] = [
  { id: 'all', label: { vi: 'Tổng hợp', en: 'All Mix' } },
  { id: 'romantic', label: { vi: 'Lãng mạn', en: 'Romantic' } },
  { id: 'funny', label: { vi: 'Hài hước', en: 'Funny & Silly' } },
  { id: 'daily', label: { vi: 'Đời thường', en: 'Daily Life' } },
];

export const DRAW_TOPICS: readonly DrawTopic[] = [
  // Romantic (16)
  {
    id: 'rom-movie-date',
    category: 'romantic',
    text: { vi: 'Hẹn hò ở rạp chiếu phim', en: 'Movie date' },
  },
  {
    id: 'rom-sunset',
    category: 'romantic',
    text: { vi: 'Ngắm hoàng hôn trên biển', en: 'Watching the sunset at the beach' },
  },
  {
    id: 'rom-umbrella',
    category: 'romantic',
    text: { vi: 'Che chung một chiếc ô dưới mưa', en: 'Sharing one umbrella in the rain' },
  },
  {
    id: 'rom-picnic',
    category: 'romantic',
    text: { vi: 'Picnic trên bãi cỏ công viên', en: 'Picnic in the park' },
  },
  {
    id: 'rom-holding-hands',
    category: 'romantic',
    text: { vi: 'Nắm tay đi dạo buổi tối', en: 'Holding hands on an evening walk' },
  },
  {
    id: 'rom-love-letter',
    category: 'romantic',
    text: { vi: 'Viết thư tình kẹp bông hoa', en: 'Writing a love letter with a flower' },
  },
  {
    id: 'rom-candle-dinner',
    category: 'romantic',
    text: { vi: 'Bữa tối dưới ánh nến', en: 'Candlelit dinner for two' },
  },
  {
    id: 'rom-stargazing',
    category: 'romantic',
    text: { vi: 'Ngắm sao trên nóc nhà', en: 'Stargazing on a rooftop' },
  },
  {
    id: 'rom-ferris-wheel',
    category: 'romantic',
    text: { vi: 'Ngồi vòng đu quay ngắm thành phố', en: 'Riding a Ferris wheel together' },
  },
  {
    id: 'rom-ice-cream',
    category: 'romantic',
    text: { vi: 'Ăn chung một cây kem', en: 'Sharing one ice cream cone' },
  },
  {
    id: 'rom-couple-ring',
    category: 'romantic',
    text: { vi: 'Tặng nhẫn đôi hình trái tim', en: 'Giving matching couple rings' },
  },
  {
    id: 'rom-slow-dance',
    category: 'romantic',
    text: { vi: 'Nhảy chậm trong phòng khách', en: 'Slow dancing in the living room' },
  },
  {
    id: 'rom-flowers',
    category: 'romantic',
    text: { vi: 'Bó hoa hồng giấu sau lưng', en: 'Hiding a bouquet behind the back' },
  },
  {
    id: 'rom-photobooth',
    category: 'romantic',
    text: { vi: 'Chụp ảnh trong photobooth', en: 'Taking silly photobooth pictures' },
  },
  {
    id: 'rom-motorbike',
    category: 'romantic',
    text: { vi: 'Ôm eo ngồi sau xe máy', en: 'Hugging from behind on a scooter' },
  },
  {
    id: 'rom-dalat',
    category: 'romantic',
    text: { vi: 'Đi Đà Lạt săn mây buổi sáng', en: 'Cloud hunting in Da Lat' },
  },

  // Funny & Silly (16)
  {
    id: 'fun-blanket',
    category: 'funny',
    text: { vi: 'Tranh nhau chăn lúc ngủ', en: 'Fighting over the blanket' },
  },
  {
    id: 'fun-burning-food',
    category: 'funny',
    text: { vi: 'Nấu ăn bị cháy bếp', en: 'Burning food while cooking' },
  },
  {
    id: 'fun-snoring',
    category: 'funny',
    text: { vi: 'Ngáy to như sấm lúc ngủ', en: 'Snoring like thunder' },
  },
  {
    id: 'fun-steal-fries',
    category: 'funny',
    text: { vi: 'Ăn trộm khoai tây chiên của người ấy', en: 'Stealing your partner’s fries' },
  },
  {
    id: 'fun-karaoke',
    category: 'funny',
    text: { vi: 'Hát karaoke lệch tông hết cỡ', en: 'Singing terribly off-key at karaoke' },
  },
  {
    id: 'fun-face-mask',
    category: 'funny',
    text: { vi: 'Đắp mặt nạ dọa nhau giật mình', en: 'Scaring each other in sheet masks' },
  },
  {
    id: 'fun-cockroach',
    category: 'funny',
    text: { vi: 'Cả hai hét lên vì thấy con gián', en: 'Both screaming at a cockroach' },
  },
  {
    id: 'fun-haircut',
    category: 'funny',
    text: { vi: 'Tự cắt tóc mái bị hỏng', en: 'DIY haircut disaster' },
  },
  {
    id: 'fun-alarm',
    category: 'funny',
    text: { vi: 'Đặt 10 cái báo thức mà vẫn ngủ quên', en: 'Setting 10 alarms and still oversleeping' },
  },
  {
    id: 'fun-ikea',
    category: 'funny',
    text: { vi: 'Lắp tủ gỗ nhưng dư 5 con ốc', en: 'Assembling furniture with leftover screws' },
  },
  {
    id: 'fun-claw-machine',
    category: 'funny',
    text: { vi: 'Gắp thú bông mãi không trúng', en: 'Failing at the claw machine' },
  },
  {
    id: 'fun-cat-boss',
    category: 'funny',
    text: { vi: 'Con mèo nằm chiếm hết cái giường', en: 'A cat taking over the whole bed' },
  },
  {
    id: 'fun-spicy',
    category: 'funny',
    text: { vi: 'Ăn mì cay chảy nước mắt', en: 'Crying from extra spicy noodles' },
  },
  {
    id: 'fun-bad-photo',
    category: 'funny',
    text: { vi: 'Chụp ảnh cho người ấy bị dìm hàng', en: 'Taking an unflattering photo of partner' },
  },
  {
    id: 'fun-umbrella-wind',
    category: 'funny',
    text: { vi: 'Gió thổi lật ngược cái ô', en: 'Wind flipping the umbrella inside out' },
  },
  {
    id: 'fun-mosquito',
    category: 'funny',
    text: { vi: 'Nửa đêm bật đèn đập muỗi', en: 'Midnight mosquito hunting' },
  },

  // Daily Life (16)
  {
    id: 'day-milk-tea',
    category: 'daily',
    text: { vi: 'Mua hai ly trà sữa nhiều trân châu', en: 'Buying two boba milk teas' },
  },
  {
    id: 'day-supermarket',
    category: 'daily',
    text: { vi: 'Đẩy xe đi siêu thị cuối tuần', en: 'Weekend grocery shopping' },
  },
  {
    id: 'day-washing-dishes',
    category: 'daily',
    text: { vi: 'Cùng nhau rửa chén sau bữa tối', en: 'Washing dishes together after dinner' },
  },
  {
    id: 'day-coffee-morning',
    category: 'daily',
    text: { vi: 'Pha cà phê sáng trên ban công', en: 'Morning coffee on the balcony' },
  },
  {
    id: 'day-netflix',
    category: 'daily',
    text: { vi: 'Đắp chăn xem phim trên sofa', en: 'Binge-watching under a blanket' },
  },
  {
    id: 'day-laundry',
    category: 'daily',
    text: { vi: 'Phơi quần áo trên sân thượng', en: 'Hanging laundry on the rooftop' },
  },
  {
    id: 'day-video-call',
    category: 'daily',
    text: { vi: 'Gọi video call trước khi đi ngủ', en: 'Bedtime video call' },
  },
  {
    id: 'day-watering-plants',
    category: 'daily',
    text: { vi: 'Tưới cây ngoài cửa sổ', en: 'Watering plants by the window' },
  },
  {
    id: 'day-hotpot',
    category: 'daily',
    text: { vi: 'Ăn lẩu nghi ngút khói ngày mưa', en: 'Steaming hotpot on a rainy day' },
  },
  {
    id: 'day-cat-nap',
    category: 'daily',
    text: { vi: 'Ngủ trưa ôm gấu bông', en: 'Afternoon nap with a plushie' },
  },
  {
    id: 'day-jogging',
    category: 'daily',
    text: { vi: 'Chạy bộ buổi sáng quanh hồ', en: 'Morning jog around the lake' },
  },
  {
    id: 'day-delivery',
    category: 'daily',
    text: { vi: 'Háo hức mở thùng hàng mới giao', en: 'Excitedly unboxing a delivery' },
  },
  {
    id: 'day-raincoat',
    category: 'daily',
    text: { vi: 'Mặc áo mưa đôi chạy xe về nhà', en: 'Riding home in a double raincoat' },
  },
  {
    id: 'day-hair-dryer',
    category: 'daily',
    text: { vi: 'Sấy tóc giúp người ấy', en: 'Blow-drying your partner’s hair' },
  },
  {
    id: 'day-brushing-teeth',
    category: 'daily',
    text: { vi: 'Đứng cạnh nhau đánh răng buổi sáng', en: 'Brushing teeth side by side' },
  },
  {
    id: 'day-board-game',
    category: 'daily',
    text: { vi: 'Chơi cờ cá ngựa hoặc bài Uno', en: 'Playing board games at night' },
  },
];

export const PUNISHMENT_CARDS: readonly PunishmentCard[] = [
  {
    id: 'pun-massage',
    text: { vi: 'Massage vai cho người ấy 2 phút', en: '2-minute shoulder massage' },
  },
  {
    id: 'pun-kiss',
    text: { vi: 'Thơm lên má người ấy một cái', en: 'Kiss on the cheek' },
  },
  {
    id: 'pun-milktea',
    text: { vi: 'Nợ người ấy một ly trà sữa', en: 'Owe a milk tea' },
  },
  {
    id: 'pun-compliments',
    text: { vi: 'Khen thật lòng 3 điều về người ấy', en: 'Give 3 genuine compliments' },
  },
  {
    id: 'pun-hug',
    text: { vi: 'Ôm thật chặt không buông trong 20 giây', en: 'Give a tight 20-second hug' },
  },
  {
    id: 'pun-sing',
    text: { vi: 'Hát một câu trong bài hát tình yêu', en: 'Sing one line of a love song' },
  },
  {
    id: 'pun-selfie',
    text: { vi: 'Chụp chung 1 tấm ảnh tạo dáng ngộ nghĩnh', en: 'Take a silly selfie together' },
  },
  {
    id: 'pun-water',
    text: { vi: 'Đi rót một ly nước mát mang lại cho người ấy', en: 'Bring your partner a glass of water' },
  },
  {
    id: 'pun-snack',
    text: { vi: 'Bao người ấy một món ăn vặt lần hẹn tới', en: 'Treat your partner to a snack next date' },
  },
  {
    id: 'pun-eye-contact',
    text: { vi: 'Nhìn vào mắt nhau 15 giây không được cười', en: '15-second staring contest without laughing' },
  },
  {
    id: 'pun-heart-pose',
    text: { vi: 'Làm dáng bắn tim thật dễ thương', en: 'Do your cutest finger-heart pose' },
  },
  {
    id: 'pun-secret',
    text: { vi: 'Kể một điều bạn thích nhất ở đối phương tuần này', en: 'Share your favorite thing about them this week' },
  },
];

export function getTopicsForPack(pack: TopicPack): readonly DrawTopic[] {
  return pack === 'all' ? DRAW_TOPICS : DRAW_TOPICS.filter((topic) => topic.category === pack);
}

export function drawTopicFromDeck(
  pack: TopicPack,
  usedIds: ReadonlySet<string>,
  random: () => number = Math.random,
): DrawTopic {
  const pool = getTopicsForPack(pack);
  const unused = pool.filter((topic) => !usedIds.has(topic.id));
  const candidates = unused.length > 0 ? unused : pool;
  const index = Math.min(candidates.length - 1, Math.floor(Math.max(0, random()) * candidates.length));
  return candidates[index];
}

export function pickRandomPunishment(
  lastId?: string,
  random: () => number = Math.random,
): PunishmentCard {
  const pool =
    lastId && PUNISHMENT_CARDS.length > 1
      ? PUNISHMENT_CARDS.filter((card) => card.id !== lastId)
      : PUNISHMENT_CARDS;
  const index = Math.min(pool.length - 1, Math.floor(Math.max(0, random()) * pool.length));
  return pool[index];
}

export function determineWinner(scores: readonly [number, number]): 0 | 1 | 'tie' {
  if (scores[0] === scores[1]) return 'tie';
  return scores[0] > scores[1] ? 0 : 1;
}

export function findTopicById(id: string | undefined): DrawTopic | null {
  return id ? DRAW_TOPICS.find((topic) => topic.id === id) ?? null : null;
}

export function findPunishmentById(id: string | undefined): PunishmentCard | null {
  return id ? PUNISHMENT_CARDS.find((card) => card.id === id) ?? null : null;
}
