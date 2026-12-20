# Uncle Steve Coffee

Node.js 24 o‘rnating. Terminalda package.json joylashgan papkadan ishga tushiring.

    npm ci
    npm start

Do‘kon http://127.0.0.1:3000 da, panel http://127.0.0.1:3000/admin da ochiladi.
Superadmin kodi terminalda chiqadi va har ishga tushganda yangilanadi.
Bu mahalliy nusxa. SQLite buyurtmalarni coffee.sqlite faylida saqlaydi.
Internetdagi do‘kon bilan sinxronlashmaydi. Faylni o‘zgartirgach serverni qayta ishga tushiring.

- src/main.jsx sahifani tanlaydi.
- src/Store.jsx menyu, animatsiya, savat va buyurtma oynasini boshqaradi.
- src/Admin.jsx buyurtmalar, mahsulotlar, hisobot va jamoani boshqaradi.
- src/Auth.jsx Supabase hisoblari bilan ishlaydi.
- public/images ichida logo, banner va mahsulot rasmlari bor. Fayl nomlarini saqlab almashtiring.
- server/images.js stakanlarga logoni joylaydi.
- shared/menu.js boshlang‘ich menyu, hajm narxlari va vaqtlarni belgilaydi. Mavjud bazada narxlarni panel orqali yangilang.
- styles papkasida do‘kon CSS va admin Tailwind uslublari bor.
- server/index.js API, SQLite, kirish va React yig‘ilishini boshqaradi.

Jamoa a’zolari uchun Supabase Auth ixtiyoriy. Supabase SQL Editor orqali supabase/001_profiles.sql ni bajaring.
.env.example nusxasini .env deb saqlang va OWNER_EMAIL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY qiymatlarini kiriting.
Auth bo‘limida foydalanuvchilar yarating va panelda ularga mos email bo‘yicha rol bering.
Maxfiy service_role kalitini ishlatmang. Server faqat mahalliy kompyuterda ishlaydi.
