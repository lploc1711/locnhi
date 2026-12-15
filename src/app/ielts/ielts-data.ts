export type VocabTopic =
  | 'all'
  | 'education'
  | 'environment'
  | 'technology'
  | 'society'
  | 'health'
  | 'custom';

export interface VocabCard {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  band: string;
  topic: Exclude<VocabTopic, 'all'>;
  meaningVi: string;
  definitionEn: string;
  example: string;
  synonyms: readonly string[];
}

export interface SpeakingPrompt {
  id: string;
  part: 1 | 2 | 3;
  topic: string;
  question: string;
  bullets?: readonly string[];
  tipsVi: string;
  usefulPhrases: readonly string[];
}

export interface WritingPrompt {
  id: string;
  task: 1 | 2;
  category: string;
  minWords: number;
  minutes: number;
  prompt: string;
  outlineVi: readonly string[];
  linkers: readonly string[];
}

export const VOCAB_TOPICS: readonly { id: VocabTopic; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'education', label: 'Education' },
  { id: 'environment', label: 'Environment' },
  { id: 'technology', label: 'Technology' },
  { id: 'society', label: 'Society' },
  { id: 'health', label: 'Health' },
  { id: 'custom', label: 'Từ của bạn' },
];

export const BAND_OPTIONS: readonly number[] = [
  4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0,
];

export const TARGET_BANDS: readonly number[] = [6.0, 6.5, 7.0, 7.5, 8.0, 8.5];

export const IELTS_VOCAB: readonly VocabCard[] = [
  {
    id: 'edu-curriculum',
    word: 'curriculum',
    phonetic: '/kəˈrɪkjələm/',
    pos: 'n.',
    band: '7.0',
    topic: 'education',
    meaningVi: 'chương trình giảng dạy',
    definitionEn: 'The subjects comprising a course of study in a school or college.',
    example: 'Practical financial skills should be integrated into the high-school curriculum.',
    synonyms: ['syllabus', 'coursework'],
  },
  {
    id: 'edu-pedagogy',
    word: 'pedagogy',
    phonetic: '/ˈpedəɡɒdʒi/',
    pos: 'n.',
    band: '8.0',
    topic: 'education',
    meaningVi: 'phương pháp sư phạm',
    definitionEn: 'The method and practice of teaching, especially as an academic subject.',
    example: 'Modern pedagogy emphasises critical thinking over rote memorisation.',
    synonyms: ['teaching method', 'instruction'],
  },
  {
    id: 'edu-cognitive',
    word: 'cognitive',
    phonetic: '/ˈkɒɡnətɪv/',
    pos: 'adj.',
    band: '7.5',
    topic: 'education',
    meaningVi: 'thuộc về nhận thức, tư duy',
    definitionEn: 'Related to conscious intellectual activity such as thinking, reasoning, or remembering.',
    example: 'Learning a second language enhances cognitive flexibility in young children.',
    synonyms: ['intellectual', 'mental'],
  },
  {
    id: 'edu-autonomous',
    word: 'autonomous',
    phonetic: '/ɔːˈtɒnəməs/',
    pos: 'adj.',
    band: '7.5',
    topic: 'education',
    meaningVi: 'tự chủ, độc lập',
    definitionEn: 'Having the freedom to act independently and direct one’s own learning.',
    example: 'University students are expected to become autonomous learners.',
    synonyms: ['independent', 'self-directed'],
  },
  {
    id: 'edu-literacy',
    word: 'digital literacy',
    phonetic: '/ˈdɪdʒɪtl ˈlɪtərəsi/',
    pos: 'n. phr.',
    band: '7.0',
    topic: 'education',
    meaningVi: 'năng lực hiểu biết số',
    definitionEn: 'The ability to find, evaluate, and communicate information responsibly online.',
    example: 'Schools play a vital role in fostering digital literacy among teenagers.',
    synonyms: ['computer competence', 'media literacy'],
  },
  {
    id: 'env-mitigate',
    word: 'mitigate',
    phonetic: '/ˈmɪtɪɡeɪt/',
    pos: 'v.',
    band: '7.5',
    topic: 'environment',
    meaningVi: 'giảm nhẹ, làm dịu bớt',
    definitionEn: 'To make something less severe, serious, or painful.',
    example: 'Reforestation projects help mitigate the effects of climate change.',
    synonyms: ['alleviate', 'lessen', 'curb'],
  },
  {
    id: 'env-sustainable',
    word: 'sustainable',
    phonetic: '/səˈsteɪnəbl/',
    pos: 'adj.',
    band: '7.0',
    topic: 'environment',
    meaningVi: 'bền vững',
    definitionEn: 'Able to be maintained without depleting natural resources.',
    example: 'Governments must invest heavily in sustainable energy sources.',
    synonyms: ['eco-friendly', 'viable', 'renewable'],
  },
  {
    id: 'env-biodiversity',
    word: 'biodiversity',
    phonetic: '/ˌbaɪəʊdaɪˈvɜːsəti/',
    pos: 'n.',
    band: '7.5',
    topic: 'environment',
    meaningVi: 'đa dạng sinh học',
    definitionEn: 'The variety of plant and animal life in a particular habitat.',
    example: 'Habitat destruction poses an existential threat to marine biodiversity.',
    synonyms: ['ecological variety', 'ecosystem richness'],
  },
  {
    id: 'env-deplete',
    word: 'deplete',
    phonetic: '/dɪˈpliːt/',
    pos: 'v.',
    band: '7.5',
    topic: 'environment',
    meaningVi: 'làm cạn kiệt',
    definitionEn: 'To use up the supply or resources of something.',
    example: 'Intensive farming can rapidly deplete soil nutrients.',
    synonyms: ['exhaust', 'drain', 'diminish'],
  },
  {
    id: 'env-contaminate',
    word: 'contaminate',
    phonetic: '/kənˈtæmɪneɪt/',
    pos: 'v.',
    band: '7.0',
    topic: 'environment',
    meaningVi: 'làm ô nhiễm, nhiễm bẩn',
    definitionEn: 'To make something impure by exposure to poisonous or polluting substances.',
    example: 'Untreated industrial waste can contaminate local groundwater supplies.',
    synonyms: ['pollute', 'taint'],
  },
  {
    id: 'tech-ubiquitous',
    word: 'ubiquitous',
    phonetic: '/juːˈbɪkwɪtəs/',
    pos: 'adj.',
    band: '8.0',
    topic: 'technology',
    meaningVi: 'có mặt ở khắp mọi nơi',
    definitionEn: 'Present, appearing, or found everywhere.',
    example: 'Smartphones have become ubiquitous in modern daily life.',
    synonyms: ['omnipresent', 'pervasive', 'widespread'],
  },
  {
    id: 'tech-obsolete',
    word: 'obsolete',
    phonetic: '/ˈɒbsəliːt/',
    pos: 'adj.',
    band: '7.5',
    topic: 'technology',
    meaningVi: 'lỗi thời, không còn dùng nữa',
    definitionEn: 'No longer produced or used; out of date.',
    example: 'Rapid innovation often renders consumer electronics obsolete within years.',
    synonyms: ['outdated', 'antiquated'],
  },
  {
    id: 'tech-unprecedented',
    word: 'unprecedented',
    phonetic: '/ʌnˈpresɪdentɪd/',
    pos: 'adj.',
    band: '7.5',
    topic: 'technology',
    meaningVi: 'chưa từng có tiền lệ',
    definitionEn: 'Never done or known before.',
    example: 'Artificial intelligence is advancing at an unprecedented pace.',
    synonyms: ['unparalleled', 'unmatched'],
  },
  {
    id: 'tech-proliferate',
    word: 'proliferate',
    phonetic: '/prəˈlɪfəreɪt/',
    pos: 'v.',
    band: '8.0',
    topic: 'technology',
    meaningVi: 'gia tăng nhanh chóng, nở rộ',
    definitionEn: 'To increase rapidly in numbers; multiply.',
    example: 'Remote-working platforms have proliferated over the past decade.',
    synonyms: ['multiply', 'mushroom', 'surge'],
  },
  {
    id: 'tech-automation',
    word: 'automation',
    phonetic: '/ˌɔːtəˈmeɪʃn/',
    pos: 'n.',
    band: '7.0',
    topic: 'technology',
    meaningVi: 'tự động hóa',
    definitionEn: 'The use of largely automatic equipment in a system of manufacturing or work.',
    example: 'While automation boosts productivity, it also displaces routine manual jobs.',
    synonyms: ['mechanisation', 'computerisation'],
  },
  {
    id: 'soc-demographic',
    word: 'demographic',
    phonetic: '/ˌdeməˈɡræfɪk/',
    pos: 'n. / adj.',
    band: '7.5',
    topic: 'society',
    meaningVi: 'nhân khẩu học / nhóm dân cư',
    definitionEn: 'Relating to the structure of populations, or a particular sector of a population.',
    example: 'An ageing demographic places considerable strain on public pension systems.',
    synonyms: ['population segment', 'cohort'],
  },
  {
    id: 'soc-disparity',
    word: 'disparity',
    phonetic: '/dɪˈspærəti/',
    pos: 'n.',
    band: '8.0',
    topic: 'society',
    meaningVi: 'sự chênh lệch, bất bình đẳng',
    definitionEn: 'A great difference, often unfair, between two or more groups.',
    example: 'Targeted subsidies can narrow the economic disparity between rural and urban areas.',
    synonyms: ['inequality', 'gap', 'imbalance'],
  },
  {
    id: 'soc-urbanisation',
    word: 'urbanisation',
    phonetic: '/ˌɜːbənaɪˈzeɪʃn/',
    pos: 'n.',
    band: '7.0',
    topic: 'society',
    meaningVi: 'đô thị hóa',
    definitionEn: 'The process of making an area more urban as people move to cities.',
    example: 'Unplanned urbanisation often leads to severe traffic congestion and housing shortages.',
    synonyms: ['city expansion', 'urban growth'],
  },
  {
    id: 'soc-alleviate',
    word: 'alleviate',
    phonetic: '/əˈliːvieɪt/',
    pos: 'v.',
    band: '7.5',
    topic: 'society',
    meaningVi: 'xoa dịu, giảm bớt (khó khăn)',
    definitionEn: 'To make suffering, deficiency, or a problem less severe.',
    example: 'Expanding public transit can significantly alleviate rush-hour gridlock.',
    synonyms: ['ease', 'relieve', 'mitigate'],
  },
  {
    id: 'soc-cohesion',
    word: 'social cohesion',
    phonetic: '/ˈsəʊʃl kəʊˈhiːʒn/',
    pos: 'n. phr.',
    band: '8.0',
    topic: 'society',
    meaningVi: 'sự gắn kết xã hội',
    definitionEn: 'The strength of relationships and sense of solidarity among members of a community.',
    example: 'Public parks and community centres play a crucial role in strengthening social cohesion.',
    synonyms: ['community solidarity', 'unity'],
  },
  {
    id: 'hea-sedentary',
    word: 'sedentary',
    phonetic: '/ˈsedntri/',
    pos: 'adj.',
    band: '7.5',
    topic: 'health',
    meaningVi: 'ít vận động, ngồi nhiều',
    definitionEn: 'Tending to spend much time seated; somewhat inactive.',
    example: 'A sedentary lifestyle is closely associated with cardiovascular disease.',
    synonyms: ['inactive', 'desk-bound'],
  },
  {
    id: 'hea-detrimental',
    word: 'detrimental',
    phonetic: '/ˌdetrɪˈmentl/',
    pos: 'adj.',
    band: '7.5',
    topic: 'health',
    meaningVi: 'có hại, gây bất lợi',
    definitionEn: 'Tending to cause harm.',
    example: 'Chronic sleep deprivation has a detrimental impact on mental acuity.',
    synonyms: ['harmful', 'adverse', 'deleterious'],
  },
  {
    id: 'hea-longevity',
    word: 'longevity',
    phonetic: '/lɒnˈdʒevəti/',
    pos: 'n.',
    band: '7.5',
    topic: 'health',
    meaningVi: 'tuổi thọ cao',
    definitionEn: 'Long life or long existence.',
    example: 'Advances in preventive medicine have contributed to greater human longevity.',
    synonyms: ['life expectancy', 'lifespan'],
  },
  {
    id: 'hea-preventive',
    word: 'preventive',
    phonetic: '/prɪˈventɪv/',
    pos: 'adj.',
    band: '7.0',
    topic: 'health',
    meaningVi: 'mang tính phòng ngừa',
    definitionEn: 'Designed to keep something undesirable such as illness from occurring.',
    example: 'Investing in preventive healthcare is far more cost-effective than treating late-stage illness.',
    synonyms: ['precautionary', 'prophylactic'],
  },
  {
    id: 'hea-wellbeing',
    word: 'psychological well-being',
    phonetic: '/ˌsaɪkəˈlɒdʒɪkl ˈwel biːɪŋ/',
    pos: 'n. phr.',
    band: '7.5',
    topic: 'health',
    meaningVi: 'sức khỏe tinh thần lành mạnh',
    definitionEn: 'Overall mental contentment, resilience, and emotional health.',
    example: 'Maintaining a healthy work-life balance is essential for psychological well-being.',
    synonyms: ['mental health', 'emotional wellness'],
  },
];

export const SPEAKING_PROMPTS: readonly SpeakingPrompt[] = [
  {
    id: 'sp1-hometown',
    part: 1,
    topic: 'Hometown & Living Area',
    question: 'What do you like most about the area where you live, and how has it changed recently?',
    tipsVi: 'Trả lời 3–4 câu: nêu ấn tượng chính, ví dụ cụ thể (quán cà phê, công viên) và so sánh quá khứ - hiện tại bằng thì hiện tại hoàn thành.',
    usefulPhrases: [' vibrant neighbourhood', 'within walking distance', 'undergone a dramatic transformation', 'bustling yet welcoming'],
  },
  {
    id: 'sp1-routine',
    part: 1,
    topic: 'Daily Routine & Mornings',
    question: 'Do you prefer having a fixed daily routine or keeping your schedule flexible?',
    tipsVi: 'Tránh trả lời Yes/No ngắn. Giải thích lợi ích của lựa chọn và nêu ngoại lệ (ví dụ: ngày thường theo lịch, cuối tuần linh hoạt).',
    usefulPhrases: ['thrive on structure', 'keep procrastination at bay', 'leave room for spontaneity', 'recharge my batteries'],
  },
  {
    id: 'sp1-reading',
    part: 1,
    topic: 'Books & Online Reading',
    question: 'How have your reading habits changed compared to when you were younger?',
    tipsVi: 'So sánh thói quen lúc nhỏ (truyện giấy) với hiện tại (bài báo chuyên môn, e-book) bằng cấu trúc "used to" / "whereas now".',
    usefulPhrases: ['avid reader', 'gravitate towards', 'skim through articles', 'immerse myself in a physical book'],
  },
  {
    id: 'sp1-coffee',
    part: 1,
    topic: 'Cafés & Relaxing Places',
    question: 'Where do you usually go when you want a quiet conversation or time to focus?',
    tipsVi: 'Mô tả không gian (ánh sáng, âm thanh, mùi cà phê) để phô diễn từ vựng miêu tả tự nhiên.',
    usefulPhrases: ['tucked-away café', 'soothing ambience', 'a breath of fresh air', 'unwind after a hectic day'],
  },
  {
    id: 'sp2-trip',
    part: 2,
    topic: 'Memorable Journey',
    question: 'Describe a memorable trip you took or would love to take with someone special.',
    bullets: [
      'Where the place is and how you travelled (or would travel) there',
      'Who went (or would go) with you',
      'What activities you did or planned there',
      'And explain why this trip is so meaningful to you',
    ],
    tipsVi: 'Dùng 1 phút ghi 3–4 từ khóa cho mỗi gạch đầu dòng. Kể theo trình tự thời gian (trước chuyến đi → trải nghiệm → cảm xúc đọng lại).',
    usefulPhrases: ['picturesque highland town', 'off the beaten track', 'create lasting memories', 'strengthened our bond'],
  },
  {
    id: 'sp2-skill',
    part: 2,
    topic: 'Practical Skill Learned',
    question: 'Describe a useful skill you learned outside of formal school lessons.',
    bullets: [
      'What the skill is',
      'How and from whom you learned it',
      'What challenges you faced at the beginning',
      'And explain how this skill helps you in daily life',
    ],
    tipsVi: 'Nhấn mạnh quá trình vượt khó lúc đầu (steep learning curve) để câu chuyện có chiều sâu và dễ kéo dài đủ 2 phút.',
    usefulPhrases: ['steep learning curve', 'trial and error', 'paid off in the long run', 'sense of accomplishment'],
  },
  {
    id: 'sp2-advice',
    part: 2,
    topic: 'Helpful Piece of Advice',
    question: 'Describe a piece of good advice that someone close gave to you.',
    bullets: [
      'Who gave you the advice and when',
      'What situation you were facing at that time',
      'What exact advice they shared',
      'And explain how it influenced your decision or mindset',
    ],
    tipsVi: 'Dùng câu điều kiện loại 3 ở cuối bài ("Had it not been for their advice...") để ăn điểm ngữ pháp Band 7.5+.',
    usefulPhrases: ['at a crossroads', 'words of wisdom', 'shifted my perspective', 'Had it not been for...'],
  },
  {
    id: 'sp2-tech',
    part: 2,
    topic: 'Piece of Technology',
    question: 'Describe an app or piece of technology (not a phone) that makes your life easier.',
    bullets: [
      'What it is and how often you use it',
      'What features it offers',
      'How your routine was before using it',
      'And explain why you find it indispensable',
    ],
    tipsVi: 'Tránh liệt kê thông số khô khan; tập trung vào lợi ích thực tế cho thời gian và hiệu suất của bạn.',
    usefulPhrases: ['streamline my workflow', 'intuitive interface', 'indispensable tool', 'free up valuable time'],
  },
  {
    id: 'sp3-education',
    part: 3,
    topic: 'Future of Education',
    question: 'To what extent can online learning platforms replace traditional classroom teachers?',
    tipsVi: 'Áp dụng công thức AREA: Answer (quan điểm cân bằng) → Reason (lý do) → Example (ví dụ thực tế) → Alternative (góc nhìn ngược lại).',
    usefulPhrases: ['complement rather than replace', 'personalised pacing', 'irreplaceable human mentorship', 'interpersonal skills'],
  },
  {
    id: 'sp3-worklife',
    part: 3,
    topic: 'Work-Life Balance',
    question: 'Why do many young professionals find it harder to disconnect from work nowadays?',
    tipsVi: 'Nói về xã hội nói chung (dùng chủ ngữ số nhiều "many employees", "modern workplaces"), tránh chỉ kể chuyện cá nhân như Part 1.',
    usefulPhrases: ['always-on culture', 'blurred boundaries', 'fear of falling behind', 'sustainable productivity'],
  },
  {
    id: 'sp3-environment',
    part: 3,
    topic: 'Environmental Responsibility',
    question: 'Should environmental protection be primarily the responsibility of governments or individuals?',
    tipsVi: 'Phân tích vai trò của cả hai phía: chính phủ tạo khung pháp lý & hạ tầng, cá nhân duy trì thói quen tiêu dùng bền vững.',
    usefulPhrases: ['concerted effort', 'enforce stringent regulations', 'grassroots habits', 'two sides of the same coin'],
  },
  {
    id: 'sp3-cities',
    part: 3,
    topic: 'Urban Life & Community',
    question: 'Do modern apartment buildings make neighbours more distant from one another than in the past?',
    tipsVi: 'Đưa ra phân tích nguyên nhân (lịch làm việc bận, thiết kế khép kín) và giải pháp (không gian sinh hoạt chung).',
    usefulPhrases: ['fast-paced urban lifestyle', 'sense of anonymity', 'communal green spaces', 'foster neighbourly ties'],
  },
];

export const WRITING_PROMPTS: readonly WritingPrompt[] = [
  {
    id: 'wt2-remote-work',
    task: 2,
    category: 'Advantages & Disadvantages',
    minWords: 250,
    minutes: 40,
    prompt:
      'Many employees now work from home for part or all of the week using digital technology. Do the advantages of this trend outweigh the disadvantages?',
    outlineVi: [
      'Introduction: Paraphrase đề bài + nêu rõ Thesis Statement (lợi ích vượt trội hơn nếu có quản lý hợp lý).',
      'Body 1 (Disadvantages): Dễ xao nhãng, mờ ranh giới công việc - nghỉ ngơi, giảm gắn kết trực tiếp.',
      'Body 2 (Advantages - mạnh hơn): Tiết kiệm thời gian kẹt xe, linh hoạt lịch sinh hoạt, mở rộng cơ hội tuyển dụng.',
      'Conclusion: Tóm tắt lại hai mặt và khẳng định lại quan điểm.',
    ],
    linkers: ['Nevertheless', 'Furthermore', 'Consequently', 'In contrast', 'Ultimately'],
  },
  {
    id: 'wt2-environment',
    task: 2,
    category: 'Discussion & Opinion',
    minWords: 250,
    minutes: 40,
    prompt:
      'Some people believe that raising fuel prices is the best way to solve global environmental problems, while others think alternative measures are more effective. Discuss both views and give your own opinion.',
    outlineVi: [
      'Introduction: Giới thiệu hai luồng ý kiến + nêu quan điểm cá nhân (tăng giá xăng có tác dụng ngắn hạn nhưng đầu tư năng lượng sạch và giao thông công cộng mới bền vững).',
      'Body 1: Lý giải vì sao một số người ủng hộ tăng giá nhiên liệu (hạn chế xe cá nhân, thúc đẩy tiết kiệm năng lượng).',
      'Body 2: Lý giải các giải pháp hiệu quả hơn (trợ giá giao thông công cộng, năng lượng tái tạo, tránh gánh nặng cho người thu nhập thấp).',
      'Conclusion: Khẳng định cần kết hợp nhiều chính sách thay vì chỉ tăng giá xăng.',
    ],
    linkers: ['Proponents argue that', 'On the other hand', 'Moreover', 'For instance', 'In conclusion'],
  },
  {
    id: 'wt2-education',
    task: 2,
    category: 'Opinion (Agree / Disagree)',
    minWords: 250,
    minutes: 40,
    prompt:
      'Universities should focus primarily on preparing students for specific careers rather than teaching theoretical academic subjects. To what extent do you agree or disagree?',
    outlineVi: [
      'Introduction: Paraphrase + nêu quan điểm cân bằng (không đồng tình hoàn toàn; đại học cần kết hợp cả nền tảng lý thuyết lẫn kỹ năng nghề nghiệp).',
      'Body 1: Giá trị của kiến thức thực tiễn và kỹ năng nghề nghiệp đối với khả năng có việc làm.',
      'Body 2: Tầm quan trọng lâu dài của tư duy phản biện, nghiên cứu cơ bản và khả năng thích ứng khi thị trường lao động thay đổi.',
      'Conclusion: Nhấn mạnh sự cân bằng giữa lý thuyết học thuật và ứng dụng thực tế.',
    ],
    linkers: ['Admittedly', 'However', 'In addition', 'As a result', 'To recapitulate'],
  },
  {
    id: 'wt2-health',
    task: 2,
    category: 'Problem & Solution',
    minWords: 250,
    minutes: 40,
    prompt:
      'Despite greater access to health information, average levels of physical fitness are declining in many countries. What are the main causes of this problem, and what measures could be taken to address it?',
    outlineVi: [
      'Introduction: Paraphrase thực trạng giảm vận động dù thông tin sức khỏe phổ biến + giới thiệu bài viết nêu nguyên nhân và giải pháp.',
      'Body 1 (Causes): Lối sống ít vận động (sedentary jobs), giải trí màn hình và thiếu không gian xanh an toàn.',
      'Body 2 (Solutions): Quy hoạch đô thị thân thiện đi bộ/xe đạp, chính sách giờ làm linh hoạt và giáo dục thể chất từ trường học.',
      'Conclusion: Tóm lược nguyên nhân cốt lõi và tính khả thi của giải pháp đồng bộ.',
    ],
    linkers: ['Primarily', 'Compounding this issue', 'To tackle this', 'Specifically', 'Overall'],
  },
  {
    id: 'wt1-energy-chart',
    task: 1,
    category: 'Task 1 · Line Graph / Trends',
    minWords: 150,
    minutes: 20,
    prompt:
      'Practice prompt: A line graph shows the percentage of electricity generated from renewable sources (solar, wind, hydro) in four countries between 2005 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    outlineVi: [
      'Introduction (1–2 câu): Paraphrase tên biểu đồ, đơn vị (%) và giai đoạn (2005–2025).',
      'Overview (2 câu — quan trọng nhất): Nêu xu hướng tổng thể (tất cả đều tăng, đặc biệt điện gió & mặt trời bứt phá) và nước dẫn đầu/thấp nhất — không đưa số liệu chi tiết vào Overview.',
      'Body 1: Nhóm các quốc gia có tỷ trọng cao / tăng trưởng mạnh nhất kèm số liệu mốc đầu - cuối.',
      'Body 2: Nhóm các quốc gia tăng chậm hơn hoặc ổn định, dùng cấu trúc so sánh (by contrast, whereas).',
    ],
    linkers: ['Overall', ' witnessed a substantial upward trend', 'By contrast', 'respectively', 'peaked at'],
  },
  {
    id: 'wt1-time-table',
    task: 1,
    category: 'Task 1 · Bar Chart / Comparison',
    minWords: 150,
    minutes: 20,
    prompt:
      'Practice prompt: A bar chart compares the average weekly hours spent on leisure activities (reading, sports, social media, and outdoor walks) by three age groups (18–29, 30–49, and 50+). Summarise the main features and make comparisons where relevant.',
    outlineVi: [
      'Introduction: Paraphrase nội dung biểu đồ cột so sánh số giờ giải trí trung bình mỗi tuần theo 3 nhóm tuổi.',
      'Overview: Chỉ ra hoạt động chiếm nhiều thời gian nhất ở người trẻ (social media) so với nhóm lớn tuổi (reading & outdoor walks).',
      'Body 1: Phân tích số liệu chi tiết của các hoạt động màn hình & thể thao giữa 3 nhóm tuổi.',
      'Body 2: Phân tích và đối chiếu nhóm hoạt động đọc sách & đi bộ ngoài trời.',
    ],
    linkers: ['Overall', 'accounted for the largest proportion', 'Whereas', 'Similarly', 'compared to'],
  },
];

const LISTENING_BAND_TABLE: readonly [number, number][] = [
  [39, 9.0],
  [37, 8.5],
  [35, 8.0],
  [32, 7.5],
  [30, 7.0],
  [26, 6.5],
  [23, 6.0],
  [18, 5.5],
  [16, 5.0],
  [13, 4.5],
  [10, 4.0],
  [8, 3.5],
  [6, 3.0],
  [4, 2.5],
];

const ACADEMIC_READING_BAND_TABLE: readonly [number, number][] = [
  [39, 9.0],
  [37, 8.5],
  [35, 8.0],
  [33, 7.5],
  [30, 7.0],
  [27, 6.5],
  [23, 6.0],
  [19, 5.5],
  [15, 5.0],
  [13, 4.5],
  [10, 4.0],
  [8, 3.5],
  [6, 3.0],
  [4, 2.5],
];

function lookupRawBand(raw: number, table: readonly [number, number][]): number {
  const clamped = Math.max(0, Math.min(40, Math.floor(Number.isFinite(raw) ? raw : 0)));
  for (const [minScore, band] of table) {
    if (clamped >= minScore) return band;
  }
  return clamped > 0 ? 2.0 : 0.0;
}

export function rawToListeningBand(correct: number): number {
  return lookupRawBand(correct, LISTENING_BAND_TABLE);
}

export function rawToAcademicReadingBand(correct: number): number {
  return lookupRawBand(correct, ACADEMIC_READING_BAND_TABLE);
}

export function calculateOverallBand(
  listening: number,
  reading: number,
  writing: number,
  speaking: number,
): number {
  const clampBand = (value: number) =>
    Math.max(0, Math.min(9, Number.isFinite(value) ? value : 0));
  const average =
    (clampBand(listening) + clampBand(reading) + clampBand(writing) + clampBand(speaking)) / 4;
  return Math.round(average * 2) / 2;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export interface VocabQuizQuestion {
  card: VocabCard;
  options: readonly string[];
  correctIndex: number;
}

export function buildVocabQuiz(
  cards: readonly VocabCard[],
  targetIndex: number,
  random: () => number = Math.random,
): VocabQuizQuestion | null {
  if (cards.length < 4) return null;
  const safeIndex = ((targetIndex % cards.length) + cards.length) % cards.length;
  const card = cards[safeIndex];
  const distractors = cards
    .filter((item) => item.id !== card.id && item.meaningVi !== card.meaningVi)
    .map((item) => item.meaningVi);
  const uniqueDistractors = [...new Set(distractors)];
  if (uniqueDistractors.length < 3) return null;

  for (let i = uniqueDistractors.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [uniqueDistractors[i], uniqueDistractors[j]] = [uniqueDistractors[j], uniqueDistractors[i]];
  }

  const options = [card.meaningVi, ...uniqueDistractors.slice(0, 3)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    card,
    options,
    correctIndex: options.indexOf(card.meaningVi),
  };
}
