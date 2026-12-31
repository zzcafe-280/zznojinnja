export const WIDTH = 1640;
export const HEIGHT = 1040;

export function yearOf(item, legacyYear) {
  if (Number.isInteger(item.seasonYear)) return item.seasonYear;
  if (item.createdAt?.seconds) {
    return Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', year: 'numeric' })
      .format(new Date(item.createdAt.seconds * 1000)));
  }
  return legacyYear;
}

export function galleryYears(items, currentYear) {
  return [...new Set([currentYear, currentYear - 1, ...items.map(item => yearOf(item, currentYear - 1))])]
    .sort((a, b) => b - a);
}

export function paintStroke(ctx, stroke, width = WIDTH, height = HEIGHT) {
  if (!stroke?.points?.length) return;
  const size = Math.max(1, (stroke.widthNorm || 0.004) * width);
  ctx.save();
  ctx.globalCompositeOperation = stroke.type === 'eraser' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = stroke.color || '#252824';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (stroke.type === 'text') {
    ctx.font = `600 ${size}px "Noto Sans JP", sans-serif`;
    ctx.textBaseline = 'top';
    const p = stroke.points[0];
    String(stroke.text || '').split('\n').forEach((line, i) => {
      ctx.fillText(line, p.x * width, p.y * height + i * size * 1.4);
    });
  } else if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    stroke.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x * width, p.y * height);
      else ctx.lineTo(p.x * width, p.y * height);
    });
    ctx.stroke();
  }
  ctx.restore();
}

export function compactStrokes(strokes) {
  return strokes.map(stroke => ({
    type: stroke.type,
    color: stroke.color,
    widthNorm: Math.round(stroke.widthNorm * 100000) / 100000,
    points: stroke.points.map(p => ({
      x: Math.round(p.x * 10000) / 10000,
      y: Math.round(p.y * 10000) / 10000
    })),
    ...(stroke.type === 'text' ? { text: String(stroke.text).slice(0, 120) } : {})
  }));
}

const labels = ['願望', '待人', '失物', '旅行', '学問', '仕事', '金運', '縁談', '養生', '住居'];
const entries = [
  {
    name: '大吉', number: '一', color: '#a83d39', title: '諸事順調',
    message: '物事よく運ぶ時。\n思い立った事は、早めに取りかかるべし。\nただし、油断は禁物。',
    details: ['叶う。人の助けあり。', '来る。よい便りを伴う。', '近くにあり。机の下を探せ。', '吉。早めの出発がよい。', '進む。難問も解ける。', '着手によし。仕上げを怠るな。', '入りあり。使い道を定めよ。', '良縁あり。誠実に接せよ。', '夜更かしを控え、体を休めよ。', '模様替えによし。日当たりを見よ。'],
    focusTitle: '着手吉', focus: '後回しにした用事を片づけよ。集中は午前にあり。', furniture: '卓上灯', luckyColor: '朱'
  },
  {
    name: '中吉', number: '二', color: '#657b62', title: '努力実る',
    message: '急がず進めば、のちに実りあり。\n手順を守り、人の助言を聞くべし。',
    details: ['叶うが、手間を要す。', '遅れて来る。', '棚の奥にあり。よく確かめよ。', '近場に吉。荷物は少なく。', '復習が肝要。基礎を固めよ。', '協力者あり。相談が早道。', '収支を記せ。無駄が見つかる。', '焦らず話を進めよ。', '長時間の同じ姿勢を避けよ。', '配置換えによし。動線を整えよ。'],
    focusTitle: '協同吉', focus: 'ひとりで抱えず、人に聞くべし。作業の順を先に決めよ。', furniture: '椅子', luckyColor: '緑'
  },
  {
    name: '小吉', number: '三', color: '#b77c53', title: '小事に吉',
    message: '大きな事を急ぐより、身近な用事を整えよ。\n小さな積み重ねが後の助けとなる。',
    details: ['小さき事から叶う。', '便りあり。見落とすな。', '鞄や上着の中を探せ。', '予定を詰めぬ事。', '短時間でも続けよ。', '確認を重ねて間違いなし。', '大買いは控えよ。', '身近な縁を大切にせよ。', '食事の時刻を乱すな。', '掃除によし。窓辺を整えよ。'],
    focusTitle: '整理吉', focus: '机上を片づけてから始めよ。短い用事を一つ済ませるとよい。', furniture: 'マグカップ', luckyColor: '杏'
  },
  {
    name: '吉', number: '四', color: '#667c97', title: '平穏無事',
    message: '目立つ変化は少なし。\n日々の務めを怠らず、手堅く進むべし。',
    details: ['時間をかければ叶う。', '来る。しばし待て。', 'いつもの場所を見直せ。', '慣れた道によし。', '予習より復習に利あり。', '平常どおりに進めよ。', '出入りともに平らなり。', '飾らぬ言葉がよい。', '疲れをためぬよう休息を取れ。', '今ある物を手入れせよ。'],
    focusTitle: '継続吉', focus: '昨日の続きから手をつけよ。途中で道具を替えぬ方がよい。', furniture: '本棚', luckyColor: '藍'
  },
  {
    name: '末吉', number: '五', color: '#9c7d9d', title: '後に開く',
    message: '始めは思うように進まずとも、後に道あり。\n今は準備を整え、時を待つべし。',
    details: ['今は待て。のちに見込みあり。', '遅い。急かすな。', 'すぐには出ぬ。思い出して探せ。', '忘れ物に注意。', '苦手な所を先に調べよ。', '下準備に時間をかけよ。', '衝動買いは控えよ。', '進展は遅い。丁寧に接せよ。', '冷えに注意。早めに休め。', '不要な物を整理せよ。'],
    focusTitle: '準備吉', focus: '資料と道具を揃えよ。始める時刻を決め、長居せぬ事。', furniture: '観葉植物', luckyColor: '藤'
  },
  {
    name: '凶', number: '六', color: '#7b8278', title: '慎重に進め',
    message: '見切り発車は避けよ。\n手順を確かめ、無理な予定は改めるべし。\n急がぬ事には害少なし。',
    details: ['急ぐと難しい。計画を改めよ。', '当てにしすぎるな。', '慌てず、最後に使った所を探せ。', '無理な遠出は控えよ。', '基礎に戻れ。解き直しがよい。', '二重確認を忘れるな。', '貸し借りは慎重に。', '行き違いに注意。言葉を確かめよ。', '無理をせず休息を。気になる症状は受診を。', '大きな変更は見合わせよ。'],
    focusTitle: '休息吉', focus: '作業を詰め込みすぎるな。保存を確かめ、早めに切り上げよ。', furniture: 'クッション', luckyColor: '灰緑'
  }
];
export const fortunes = entries.map(entry => ({ ...entry, details: labels.map((label, i) => [label, entry.details[i]]) }));

export function pickFortune(random = Math.random) {
  // An entertainment distribution: 大吉20%, 中吉20%, 小吉20%, 吉20%, 末吉15%, 凶5%.
  const n = random() * 100;
  return fortunes[n < 20 ? 0 : n < 40 ? 1 : n < 60 ? 2 : n < 80 ? 3 : n < 95 ? 4 : 5];
}
