# Cookie siyosati

_Oxirgi yangilanish: 2026-yil 28-dekabr_

Ushbu siyosat `www.maze.uz` saytida qanday cookie fayllar va shunga oʻxshash
texnologiyalar ishlatilishini tushuntiradi.

## 1. Cookie nima

Cookie — sozlamalaringizni eslab qolish va saytdan qanday foydalanilishini
tushunishimizga yordam berish uchun brauzer saqlaydigan kichik matnli
fayllar.

## 2. Qaysi cookie fayllardan foydalanamiz

### Qatʼiy zarur

- **Sayt mavzusi** — yorugʻ/qorongʻi mavzu tanlovini saqlaydi.
- **Sayt tili** (`NEXT_LOCALE`) — almashtirgich orqali tanlagan tilingizni
  eslab qoladi; bir yil saqlanadi.
- **Admin panel seansi** (`maze_admin`) — faqat administrator tizimga
  kirganidan keyin oʻrnatiladi; avtorizatsiyani saqlab turadi.
- **Rozilik tanlovi** — analitik cookie fayllarga rozilik bergan yoki
  bermaganingizni eslab qoladi.

### Oʻz statistikamiz (cookie ishlatmasdan)

Sayt tashriflarni oʻzi hisoblaydi. Buning uchun u brauzerda ikkita yozuv
saqlaydi — ular cookie emas va ularda identifikator yoʻq:

- `maze_seen` (localStorage) — bu brauzer saytda avval boʻlganini bildiruvchi
  belgi; u orqali yangi tashrifchilar qaytib kelganlardan ajratiladi.
- `maze_visit` (sessionStorage) — joriy tashrif manbasi (sayt, utm-teglar
  yoki reklama platformasi); brauzer varagʻi yopilganda oʻchiriladi.

Bu statistika bannerdagi tanlovingizdan qatʼi nazar ishlaydi. Batafsil —
[Maxfiylik siyosatining](/uz/legal/privacy) 2-boʻlimida.

### Analitik (roziligingiz bilan)

- **Yandex Metrika** — `_ym_uid`, `_ym_d`, `_ym_isad`. Umumlashtirilgan
  analitika va seanslarni yozib olish.
- **Vercel Analytics** — maxfiylikni saqlaydigan, cookie ishlatmaydigan
  analitika.
- **Vercel Speed Insights** — Core Web Vitals koʻrsatkichlarini yigʻish.

## 3. Rozilikni boshqarish

Saytga birinchi marta kirganingizda analitikaga rozilik soʻraladigan
bannerni koʻrasiz. Tanlovingizni istalgan vaqtda sayt pastidagi
**Cookie sozlamalari** havolasi orqali yoki brauzerdagi cookie fayllarni
tozalab oʻzgartirishingiz mumkin.

Analitikadan voz kechish saytning ishlashiga taʼsir qilmaydi.

## 4. Uchinchi tomonlar

Yandex va Vercel maʼlumotlarni mamlakatingizdan tashqarida qayta ishlashi
mumkin. Ularning siyosatlari bilan tanishing:
- Yandex: https://yandex.com/legal/confidential/
- Vercel: https://vercel.com/legal/privacy-policy

## 5. Aloqa

Siyosat boʻyicha savollar — **go@themaze.uz**.
