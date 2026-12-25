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
  readonly meaning?: Bilingual;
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
  { id: 'all', label: { vi: 'Tổng hợp', en: 'All Proverbs' } },
  { id: 'romantic', label: { vi: 'Tình cảm & Gia đình', en: 'Love & Family' } },
  { id: 'funny', label: { vi: 'Hài hước & Châm biếm', en: 'Witty & Satirical' } },
  { id: 'daily', label: { vi: 'Đời sống & Kinh nghiệm', en: 'Life & Wisdom' } },
];

export const DRAW_TOPICS: readonly DrawTopic[] = [
  // Love & Family — internal key 'romantic' (16)
  {
    id: 'cd-love-tat-bien-dong',
    category: 'romantic',
    text: {
      vi: 'Thuận vợ thuận chồng, tát biển Đông cũng cạn',
      en: 'United husband and wife can empty the East Sea',
    },
    meaning: {
      vi: 'Vợ chồng đồng lòng thì việc khó mấy cũng làm được.',
      en: 'With harmony and teamwork, a couple can overcome any challenge.',
    },
  },
  {
    id: 'cd-love-may-nui-cung-treo',
    category: 'romantic',
    text: {
      vi: 'Yêu nhau mấy núi cũng trèo',
      en: 'When in love, no mountain is too high to climb',
    },
    meaning: {
      vi: 'Tình yêu chân thành giúp vượt qua mọi khoảng cách và trở ngại.',
      en: 'True love conquers every distance and obstacle.',
    },
  },
  {
    id: 'cd-love-cu-au-cung-tron',
    category: 'romantic',
    text: {
      vi: 'Thương nhau củ ấu cũng tròn',
      en: 'When you love someone, even a thorny water caltrop looks round',
    },
    meaning: {
      vi: 'Khi yêu thương nhau thì khuyết điểm cũng trở nên đáng yêu.',
      en: 'Love makes even flaws seem endearing.',
    },
  },
  {
    id: 'cd-love-cong-cha-thai-son',
    category: 'romantic',
    text: {
      vi: 'Công cha như núi Thái Sơn',
      en: "A father's merit is like Mount Thai Son",
    },
    meaning: {
      vi: 'Ca ngợi công lao sinh thành, dưỡng dục to lớn của cha.',
      en: "Honoring a father's immense sacrifice and guidance.",
    },
  },
  {
    id: 'cd-love-anh-em-tay-chan',
    category: 'romantic',
    text: {
      vi: 'Anh em như thể tay chân',
      en: 'Siblings are like hands and feet',
    },
    meaning: {
      vi: 'Anh chị em gắn bó mật thiết, phải luôn yêu thương đùm bọc nhau.',
      en: 'Siblings are inseparable and should always support one another.',
    },
  },
  {
    id: 'cd-love-chi-nga-em-nang',
    category: 'romantic',
    text: {
      vi: 'Chị ngã em nâng',
      en: 'When the elder sister falls, the younger helps her up',
    },
    meaning: {
      vi: 'Anh chị em luôn sẵn lòng nâng đỡ nhau lúc hoạn nạn.',
      en: 'Family members lift each other up in hard times.',
    },
  },
  {
    id: 'cd-love-ngua-dau-bo-co',
    category: 'romantic',
    text: {
      vi: 'Một con ngựa đau, cả tàu bỏ cỏ',
      en: 'When one horse is sick, the whole stable refuses to eat',
    },
    meaning: {
      vi: 'Tinh thần tương thân tương ái, cùng chia sẻ nỗi đau trong cộng đồng.',
      en: 'Deep empathy and solidarity when one member suffers.',
    },
  },
  {
    id: 'cd-love-la-lanh-dum-la-rach',
    category: 'romantic',
    text: {
      vi: 'Lá lành đùm lá rách',
      en: 'The intact leaf wraps the torn leaf',
    },
    meaning: {
      vi: 'Người khá giả hơn nên giúp đỡ người đang gặp khó khăn.',
      en: 'Those who are fortunate should help those in need.',
    },
  },
  {
    id: 'cd-love-an-qua-nho-ke',
    category: 'romantic',
    text: {
      vi: 'Ăn quả nhớ kẻ trồng cây',
      en: 'When eating fruit, remember who planted the tree',
    },
    meaning: {
      vi: 'Biết ơn người đã tạo ra thành quả cho mình thụ hưởng.',
      en: 'Be grateful to those whose labor made your blessings possible.',
    },
  },
  {
    id: 'cd-love-uong-nuoc-nho-nguon',
    category: 'romantic',
    text: {
      vi: 'Uống nước nhớ nguồn',
      en: 'When drinking water, remember its source',
    },
    meaning: {
      vi: 'Luôn ghi nhớ cội nguồn, tổ tiên và người có công với mình.',
      en: 'Always honor your roots, ancestors, and benefactors.',
    },
  },
  {
    id: 'cd-love-com-lanh-canh-ngot',
    category: 'romantic',
    text: {
      vi: 'Cơm lành canh ngọt',
      en: 'Wholesome rice and sweet soup',
    },
    meaning: {
      vi: 'Gia đình êm ấm, hòa thuận, hạnh phúc giản dị.',
      en: 'A peaceful, harmonious, and warm family life.',
    },
  },
  {
    id: 'cd-love-bau-oi-thuong-bi',
    category: 'romantic',
    text: {
      vi: 'Bầu ơi thương lấy bí cùng',
      en: 'Oh gourd, love the pumpkin together',
    },
    meaning: {
      vi: 'Khuyên mọi người dù khác biệt vẫn yêu thương, đoàn kết với nhau.',
      en: 'Different people living under one roof should care for one another.',
    },
  },
  {
    id: 'cd-love-mot-cay-nen-non',
    category: 'romantic',
    text: {
      vi: 'Một cây làm chẳng nên non',
      en: 'One tree alone cannot make a mountain',
    },
    meaning: {
      vi: 'Đoàn kết nhiều người lại mới tạo nên sức mạnh to lớn.',
      en: 'Unity and cooperation create strength far beyond one person.',
    },
  },
  {
    id: 'cd-love-mau-chay-ruot-mem',
    category: 'romantic',
    text: {
      vi: 'Máu chảy ruột mềm',
      en: 'When blood flows, the heart aches',
    },
    meaning: {
      vi: 'Người thân gặp chuyện chẳng lành thì lòng mình cũng xót xa.',
      en: 'A loved one’s pain is deeply felt by family.',
    },
  },
  {
    id: 'cd-love-ban-anh-em-xa',
    category: 'romantic',
    text: {
      vi: 'Bán anh em xa, mua láng giềng gần',
      en: 'Sell distant kin, buy nearby neighbors',
    },
    meaning: {
      vi: 'Hàng xóm tối lửa tắt đèn có nhau đôi khi còn gần gũi hơn họ hàng ở xa.',
      en: 'Good neighbors nearby are invaluable in times of need.',
    },
  },
  {
    id: 'cd-love-gan-muc-gan-den',
    category: 'romantic',
    text: {
      vi: 'Gần mực thì đen, gần đèn thì rạng',
      en: 'Near ink one turns black; near a lamp one shines',
    },
    meaning: {
      vi: 'Môi trường sống và bạn bè ảnh hưởng lớn đến tính cách mỗi người.',
      en: 'The company you keep deeply shapes who you become.',
    },
  },

  // Witty & Satirical — internal key 'funny' (16)
  {
    id: 'cd-fun-ech-ngoi-day-gieng',
    category: 'funny',
    text: {
      vi: 'Ếch ngồi đáy giếng',
      en: 'A frog sitting at the bottom of a well',
    },
    meaning: {
      vi: 'Chê người hiểu biết hạn hẹp nhưng lại tự cho mình là giỏi.',
      en: 'Describes someone with a narrow view who thinks they know it all.',
    },
  },
  {
    id: 'cd-fun-nuoc-do-dau-vit',
    category: 'funny',
    text: {
      vi: 'Nước đổ đầu vịt',
      en: "Water poured on a duck's head",
    },
    meaning: {
      vi: 'Lời khuyên hay nhắc nhở không hề thấm vào đầu, nói mãi vẫn thế.',
      en: 'Advice that rolls right off without making any impression.',
    },
  },
  {
    id: 'cd-fun-dan-gay-tai-trau',
    category: 'funny',
    text: {
      vi: 'Đàn gảy tai trâu',
      en: 'Playing the lute to a buffalo’s ears',
    },
    meaning: {
      vi: 'Nói chuyện tinh tế hay khuyên nhủ với người không hiểu, không tiếp thu.',
      en: 'Wasting subtle words or wisdom on someone who cannot understand.',
    },
  },
  {
    id: 'cd-fun-thay-boi-xem-voi',
    category: 'funny',
    text: {
      vi: 'Thầy bói xem voi',
      en: 'Blind fortune-tellers feeling an elephant',
    },
    meaning: {
      vi: 'Nhìn nhận sự việc phiến diện, chỉ thấy một phần mà vội kết luận.',
      en: 'Judging the whole from only a small, partial perspective.',
    },
  },
  {
    id: 'cd-fun-ha-mieng-cho-sung',
    category: 'funny',
    text: {
      vi: 'Há miệng chờ sung',
      en: 'Opening one’s mouth waiting for figs to fall',
    },
    meaning: {
      vi: 'Châm biếm người lười biếng, chỉ ngồi chờ may mắn tự rơi xuống.',
      en: 'Mocking laziness and waiting passively for luck to arrive.',
    },
  },
  {
    id: 'cd-fun-bat-ca-hai-tay',
    category: 'funny',
    text: {
      vi: 'Bắt cá hai tay',
      en: 'Catching fish with both hands',
    },
    meaning: {
      vi: 'Tham lam muốn giữ cả hai cùng lúc, dễ mất cả đôi bên.',
      en: 'Trying to juggle two pursuits or loves at once, risking losing both.',
    },
  },
  {
    id: 'cd-fun-dung-nui-nay-trong-nui-no',
    category: 'funny',
    text: {
      vi: 'Đứng núi này trông núi nọ',
      en: 'Standing on this mountain looking at another',
    },
    meaning: {
      vi: 'Không hài lòng với hiện tại, luôn so bì và mơ tưởng thứ khác.',
      en: 'The grass always looks greener on the other side.',
    },
  },
  {
    id: 'cd-fun-cuoi-ngua-xem-hoa',
    category: 'funny',
    text: {
      vi: 'Cưỡi ngựa xem hoa',
      en: 'Viewing flowers from horseback',
    },
    meaning: {
      vi: 'Làm việc hay tìm hiểu một cách qua loa, hời hợt, không sâu sắc.',
      en: 'Skimming the surface without taking time to truly observe.',
    },
  },
  {
    id: 'cd-fun-chau-chau-da-xe',
    category: 'funny',
    text: {
      vi: 'Châu chấu đá xe',
      en: 'A grasshopper kicking a chariot',
    },
    meaning: {
      vi: 'Lấy yếu chống mạnh một cách liều lĩnh, không lượng sức mình.',
      en: 'Taking on a vastly stronger opponent against impossible odds.',
    },
  },
  {
    id: 'cd-fun-mat-bo-lam-chuong',
    category: 'funny',
    text: {
      vi: 'Mất bò mới lo làm chuồng',
      en: 'Building the barn only after losing the cow',
    },
    meaning: {
      vi: 'Đợi đến khi thiệt hại xảy ra rồi mới vội vàng phòng ngừa.',
      en: 'Locking the stable door after the horse has already bolted.',
    },
  },
  {
    id: 'cd-fun-meo-khen-meo-dai-duoi',
    category: 'funny',
    text: {
      vi: 'Mèo khen mèo dài đuôi',
      en: 'A cat praising its own long tail',
    },
    meaning: {
      vi: 'Châm biếm người hay tự khen mình hoặc người thân quen tâng bốc nhau.',
      en: 'Boasting about oneself or mutual flattery among insiders.',
    },
  },
  {
    id: 'cd-fun-ve-duong-cho-huou',
    category: 'funny',
    text: {
      vi: 'Vẽ đường cho hươu chạy',
      en: 'Drawing a path for the deer to run',
    },
    meaning: {
      vi: 'Gợi ý hoặc tạo điều kiện cho người khác làm điều không hay.',
      en: 'Inadvertently giving someone ideas or means to misbehave.',
    },
  },
  {
    id: 'cd-fun-nem-da-giau-tay',
    category: 'funny',
    text: {
      vi: 'Ném đá giấu tay',
      en: 'Throwing a stone and hiding the hand',
    },
    meaning: {
      vi: 'Ám chỉ hành động hại người lén lút rồi giả vờ vô can.',
      en: 'Doing harm secretly and pretending to be innocent.',
    },
  },
  {
    id: 'cd-fun-cam-den-chay-truoc-oto',
    category: 'funny',
    text: {
      vi: 'Cầm đèn chạy trước ô tô',
      en: 'Holding a lantern running ahead of a car',
    },
    meaning: {
      vi: 'Hấp tấp, làm thay hoặc nói trước khi chưa tới lượt hay chưa rõ sự việc.',
      en: 'Jumping the gun before things are decided or it is your turn.',
    },
  },
  {
    id: 'cd-fun-nuoi-ong-tay-ao',
    category: 'funny',
    text: {
      vi: 'Nuôi ong tay áo',
      en: 'Raising bees inside your sleeve',
    },
    meaning: {
      vi: 'Chứa chấp, cưu mang kẻ xấu để rồi chính mình bị phản bội.',
      en: 'Harboring someone untrustworthy who eventually turns on you.',
    },
  },
  {
    id: 'cd-fun-cong-ran-can-ga-nha',
    category: 'funny',
    text: {
      vi: 'Cõng rắn cắn gà nhà',
      en: 'Carrying a snake in to bite your own chickens',
    },
    meaning: {
      vi: 'Tiếp tay cho kẻ bên ngoài làm hại chính người thân hay tập thể của mình.',
      en: 'Bringing an outsider in to harm your own household or community.',
    },
  },

  // Life & Wisdom — internal key 'daily' (16)
  {
    id: 'cd-day-mai-sat-nen-kim',
    category: 'daily',
    text: {
      vi: 'Có công mài sắt, có ngày nên kim',
      en: 'With effort grinding iron, one day it becomes a needle',
    },
    meaning: {
      vi: 'Kiên trì, chịu khó nỗ lực thì nhất định sẽ thành công.',
      en: 'Patience and perseverance turn hard work into success.',
    },
  },
  {
    id: 'cd-day-kien-tha-lau-day-to',
    category: 'daily',
    text: {
      vi: 'Kiến tha lâu cũng đầy tổ',
      en: 'Even ants carrying crumbs slowly fill their nest',
    },
    meaning: {
      vi: 'Tích lũy từng chút mỗi ngày rồi sẽ đạt được kết quả lớn.',
      en: 'Small, steady efforts add up to great results over time.',
    },
  },
  {
    id: 'cd-day-nuoc-chay-da-mon',
    category: 'daily',
    text: {
      vi: 'Nước chảy đá mòn',
      en: 'Flowing water wears away stone',
    },
    meaning: {
      vi: 'Bền bỉ theo đuổi lâu dài sẽ vượt qua cả trở ngại cứng rắn nhất.',
      en: 'Gentle persistence eventually overcomes the hardest obstacles.',
    },
  },
  {
    id: 'cd-day-chuon-chuon-bay-thap',
    category: 'daily',
    text: {
      vi: 'Chuồn chuồn bay thấp thì mưa',
      en: 'When dragonflies fly low, rain is coming',
    },
    meaning: {
      vi: 'Kinh nghiệm dân gian dự báo thời tiết qua cách bay của chuồn chuồn.',
      en: 'Folk weather wisdom read from how low dragonflies fly.',
    },
  },
  {
    id: 'cd-day-gop-gio-thanh-bao',
    category: 'daily',
    text: {
      vi: 'Góp gió thành bão',
      en: 'Gathering winds makes a storm',
    },
    meaning: {
      vi: 'Nhiều cái nhỏ gom lại sẽ thành sức mạnh hoặc kết quả rất lớn.',
      en: 'Many small contributions combine into a powerful force.',
    },
  },
  {
    id: 'cd-day-tac-dat-tac-vang',
    category: 'daily',
    text: {
      vi: 'Tấc đất tấc vàng',
      en: 'An inch of land is worth an inch of gold',
    },
    meaning: {
      vi: 'Đề cao giá trị quý báu của đất đai và quê hương.',
      en: 'Land and homeland are as precious as gold.',
    },
  },
  {
    id: 'cd-day-di-mot-ngay-dang',
    category: 'daily',
    text: {
      vi: 'Đi một ngày đàng, học một sàng khôn',
      en: 'Travel a day and learn a basketful of wisdom',
    },
    meaning: {
      vi: 'Đi nhiều, trải nghiệm nhiều giúp mở mang tri thức và hiểu biết.',
      en: 'Traveling and exploring broaden your mind and experience.',
    },
  },
  {
    id: 'cd-day-lua-thu-vang',
    category: 'daily',
    text: {
      vi: 'Lửa thử vàng, gian nan thử sức',
      en: 'Fire tests gold; hardship tests strength',
    },
    meaning: {
      vi: 'Khó khăn, thử thách giúp bộc lộ bản lĩnh và giá trị thật của con người.',
      en: 'Adversity reveals true character and resilience.',
    },
  },
  {
    id: 'cd-day-trau-cham-nuoc-duc',
    category: 'daily',
    text: {
      vi: 'Trâu chậm uống nước đục',
      en: 'The slow buffalo drinks muddy water',
    },
    meaning: {
      vi: 'Chậm chạp, chần chừ sẽ bỏ lỡ cơ hội tốt nhất.',
      en: 'Hesitation means missing out on the best opportunities.',
    },
  },
  {
    id: 'cd-day-gan-bun-khong-hoi-tanh',
    category: 'daily',
    text: {
      vi: 'Gần bùn mà chẳng hôi tanh mùi bùn',
      en: 'Close to mud yet never smelling of mud',
    },
    meaning: {
      vi: 'Ca ngợi phẩm chất trong sạch, giữ vững đạo đức như hoa sen.',
      en: 'Staying pure and dignified even in harsh surroundings, like a lotus.',
    },
  },
  {
    id: 'cd-day-song-ca-nga-tay-cheo',
    category: 'daily',
    text: {
      vi: 'Chớ thấy sóng cả mà ngã tay chèo',
      en: 'Do not drop the oars at the sight of big waves',
    },
    meaning: {
      vi: 'Đừng vội nản chí hay bỏ cuộc khi gặp thử thách lớn.',
      en: 'Do not lose courage or quit when facing big challenges.',
    },
  },
  {
    id: 'cd-day-ca-khong-an-muoi',
    category: 'daily',
    text: {
      vi: 'Cá không ăn muối cá ươn',
      en: 'Fish without salt spoils',
    },
    meaning: {
      vi: 'Không biết lắng nghe lời dạy bảo đúng đắn thì dễ hư hỏng.',
      en: 'Ignoring wise counsel leads to poor judgment.',
    },
  },
  {
    id: 'cd-day-dem-thang-nam',
    category: 'daily',
    text: {
      vi: 'Đêm tháng năm chưa nằm đã sáng',
      en: 'In the fifth lunar month, night turns to dawn before you lie down',
    },
    meaning: {
      vi: 'Nhận xét dân gian về đêm mùa hè rất ngắn, sáng rất sớm.',
      en: 'Folk observation that summer nights feel fleetingly short.',
    },
  },
  {
    id: 'cd-day-an-trong-noi',
    category: 'daily',
    text: {
      vi: 'Ăn trông nồi, ngồi trông hướng',
      en: 'Watch the pot when eating; mind the direction when sitting',
    },
    meaning: {
      vi: 'Khuyên cư xử tinh tế, ý tứ và biết quan sát xung quanh.',
      en: 'Mind your manners and be considerate of those around you.',
    },
  },
  {
    id: 'cd-day-o-hien-gap-lanh',
    category: 'daily',
    text: {
      vi: 'Ở hiền gặp lành',
      en: 'Live kindly and good fortune will follow',
    },
    meaning: {
      vi: 'Sống lương thiện, tử tế sẽ được đền đáp bằng điều tốt đẹp.',
      en: 'Kindness and good deeds bring good things in return.',
    },
  },
  {
    id: 'cd-day-tot-go-hon-nuoc-son',
    category: 'daily',
    text: {
      vi: 'Tốt gỗ hơn tốt nước sơn',
      en: 'Good wood matters more than glossy paint',
    },
    meaning: {
      vi: 'Phẩm chất bên trong quan trọng hơn vẻ hào nhoáng bên ngoài.',
      en: 'Inner character matters far more than outward appearance.',
    },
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
