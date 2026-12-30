import type { TranslationRow } from './core.ts';

export const GAMES_AND_EXTRAS_TRANSLATIONS: Record<string, TranslationRow> = {
  // === Gift Sheet & Lucky Bag & Room Music & Group Games ===
  'إرسال إلى:': {
    en: 'Send to:', de: 'Senden an:', tr: 'Gönder:', fr: 'Envoyer à :', es: 'Enviar a:',
    id: 'Kirim ke:', ur: 'بھیجیں:', hi: 'भेजें:', bn: 'পাঠান:', fa: 'ارسال به:', ms: 'Hantar kepada:',
  },
  'جميع من على المايك': {
    en: 'All on Mic', de: 'Alle am Mikrofon', tr: 'Mikrofondakilerin Tümü', fr: 'Tous au micro', es: 'Todos en mic',
    id: 'Semua di Mic', ur: 'مائیک پر موجود سب', hi: 'माइक पर सभी', bn: 'মাইকে সবাই', fa: 'همه افراد روی میکروفون', ms: 'Semua di Mik',
  },
  'حقيبة الهدايا الخاصة بي': {
    en: 'My Gift Bag', de: 'Meine Geschenktasche', tr: 'Hediye Çantam', fr: 'Mon sac de cadeaux', es: 'Mi bolsa de regalos',
    id: 'Tas Hadiah Saya', ur: 'میرا گفٹ بیگ', hi: 'मेरा गिफ्ट बैग', bn: 'আমার গিফট ব্যাগ', fa: 'کیف هدایای من', ms: 'Beg Hadiah Saya',
  },
  'تحديد عدد الهدايا': {
    en: 'Select Gift Quantity', de: 'Geschenkanzahl wählen', tr: 'Hediye Sayısını Seç', fr: 'Choisir la quantité', es: 'Seleccionar cantidad',
    id: 'Pilih Jumlah Hadiah', ur: 'تحائف کی تعداد منتخب کریں', hi: 'उपहार संख्या चुनें', bn: 'উপহারের সংখ্যা বেছে নিন', fa: 'تعداد هدایا را انتخاب کنید', ms: 'Pilih Bilangan Hadiah',
  },
  'شائع': {
    en: 'Popular', de: 'Beliebt', tr: 'Popüler', fr: 'Populaire', es: 'Popular',
    id: 'Populer', ur: 'مقبول', hi: 'लोकप्रिय', bn: 'জনপ্রিয়', fa: 'محبوب', ms: 'Popular',
  },
  'مميز': {
    en: 'Featured', de: 'Besonders', tr: 'Özel', fr: 'Spécial', es: 'Destacado',
    id: 'Unggulan', ur: 'خاص', hi: 'विशेष', bn: 'বিশেষ', fa: 'ویژه', ms: 'Istimewa',
  },
  'ملكي': {
    en: 'Royal', de: 'Königlich', tr: 'Kraliyet', fr: 'Royal', es: 'Real',
    id: 'Kerajaan', ur: 'شاہی', hi: 'शाही', bn: 'রয়্যাল', fa: 'سلطنتی', ms: 'Diraja',
  },
  'فاخر': {
    en: 'Luxury', de: 'Luxus', tr: 'Lüks', fr: 'Luxe', es: 'Lujo',
    id: 'Mewah', ur: 'شاندار', hi: 'लक्ज़री', bn: 'বিলাসবহুল', fa: 'لوکس', ms: 'Mewah',
  },
  'أسطوري': {
    en: 'Mythic', de: 'Legendär', tr: 'Efsanevi', fr: 'Mythique', es: 'Mítico',
    id: 'Mitos', ur: 'افسانوی', hi: 'पौराणिक', bn: 'পৌরাণিক', fa: 'افسانه‌ای', ms: 'Mitos',
  },
  'رومانسي': {
    en: 'Romantic', de: 'Romantisch', tr: 'Romantik', fr: 'Romantique', es: 'Romántico',
    id: 'Romantis', ur: 'رومانوی', hi: 'रोमांटिक', bn: 'রোমান্টিক', fa: 'عاشقانه', ms: 'Romantik',
  },
  'ناري': {
    en: 'Fiery', de: 'Feurig', tr: 'Ateşli', fr: 'Ardent', es: 'Ardiente',
    id: 'Berapi', ur: 'آتشی', hi: 'ज्वलंत', bn: 'অগ্নিময়', fa: 'آتشین', ms: 'Berapi',
  },
  'عرض ملكي': {
    en: 'Royal Show', de: 'Königliche Show', tr: 'Kraliyet Şovu', fr: 'Show Royal', es: 'Show Real',
    id: 'Pertunjukan Kerajaan', ur: 'شاہی شو', hi: 'रॉयल शो', bn: 'রয়্যাল শো', fa: 'نمایش سلطنتی', ms: 'Pertunjukan Diraja',
  },
  'حقيبة الحظ': {
    en: 'Lucky Bag', de: 'Glückstasche', tr: 'Şans Çantası', fr: 'Sac chanceux', es: 'Bolsa de suerte',
    id: 'Tas Keberuntungan', ur: 'لکی بیگ', hi: 'लकी बैग', bn: 'লাকি ব্যাগ', fa: 'کیسه شانس', ms: 'Beg Bertuah',
  },
  'العملات': {
    en: 'Coins', de: 'Münzen', tr: 'Coinler', fr: 'Pièces', es: 'Monedas',
    id: 'Koin', ur: 'سکے', hi: 'सिक्के', bn: 'কয়েন', fa: 'سکه‌ها', ms: 'Syiling',
  },
  'عملات ذهبية': {
    en: 'Gold Coins', de: 'Goldmünzen', tr: 'Altın Coin', fr: 'Pièces d’or', es: 'Monedas de oro',
    id: 'Koin Emas', ur: 'سونے کے سکے', hi: 'सोने के सिक्के', bn: 'সোনার কয়েন', fa: 'سکه‌های طلایی', ms: 'Syiling Emas',
  },
  'عدد المستخدمين': {
    en: 'Users Count', de: 'Nutzeranzahl', tr: 'Kullanıcı Sayısı', fr: 'Nombre d’utilisateurs', es: 'Cantidad de usuarios',
    id: 'Jumlah Pengguna', ur: 'صارفین کی تعداد', hi: 'उपयोगकर्ताओं की संख्या', bn: 'ব্যবহারকারীর সংখ্যা', fa: 'تعداد کاربران', ms: 'Bilangan Pengguna',
  },
  'السجل': {
    en: 'History', de: 'Verlauf', tr: 'Geçmiş', fr: 'Historique', es: 'Historial',
    id: 'Riwayat', ur: 'ریکارڈ', hi: 'इतिहास', bn: 'ইতিহাস', fa: 'سوابق', ms: 'Sejarah',
  },
  'التفاصيل': {
    en: 'Details', de: 'Details', tr: 'Detaylar', fr: 'Détails', es: 'Detalles',
    id: 'Detail', ur: 'تفصیلات', hi: 'विवरण', bn: 'বিস্তারিত', fa: 'جزئیات', ms: 'Butiran',
  },
  'حصلت على': {
    en: 'You received', de: 'Du hast erhalten', tr: 'Kazandın:', fr: 'Vous avez reçu', es: 'Has recibido',
    id: 'Anda mendapatkan', ur: 'آپ کو ملے', hi: 'आपको मिला', bn: 'আপনি পেয়েছেন', fa: 'دریافت کردید', ms: 'Anda menerima',
  },
  'مجموعة الألعاب': {
    en: 'Game Center', de: 'Spiele-Center', tr: 'Oyun Merkezi', fr: 'Centre de jeux', es: 'Centro de juegos',
    id: 'Pusat Permainan', ur: 'گیم سینٹر', hi: 'गेम सेंटर', bn: 'গেম সেন্টার', fa: 'مرکز بازی‌ها', ms: 'Pusat Permainan',
  },
  'الألعاب الملكية': {
    en: 'Royal Games', de: 'Königliche Spiele', tr: 'Kraliyet Oyunları', fr: 'Jeux Royaux', es: 'Juegos Reales',
    id: 'Permainan Kerajaan', ur: 'شاہی گیمز', hi: 'रॉयल गेम्स', bn: 'রয়্যাল গেমস', fa: 'بازی‌های سلطنتی', ms: 'Permainan Diraja',
  },
  'لا توجد ألعاب متوفرة حالياً': {
    en: 'No games available right now', de: 'Derzeit keine Spiele verfügbar', tr: 'Şu anda mevcut oyun yok',
    fr: 'Aucun jeu disponible', es: 'No hay juegos disponibles ahora', id: 'Belum ada game tersedia saat ini',
    ur: 'اس وقت کوئی گیم دستیاب نہیں ہے', hi: 'अभी कोई गेम उपलब्ध नहीं है', bn: 'এই মুহূর্তে কোনো গেম নেই',
    fa: 'در حال حاضر بازی‌ای موجود نیست', ms: 'Tiada permainan tersedia buat masa ini',
  },
  'إيقاف مؤقت': {
    en: 'Pause', de: 'Pause', tr: 'Duraklat', fr: 'Pause', es: 'Pausar',
    id: 'Jeda', ur: 'روکیں', hi: 'रोकें', bn: 'বিরতি', fa: 'توقف موقت', ms: 'Jeda',
  },
  'تشغيل': {
    en: 'Play', de: 'Abspielen', tr: 'Oynat', fr: 'Lire', es: 'Reproducir',
    id: 'Putar', ur: 'چلائیں', hi: 'चलाएं', bn: 'চালান', fa: 'پخش', ms: 'Main',
  },
  'إيقاف نهائي': {
    en: 'Stop', de: 'Stoppen', tr: 'Durdur', fr: 'Arrêter', es: 'Detener',
    id: 'Hentikan', ur: 'بند کریں', hi: 'बंद करें', bn: 'বন্ধ করুন', fa: 'توقف کامل', ms: 'Henti',
  },
  'تشغيل عندي': {
    en: 'Unmute for me', de: 'Für mich einschalten', tr: 'Bende Aç', fr: 'Activer pour moi', es: 'Activar para mí',
    id: 'Bunyikan', ur: 'میرے لیے چلائیں', hi: 'मेरे लिए चलाएं', bn: 'আমার জন্য চালু', fa: 'پخش برای من', ms: 'Bunyikan untuk saya',
  },
  'كتم عندي': {
    en: 'Mute for me', de: 'Für mich stumm', tr: 'Bende Sustur', fr: 'Couper pour moi', es: 'Silenciar para mí',
    id: 'Bisukan', ur: 'میرے لیے بند', hi: 'मेरे लिए म्यूट', bn: 'আমার জন্য মিউট', fa: 'بی‌صدا برای من', ms: 'Senyapkan untuk saya',
  },
  'حذف المقطع': {
    en: 'Delete Track', de: 'Titel löschen', tr: 'Parçayı Sil', fr: 'Supprimer la piste', es: 'Eliminar pista',
    id: 'Hapus Lagu', ur: 'ٹریک حذف کریں', hi: 'ट्रैक हटाएं', bn: 'ট্র্যাক মুছুন', fa: 'حذف آهنگ', ms: 'Padam Trek',
  },
  'تحدي PK جاري الآن': {
    en: 'PK Battle in Progress', de: 'PK-Duell läuft', tr: 'PK Savaşı Devam Ediyor',
    fr: 'Bataille PK en cours', es: 'Batalla PK en curso', id: 'Pertarungan PK Berlangsung',
    ur: 'PK مقابلہ جاری ہے', hi: 'PK मुकाबला जारी है', bn: 'PK যুদ্ধ চলছে', fa: 'نبرد PK در حال اجراست', ms: 'Pertempuran PK Sedang Berlangsung',
  },
  'اختر مدة تحدي PK للغرفة': {
    en: 'Select PK Battle Duration', de: 'PK-Kampfdauer wählen', tr: 'PK Süresini Seç',
    fr: 'Durée de la bataille PK', es: 'Duración de batalla PK', id: 'Pilih Durasi PK',
    ur: 'PK کی مدت منتخب کریں', hi: 'PK अवधि चुनें', bn: 'PK-এর সময়কাল বেছে নিন', fa: 'مدت زمان نبرد PK را انتخاب کنید', ms: 'Pilih Tempoh PK',
  },
  'دقيقتان': {
    en: '2 Minutes', de: '2 Minuten', tr: '2 Dakika', fr: '2 minutes', es: '2 minutos',
    id: '2 Menit', ur: '2 منٹ', hi: '2 मिनट', bn: '২ মিনিট', fa: '۲ دقیقه', ms: '2 Minit',
  },
  '3 دقائق': {
    en: '3 Minutes', de: '3 Minuten', tr: '3 Dakika', fr: '3 minutes', es: '3 minutos',
    id: '3 Menit', ur: '3 منٹ', hi: '3 मिनट', bn: '৩ মিনিট', fa: '۳ دقیقه', ms: '3 Minit',
  },
  '5 دقائق': {
    en: '5 Minutes', de: '5 Minuten', tr: '5 Dakika', fr: '5 minutes', es: '5 minutos',
    id: '5 Menit', ur: '5 منٹ', hi: '5 मिनट', bn: '৫ মিনিট', fa: '۵ دقیقه', ms: '5 Minit',
  },

  // === Family, Rankings, Medals, Relationships & Search ===
  'ترتيب العائلات': {
    en: 'Family Ranking', de: 'Familien-Rangliste', tr: 'Aile Sıralaması', fr: 'Classement des familles', es: 'Ranking de familias',
    id: 'Peringkat Keluarga', ur: 'فیملی رینکنگ', hi: 'परिवार रैंकिंग', bn: 'ফ্যামিলি র‍্যাংকিং', fa: 'رتبه‌بندی خانواده‌ها', ms: 'Kedudukan Keluarga',
  },
  'تأسيس عائلة': {
    en: 'Create Family', de: 'Familie gründen', tr: 'Aile Kur', fr: 'Créer une famille', es: 'Crear familia',
    id: 'Buat Keluarga', ur: 'فیملی بنائیں', hi: 'परिवार बनाएं', bn: 'ফ্যামিলি তৈরি করুন', fa: 'تأسیس خانواده', ms: 'Cipta Keluarga',
  },
  'القائد': {
    en: 'Leader', de: 'Anführer', tr: 'Lider', fr: 'Chef', es: 'Líder',
    id: 'Pemimpin', ur: 'لیڈر', hi: 'लीडर', bn: 'নেতা', fa: 'رهبر', ms: 'Ketua',
  },
  'عائلتك': {
    en: 'Your Family', de: 'Deine Familie', tr: 'Ailen', fr: 'Votre famille', es: 'Tu familia',
    id: 'Keluarga Anda', ur: 'آپ کی فیملی', hi: 'आपका परिवार', bn: 'আপনার পরিবার', fa: 'خانواده شما', ms: 'Keluarga Anda',
  },
  'ترتيب الغرف': {
    en: 'Room Ranking', de: 'Raum-Rangliste', tr: 'Oda Sıralaması', fr: 'Classement des salons', es: 'Ranking de salas',
    id: 'Peringkat Ruang', ur: 'روم رینکنگ', hi: 'रूम रैंकिंग', bn: 'রুম র‍্যাংকিং', fa: 'رتبه‌بندی اتاق‌ها', ms: 'Kedudukan Bilik',
  },
  'كبار الداعمين': {
    en: 'Top Supporters', de: 'Top-Unterstützer', tr: 'En İyi Destekçiler', fr: 'Top donateurs', es: 'Mayores donantes',
    id: 'Pendukung Teratas', ur: 'ٹاپ سپورٹرز', hi: 'शीर्ष समर्थक', bn: 'শীর্ষ সমর্থক', fa: 'حامیان برتر', ms: 'Penyokong Teratas',
  },
  'تصنيف الجاذبية': {
    en: 'Charm Ranking', de: 'Charme-Rangliste', tr: 'Cazibe Sıralaması', fr: 'Classement charme', es: 'Ranking de encanto',
    id: 'Peringkat Pesona', ur: 'دلکشی کی درجہ بندی', hi: 'आकर्षण रैंकिंग', bn: 'আকর্ষণ র‍্যাংকিং', fa: 'رتبه‌بندی جذابیت', ms: 'Kedudukan Pesona',
  },
  'يوم': {
    en: 'Today', de: 'Heute', tr: 'Bugün', fr: 'Aujourd’hui', es: 'Hoy',
    id: 'Hari Ini', ur: 'آج', hi: 'आज', bn: 'আজ', fa: 'امروز', ms: 'Hari Ini',
  },
  'أسبوع': {
    en: 'Week', de: 'Woche', tr: 'Hafta', fr: 'Semaine', es: 'Semana',
    id: 'Minggu', ur: 'ہفتہ', hi: 'सप्ताह', bn: 'সপ্তাহ', fa: 'هفته', ms: 'Minggu',
  },
  'شهر': {
    en: 'Month', de: 'Monat', tr: 'Ay', fr: 'Mois', es: 'Mes',
    id: 'Bulan', ur: 'مہینہ', hi: 'महीना', bn: 'মাস', fa: 'ماه', ms: 'Bulan',
  },
  'مقعد متاح': {
    en: 'Seat Open', de: 'Platz frei', tr: 'Boş Koltuk', fr: 'Place libre', es: 'Asiento libre',
    id: 'Kursi Kosong', ur: 'سیٹ خالی ہے', hi: 'सीट खाली है', bn: 'আসন খালি', fa: 'جایگاه خالی', ms: 'Kerusi Kosong',
  },
  'المركز 1': {
    en: 'Rank 1', de: 'Platz 1', tr: '1. Sıra', fr: '1re place', es: 'Puesto 1',
    id: 'Peringkat 1', ur: 'پہلی پوزیشن', hi: 'स्थान 1', bn: '১ম স্থান', fa: 'رتبه ۱', ms: 'Tempat 1',
  },
  'المركز 2': {
    en: 'Rank 2', de: 'Platz 2', tr: '2. Sıra', fr: '2e place', es: 'Puesto 2',
    id: 'Peringkat 2', ur: 'دوسری پوزیشن', hi: 'स्थान 2', bn: '২য় স্থান', fa: 'رتبه ۲', ms: 'Tempat 2',
  },
  'المركز 3': {
    en: 'Rank 3', de: 'Platz 3', tr: '3. Sıra', fr: '3e place', es: 'Puesto 3',
    id: 'Peringkat 3', ur: 'تیسری پوزیشن', hi: 'स्थान 3', bn: '৩য় স্থান', fa: 'رتبه ۳', ms: 'Tempat 3',
  },
  'تصنيفات الميداليات': {
    en: 'Medal Categories', de: 'Medaillen-Kategorien', tr: 'Madalya Kategorileri', fr: 'Catégories de médailles', es: 'Categorías de medallas',
    id: 'Kategori Medali', ur: 'تمغوں کے زمرے', hi: 'पदक श्रेणियाँ', bn: 'পদকের বিভাগ', fa: 'دسته‌بندی مدال‌ها', ms: 'Kategori Pingat',
  },
  'إنجاز': {
    en: 'Achievement', de: 'Erfolg', tr: 'Başarı', fr: 'Succès', es: 'Logro',
    id: 'Pencapaian', ur: 'کامیابی', hi: 'उपलब्धि', bn: 'অর্জন', fa: 'دستاورد', ms: 'Pencapaian',
  },
  'هدية': {
    en: 'Gift', de: 'Geschenk', tr: 'Hediye', fr: 'Cadeau', es: 'Regalo',
    id: 'Hadiah', ur: 'تحفہ', hi: 'उपहार', bn: 'উপহার', fa: 'هدیه', ms: 'Hadiah',
  },
  'نشاط': {
    en: 'Activity', de: 'Aktivität', tr: 'Etkinlik', fr: 'Activité', es: 'Actividad',
    id: 'Aktivitas', ur: 'سرگرمی', hi: 'गतिविधि', bn: 'কার্যক্রম', fa: 'فعالیت', ms: 'Aktiviti',
  },
  'عرض الكل': {
    en: 'View All', de: 'Alle ansehen', tr: 'Tümünü Gör', fr: 'Voir tout', es: 'Ver todo',
    id: 'Lihat Semua', ur: 'سب دیکھیں', hi: 'सभी देखें', bn: 'সব দেখুন', fa: 'مشاهده همه', ms: 'Lihat Semua',
  },
  'ثنائي الحب (CP)': {
    en: 'CP Couple', de: 'CP-Paar', tr: 'CP Çifti', fr: 'Couple CP', es: 'Pareja CP',
    id: 'Pasangan CP', ur: 'CP کپل', hi: 'CP जोड़ी', bn: 'CP জুটি', fa: 'زوج CP', ms: 'Pasangan CP',
  },
  'صديق مقرب': {
    en: 'Best Friend', de: 'Bester Freund', tr: 'Yakın Arkadaş', fr: 'Meilleur ami', es: 'Mejor amigo',
    id: 'Sahabat Dekat', ur: 'قریبی دوست', hi: 'पक्का दोस्त', bn: 'ঘনিষ্ঠ বন্ধু', fa: 'دوست صمیمی', ms: 'Rakan Karib',
  },
  'الأخوة والوفاء': {
    en: 'Brotherhood', de: 'Bruderschaft', tr: 'Kardeşlik', fr: 'Fraternité', es: 'Hermandad',
    id: 'Persaudaraan', ur: 'بھائی چارہ', hi: 'भाईचारा', bn: 'ভ্রাতৃত্ব', fa: 'برادری و وفا', ms: 'Persaudaraan',
  },
  'دعوة': {
    en: 'Invite', de: 'Einladen', tr: 'Davet Et', fr: 'Inviter', es: 'Invitar',
    id: 'Undang', ur: 'دعوت دیں', hi: 'आमंत्रित करें', bn: 'আমন্ত্রণ', fa: 'دعوت', ms: 'Jemput',
  },
  'قبول': {
    en: 'Accept', de: 'Akzeptieren', tr: 'Kabul Et', fr: 'Accepter', es: 'Aceptar',
    id: 'Terima', ur: 'قبول کریں', hi: 'स्वीकार करें', bn: 'গ্রহণ করুন', fa: 'پذیرش', ms: 'Terima',
  },
  'تم النسخ': {
    en: 'Copied ✓', de: 'Kopiert ✓', tr: 'Kopyalandı ✓', fr: 'Copié ✓', es: 'Copiado ✓',
    id: 'Disalin ✓', ur: 'کاپی ہوگیا ✓', hi: 'कॉपी हो गया ✓', bn: 'কপি হয়েছে ✓', fa: 'کپی شد ✓', ms: 'Disalin ✓',
  },
  'نسخ': {
    en: 'Copy', de: 'Kopieren', tr: 'Kopyala', fr: 'Copier', es: 'Copiar',
    id: 'Salin', ur: 'کاپی', hi: 'कॉपी', bn: 'کপি', fa: 'کپی', ms: 'Salin',
  },
  'تعذر الاتصال بالخادم، حاول مجدداً': {
    en: 'Could not connect to server, please try again', de: 'Serververbindung fehlgeschlagen, bitte erneut versuchen',
    tr: 'Sunucuya bağlanılamadı, tekrar deneyin', fr: 'Connexion au serveur impossible, réessayez',
    es: 'No se pudo conectar al servidor, inténtalo de nuevo', id: 'Gagal terhubung ke server, coba lagi',
    ur: 'سرور سے رابطہ نہ ہوسکا، دوبارہ کوشش کریں', hi: 'सर्वर से कनेक्ट नहीं हो सका, पुनः प्रयास करें',
    bn: 'সার্ভারে সংযোগ করা যায়নি, আবার চেষ্টা করুন', fa: 'اتصال به سرور برقرار نشد، دوباره تلاش کنید',
    ms: 'Gagal menyambung ke pelayan, sila cuba lagi',
  },
  'جاري التحميل...': {
    en: 'Loading...', de: 'Wird geladen...', tr: 'Yükleniyor...', fr: 'Chargement...', es: 'Cargando...',
    id: 'Memuat...', ur: 'لوڈ ہو رہا ہے...', hi: 'लोड हो रहा है...', bn: 'লোড হচ্ছে...', fa: 'در حال بارگذاری...', ms: 'Memuatkan...',
  },
  'إخفاء': {
    en: 'Hide', de: 'Ausblenden', tr: 'Gizle', fr: 'Masquer', es: 'Ocultar',
    id: 'Sembunyikan', ur: 'چھپائیں', hi: 'छिपाएं', bn: 'লুকান', fa: 'مخفی کردن', ms: 'Sembunyi',
  },
  'تنبيه حظر إداري! 🛑': {
    en: 'Admin Ban Notice! 🛑', de: 'Admin-Sperrwarnung! 🛑', tr: 'Yönetici Engelleme Uyarısı! 🛑',
    fr: 'Avis de bannissement ! 🛑', es: '¡Aviso de suspensión! 🛑', id: 'Pemberitahuan Blokir Admin! 🛑',
    ur: 'ایڈمن پابندی کا نوٹس! 🛑', hi: 'एडमिन प्रतिबंध सूचना! 🛑', bn: 'অ্যাডমিন নিষেধাজ্ঞা বিজ্ঞপ্তি! 🛑',
    fa: 'هشدار مسدودسازی مدیریت! 🛑', ms: 'Notis Sekatan Admin! 🛑',
  },
};
