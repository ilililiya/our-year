/**
 * Единый файл с контентом сайта «Наш год».
 * Все локальные пути формируются через BASE_URL для корректного деплоя на GitHub Pages (/our-year/).
 */
const asset = (relativePath) => {
  const encoded = relativePath
    .replace(/^\/+/, '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${import.meta.env.BASE_URL}${encoded}`;
};

// Основные настройки сайта, дат и аудио
export const CONFIG = {
  pinCode: '1608',
  pinHint: '',
  headphonesLabel: 'Надень наушники',
  pinTitle: 'Введи код',
  pinError: 'Не угадала, попробуй ещё',

  // Точный момент начала отношений (Москва, UTC+3)
  startDateISO: '2025-12-26T19:40:00+03:00',
  startDateLabel: '26 декабря 2025 · 19:40',
  anniversaryDateISO: '2026-12-26T19:40:00+03:00',
  anniversaryBadge: 'Ровно год',

  // Основные медиа
  heroPhotoSrc: asset('photos/hero.webp'),
  bgMusicSrc: asset('audio/mayot.mp3'),
  bgMusicTracks: [
    asset('audio/mayot.mp3'),
    asset('audio/Pretty Scream feat. MAYOT - Ты.mp3'),
  ],
  nyMusicTracks: [
    asset('audio/ny-last-christmas.mp3'),
    asset('audio/ny-2027.mp3'),
  ],
  tabCrossfadeSec: 2.0,
  bgMusicCrossfadeSec: 8.5,
  bgMusicTargetVolume: 0.85,
  bgMusicDuckedVolume: 0.018,

  // Telegram без @ (можно указать здесь или в COUPON.telegramUsername)
  telegramUsername: 'ililili_ya',

  // Тихие тактильные звуки интерфейса (созданы через lumina-sfx)
  sfx: {
    tap: asset('sfx/tap.wav'),
    error: asset('sfx/error.wav'),
    unlock: asset('sfx/unlock.wav'),
    swipe: asset('sfx/swipe.wav'),
    reveal: asset('sfx/reveal.wav'),
    island: asset('sfx/island.wav'),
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
export const RINK_BRIDGE = 'всё началось после той дискотеки..)';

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
      { id: 'ch2-01', type: 'image', src: asset('media/ch2/01.webp'), caption: '))' },
      { id: 'ch2-02', type: 'image', src: asset('media/ch2/02.webp'), caption: 'сидели в парке))' },
      { id: 'ch2-03', type: 'image', src: asset('media/ch2/03.webp'), caption: 'это ты))' },
      { id: 'ch2-04', type: 'image', src: asset('media/ch2/04.webp'), caption: 'красотка ты коть))' },
      { id: 'ch2-05', type: 'image', src: asset('media/ch2/05.webp'), caption: 'а эта наша первая классая общая фотка)' },
      { id: 'ch2-06', type: 'image', src: asset('media/ch2/06.webp'), caption: 'смотри))' },
      { id: 'ch2-07', type: 'image', src: asset('media/ch2/07.webp'), caption: 'целуемся))' },
    ],
  },
  {
    id: 'ch3',
    tabLabel: '03 · Лето',
    title: 'а потом пошло поехало, наше незабываемое лето)',
    items: [
      { id: 'ch3-01', type: 'image', src: asset('media/ch3/01.webp'), caption: 'у тебя в лифте))' },
      { id: 'ch3-02', type: 'image', src: asset('media/ch3/02.webp'), caption: 'там я смешной и ты красотка))' },
      { id: 'ch3-03', type: 'image', src: asset('media/ch3/03.webp'), caption: 'ты тут барашкаааа))' },
      { id: 'ch3-04', type: 'image', src: asset('media/ch3/04.webp'), caption: 'это тыыыы))' },
      { id: 'ch3-05', type: 'image', src: asset('media/ch3/05.webp'), caption: 'у тебя дома))' },
      { id: 'ch3-06', type: 'image', src: asset('media/ch3/06.webp'), caption: 'это ты в часиках))' },
      {
        id: 'ch3-07',
        type: 'video',
        src: asset('media/ch3/07.mp4'),
        poster: asset('media/ch3/07-poster.webp'),
        caption: 'видосик в падике))',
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
      { id: 'ch4-01', type: 'image', src: asset('media/ch4/01.webp'), caption: 'это ты клеши покупаешь)' },
      { id: 'ch4-02', type: 'image', src: asset('media/ch4/02.webp'), caption: 'опять физра)' },
      { id: 'ch4-03', type: 'image', src: asset('media/ch4/03.webp'), caption: '' },
      { id: 'ch4-04', type: 'image', src: asset('media/ch4/04.webp'), caption: '' },
      { id: 'ch4-05', type: 'image', src: asset('media/ch4/05.webp'), caption: 'а это ты, очень красивая)))' },
      { id: 'ch4-06', type: 'image', src: asset('media/ch4/06.webp'), caption: 'это в школе )) красивая фотка))' },
      { id: 'ch4-07', type: 'image', src: asset('media/ch4/07.webp'), caption: 'это мы в школе))' },
      { id: 'ch4-08', type: 'image', src: asset('media/ch4/08.webp'), caption: 'кривляемся)))' },
      { id: 'ch4-09', type: 'image', src: asset('media/ch4/09.webp'), caption: 'это мы на дискотеке)' },
      { id: 'ch4-10', type: 'image', src: asset('media/ch4/10.webp'), caption: 'а это на катке в химках)))' },
      { id: 'ch4-11', type: 'image', src: asset('media/ch4/11.webp'), caption: 'это в меге)) улыбашка))' },
      { id: 'ch4-12', type: 'image', src: asset('media/ch4/12.webp'), caption: 'это мы гуляем в парке))' },
    ],
  },
  {
    id: 'ch5',
    tabLabel: '05 · Смешные',
    title: 'и под конец, твои смешные фотки, они мои самые любимые это просто невозможно, люблю и целую каждую',
    items: [
      { id: 'ch5-01', type: 'image', src: asset('media/ch5/01.webp'), caption: 'машка возмущена))' },
      { id: 'ch5-02', type: 'image', src: asset('media/ch5/02.webp'), caption: 'машка прелесть))' },
      { id: 'ch5-03', type: 'image', src: asset('media/ch5/03.webp'), caption: 'машка-машка))' },
      { id: 'ch5-04', type: 'image', src: asset('media/ch5/04.webp'), caption: 'машка обиделась))' },
      { id: 'ch5-05', type: 'image', src: asset('media/ch5/05.webp'), caption: '' },
      {
        id: 'ch5-06',
        type: 'video',
        src: asset('media/ch5/06.mp4'),
        poster: asset('media/ch5/06-poster.webp'),
        caption: 'машка смеется))',
      },
      { id: 'ch5-07', type: 'image', src: asset('media/ch5/07.webp'), caption: 'машка кривляется)' },
      { id: 'ch5-08', type: 'image', src: asset('media/ch5/08.webp'), caption: 'машка радостнрая))' },
      { id: 'ch5-09', type: 'image', src: asset('media/ch5/09.webp'), caption: 'машка обнимает сердечко))))' },
      { id: 'ch5-10', type: 'image', src: asset('media/ch5/10.webp'), caption: 'машка формулирует мысль))' },
      { id: 'ch5-11', type: 'image', src: asset('media/ch5/11.webp'), caption: 'машка сонная)))' },
      { id: 'ch5-12', type: 'image', src: asset('media/ch5/12.webp'), caption: '' },
      { id: 'ch5-13', type: 'image', src: asset('media/ch5/13.webp'), caption: 'машка базарит по телефону))' },
      { id: 'ch5-14', type: 'image', src: asset('media/ch5/14.webp'), caption: '' },
      { id: 'ch5-15', type: 'image', src: asset('media/ch5/15.webp'), caption: 'машка в ужасе))))))' },
      { id: 'ch5-16', type: 'image', src: asset('media/ch5/16.webp'), caption: '' },
      { id: 'ch5-17', type: 'image', src: asset('media/ch5/17.webp'), caption: 'машка и медведь))' },
      { id: 'ch5-18', type: 'image', src: asset('media/ch5/18.webp'), caption: 'машка кушает))' },
      { id: 'ch5-19', type: 'image', src: asset('media/ch5/19.webp'), caption: 'машка кричит))))' },
      { id: 'ch5-20', type: 'image', src: asset('media/ch5/20.webp'), caption: 'машка смотрит))' },
      { id: 'ch5-21', type: 'image', src: asset('media/ch5/21.webp'), caption: '' },
      { id: 'ch5-22', type: 'image', src: asset('media/ch5/22.webp'), caption: 'машка чистит мандаринку))' },
      { id: 'ch5-23', type: 'image', src: asset('media/ch5/23.webp'), caption: 'много машки))' },
      { id: 'ch5-24', type: 'image', src: asset('media/ch5/24.webp'), caption: 'машка в анимации)' },
      { id: 'ch5-25', type: 'image', src: asset('media/ch5/25.webp'), caption: 'четыре машки))' },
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

// Первое голосовое сообщение сразу под письмом
export const VOICE_MESSAGE = {
  label: 'Нажми, чтобы услышать меня',
  src: asset('audio/1.m4a'),
  fallbackSrc: '',
  unavailableLabel: 'Голосовое скоро появится',
  defaultDurationSec: 40,
  bars: [
    0.83, 0.82, 0.86, 0.66, 0.8, 0.69, 0.73, 1.0, 0.91, 0.6, 0.61, 0.58, 0.57, 0.5,
    0.76, 0.85, 0.22, 0.89, 0.69, 0.59, 0.81, 0.8, 0.81, 0.6, 0.35, 0.59, 0.52, 0.2,
  ],
};

// Второе голосовое сообщение в самом конце сайта («я тебя люблю»)
export const FINAL_VOICE_MESSAGE = {
  eyebrow: 'И самое главное — напоследок',
  label: 'Включи на секунду ❤️',
  src: asset('audio/2.m4a'),
  fallbackSrc: '',
  unavailableLabel: 'Голосовое скоро появится',
  defaultDurationSec: 3,
  bars: [
    0.23, 0.22, 0.23, 0.2, 0.2, 0.22, 1.0, 0.79, 0.29, 0.27, 0.73, 0.53, 0.65, 0.39,
    0.32, 0.29, 0.29, 0.3, 0.31, 0.29, 0.29, 0.3, 0.3, 0.29, 0.28, 0.28, 0.28, 0.27,
  ],
};

// Фразы для пасхалки в стиле iOS Dynamic Island (по нажатию на «26» и сердечко в футере)
export const easterEggs = [
  'Напоминание: ты самая красивая 💋',
  '26.12 · 19:40 — лучший момент года))',
  'Секретное уведомление: я тебя всё равно съем 😈',
  'Если улыбнулась сейчас — пасхалка сработала))',
];

export const DYNAMIC_ISLAND = {
  autoHideMs: 3500,
  triggerAriaLabel: 'Открыть секретное уведомление',
  closeAriaLabel: 'Скрыть уведомление',
};

// Секция «Открой, когда…» (4 тактильные карточки с iOS bottom-sheet шторками)
export const OPEN_WHEN = {
  eyebrow: 'Личные послания',
  heading: 'Открой, когда…',
  closeLabel: 'Закрыть',
  items: [
    {
      id: 'miss',
      icon: 'MessageCircleHeart',
      title: 'Когда скучаешь',
      text: 'Коть, просто закрой глаза на пару секунд и представь, что я рядом и крепко тебя обнимаю. Напиши мне или скинь кружочек — я в любой момент рад тебя видеть 🥹💋))',
    },
    {
      id: 'angry',
      icon: 'CloudLightning',
      title: 'Когда злишься на меня',
      text: 'Так, выдыхай, злюка)) Я точно не хотел тебя обидеть, просто иногда бываю дураком или слишком за тебя переживаю. Давай мириться, я тебя очень люблю 💋))',
    },
    {
      id: 'sad',
      icon: 'CloudRain',
      title: 'Когда грустно',
      text: 'Мой маленький ребёночек, не грусти 🥺 Всё точно разрулится, а я всегда на твоей стороне. Помни, что ты у меня самая лучшая, и я рядом)))🥹🥹',
    },
    {
      id: 'sleep',
      icon: 'MoonStar',
      title: 'Перед сном',
      text: 'Сладких снов, коть 🥹 Откладывай телефон, укрывайся поудобнее. Обнимаю тебя мысленно и целую на ночь 💋💋💋 люблю тебя, целую обнимаю и съем)))💋💋',
    },
  ],
};

// Секретный скретч-купон в финале
export const COUPON = {
  eyebrow: 'СЕКРЕТНЫЙ БОНУС · 26.12.2026',
  title: 'Купон на 1 000 поцелуев',
  subtitle: 'и не только))',
  ps: 'p.s. СЪЕМ😈',
  scratchHint: 'Сотри пальцем',
  // Впиши свой Telegram username без @, чтобы ссылка вела прямо в личный чат с готовым текстом
  telegramUsername: 'ililili_ya',
  activateLabel: 'Активировать в Telegram',
  telegramText: 'Активирую купон на 1 000 поцелуев и не только)) 💋',
};

// Тёплая финальная подпись внизу сайта
export const FOOTER = {
  text: 'Первый год позади · дальше — только больше',
  backToTop: 'Наверх',
};

// Контент новогодней вкладки «2027» (легко править любой текст прямо здесь)
export const NY_2027 = {
  tabYearLabel: 'Наш год',
  tabNyLabel: '2027',
  targetDateISO: '2027-01-01T00:00:00+03:00',
  eyebrow: '31 декабря 2026 · Москва',
  celebrationEyebrow: '1 января 2027 · Москва',
  title: '2027',
  subtitle: 'Встречаем Новый год вместе',
  countdownLabel: 'До Нового 2027 года',
  celebrationBadge: 'С Новым 2027 годом',
  celebrationSubtitle: 'Пусть он будет ещё теплее и счастливее',
  scrollHint: 'Листай вниз',

  // Замок до полуночи (1 января 2027 · 00:00 по Москве)
  lock: {
    eyebrow: 'До полуночи',
    title: 'Откроется в полночь',
    subtitle:
      '1 января · 00:00 по Москве — новогоднее письмо, кружочек, кадры декабря, наши планы и купон',
  },

  // Новогоднее письмо
  letter: {
    eyebrow: 'Новогоднее письмо',
    heading: 'В новый год — с тобой',
    paragraphs: [
      'Маленькая моя! Поздравляю тебя с Новым годом)) ну или гадом)) ахахххаха, я вот понял, что провёл **ВЕСЬ 2026** с тобой)) от начала и до конца))) и мне эта мысль понравилась)',
      'Помню, в прошлый Новый год снимал тебе кружочки, и ты мне снимала)) потом ты обрадовалась, что тебе на айфон хватает денег))..',
      'Мне очень понравился этот год с тобой, и ваще год получился (тьфу-тьфу-тьфу) очень неплохим. И **я беру тебя в 2027!**',
    ],
    ps: 'p.s. я тебя и в 2027 сьеееееемммм))))',
    sign: 'Твоя паренность · 01.01.2027',
  },

  // Новогодний кружочек (после письма, перед кадрами декабря)
  circleVideo: {
    id: 'ny-circle',
    type: 'video',
    isCircle: true,
    src: asset('media/ny/circle.mp4'),
    poster: asset('media/ny/circle-poster.webp'),
    eyebrow: 'Лично для тебя',
    heading: 'Новогодний кружочек',
    caption: 'Нажми, чтобы включить — музыка сама мягко приглушится',
  },

  // Кадры декабря (2 фото перед планами)
  decemberPhotos: {
    eyebrow: 'Декабрь 2026',
    heading: 'Кадры декабря',
    items: [
      {
        id: 'ny-dec-01',
        type: 'image',
        src: asset('media/ny/01.webp'),
        objectPosition: '50% 55%',
        caption: '',
      },
      {
        id: 'ny-dec-02',
        type: 'image',
        src: asset('media/ny/02.webp'),
        objectPosition: '50% 25%',
        caption: '',
      },
    ],
  },

  // Интерактивный список планов (выбор сохраняется в телефоне, кнопка отправляет список в Telegram)
  plans: {
    eyebrow: 'Наметили вместе',
    heading: 'Наши планы на 2027',
    subtitle: 'Отметь, что ждёшь больше всего — или отправь весь список сразу',
    sendSelectedLabel: 'Отправить выбранное',
    sendAllLabel: 'Отправить планы в Telegram',
    sentHint: 'Выбрано',
    telegramUsername: 'ililili_ya',
    telegramPrefix: 'Наши планы на 2027:\n',
    items: [
      {
        id: 'dream-island',
        icon: 'FerrisWheel',
        text: 'Сходить в Остров Мечты на открытые горки вместе',
      },
      {
        id: 'gum-rink',
        icon: 'Snowflake',
        text: 'Покататься на катке в ГУМе',
      },
      {
        id: 'sunset',
        icon: 'Sunrise',
        text: 'Встретить рассвет или закат вместе',
      },
      {
        id: 'photos',
        icon: 'Camera',
        text: 'Собрать ещё сотню смешных фоток',
      },
      {
        id: 'calm',
        icon: 'HeartHandshake',
        text: 'Меньше спорить из-за ерунды',
      },
      {
        id: 'home',
        icon: 'Home',
        text: 'Сходить ко мне домой))',
      },
      {
        id: 'far-trip',
        icon: 'Compass',
        text: 'Съездить погулять куда-нибудь далеко',
      },
      {
        id: 'talk-more',
        icon: 'MessageCircleHeart',
        text: 'Общаться, смеяться, болтать в разы больше!!',
      },
    ],
  },

  // Новогодний скретч-купон №2
  coupon: {
    eyebrow: 'НОВОГОДНИЙ БОНУС · 2027',
    title: 'Любое твоё желание',
    subtitle: 'всё, что захочешь в этом году))',
    ps: 'действует весь 2027',
    scratchHint: 'Сотри пальцем',
    telegramUsername: 'ililili_ya',
    activateLabel: 'Активировать в Telegram',
    telegramText: 'Активирую новогодний купон на любое моё желание))',
  },

  // Капсула времени до следующей годовщины
  capsule: {
    eyebrow: 'Капсула времени',
    date: '26 декабря 2027',
    title: 'Откроем ровно через год',
    text: 'Если мы читаем это спустя ещё один год — надеюсь, у нас стало только больше поводов обниматься, смеяться и беситься друг другом. И я тебя люблююююююююююю💋💋💋',
  },

  // Новогодние пасхалки для Dynamic Island и названия треков вкладки «2027»
  easterEggs: [
    'С Новым 2027 годом, маленькая моя 💋',
    'Загадай желание под куранты — я постараюсь его исполнить))',
    'Секретное напоминание: я беру тебя с собой в 2027 ❤️',
    'Если улыбнулась сейчас — 2027 уже начался хорошо))',
  ],
  trackTitles: ['Last Christmas', 'Новогодняя 2027'],

  // Кнопка обнимашек в финале новогодней вкладки
  hug: {
    eyebrow: 'В новогоднюю ночь',
    buttonLabel: 'Обнять в 2027',
    hint: 'Нажми, когда стукнет 00:00',
    sheetTitle: 'Крепко-крепко обнимаю',
    sheetText:
      'Мысленно прижал тебя к себе и не отпускаю)) С Новым 2027 годом, маленькая моя! Напиши мне прямо сейчас — я жду 💋',
    telegramLabel: 'Обнять в Telegram',
    telegramText: 'С Новым 2027 годом!! Обнимаю тебя крепко-крепко)) 💋',
    closeLabel: 'Закрыть',
  },

  footer: {
    text: 'С новым 2027 годом · пусть он будет нашим',
    backToTop: 'Наверх',
  },
};
