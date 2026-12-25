/**
 * Единый файл с контентом сайта «Наш год».
 * Все локальные пути формируются через BASE_URL для корректного деплоя на GitHub Pages (/our-year/).
 */
const asset = (relativePath) => `${import.meta.env.BASE_URL}${relativePath.replace(/^\/+/, '')}`;

// Основные настройки сайта, дат и аудио
export const CONFIG = {
  pinCode: '2626',
  pinHint: 'наше число дважды',
  headphonesLabel: 'Надень наушники',
  pinTitle: 'Введи код',
  pinError: 'Не угадала, попробуй ещё',

  // Точный момент начала отношений (Москва, UTC+3)
  startDateISO: '2025-12-26T19:40:00+03:00',
  startDateLabel: '26 декабря 2025 · 19:40',
  anniversaryDateISO: '2026-12-26T19:40:00+03:00',
  anniversaryBadge: 'Ровно год',

  // Основные медиа
  heroPhotoSrc: asset('photos/hero.png'),
  bgMusicSrc: asset('audio/mayot.mp3'),
  bgMusicTargetVolume: 0.85,

  // Тихие тактильные звуки интерфейса (созданы через lumina-sfx)
  sfx: {
    tap: asset('sfx/tap.wav'),
    error: asset('sfx/error.wav'),
    unlock: asset('sfx/unlock.wav'),
    swipe: asset('sfx/swipe.wav'),
    reveal: asset('sfx/reveal.wav'),
  },
};

// Карточки статистики для Apple Bento-сетки
export const BENTO_STATS = [
  {
    id: 'messages',
    span: 2,
    kind: 'number',
    value: 263000,
    suffix: '',
    label: 'сообщений в Telegram · больше 720 каждый день',
  },
  {
    id: 'music',
    span: 1,
    kind: 'number',
    value: 53504,
    suffix: '',
    label: 'минут музыки на двоих (37 суток)',
  },
  {
    id: 'voices',
    span: 1,
    kind: 'number',
    value: 10000,
    suffix: '',
    label: 'кружочков и голосовых',
  },
  {
    id: 'media',
    span: 1,
    kind: 'number',
    value: 5000,
    suffix: '',
    label: 'наших фото и видео',
  },
  {
    id: 'time',
    span: 1,
    kind: 'static',
    display: '19:40',
    label: 'время, когда всё началось',
  },
  {
    id: 'hugs',
    span: 2,
    kind: 'number',
    value: 1000000,
    suffix: '+',
    label: 'обнимашек и поцелуев',
    accent: true,
  },
];

// Цитата из фонового трека
export const QUOTE = {
  lines: [
    'До сих пор на моих руках ощущается тепло твоих.',
    'До сих пор на моих губах наше дыхание на двоих.',
  ],
  author: 'MAYOT — До сих пор',
};

// Атмосферная строчка-мостик перед началом Архива
export const RINK_BRIDGE = 'а всё началось после той дискотеки возле катка….)';

// Главы 1–5 с обработанными фото и видео (папка «исходники» проигнорирована, дубли убраны)
export const CHAPTERS = [
  {
    id: 'ch1',
    tabLabel: '01 · Начало',
    title: 'начало (наши первые фотографии и с чего все началось)',
    items: [
      {
        id: 'ch1-01',
        type: 'image',
        src: asset('media/ch1/01.webp'),
        caption: 'наша первая совместная фотка (вроде) ))',
      },
      {
        id: 'ch1-02',
        type: 'image',
        src: asset('media/ch1/02.webp'),
        caption: 'помнишь как ты попросила прислать фотки с уроков)) вот одна из них)',
      },
      {
        id: 'ch1-03',
        type: 'image',
        src: asset('media/ch1/03.webp'),
        caption: 'еще наша фотка))',
      },
      {
        id: 'ch1-04',
        type: 'image',
        src: asset('media/ch1/04.webp'),
        caption: 'это ты в qr кодике)',
      },
      {
        id: 'ch1-05',
        type: 'image',
        src: asset('media/ch1/05.webp'),
        caption: 'это ты маленькая и красивенькая',
      },
    ],
  },
  {
    id: 'ch2',
    tabLabel: '02 · Прогулки',
    title: 'наши первые летние прогулочки))',
    items: [
      { id: 'ch2-01', type: 'image', src: asset('media/ch2/01.webp'), caption: '' },
      { id: 'ch2-02', type: 'image', src: asset('media/ch2/02.webp'), caption: '' },
      { id: 'ch2-03', type: 'image', src: asset('media/ch2/03.webp'), caption: '' },
      { id: 'ch2-04', type: 'image', src: asset('media/ch2/04.webp'), caption: '' },
      { id: 'ch2-05', type: 'image', src: asset('media/ch2/05.webp'), caption: '' },
      { id: 'ch2-06', type: 'image', src: asset('media/ch2/06.webp'), caption: 'смотри))' },
      { id: 'ch2-07', type: 'image', src: asset('media/ch2/07.webp'), caption: 'целуемся))' },
    ],
  },
  {
    id: 'ch3',
    tabLabel: '03 · Лето',
    title: 'а потом пошло поехало, наше незабываемое лето)',
    items: [
      { id: 'ch3-01', type: 'image', src: asset('media/ch3/01.webp'), caption: '' },
      { id: 'ch3-02', type: 'image', src: asset('media/ch3/02.webp'), caption: '' },
      { id: 'ch3-03', type: 'image', src: asset('media/ch3/03.webp'), caption: '' },
      { id: 'ch3-04', type: 'image', src: asset('media/ch3/04.webp'), caption: '' },
      { id: 'ch3-05', type: 'image', src: asset('media/ch3/05.webp'), caption: '' },
      { id: 'ch3-06', type: 'image', src: asset('media/ch3/06.webp'), caption: '' },
      {
        id: 'ch3-07',
        type: 'video',
        src: asset('media/ch3/07.mp4'),
        poster: asset('media/ch3/07-poster.webp'),
        caption: '',
      },
      { id: 'ch3-08', type: 'image', src: asset('media/ch3/08.webp'), caption: '' },
      { id: 'ch3-09', type: 'image', src: asset('media/ch3/09.webp'), caption: 'машка с машкой))' },
    ],
  },
  {
    id: 'ch4',
    tabLabel: '04 · Школа',
    title: 'ну и школа, мы стали общаться на каком то новом уровне, хотя по началу часто ссорились((',
    items: [
      { id: 'ch4-01', type: 'image', src: asset('media/ch4/01.webp'), caption: '' },
      { id: 'ch4-02', type: 'image', src: asset('media/ch4/02.webp'), caption: '' },
      { id: 'ch4-03', type: 'image', src: asset('media/ch4/03.webp'), caption: '' },
      { id: 'ch4-04', type: 'image', src: asset('media/ch4/04.webp'), caption: '' },
      { id: 'ch4-05', type: 'image', src: asset('media/ch4/05.webp'), caption: '' },
      { id: 'ch4-06', type: 'image', src: asset('media/ch4/06.webp'), caption: '' },
      { id: 'ch4-07', type: 'image', src: asset('media/ch4/07.webp'), caption: '' },
      { id: 'ch4-08', type: 'image', src: asset('media/ch4/08.webp'), caption: '' },
      { id: 'ch4-09', type: 'image', src: asset('media/ch4/09.webp'), caption: '' },
      { id: 'ch4-10', type: 'image', src: asset('media/ch4/10.webp'), caption: '' },
      { id: 'ch4-11', type: 'image', src: asset('media/ch4/11.webp'), caption: '' },
      { id: 'ch4-12', type: 'image', src: asset('media/ch4/12.webp'), caption: '' },
    ],
  },
  {
    id: 'ch5',
    tabLabel: '05 · Смешные',
    title: 'и под конец, твои смешные фотки, они мои самые любимые это просто невозможно, люблю и целую каждую',
    items: [
      { id: 'ch5-01', type: 'image', src: asset('media/ch5/01.webp'), caption: '' },
      { id: 'ch5-02', type: 'image', src: asset('media/ch5/02.webp'), caption: '' },
      { id: 'ch5-03', type: 'image', src: asset('media/ch5/03.webp'), caption: '' },
      { id: 'ch5-04', type: 'image', src: asset('media/ch5/04.webp'), caption: '' },
      { id: 'ch5-05', type: 'image', src: asset('media/ch5/05.webp'), caption: '' },
      {
        id: 'ch5-06',
        type: 'video',
        src: asset('media/ch5/06.mp4'),
        poster: asset('media/ch5/06-poster.webp'),
        caption: '',
      },
      { id: 'ch5-07', type: 'image', src: asset('media/ch5/07.webp'), caption: '' },
      { id: 'ch5-08', type: 'image', src: asset('media/ch5/08.webp'), caption: '' },
      { id: 'ch5-09', type: 'image', src: asset('media/ch5/09.webp'), caption: '' },
      { id: 'ch5-10', type: 'image', src: asset('media/ch5/10.webp'), caption: '' },
      { id: 'ch5-11', type: 'image', src: asset('media/ch5/11.webp'), caption: '' },
      { id: 'ch5-12', type: 'image', src: asset('media/ch5/12.webp'), caption: '' },
      { id: 'ch5-13', type: 'image', src: asset('media/ch5/13.webp'), caption: '' },
      { id: 'ch5-14', type: 'image', src: asset('media/ch5/14.webp'), caption: '' },
      { id: 'ch5-15', type: 'image', src: asset('media/ch5/15.webp'), caption: '' },
      { id: 'ch5-16', type: 'image', src: asset('media/ch5/16.webp'), caption: '' },
      { id: 'ch5-17', type: 'image', src: asset('media/ch5/17.webp'), caption: '' },
      { id: 'ch5-18', type: 'image', src: asset('media/ch5/18.webp'), caption: '' },
      { id: 'ch5-19', type: 'image', src: asset('media/ch5/19.webp'), caption: '' },
      { id: 'ch5-20', type: 'image', src: asset('media/ch5/20.webp'), caption: '' },
      { id: 'ch5-21', type: 'image', src: asset('media/ch5/21.webp'), caption: '' },
      { id: 'ch5-22', type: 'image', src: asset('media/ch5/22.webp'), caption: '' },
      { id: 'ch5-23', type: 'image', src: asset('media/ch5/23.webp'), caption: '' },
      { id: 'ch5-24', type: 'image', src: asset('media/ch5/24.webp'), caption: '' },
      { id: 'ch5-25', type: 'image', src: asset('media/ch5/25.webp'), caption: '' },
      {
        id: 'ch5-26',
        type: 'image',
        src: asset('media/ch5/26.webp'),
        caption: 'глазки невероятные))) я сейчас делаю тебе подарок и любуюсь на них))',
      },
    ],
  },
];

// Эмоциональный блок «Любимый кружочек» (файл 6)
export const CIRCLE_VIDEO = {
  id: 'circle-fav',
  type: 'video',
  isCircle: true,
  src: asset('media/circle.mp4'),
  poster: asset('media/circle-poster.webp'),
  heading: 'Любимый кружочек',
  caption: 'мой самый любимый кружочек от тебя, я его пересматривал раз 100)))',
};

// Блок «И ещё пара важных кадров» (два бонуса перед письмом)
export const BONUS_ITEMS = [
  {
    id: 'bonus-video',
    type: 'video',
    src: asset('media/bonus-video.mp4'),
    poster: asset('media/bonus-video-poster.webp'),
    caption: 'ну а это ты маленькая и миленькая)))',
  },
  {
    id: 'bonus-dog',
    type: 'image',
    src: asset('media/bonus-dog.webp'),
    caption: 'а это твоя собачка)))',
  },
];

// Точный текст финального письма (выделения **...** рендерятся через <strong>)
export const LETTER = {
  heading: 'Для тебя',
  paragraphs: [
    'Коть, за этот год я вообще, как мне кажется, изменился, и ты тоже. Мы с тобой прошли много этапов: от того, где обнимались два раза в школе, до момента, когда мы стали **самыми важными людьми**, очень любим друг друга и просто жить друг без друга не можем 🥹❤️',
    'Я очень тебе благодарен за этот год и за твои поступки — например, за то, что ты бросила курить) Ну щас не об этом... Для меня ты стала человеком, который **реально живёт во мне** ❤️ Я вот вообще не представляю, как у меня пройдёт хотя бы день без тебя — я так просто не смогу 🥺 Ещё я очень за тебя переживаю, поэтому иногда ругаюсь и злюсь.',
    'Бывали у нас и тяжёлые моменты (не хочется на них зацикливаться, но всё же). Пару раз было обидно за доверие между нами — я правда хочу, чтобы такого у нас **больше НИКОГДА не было**.',
    'Коть, я тебя очень люблю 💋 Ты иногда такая — **маленький ребёночек**, которого хочется тискать и тискать 🥹, иногда злюка)), а иногда ваще модная, крутая и взрослая)) Я бы тебе ещё много всего понаписал, но боюсь, что текст не влезет, да и мне надо ещё доделывать тебе подарки)) ❤️',
    'Так что, коть, **я ТЕБЯ ОБОЖАЮЮЮЮЮ И ПРОСТО ОЧЕНЬ СИЛЬНО ТЕБЯ ЛЮБЛЮ** 🥺❤️💋💋💋💋💋💋💋💋💋💋',
  ],
  ps: 'p.s. СЪЕМ😈',
};

// Секретный скретч-купон в финале
export const COUPON = {
  eyebrow: 'СЕКРЕТНЫЙ БОНУС · 26.12.2026',
  title: 'Купон на 1 000 поцелуев',
  subtitle: 'и не только))',
  ps: 'p.s. СЪЕМ😈',
  scratchHint: 'Сотри пальцем',
};

// Тёплая финальная подпись внизу сайта
export const FOOTER = {
  text: 'Первый год позади · дальше — только больше',
  backToTop: 'Наверх',
};
