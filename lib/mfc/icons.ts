/**
 * The category icons: one drawn set instead of whatever emoji font the device
 * happens to have.
 *
 * A category still STORES a single emoji. That is the key: the Telegram bot
 * writes it on its buttons, finds a category by it in a message, and every
 * backup has it. The panel looks the emoji up here and draws the glyph, so
 * nothing saved had to change. An emoji that is not in the list is shown as it
 * is (see CategoryIcon).
 *
 * `glyph` is a name in the Phosphor set; the paths are in
 * components/admin/finance/mfc/glyphs.ts, made by scripts/mfc-glyphs.mjs.
 */
export interface IconChoice {
  emoji: string
  glyph: string
  en: string
  ru: string
  /** Beginnings of the words this icon is meant by, in any language; with a full stop, the whole word: «бар.» is no «барбер». */
  words: string
}

export interface IconGroup {
  key: 'food' | 'move' | 'home' | 'things' | 'health' | 'fun' | 'people' | 'money'
  icons: IconChoice[]
}

const i = (emoji: string, glyph: string, en: string, ru: string, words: string): IconChoice => ({ emoji, glyph, en, ru, words })

export const ICON_GROUPS: IconGroup[] = [
  { key: 'food', icons: [
    i('🛒', 'shopping-cart', 'Groceries', 'Продукты', 'продукт магазин супермаркет базар рынок корзин grocer market'),
    i('🍽️', 'fork-knife', 'Dining out', 'Кафе и рестораны', 'ресторан ужин чайхан dining restaurant dinner'),
    i('🍱', 'bowl-food', 'Lunch', 'Обед', 'обед ланч lunch столов'),
    i('🍲', 'cooking-pot', 'Home food', 'Еда дома', 'еда готов кухн food home cook'),
    i('🛵', 'moped', 'Delivery', 'Доставка', 'доставк курьер deliver'),
    i('☕', 'coffee', 'Coffee', 'Кофе', 'кофе кафе чай coffee cafe café tea.'),
    i('🍔', 'hamburger', 'Fast food', 'Фастфуд', 'фаст бургер лаваш fast burger'),
    i('🍕', 'pizza', 'Pizza', 'Пицца', 'пицц pizza'),
    i('🍞', 'bread', 'Bread', 'Хлеб', 'хлеб лепеш пекарн bread bakery'),
    i('🍎', 'orange', 'Fruit', 'Фрукты', 'фрукт ягод fruit'),
    i('🥕', 'carrot', 'Vegetables', 'Овощи', 'овощ vegetab'),
    i('🐟', 'fish', 'Fish and meat', 'Мясо и рыба', 'рыб мяс fish meat'),
    i('🍰', 'cake', 'Sweets', 'Сладости', 'сладост торт десерт sweet cake dessert'),
    i('🍦', 'ice-cream', 'Ice cream', 'Мороженое', 'морожен ice'),
    i('🥤', 'pint-glass', 'Drinks', 'Напитки', 'напит вода сок drink water juice'),
    i('🍺', 'beer-stein', 'Beer', 'Пиво', 'пиво бар. beer bar. pub.'),
    i('🍷', 'wine', 'Alcohol', 'Алкоголь', 'вино. алкогол wine alcohol'),
  ] },
  { key: 'move', icons: [
    i('🚕', 'taxi', 'Taxi', 'Такси', 'такси транспорт taxi cab. transport'),
    i('🚌', 'bus', 'Bus', 'Автобус', 'автобус маршрут проезд bus.'),
    i('🚇', 'train-simple', 'Metro', 'Метро', 'метро metro subway'),
    i('🚆', 'train', 'Train', 'Поезд', 'поезд train'),
    i('🚗', 'car-profile', 'Car', 'Машина', 'машин авто. автомоб car. auto.'),
    i('⛽', 'gas-pump', 'Fuel', 'Топливо', 'топлив бензин заправ fuel petrol gas'),
    i('🅿️', 'letter-circle-p', 'Parking', 'Парковка', 'парков стоянк parking'),
    i('🚲', 'bicycle', 'Bicycle', 'Велосипед', 'велосипед самокат bicycle bike scooter'),
    i('✈️', 'airplane-tilt', 'Flights', 'Поездки', 'поездк самолет самолёт авиа билет travel flight trip'),
    i('🧳', 'suitcase-rolling', 'Luggage', 'Отпуск', 'отпуск багаж vacation holiday'),
    i('🏨', 'bed', 'Hotel', 'Гостиница', 'отел гостиниц hotel'),
    i('🗺️', 'map-trifold', 'Tours', 'Экскурсии', 'экскурс тур tour map'),
    i('🏝️', 'island', 'Seaside', 'Отдых у моря', 'море пляж отдых beach sea.'),
  ] },
  { key: 'home', icons: [
    i('🏠', 'house-line', 'Home and rent', 'Жильё', 'жиль аренд квартир ипотек дом rent home house'),
    i('🔑', 'key', 'Keys', 'Ключи', 'ключ дач key'),
    i('💡', 'lightbulb', 'Utilities', 'Коммуналка', 'коммун свет электр utilit electric'),
    i('💧', 'drop', 'Water', 'Вода', 'водоснаб water'),
    i('🔥', 'fire', 'Gas and heating', 'Газ и отопление', 'газ отоплен heating'),
    i('📱', 'device-mobile', 'Mobile', 'Телефон и связь', 'телефон связь мобил mobile phone'),
    i('🌐', 'globe', 'Internet', 'Интернет', 'интернет сайт хостинг internet net. web'),
    i('📶', 'wifi-high', 'Wi-Fi', 'Wi-Fi', 'wifi вайфай wi-fi'),
    i('📺', 'television', 'TV', 'Телевизор', 'телевиз тв. tv.'),
    i('🪑', 'armchair', 'Furniture', 'Мебель', 'мебел furnitur'),
    i('🧹', 'broom', 'Cleaning', 'Уборка', 'уборк клининг clean'),
    i('🧺', 'washing-machine', 'Laundry', 'Стирка', 'стирк химчист прачеч laundry'),
    i('🔧', 'wrench', 'Repairs', 'Ремонт', 'ремонт мастер repair'),
    i('🔨', 'hammer', 'Tools', 'Инструменты', 'инструмент стройк tool build'),
    i('🌱', 'plant', 'Plants', 'Растения', 'растен сад. plant garden'),
  ] },
  { key: 'things', icons: [
    i('🛍️', 'shopping-bag-open', 'Shopping', 'Покупки', 'покупк shopping'),
    i('👕', 't-shirt', 'Clothes', 'Одежда', 'одежд cloth'),
    i('👗', 'dress', 'Dresses', 'Платья', 'плать ателье dress'),
    i('👟', 'sneaker', 'Shoes', 'Обувь', 'обув кроссов shoe'),
    i('👜', 'handbag', 'Accessories', 'Аксессуары', 'аксессуар сумк accessor bag'),
    i('💎', 'diamond', 'Jewellery', 'Украшения', 'украшен ювелир jewel'),
    i('⌚', 'watch', 'Watches', 'Часы', 'часы watch'),
    i('💻', 'laptop', 'Electronics', 'Техника', 'техник компьютер ноутбук electronic computer laptop'),
    i('🎧', 'headphones', 'Gadgets', 'Гаджеты', 'гаджет наушник gadget headphone'),
    i('📷', 'camera', 'Photo', 'Фото', 'фото камер photo camera'),
  ] },
  { key: 'health', icons: [
    i('💊', 'pill', 'Pharmacy', 'Аптека', 'аптек лекарств здоров pharmac health medic'),
    i('🏥', 'hospital', 'Clinic', 'Клиника', 'клиник больниц clinic hospital'),
    i('🩺', 'stethoscope', 'Doctor', 'Врач', 'врач анализ doctor'),
    i('🦷', 'tooth', 'Dentist', 'Стоматолог', 'стоматолог зуб dent'),
    i('👓', 'eyeglasses', 'Glasses', 'Очки', 'очки линз glasses lens'),
    i('💇', 'hair-dryer', 'Beauty', 'Уход за собой', 'уход салон красот косметик beauty salon personal'),
    i('💈', 'scissors', 'Barber', 'Барбер', 'барбер стрижк парикмах barber hair'),
    i('🏋️', 'barbell', 'Gym', 'Спортзал', 'спорт зал фитнес gym fitness sport'),
    i('🧘', 'person-simple-tai-chi', 'Yoga', 'Йога и массаж', 'йог массаж yoga massage'),
    i('🏊', 'swimming-pool', 'Pool', 'Бассейн', 'бассейн pool swim'),
    i('❤️', 'heart', 'Favourite', 'Личное', 'личн любим love'),
  ] },
  { key: 'fun', icons: [
    i('🎬', 'film-slate', 'Entertainment', 'Развлечения', 'развлечен кино театр entertain cinema movie'),
    i('🎮', 'game-controller', 'Games', 'Игры', 'игры. игра. game'),
    i('🔁', 'repeat', 'Subscriptions', 'Подписки', 'подписк subscri'),
    i('🎵', 'music-notes', 'Music', 'Музыка', 'музык music'),
    i('🎟️', 'ticket', 'Events', 'Концерты', 'концерт мероприят event concert ticket'),
    i('⚽', 'soccer-ball', 'Football', 'Футбол', 'футбол football soccer'),
    i('🎸', 'guitar', 'Hobby', 'Хобби', 'хобби гитар hobby'),
    i('🎨', 'palette', 'Art', 'Творчество', 'творчеств рисов art.'),
    i('🎉', 'confetti', 'Party', 'Праздники', 'праздник вечерин party celebrat'),
    i('🚬', 'cigarette', 'Tobacco', 'Кальян и табак', 'кальян табак сигар tobacco smok'),
  ] },
  { key: 'people', icons: [
    i('👨‍👩‍👧', 'users-three', 'Family', 'Семья', 'семь родител family'),
    i('👶', 'baby', 'Kids', 'Дети', 'дет ребен ребён игруш садик kid child baby'),
    i('🐾', 'paw-print', 'Pets', 'Питомцы', 'питом кот. кошк собак pet. pets. dog cat. cats.'),
    i('🎁', 'gift', 'Gifts', 'Подарки', 'подар gift present'),
    i('💐', 'flower-tulip', 'Flowers', 'Цветы', 'цвет flower'),
    i('🤝', 'hand-heart', 'Help', 'Помощь близким', 'помощ благотвор донат help charit donat'),
    i('🕌', 'mosque', 'Mosque', 'Мечеть', 'мечет садака закят mosque zakat'),
    i('🎓', 'graduation-cap', 'Education', 'Образование', 'образован учеб курс университет educat course study'),
    i('📚', 'books', 'Books', 'Книги', 'книг book'),
    i('🎒', 'backpack', 'School', 'Школа', 'школ school'),
  ] },
  { key: 'money', icons: [
    i('💳', 'credit-card', 'Card and loans', 'Карта и кредиты', 'карт кредит рассроч card credit loan'),
    i('🏦', 'bank', 'Bank', 'Банк', 'банк комисс bank fee'),
    i('🧾', 'receipt', 'Bills', 'Счета', 'счет счёт чек bill receipt'),
    i('⚖️', 'scales', 'Taxes and fines', 'Налоги и штрафы', 'налог штраф tax. taxes fines'),
    i('🛡️', 'shield-check', 'Insurance', 'Страховка', 'страхов insur'),
    i('💵', 'money', 'Cash', 'Наличные', 'налич cash'),
    i('🐷', 'piggy-bank', 'Savings', 'Накопления', 'накоплен сбереж saving'),
    i('📈', 'trend-up', 'Investments', 'Инвестиции', 'инвест акци invest'),
    i('💼', 'briefcase', 'Work', 'Работа', 'работ офис work office'),
    i('📦', 'package', 'Other', 'Прочее', 'проч разн друг other misc'),
    i('⭐', 'star', 'Wishes', 'Желания', 'желан мечт wish'),
    i('🏷️', 'tag', 'Tag', 'Метка', 'метк tag'),
  ] },
]

export const ICON_CHOICES: IconChoice[] = ICON_GROUPS.flatMap((g) => g.icons)

/** What a new category has until a name or a tap says better. */
export const DEFAULT_ICON = '🏷️'

// ❤ and ❤️ are one picture: the variation selector comes and goes with the keyboard.
const plain = (emoji: string) => emoji.replace(/\uFE0F/g, '').trim()
const BY_EMOJI = new Map(ICON_CHOICES.map((c) => [plain(c.emoji), c]))

export const iconFor = (emoji: string): IconChoice | undefined => BY_EMOJI.get(plain(emoji))

/**
 * Icons whose words the text has, in the order the text says them: «Обед в
 * офисе» is a lunch first and an office second. One or two letters say nothing.
 */
export function iconsByText(text: string, limit = ICON_CHOICES.length): IconChoice[] {
  const found = new Set<IconChoice>()
  for (const word of text.toLowerCase().split(/[^\p{L}\p{N}-]+/u)) {
    if (word.length < 3) continue
    for (const c of ICON_CHOICES) {
      const said = c.words.split(' ').some((w) => (w.endsWith('.')
        ? word === w.slice(0, -1)
        : word.startsWith(w) || (word.length > 3 && w.startsWith(word))))
      if (said) found.add(c)
    }
  }
  return [...found].slice(0, limit)
}

/**
 * New icons for categories that share one: four plates in a row tell nobody
 * which is the lunch. The one the picture suits best keeps it, the rest get
 * what their names say, if that is not taken. Nobody is changed by this: it
 * only proposes.
 */
export function distinctIcons<T extends { id: string; name: string; nameRu: string; icon: string }>(categories: T[]): { category: T; icon: string }[] {
  const taken = new Set(categories.map((c) => plain(c.icon)))
  const said = (c: T) => iconsByText(`${c.nameRu} ${c.name}`)
  const out: { category: T; icon: string }[] = []
  for (const icon of taken) {
    const same = categories.filter((c) => plain(c.icon) === icon)
    if (same.length < 2) continue
    const keeper = same.find((c) => plain(said(c)[0]?.emoji ?? '') === icon) ?? same[0]
    for (const c of same) {
      if (c === keeper) continue
      const free = said(c).find((s) => !taken.has(plain(s.emoji)))
      if (!free) continue
      taken.add(plain(free.emoji))
      out.push({ category: c, icon: free.emoji })
    }
  }
  return out
}
