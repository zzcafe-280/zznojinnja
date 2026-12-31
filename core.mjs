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

export const fortunes = [
  { name: '大吉', number: '一', color: '#a83d39', title: '花ひらく、一年に。', message: '大切に育ててきたことが、\nあなたらしい花を咲かせそう。\nうれしい予感を、迎えにいこう。', wish: '一歩踏み出せば、追い風に。', bond: '「ありがとう」が縁を結ぶ。', item: 'お気に入りの赤いもの', flower: '梅' },
  { name: '中吉', number: '二', color: '#657b62', title: '小さな一歩が、福になる。', message: 'いつもの毎日に、少しの冒険を。\n気になっていたことを始めると、\n新しい景色に出会えそう。', wish: '焦らず、自分の歩幅で。', bond: '何気ない会話を大切に。', item: '新しいノート', flower: '若葉' },
  { name: '小吉', number: '三', color: '#b77c53', title: '日々のなかに、宝もの。', message: 'あたたかなごはん、誰かの笑顔。\n身近な幸せを見つけるほど、\n心にやさしい風が吹きます。', wish: 'できたことを、ひとつ数えて。', bond: '小さな親切が、めぐってくる。', item: 'あたたかい飲みもの', flower: '椿' },
  { name: '吉', number: '四', color: '#667c97', title: 'あなたのペースで、大丈夫。', message: '急がなくても、ちゃんと前へ。\n好きなものを大切にしながら、\n今日の自分を楽しんで。', wish: '続けるうちに、道ができる。', bond: '素直な言葉が、心に届く。', item: 'よく履く、お気に入りの靴', flower: '青海波' },
  { name: '末吉', number: '五', color: '#9c7d9d', title: 'これからが、楽しみ。', message: 'まだつぼみの願いにも、\n花ひらく季節がやってきます。\n今は、ゆっくり根を伸ばそう。', wish: '準備する時間も、大切な一歩。', bond: '久しぶりの人に、ごあいさつ。', item: '小さな植物', flower: 'つぼみ' },
  { name: '凶', number: '六', color: '#7b8278', title: 'ひと休みも、いい選択。', message: '今日は少し、肩の力を抜いて。\n立ち止まる時間が、次の一歩を\nやさしく支えてくれます。', wish: '見直すことで、道がひらける。', bond: '困ったときは、頼っていい。', item: 'ふわふわのタオル', flower: '松' }
];

const traditionalDetails = [
  ['叶う兆しあり。小さな一歩をためらわず。','よい知らせあり。急がず待つべし。','身近な所にあり。机まわりを整えるとよし。','新しい景色に福あり。余裕ある旅程で。','積み重ねが実を結ぶ。難しい所から一つずつ。','工夫が認められる時。仕上げまで丁寧に。','焦らず見極めよ。長く使える物に福あり。','飾らぬ言葉がよい縁を結ぶ。','無理を重ねず、睡眠と休息を大切に。','模様替えによし。光の入る場所を整えるべし。'],
  ['着実に進む。目標を紙に書くとよし。','少し遅れて来る。催促よりも心の余裕を。','一度探した所を、落ち着いて見直すべし。','近場に楽しみあり。気軽な散歩もよし。','基礎を固める時。復習が力になる。','協力に吉あり。ひとりで抱え込まぬこと。','予定を立てて使うべし。衝動買いは控えめに。','話をよく聞けば、互いの距離が縮まる。','同じ姿勢を続けず、こまめに体を動かそう。','少しの工夫が心地よさに。置き場所を一つ変えてみよ。'],
  ['小さな願いから、順に取り組むとよし。','思いがけぬ人との再会を大切に。','いつもの持ち物を、ひとつずつ確かめよ。','無理のない予定に福あり。寄り道も楽しめ。','短い時間でも続ければ、力となる。','細かな確認が実を結ぶ。見直しを忘れずに。','必要なものを大切に。持ち物の手入れが吉。','ささやかな気遣いが、よいきっかけになる。','食事をおろそかにせず、ゆっくり味わおう。','見慣れた部屋に小さな彩りを。好きな色を一つ。'],
  ['努力に応じて進む。人と比べず歩むべし。','待つ間は、自分の時間を楽しむとよし。','慌てず順を追って探せば、手掛かりあり。','慣れた道にも発見あり。足元に気をつけて。','毎日の積み重ねが大切。昨日の続きを一つ。','いつもの手順を丁寧に。急ぐより確実に。','使う前にひと呼吸。小さな節約が後の助けに。','自然体でよし。無理に話を合わせぬこと。','疲れを感じたら、早めに休むこと。','今あるものに福あり。机の上をひと拭き。'],
  ['時を待つべし。準備を整えれば道がひらく。','ゆっくり来る。連絡を待つ間も穏やかに。','時間を置いて探すとよし。最後の記憶をたどれ。','予定には余白を。忘れ物の確認を丁寧に。','苦手な所を知る時。わからぬことは尋ねよ。','急がば回れ。優先することを一つ決めるべし。','買い急がずに検討を。必要な時まで待つもよし。','焦らず育てる縁に福あり。挨拶から始めよ。','休む時間も予定のうち。夜更かしはほどほどに。','整えることから始めよ。使わない物を一つ片付けるべし。'],
  ['いったん立ち止まり、願いの形を見直すべし。','便りがなくとも気にしすぎず。自分の時間を大切に。','焦るほど見落とす。休んでから、もう一度。','予定を詰めすぎぬこと。確認と余裕を忘れずに。','背伸びせず基礎に戻れ。一問解ければ今日はよし。','抱えすぎに注意。必要なら人の手を借りるべし。','大きな買い物は即決せず。落ち着いて考えよう。','行き違いは、やさしい言葉で確かめよ。','がんばりすぎぬこと。つらさが続く時は専門家に相談を。','完璧を目指さず。くつろぐ場所を一か所つくろう。']
];
const labels = ['願望','待人','失物','旅行','学問','仕事','金運','縁談','養生','住居'];
const focusMessages = [
  ['集中の追い風','最初の25分は、一番やりたかった作業に。終わったら、窓の外を眺めてひと休み。','机の上の小さな照明','あたたかな朱色'],
  ['ひと区切りの福','今日やることを三つだけ書いてみよう。一つ終わるたび、アバターと一緒に深呼吸。','お気に入りの椅子','若葉の緑'],
  ['小さな達成の福','まずは5分だけ始めてみよう。短い作業でも、積み重なれば立派な一歩。','マグカップ','やわらかな杏色'],
  ['いつもの時間の福','落ち着く作業部屋で、いつものペースを。一区切りついたら、肩をゆっくり回そう。','本棚','くすんだ青'],
  ['整える時間の福','タイマーを始める前に、机をひとつ整えよう。心地よい環境が、次の集中を支えてくれる。','観葉植物','淡い藤色'],
  ['ひと休みの福','今日は短めの作業から。できたことを一つ見つけて、ゆったりした休憩を自分に贈ろう。','やわらかいクッション','落ち着いた灰緑']
];
fortunes.forEach((fortune, i) => {
  fortune.details = labels.map((label, j) => [label, traditionalDetails[i][j]]);
  [fortune.focusTitle, fortune.focus, fortune.furniture, fortune.luckyColor] = focusMessages[i];
});

export function pickFortune(random = Math.random) {
  // An entertainment distribution: 大吉20%, 中吉20%, 小吉20%, 吉20%, 末吉15%, 凶5%.
  const n = random() * 100;
  return fortunes[n < 20 ? 0 : n < 40 ? 1 : n < 60 ? 2 : n < 80 ? 3 : n < 95 ? 4 : 5];
}
