import type { TranslationRow } from './core.ts';

export const SOCIAL_TRANSLATIONS: Record<string, TranslationRow> = {
  // === Profile & User Profile ===
  'عرض الملف الشخصي': {
    en: 'View Profile', de: 'Profil ansehen', tr: 'Profili Görüntüle', fr: 'Voir le profil', es: 'Ver perfil',
    id: 'Lihat Profil', ur: 'پروفائل دیکھیں', hi: 'प्रोफ़ाइल देखें', bn: 'প্রোফাইল দেখুন', fa: 'مشاهده پروفایل', ms: 'Lihat Profil',
  },
  'تعديل الملف الشخصي': {
    en: 'Edit Profile', de: 'Profil bearbeiten', tr: 'Profili Düzenle', fr: 'Modifier le profil', es: 'Editar perfil',
    id: 'Edit Profil', ur: 'پروفائل میں ترمیم', hi: 'प्रोफ़ाइल संपादित करें', bn: 'প্রোফাইল সম্পাদনা', fa: 'ویرایش پروفایل', ms: 'Sunting Profil',
  },
  'المحفظة': {
    en: 'Wallet', de: 'Geldbörse', tr: 'Cüzdan', fr: 'Portefeuille', es: 'Billetera',
    id: 'Dompet', ur: 'والٹ', hi: 'वॉलेट', bn: 'ওয়ালেট', fa: 'کیف پول', ms: 'Dompet',
  },
  'محفظة': {
    en: 'Wallet', de: 'Geldbörse', tr: 'Cüzdan', fr: 'Portefeuille', es: 'Billetera',
    id: 'Dompet', ur: 'والٹ', hi: 'वॉलेट', bn: 'ওয়ালেট', fa: 'کیف پول', ms: 'Dompet',
  },
  'مستوى الثروة': {
    en: 'Wealth Level', de: 'Reichtumslevel', tr: 'Servet Seviyesi', fr: 'Niveau de richesse', es: 'Nivel de riqueza',
    id: 'Level Kekayaan', ur: 'دولت کا لیول', hi: 'संपत्ति स्तर', bn: 'সম্পদ স্তর', fa: 'سطح ثروت', ms: 'Tahap Kekayaan',
  },
  'مستوى الكاريزما': {
    en: 'Charisma Level', de: 'Charisma-Level', tr: 'Karizma Seviyesi', fr: 'Niveau de charisme', es: 'Nivel de carisma',
    id: 'Level Karisma', ur: 'کرشمہ لیول', hi: 'करिश्मा स्तर', bn: 'ক্যারিশমা স্তর', fa: 'سطح جذابیت', ms: 'Tahap Karisma',
  },
  'المتابعون': {
    en: 'Followers', de: 'Follower', tr: 'Takipçiler', fr: 'Abonnés', es: 'Seguidores',
    id: 'Pengikut', ur: 'فالوورز', hi: 'फ़ॉलोअर्स', bn: 'অনুসারী', fa: 'دنبال‌کنندگان', ms: 'Pengikut',
  },
  'المتابعين': {
    en: 'Following', de: 'Gefolgt', tr: 'Takip Edilen', fr: 'Abonnements', es: 'Siguiendo',
    id: 'Mengikuti', ur: 'فالوونگ', hi: 'फ़ॉलोइंग', bn: 'অনুসরণ', fa: 'دنبال‌شده‌ها', ms: 'Mengikuti',
  },
  'متابعة': {
    en: 'Follow', de: 'Folgen', tr: 'Takip Et', fr: 'Suivre', es: 'Seguir',
    id: 'Ikuti', ur: 'فالو کریں', hi: 'फ़ॉलो करें', bn: 'অনুসরণ করুন', fa: 'دنبال کردن', ms: 'Ikut',
  },
  'تمت المتابعة': {
    en: 'Following', de: 'Gefolgt', tr: 'Takip Ediliyor', fr: 'Suivi', es: 'Siguiendo',
    id: 'Mengikuti', ur: 'فالو کیا گیا', hi: 'फ़ॉलो किया', bn: 'অনুসরণ করা হয়েছে', fa: 'دنبال شد', ms: 'Diikuti',
  },
  'الزوار': {
    en: 'Visitors', de: 'Besucher', tr: 'Ziyaretçiler', fr: 'Visiteurs', es: 'Visitantes',
    id: 'Pengunjung', ur: 'وزٹرز', hi: 'आगंतुक', bn: 'দর্শনার্থী', fa: 'بازدیدکنندگان', ms: 'Pelawat',
  },
  'الاصدقاء': {
    en: 'Friends', de: 'Freunde', tr: 'Arkadaşlar', fr: 'Amis', es: 'Amigos',
    id: 'Teman', ur: 'دوست', hi: 'दोस्त', bn: 'বন্ধু', fa: 'دوستان', ms: 'Rakan',
  },
  'المتجر': {
    en: 'Store', de: 'Shop', tr: 'Mağaza', fr: 'Boutique', es: 'Tienda',
    id: 'Toko', ur: 'اسٹور', hi: 'स्टोर', bn: 'স্টোর', fa: 'فروشگاه', ms: 'Kedai',
  },
  'الحقيبة': {
    en: 'Bag', de: 'Tasche', tr: 'Çanta', fr: 'Sac', es: 'Mochila',
    id: 'Tas', ur: 'بیگ', hi: 'बैग', bn: 'ব্যাগ', fa: 'کیف', ms: 'Beg',
  },
  'نادي VIP والمقتنيات': {
    en: 'VIP Club & Perks', de: 'VIP-Club & Vorteile', tr: 'VIP Kulübü', fr: 'Club VIP', es: 'Club VIP',
    id: 'Klub VIP', ur: 'VIP کلب', hi: 'VIP क्लब', bn: 'VIP ক্লাব', fa: 'باشگاه VIP', ms: 'Kelab VIP',
  },
  'ميداليات الشرف': {
    en: 'Honor Medals', de: 'Ehrenmedaillen', tr: 'Onur Madalyaları', fr: 'Médailles d’honneur', es: 'Medallas de honor',
    id: 'Medali Kehormatan', ur: 'اعزازی تمغے', hi: 'सम्मान पदक', bn: 'সম্মাননা পদক', fa: 'مدال‌های افتخار', ms: 'Pingat Kehormatan',
  },
  'العلاقة': {
    en: 'Relationship', de: 'Beziehung', tr: 'İlişki', fr: 'Relation', es: 'Relación',
    id: 'Hubungan', ur: 'تعلق', hi: 'रिश्ता', bn: 'সম্পর্ক', fa: 'رابطه', ms: 'Hubungan',
  },
  'غرفتي الصوتية الخاصة': {
    en: 'My Voice Room', de: 'Mein Sprachraum', tr: 'Özel Sesli Odam', fr: 'Mon salon vocal', es: 'Mi sala de voz',
    id: 'Ruang Suara Saya', ur: 'میرا وائس روم', hi: 'मेरा वॉयस रूम', bn: 'আমার ভয়েস রুম', fa: 'اتاق صوتی من', ms: 'Bilik Suara Saya',
  },
  'عائلتي والقصر': {
    en: 'My Family & Palace', de: 'Meine Familie & Palast', tr: 'Ailem ve Saray', fr: 'Ma famille et palais', es: 'Mi familia y palacio',
    id: 'Keluarga & Istana', ur: 'میرا خاندان اور محل', hi: 'मेरा परिवार और महल', bn: 'আমার পরিবার ও প্রাসাদ', fa: 'خانواده و قصر من', ms: 'Keluarga & Istana Saya',
  },
  'دعوة الأصدقاء والمكافآت': {
    en: 'Invite Friends & Rewards', de: 'Freunde einladen & Boni', tr: 'Arkadaş Davet Et ve Kazan',
    fr: 'Inviter des amis et récompenses', es: 'Invitar amigos y premios', id: 'Undang Teman & Hadiah',
    ur: 'دوستوں کو مدعو کریں اور انعامات جیتیں', hi: 'दोस्तों को आमंत्रित करें और इनाम पाएं', bn: 'বন্ধুদের আমন্ত্রণ ও পুরস্কার',
    fa: 'دعوت دوستان و پاداش‌ها', ms: 'Jemput Rakan & Ganjaran',
  },
  'اربح 500 كوينز عن كل صديق': {
    en: 'Earn rewards for every friend', de: 'Verdiene Boni für jeden Freund', tr: 'Her arkadaş için ödül kazan',
    fr: 'Gagnez des récompenses par ami', es: 'Gana premios por cada amigo', id: 'Dapatkan hadiah setiap teman',
    ur: 'ہر دوست پر انعام کمائیں', hi: 'हर दोस्त पर इनाम कमाएं', bn: 'প্রতি বন্ধুর জন্য পুরস্কার জিতুন', fa: 'برای هر دوست جایزه بگیرید', ms: 'Peroleh ganjaran setiap rakan',
  },
  'الإعدادات': {
    en: 'Settings', de: 'Einstellungen', tr: 'Ayarlar', fr: 'Paramètres', es: 'Ajustes',
    id: 'Pengaturan', ur: 'ترتیبات', hi: 'सेटिंग्स', bn: 'সেটিংস', fa: 'تنظیمات', ms: 'Tetapan',
  },
  'تسجيل الخروج': {
    en: 'Log Out', de: 'Abmelden', tr: 'Çıkış Yap', fr: 'Déconnexion', es: 'Cerrar sesión',
    id: 'Keluar', ur: 'لاگ آؤٹ', hi: 'लॉग आउट', bn: 'লগ আউট', fa: 'خروج از حساب', ms: 'Log Keluar',
  },
  'إعدادات الحساب والتطبيق ⚙️': {
    en: 'Account & App Settings ⚙️', de: 'Konto- & App-Einstellungen ⚙️', tr: 'Hesap ve Uygulama Ayarları ⚙️',
    fr: 'Paramètres du compte et de l’app ⚙️', es: 'Ajustes de cuenta y app ⚙️', id: 'Pengaturan Akun & Aplikasi ⚙️',
    ur: 'اکاؤنٹ اور ایپ کی ترتیبات ⚙️', hi: 'खाता और ऐप सेटिंग्स ⚙️', bn: 'অ্যাকাউন্ট ও অ্যাপ সেটিংস ⚙️',
    fa: 'تنظیمات حساب و برنامه ⚙️', ms: 'Tetapan Akaun & Aplikasi ⚙️',
  },
  'المؤثرات الصوتية والهدايا': {
    en: 'Gift & Sound Effects', de: 'Ton- & Geschenkeffekte', tr: 'Ses ve Hediye Efektleri',
    fr: 'Effets sonores et cadeaux', es: 'Efectos de sonido y regalos', id: 'Efek Suara & Hadiah',
    ur: 'ساؤنڈ اور تحائف کے اثرات', hi: 'ध्वनि और उपहार प्रभाव', bn: 'সাউন্ড ও উপহার ইফেক্ট',
    fa: 'افکت‌های صوتی و هدایا', ms: 'Kesan Bunyi & Hadiah',
  },
  'مفعلة ✓': {
    en: 'Enabled ✓', de: 'Aktiviert ✓', tr: 'Etkin ✓', fr: 'Activé ✓', es: 'Activado ✓',
    id: 'Aktif ✓', ur: 'فعال ✓', hi: 'सक्रिय ✓', bn: 'সক্রিয় ✓', fa: 'فعال ✓', ms: 'Diaktifkan ✓',
  },
  'مكتومة': {
    en: 'Muted', de: 'Stumm', tr: 'Sessiz', fr: 'Muet', es: 'Silenciado',
    id: 'Dibisukan', ur: 'بند', hi: 'म्यूट', bn: 'মিউট', fa: 'بی‌صدا', ms: 'Disenyapkan',
  },
  'وضع الأداء السلس (توفير البطارية)': {
    en: 'Smooth Performance Mode (Battery Saver)', de: 'Energiespar- & Leistungsmodus', tr: 'Akıcı Performans Modu (Pil Tasarrufu)',
    fr: 'Mode performance fluide', es: 'Modo rendimiento fluido', id: 'Mode Performa Halus (Hemat Baterai)',
    ur: 'ہموار کارکردگی موڈ (بیٹری سیور)', hi: 'स्मूथ प्रदर्शन मोड', bn: 'স্মুথ পারফরম্যান্স মোড',
    fa: 'حالت عملکرد روان (صرفه‌جویی باتری)', ms: 'Mod Prestasi Lancar (Jimat Bateri)',
  },
  'مفعل ✓': {
    en: 'On ✓', de: 'Ein ✓', tr: 'Açık ✓', fr: 'Activé ✓', es: 'Activado ✓',
    id: 'Aktif ✓', ur: 'آن ✓', hi: 'चालू ✓', bn: 'চালু ✓', fa: 'روشن ✓', ms: 'Hidup ✓',
  },
  'متوقف': {
    en: 'Off', de: 'Aus', tr: 'Kapalı', fr: 'Désactivé', es: 'Desactivado',
    id: 'Nonaktif', ur: 'آف', hi: 'बंद', bn: 'বন্ধ', fa: 'خاموش', ms: 'Mati',
  },
  'كتم المايك تلقائياً عند الصعود': {
    en: 'Auto-mute mic on seat join', de: 'Mikrofon beim Hinsetzen stumm', tr: 'Koltukta mikrofonu otomatik kapat',
    fr: 'Couper le micro à l’arrivée', es: 'Silenciar mic al subir', id: 'Bisukan mic otomatis saat naik',
    ur: 'سیٹ پر آتے ہی مائیک بند رکھیں', hi: 'सीट पर आने पर माइक अपने आप म्यूट', bn: 'সিটে বসলে অটো মাইক মিউট',
    fa: 'قطع خودکار میکروفون هنگام نشستن', ms: 'Senyapkan mik secara automatik',
  },
  'تنبيهات المتصفح المباشرة': {
    en: 'Push Browser Alerts', de: 'Browser-Benachrichtigungen', tr: 'Tarayıcı Bildirimleri',
    fr: 'Alertes du navigateur', es: 'Alertas del navegador', id: 'Notifikasi Browser Langsung',
    ur: 'براؤزر کی براہ راست اطلاعات', hi: 'ब्राउज़र अलर्ट', bn: 'ব্রাউজার নোটিফিকেশন',
    fa: 'اعلان‌های زنده مرورگر', ms: 'Makluman Pelayar Langsung',
  },
  'متوقفة': {
    en: 'Disabled', de: 'Deaktiviert', tr: 'Kapalı', fr: 'Désactivé', es: 'Desactivado',
    id: 'Nonaktif', ur: 'بند', hi: 'बंद', bn: 'বন্ধ', fa: 'غیرفعال', ms: 'Dimatikan',
  },
  'الوضع الخفي الملكي (VIP 5+)': {
    en: 'Royal Ghost Mode (VIP 5+)', de: 'Königlicher Geist-Modus (VIP 5+)', tr: 'Kraliyet Hayalet Modu (VIP 5+)',
    fr: 'Mode Fantôme Royal (VIP 5+)', es: 'Modo Fantasma Real (VIP 5+)', id: 'Mode Hantu Kerajaan (VIP 5+)',
    ur: 'رائل گھوسٹ موڈ (VIP 5+)', hi: 'रॉयल घोस्ट मोड (VIP 5+)', bn: 'রয়াল ঘোস্ট মোড (VIP 5+)',
    fa: 'حالت شبح سلطنتی (VIP 5+)', ms: 'Mod Hantu Diraja (VIP 5+)',
  },
  'قائمة المحظورين': {
    en: 'Blocked List', de: 'Blockierte Nutzer', tr: 'Engellenenler', fr: 'Liste bloquée', es: 'Bloqueados',
    id: 'Daftar Blokir', ur: 'بلاک لسٹ', hi: 'ब्लॉक सूची', bn: 'ব্লক তালিকা', fa: 'فهرست مسدودها', ms: 'Senarai Disekat',
  },
  'جودة الصوت المحسنة (HD Audio)': {
    en: 'Enhanced HD Audio Quality', de: 'Verbesserte HD-Audioqualität', tr: 'Gelişmiş HD Ses Kalitesi',
    fr: 'Qualité audio HD améliorée', es: 'Calidad de audio HD', id: 'Kualitas Audio HD',
    ur: 'بہتر HD آڈیو کوالٹی', hi: 'बेहतर HD ऑडियो क्वालिटी', bn: 'উন্নত HD অডিও মান',
    fa: 'کیفیت صدای ارتقایافته HD', ms: 'Kualiti Audio HD Dipertingkat',
  },
  'تلقائي 🎧': {
    en: 'Auto 🎧', de: 'Auto 🎧', tr: 'Otomatik 🎧', fr: 'Auto 🎧', es: 'Auto 🎧',
    id: 'Otomatis 🎧', ur: 'آٹو 🎧', hi: 'ऑटो 🎧', bn: 'অটো 🎧', fa: 'خودکار 🎧', ms: 'Auto 🎧',
  },
  'إصدار التطبيق': {
    en: 'App Version', de: 'App-Version', tr: 'Uygulama Sürümü', fr: 'Version de l’app', es: 'Versión de la app',
    id: 'Versi Aplikasi', ur: 'ایپ ورژن', hi: 'ऐप संस्करण', bn: 'অ্যাপ সংস্করণ', fa: 'نسخه برنامه', ms: 'Versi Aplikasi',
  },
  'رسالة خاصة': {
    en: 'Private Message', de: 'Privatnachricht', tr: 'Özel Mesaj', fr: 'Message privé', es: 'Mensaje privado',
    id: 'Pesan Pribadi', ur: 'ذاتی پیغام', hi: 'निजी संदेश', bn: 'ব্যক্তিগত বার্তা', fa: 'پیام خصوصی', ms: 'Mesej Peribadi',
  },
  'نسخ الآيدي': {
    en: 'Copy ID', de: 'ID kopieren', tr: 'ID Kopyala', fr: 'Copier l’ID', es: 'Copiar ID',
    id: 'Salin ID', ur: 'آئی ڈی کاپی کریں', hi: 'ID कॉपी करें', bn: 'আইডি কপি করুন', fa: 'کپی آیدی', ms: 'Salin ID',
  },
  'حظر المستخدم': {
    en: 'Block User', de: 'Nutzer blockieren', tr: 'Kullanıcıyı Engelle', fr: 'Bloquer l’utilisateur', es: 'Bloquear usuario',
    id: 'Blokir Pengguna', ur: 'صارف کو بلاک کریں', hi: 'उपयोगकर्ता को ब्लॉक करें', bn: 'ব্যবহারকারী ব্লক করুন', fa: 'مسدود کردن کاربر', ms: 'Sekat Pengguna',
  },
  'إلغاء حظر المستخدم': {
    en: 'Unblock User', de: 'Blockierung aufheben', tr: 'Engeli Kaldır', fr: 'Débloquer l’utilisateur', es: 'Desbloquear usuario',
    id: 'Buka Blokir', ur: 'ان بلاک کریں', hi: 'अनब्लॉक करें', bn: 'আনব্লক করুন', fa: 'رفع مسدودیت کاربر', ms: 'Nyahsekat Pengguna',
  },
  'الإبلاغ عن المستخدم': {
    en: 'Report User', de: 'Nutzer melden', tr: 'Kullanıcıyı Bildir', fr: 'Signaler l’utilisateur', es: 'Reportar usuario',
    id: 'Laporkan Pengguna', ur: 'رپورٹ کریں', hi: 'रिपोर्ट करें', bn: 'রিপোর্ট করুন', fa: 'گزارش کاربر', ms: 'Laporkan Pengguna',
  },
  'التعريف الشخصي خالي': {
    en: 'No bio yet', de: 'Noch keine Biografie', tr: 'Biyografi boş', fr: 'Biographie vide', es: 'Sin biografía',
    id: 'Bio masih kosong', ur: 'بائیو خالی ہے', hi: 'बायो खाली है', bn: 'বায়ো খালি', fa: 'بیوگرافی خالی است', ms: 'Bio kosong',
  },
  'تعديل الألبوم': {
    en: 'Edit Album', de: 'Album bearbeiten', tr: 'Albümü Düzenle', fr: 'Modifier l’album', es: 'Editar álbum',
    id: 'Edit Album', ur: 'البم ترمیم', hi: 'एल्बम संपादित करें', bn: 'অ্যালবাম সম্পাদনা', fa: 'ویرایش آلبوم', ms: 'Sunting Album',
  },
  'غرفة': {
    en: 'Room', de: 'Raum', tr: 'Oda', fr: 'Salon', es: 'Sala',
    id: 'Ruang', ur: 'روم', hi: 'रूम', bn: 'রুম', fa: 'اتاق', ms: 'Bilik',
  },

  // === Messages & Moments ===
  'الدردشة': {
    en: 'Chats', de: 'Chats', tr: 'Sohbetler', fr: 'Discussions', es: 'Chats',
    id: 'Obrolan', ur: 'چیٹس', hi: 'चैट्स', bn: 'চ্যাট', fa: 'گفتگوها', ms: 'Sembang',
  },
  'البحث في الرسائل': {
    en: 'Search messages', de: 'Nachrichten suchen', tr: 'Mesajlarda ara', fr: 'Rechercher des messages', es: 'Buscar mensajes',
    id: 'Cari pesan', ur: 'پیغامات تلاش کریں', hi: 'संदेश खोजें', bn: 'বার্তা খুঁজুন', fa: 'جستجو در پیام‌ها', ms: 'Cari mesej',
  },
  'البحث بين الأصدقاء والمحادثات...': {
    en: 'Search friends & chats...', de: 'Freunde & Chats suchen...', tr: 'Arkadaş ve sohbet ara...',
    fr: 'Rechercher amis et discussions...', es: 'Buscar amigos y chats...', id: 'Cari teman & obrolan...',
    ur: 'دوستوں اور چیٹس میں تلاش کریں...', hi: 'दोस्तों और चैट्स में खोजें...', bn: 'বন্ধু ও চ্যাট খুঁজুন...',
    fa: 'جستجو بین دوستان و گفتگوها...', ms: 'Cari rakan & sembang...',
  },
  'إعلان': {
    en: 'Announcement', de: 'Ankündigung', tr: 'Duyuru', fr: 'Annonce', es: 'Anuncio',
    id: 'Pengumuman', ur: 'اعلان', hi: 'घोषणा', bn: 'ঘোষণা', fa: 'اطلاعیه', ms: 'Pengumuman',
  },
  'الإدارة': {
    en: 'Admin', de: 'Admin', tr: 'Yönetim', fr: 'Admin', es: 'Admin',
    id: 'Admin', ur: 'انتظامیہ', hi: 'एडमिन', bn: 'অ্যাডমিন', fa: 'مدیریت', ms: 'Admin',
  },
  'المساعد · خدمة العملاء': {
    en: 'Support Assistant', de: 'Support-Assistent', tr: 'Destek Asistanı', fr: 'Assistant support', es: 'Asistente de soporte',
    id: 'Asisten Dukungan', ur: 'سپورٹ اسسٹنٹ', hi: 'सहायता सहायक', bn: 'সহায়তা সহকারী', fa: 'دستیار پشتیبانی', ms: 'Pembantu Sokongan',
  },
  'متاح 24 ساعة': {
    en: 'Available 24/7', de: 'Rund um die Uhr verfügbar', tr: '7/24 Aktif', fr: 'Disponible 24h/24', es: 'Disponible 24h',
    id: 'Tersedia 24 Jam', ur: '24 گھنٹے دستیاب', hi: '24 घंटे उपलब्ध', bn: '২৪ ঘণ্টা উপলব্ধ', fa: 'پاسخگویی ۲۴ ساعته', ms: 'Tersedia 24 Jam',
  },
  'سجل المكافأة والهدايا': {
    en: 'Rewards & Gifts Log', de: 'Prämien- & Geschenke-Protokoll', tr: 'Ödül ve Hediye Geçmişi',
    fr: 'Historique des récompenses', es: 'Registro de premios y regalos', id: 'Riwayat Hadiah & Bonus',
    ur: 'انعامات اور تحائف کا ریکارڈ', hi: 'इनाम और उपहार लॉग', bn: 'পুরস্কার ও উপহারের ইতিহাস',
    fa: 'سوابق جوایز و هدایا', ms: 'Rekod Ganjaran & Hadiah',
  },
  'لا توجد محادثات خاصة بعد': {
    en: 'No private chats yet', de: 'Noch keine privaten Chats', tr: 'Henüz özel sohbet yok',
    fr: 'Aucune discussion privée', es: 'Aún no hay chats privados', id: 'Belum ada obrolan pribadi',
    ur: 'ابھی کوئی ذاتی چیٹ نہیں ہے', hi: 'अभी कोई निजी चैट नहीं है', bn: 'এখনো কোনো ব্যক্তিগত চ্যাট নেই',
    fa: 'هنوز گفتگوی خصوصی وجود ندارد', ms: 'Tiada sembang peribadi lagi',
  },
  'ابدأ المحادثة الخاصة والآمنة الآن...': {
    en: 'Start a secure private chat now...', de: 'Jetzt sicheren Privatchat starten...', tr: 'Güvenli özel sohbete hemen başla...',
    fr: 'Démarrez une discussion privée sécurisée...', es: 'Inicia un chat privado seguro...', id: 'Mulai obrolan pribadi yang aman...',
    ur: 'ابھی محفوظ ذاتی چیٹ شروع کریں...', hi: 'अभी सुरक्षित निजी चैट शुरू करें...', bn: 'এখনই নিরাপদ ব্যক্তিগত চ্যাট শুরু করুন...',
    fa: 'هم‌اکنون گفتگوی خصوصی امن را شروع کنید...', ms: 'Mulakan sembang peribadi selamat sekarang...',
  },
  'الآن': {
    en: 'Now', de: 'Jetzt', tr: 'Şimdi', fr: 'Maintenant', es: 'Ahora',
    id: 'Sekarang', ur: 'ابھی', hi: 'अभी', bn: 'এখন', fa: 'اکنون', ms: 'Sekarang',
  },
  'نشر لحظة': {
    en: 'Post Moment', de: 'Moment posten', tr: 'An Paylaş', fr: 'Publier un moment', es: 'Publicar momento',
    id: 'Posting Momen', ur: 'لمحہ شیئر کریں', hi: 'पल पोस्ट करें', bn: 'মুহূর্ত পোস্ট করুন', fa: 'انتشار لحظه', ms: 'Siar Momen',
  },
  'نشر': {
    en: 'Post', de: 'Posten', tr: 'Paylaş', fr: 'Publier', es: 'Publicar',
    id: 'Posting', ur: 'پوسٹ', hi: 'पोस्ट', bn: 'পোস্ট', fa: 'انتشار', ms: 'Siar',
  },
  'مكتشف': {
    en: 'Discover', de: 'Entdecken', tr: 'Keşfet', fr: 'Découvrir', es: 'Descubrir',
    id: 'Jelajahi', ur: 'دریافت کریں', hi: 'खोजें', bn: 'আবিষ্কার করুন', fa: 'کاوش', ms: 'Teroka',
  },
  'توصية': {
    en: 'For You', de: 'Empfohlen', tr: 'Önerilen', fr: 'Pour vous', es: 'Para ti',
    id: 'Rekomendasi', ur: 'تجویز کردہ', hi: 'सुझाव', bn: 'সুপারিশকৃত', fa: 'پیشنهادی', ms: 'Disyorkan',
  },
  'بماذا تفكر الآن؟ شارك لحظاتك مع الجميع...': {
    en: 'What is on your mind? Share your moments...', de: 'Was beschäftigt dich gerade? Teile deine Momente...',
    tr: 'Aklından ne geçiyor? Anlarını paylaş...', fr: 'À quoi pensez-vous ? Partagez vos moments...',
    es: '¿Qué estás pensando? Comparte tus momentos...', id: 'Apa yang Anda pikirkan? Bagikan momen Anda...',
    ur: 'آپ کے ذہن میں کیا ہے؟ اپنے لمحات شیئر کریں...', hi: 'आपके मन में क्या है? अपने पल साझा करें...',
    bn: 'আপনার মনে কী আছে? আপনার মুহূর্ত শেয়ার করুন...', fa: 'به چه چیزی فکر می‌کنید؟ لحظه‌های خود را به اشتراک بگذارید...',
    ms: 'Apa yang anda fikirkan? Kongsikan momen anda...',
  },

  // === Store, VIP, Wallet & Modals ===
  'الإطارات': {
    en: 'Frames', de: 'Rahmen', tr: 'Çerçeveler', fr: 'Cadres', es: 'Marcos',
    id: 'Bingkai', ur: 'فریمز', hi: 'फ़्रेम', bn: 'ফ্রেম', fa: 'قاب‌ها', ms: 'Bingkai',
  },
  'الدخوليات': {
    en: 'Entrances', de: 'Eingänge', tr: 'Giriş Efektleri', fr: 'Entrées', es: 'Entradas',
    id: 'Efek Masuk', ur: 'انٹری ایفیکٹس', hi: 'एंट्रेंस', bn: 'এন্ট্রান্স', fa: 'افکت ورود', ms: 'Kesan Masuk',
  },
  'الفقاعات': {
    en: 'Bubbles', de: 'Sprechblasen', tr: 'Baloncuklar', fr: 'Bulles', es: 'Burbujas',
    id: 'Gelembung', ur: 'ببلز', hi: 'बबल्स', bn: 'বাবলস', fa: 'حباب چت', ms: 'Gelembung',
  },
  'الخلفيات': {
    en: 'Backgrounds', de: 'Hintergründe', tr: 'Arka Planlar', fr: 'Arrière-plans', es: 'Fondos',
    id: 'Latar Belakang', ur: 'بیک گراؤنڈز', hi: 'बैकग्राउंड', bn: 'ব্যাকগ্রাউন্ড', fa: 'پس‌زمینه‌ها', ms: 'Latar Belakang',
  },
  'مُجهّز': {
    en: 'Equipped', de: 'Ausgerüstet', tr: 'Kullanılıyor', fr: 'Équipé', es: 'Equipado',
    id: 'Dipakai', ur: 'لگا ہوا', hi: 'सुसज्जित', bn: 'ব্যবহৃত', fa: 'تجهیز شده', ms: 'Dipasang',
  },
  'تفعيل': {
    en: 'Equip', de: 'Aktivieren', tr: 'Etkinleştir', fr: 'Équiper', es: 'Equipar',
    id: 'Pakai', ur: 'لگائیں', hi: 'सक्रिय करें', bn: 'সক্রিয় করুন', fa: 'فعال‌سازی', ms: 'Aktifkan',
  },
  'شراء': {
    en: 'Buy', de: 'Kaufen', tr: 'Satın Al', fr: 'Acheter', es: 'Comprar',
    id: 'Beli', ur: 'خریدیں', hi: 'खरीदें', bn: 'কিনুন', fa: 'خرید', ms: 'Beli',
  },
  'معاينة': {
    en: 'Preview', de: 'Vorschau', tr: 'Önizleme', fr: 'Aperçu', es: 'Vista previa',
    id: 'Pratinjau', ur: 'پیش نظارہ', hi: 'पूर्वावलोकन', bn: 'প্রিভিউ', fa: 'پیش‌نمایش', ms: 'Pratonton',
  },
  'أعلام الدول': {
    en: 'Country Flags', de: 'Länderflaggen', tr: 'Ülke Bayrakları', fr: 'Drapeaux des pays', es: 'Banderas de países',
    id: 'Bendera Negara', ur: 'ملکوں کے جھنڈے', hi: 'देश के झंडे', bn: 'দেশের পতাকা', fa: 'پرچم کشورها', ms: 'Bendera Negara',
  },
  'إطارات مميزة': {
    en: 'Special Frames', de: 'Spezial-Rahmen', tr: 'Özel Çerçeveler', fr: 'Cadres spéciaux', es: 'Marcos especiales',
    id: 'Bingkai Spesial', ur: 'خاص فریمز', hi: 'विशेष फ़्रेम', bn: 'বিশেষ ফ্রেম', fa: 'قاب‌های ویژه', ms: 'Bingkai Istimewa',
  },
  'إهداء إلى صديق': {
    en: 'Gift to a Friend', de: 'An einen Freund verschenken', tr: 'Arkadaşa Hediye Et',
    fr: 'Offrir à un ami', es: 'Regalar a un amigo', id: 'Kirim ke Teman',
    ur: 'دوست کو تحفہ بھیجیں', hi: 'दोस्त को उपहार दें', bn: 'বন্ধুকে উপহার দিন', fa: 'هدیه به دوست', ms: 'Hadiah kepada Rakan',
  },
  'تأكيد الإرسال': {
    en: 'Confirm Send', de: 'Senden bestätigen', tr: 'Gönderimi Onayla', fr: 'Confirmer l’envoi', es: 'Confirmar envío',
    id: 'Konfirmasi Kirim', ur: 'بھیجنے کی تصدیق کریں', hi: 'भेजने की पुष्टि करें', bn: 'পাঠানো নিশ্চিত করুন', fa: 'تأیید ارسال', ms: 'Sahkan Hantar',
  },
  'تحويل العملات': {
    en: 'Convert Diamonds', de: 'Diamanten umwandeln', tr: 'Elmas Dönüştür', fr: 'Convertir des diamants', es: 'Convertir diamantes',
    id: 'Tukar Berlian', ur: 'ہیرے تبدیل کریں', hi: 'हीरे बदलें', bn: 'ডায়মন্ড রূপান্তর', fa: 'تبدیل الماس', ms: 'Tukar Berlian',
  },
  'الألماس': {
    en: 'Diamonds', de: 'Diamanten', tr: 'Elmas', fr: 'Diamants', es: 'Diamantes',
    id: 'Berlian', ur: 'ہیرے', hi: 'हीरे', bn: 'ডায়মন্ড', fa: 'الماس', ms: 'Berlian',
  },
  'سجل المعاملات': {
    en: 'Transaction History', de: 'Transaktionen', tr: 'İşlem Geçmişi', fr: 'Historique', es: 'Historial',
    id: 'Riwayat Transaksi', ur: 'لین دین کا ریکارڈ', hi: 'लेन-देन इतिहास', bn: 'লেনদেনের ইতিহাস', fa: 'سوابق تراکنش‌ها', ms: 'Sejarah Transaksi',
  },
  'شحن العملات': {
    en: 'Recharge Coins', de: 'Münzen aufladen', tr: 'Coin Yükle', fr: 'Recharger des pièces', es: 'Recargar monedas',
    id: 'Isi Koin', ur: 'سکے خریدیں', hi: 'सिक्के रिचार्ज', bn: 'কয়েন রিচার্জ', fa: 'شارژ سکه', ms: 'Tambah Nilai Syiling',
  },
  'وكلاء الشحن المعتمدون': {
    en: 'Authorized Recharge Agents', de: 'Autorisierte Auflade-Agenten', tr: 'Yetkili Yükleme Ajansları',
    fr: 'Agents de recharge agréés', es: 'Agentes de recarga autorizados', id: 'Agen Isi Ulang Resmi',
    ur: 'مستند ریچارج ایجنٹس', hi: 'अधिकृत रिचार्ज एजेंट', bn: 'অনুমোদিত রিচার্জ এজেন্ট',
    fa: 'نمایندگان معتبر شارژ', ms: 'Ejen Tambah Nilai Rasmi',
  },
  'دليل VIP': {
    en: 'VIP Guide', de: 'VIP-Übersicht', tr: 'VIP Rehberi', fr: 'Guide VIP', es: 'Guía VIP',
    id: 'Panduan VIP', ur: 'VIP گائیڈ', hi: 'VIP गाइड', bn: 'VIP গাইড', fa: 'راهنمای VIP', ms: 'Panduan VIP',
  },
  'اشترك الآن': {
    en: 'Subscribe Now', de: 'Jetzt abonnieren', tr: 'Şimdi Abone Ol', fr: 'S’abonner', es: 'Suscribirse ahora',
    id: 'Berlangganan Sekarang', ur: 'ابھی سبسکرائب کریں', hi: 'अभी सदस्यता लें', bn: 'এখনই সাবস্ক্রাইব করুন', fa: 'اشتراک فوری', ms: 'Langgan Sekarang',
  },
  'شحن الرصيد': {
    en: 'Recharge Balance', de: 'Guthaben aufladen', tr: 'Bakiye Yükle', fr: 'Recharger le solde', es: 'Recargar saldo',
    id: 'Isi Saldo', ur: 'بیلنس ریچارج کریں', hi: 'बैलेंस रिचार्ज करें', bn: 'ব্যালেন্স রিচার্জ করুন', fa: 'شارژ موجودی', ms: 'Tambah Nilai Baki',
  },
  'تحديد الكل': {
    en: 'Mark All Read', de: 'Alle als gelesen', tr: 'Tümünü Okundu Yap', fr: 'Tout marquer lu', es: 'Marcar todo leído',
    id: 'Tandai Semua Dibaca', ur: 'سب کو پڑھا ہوا نشان زد کریں', hi: 'सभी को पढ़ा हुआ मानें', bn: 'সবগুলো পঠিত করুন',
    fa: 'علامت‌گذاری همه', ms: 'Tanda Semua Dibaca',
  },
  'لا توجد إشعارات جديدة حالياً': {
    en: 'No new notifications right now', de: 'Derzeit keine neuen Benachrichtigungen', tr: 'Şu anda yeni bildirim yok',
    fr: 'Aucune nouvelle notification', es: 'Sin notificaciones nuevas', id: 'Belum ada notifikasi baru',
    ur: 'اس وقت کوئی نیا نوٹیفکیشن نہیں ہے', hi: 'अभी कोई नई सूचना नहीं है', bn: 'এই মুহূর্তে কোনো নতুন বিজ্ঞপ্তি নেই',
    fa: 'اعلان جدیدی وجود ندارد', ms: 'Tiada pemberitahuan baharu buat masa ini',
  },
  'مشاركة الغرفة مع الأصدقاء': {
    en: 'Share Room with Friends', de: 'Raum mit Freunden teilen', tr: 'Odayı Arkadaşlarla Paylaş',
    fr: 'Partager le salon', es: 'Compartir sala con amigos', id: 'Bagikan Ruang ke Teman',
    ur: 'دوستوں کے ساتھ روم شیئر کریں', hi: 'दोस्तों के साथ रूम साझा करें', bn: 'বন্ধুদের সাথে রুম শেয়ার করুন',
    fa: 'اشتراک‌گذاری اتاق با دوستان', ms: 'Kongsi Bilik dengan Rakan',
  },
  'مشاركة': {
    en: 'Share', de: 'Teilen', tr: 'Paylaş', fr: 'Partager', es: 'Compartir',
    id: 'Bagikan', ur: 'شیئر', hi: 'शेयर', bn: 'শেয়ার', fa: 'اشتراک', ms: 'Kongsi',
  },
  'تمت المشاركة': {
    en: 'Shared ✓', de: 'Geteilt ✓', tr: 'Paylaşıldı ✓', fr: 'Partagé ✓', es: 'Compartido ✓',
    id: 'Dibagikan ✓', ur: 'شیئر ہوگیا ✓', hi: 'साझा किया گیا ✓', bn: 'শেয়ার করা হয়েছে ✓', fa: 'اشتراک‌گذاری شد ✓', ms: 'Dikongsi ✓',
  },

  // === Room Tools, Music, Profile Sheet & Reports ===
  'الملف التعريفي للغرفة': {
    en: 'Room Profile', de: 'Raumprofil', tr: 'Oda Profili', fr: 'Profil du salon', es: 'Perfil de sala',
    id: 'Profil Ruang', ur: 'روم پروفائل', hi: 'रूम प्रोफ़ाइल', bn: 'রুম প্রোফাইল', fa: 'پروفایل اتاق', ms: 'Profil Bilik',
  },
  'كأس دعم الغرفة': {
    en: 'Room Support Trophy', de: 'Raum-Unterstützer-Pokal', tr: 'Oda Destek Kupası',
    fr: 'Trophée de soutien du salon', es: 'Trofeo de apoyo', id: 'Trofi Dukungan Ruang',
    ur: 'روم سپورٹ ٹرافی', hi: 'रूम सपोर्ट ट्रॉफी', bn: 'রুম সাপোর্ট ট্রফি', fa: 'جام حمایت اتاق', ms: 'Trofi Sokongan Bilik',
  },
  'مشاركة الغرفة': {
    en: 'Share Room', de: 'Raum teilen', tr: 'Odayı Paylaş', fr: 'Partager le salon', es: 'Compartir sala',
    id: 'Bagikan Ruang', ur: 'روم شیئر کریں', hi: 'रूम शेयर करें', bn: 'রুম শেয়ার করুন', fa: 'اشتراک اتاق', ms: 'Kongsi Bilik',
  },
  'خيارات الغرفة': {
    en: 'Room Options', de: 'Raumoptionen', tr: 'Oda Seçenekleri', fr: 'Options du salon', es: 'Opciones de sala',
    id: 'Opsi Ruang', ur: 'روم کے اختیارات', hi: 'रूम विकल्प', bn: 'রুমের বিকল্প', fa: 'گزینه‌های اتاق', ms: 'Pilihan Bilik',
  },
  'مسح الدردشة': {
    en: 'Clear Chat', de: 'Chat leeren', tr: 'Sohbeti Temizle', fr: 'Effacer le chat', es: 'Limpiar chat',
    id: 'Bersihkan Obrolan', ur: 'چیٹ صاف کریں', hi: 'चैट साफ़ करें', bn: 'চ্যাট মুছুন', fa: 'پاک کردن چت', ms: 'Kosongkan Sembang',
  },
  'تصفير الكاريزما': {
    en: 'Reset Charisma', de: 'Charisma zurücksetzen', tr: 'Karizmayı Sıfırla', fr: 'Réinitialiser le charisme', es: 'Reiniciar carisma',
    id: 'Reset Karisma', ur: 'کرشمہ صفر کریں', hi: 'करिश्मा रीसेट करें', bn: 'ক্যারিশমা রিসেট', fa: 'صفر کردن جذابیت', ms: 'Set Semula Karisma',
  },
  'رمي النرد': {
    en: 'Roll Dice', de: 'Würfeln', tr: 'Zar At', fr: 'Lancer le dé', es: 'Tirar dado',
    id: 'Lempar Dadu', ur: 'ڈائس پھینکیں', hi: 'पासा फेंकें', bn: 'ছক্কা চালুন', fa: 'انداختن تاس', ms: 'Baling Dadu',
  },
  'قرعة الجالسين': {
    en: 'Seat Lucky Draw', de: 'Sitzplatz-Auslosung', tr: 'Koltuk Çekilişi', fr: 'Tirage au sort', es: 'Sorteo de asientos',
    id: 'Undian Kursi', ur: 'سیٹ قرعہ اندازی', hi: 'सीट लकी ड्रॉ', bn: 'সিট লটারি', fa: 'قرعه‌کشی صندلی‌ها', ms: 'Cabutan Bertuah Kerusi',
  },
  'موضوع نقاش': {
    en: 'Discussion Topic', de: 'Diskussionsthema', tr: 'Tartışma Konusu', fr: 'Sujet de discussion', es: 'Tema de debate',
    id: 'Topik Diskusi', ur: 'بحث کا موضوع', hi: 'चर्चा का विषय', bn: 'আলোচনার বিষয়', fa: 'موضوع گفتگو', ms: 'Topik Perbincangan',
  },
  'معلومات الغرفة': {
    en: 'Room Info', de: 'Rauminfos', tr: 'Oda Bilgisi', fr: 'Infos du salon', es: 'Info de sala',
    id: 'Info Ruang', ur: 'روم کی معلومات', hi: 'रूम की जानकारी', bn: 'রুমের তথ্য', fa: 'اطلاعات اتاق', ms: 'Maklumat Bilik',
  },
  'إرسال تحية ترحيب': {
    en: 'Send Welcome Greeting', de: 'Begrüßung senden', tr: 'Hoş Geldin Mesajı Gönder', fr: 'Envoyer bienvenue', es: 'Enviar saludo',
    id: 'Kirim Sambutan', ur: 'خوش آمدید پیغام بھیجیں', hi: 'स्वागत संदेश भेजें', bn: 'স্বাগত বার্তা পাঠান', fa: 'ارسال پیام خوشامدگویی', ms: 'Hantar Ucapan Selamat Datang',
  },
  'فتح جميع المقاعد': {
    en: 'Unlock All Seats', de: 'Alle Plätze öffnen', tr: 'Tüm Koltukları Aç', fr: 'Déverrouiller sièges', es: 'Desbloquear asientos',
    id: 'Buka Semua Kursi', ur: 'تمام سیٹیں کھولیں', hi: 'सभी सीटें खोलें', bn: 'সব সিট খুলুন', fa: 'باز کردن همه صندلی‌ها', ms: 'Buka Semua Kerusi',
  },
  'قفل المقاعد الفارغة': {
    en: 'Lock Empty Seats', de: 'Leere Plätze sperren', tr: 'Boş Koltukları Kilitle', fr: 'Verrouiller sièges vides', es: 'Bloquear asientos vacíos',
    id: 'Kunci Kursi Kosong', ur: 'خالی سیٹیں لاک کریں', hi: 'खाली सीटें लॉक करें', bn: 'খালি সিট লক করুন', fa: 'قفل کردن صندلی‌های خالی', ms: 'Kunci Kerusi Kosong',
  },
  'كلمة مرور الغرفة': {
    en: 'Room Passcode', de: 'Raum-Passcode', tr: 'Oda Şifresi', fr: 'Code du salon', es: 'Clave de sala',
    id: 'Kata Sandi Ruang', ur: 'روم پاس کوڈ', hi: 'रूम पासकोड', bn: 'রুম পাসকোড', fa: 'رمز عبور اتاق', ms: 'Kod Laluan Bilik',
  },
  'اللغة': {
    en: 'Language', de: 'Sprache', tr: 'Dil', fr: 'Langue', es: 'Idioma',
    id: 'Bahasa', ur: 'زبان', hi: 'भाषा', bn: 'ভাষা', fa: 'زبان', ms: 'Bahasa',
  },
  'الدولة': {
    en: 'Country', de: 'Land', tr: 'Ülke', fr: 'Pays', es: 'País',
    id: 'Negara', ur: 'ملک', hi: 'देश', bn: 'দেশ', fa: 'کشور', ms: 'Negara',
  },
  'الهاشتاج': {
    en: 'Hashtag', de: 'Hashtag', tr: 'Etiket', fr: 'Hashtag', es: 'Hashtag',
    id: 'Tagar', ur: 'ہیش ٹیگ', hi: 'हैशटैग', bn: 'হ্যাশট্যাগ', fa: 'هشتگ', ms: 'Hashtag',
  },
  'تثبيت التطبيق': {
    en: 'Install App', de: 'App installieren', tr: 'Uygulamayı Yükle', fr: 'Installer l’app', es: 'Instalar app',
    id: 'Pasang Aplikasi', ur: 'ایپ انسٹال کریں', hi: 'ऐप इंस्टॉल करें', bn: 'অ্যাপ ইনস্টল করুন', fa: 'نصب برنامه', ms: 'Pasang Aplikasi',
  },
  'تثبيت': {
    en: 'Install', de: 'Installieren', tr: 'Yükle', fr: 'Installer', es: 'Instalar',
    id: 'Pasang', ur: 'انسٹال', hi: 'इंस्टॉल', bn: 'ইনস্টল', fa: 'نصب', ms: 'Pasang',
  },
  'اختر سبب البلاغ:': {
    en: 'Select Report Reason:', de: 'Meldegrund auswählen:', tr: 'Bildirim Sebebini Seçin:',
    fr: 'Choisissez le motif :', es: 'Elige el motivo:', id: 'Pilih Alasan Laporan:',
    ur: 'رپورٹ کی وجہ منتخب کریں:', hi: 'रिपोर्ट का कारण चुनें:', bn: 'রিপোর্টের কারণ নির্বাচন করুন:',
    fa: 'دلیل گزارش را انتخاب کنید:', ms: 'Pilih Sebab Laporan:',
  },
  'تأكيد وإرسال البلاغ 🛡️': {
    en: 'Submit Report 🛡️', de: 'Meldung absenden 🛡️', tr: 'Raporu Gönder 🛡️',
    fr: 'Envoyer le signalement 🛡️', es: 'Enviar reporte 🛡️', id: 'Kirim Laporan 🛡️',
    ur: 'رپورٹ جمع کروائیں 🛡️', hi: 'रिपोर्ट सबमिट करें 🛡️', bn: 'রিপোর্ট জমা দিন 🛡️',
    fa: 'ثبت و ارسال گزارش 🛡️', ms: 'Hantar Laporan 🛡️',
  },
  'كود الدعوة الخاص بك': {
    en: 'Your Invite Code', de: 'Dein Einladungscode', tr: 'Davet Kodunuz',
    fr: 'Votre code d’invitation', es: 'Tu código de invitación', id: 'Kode Undangan Anda',
    ur: 'آپ کا دعوتی کوڈ', hi: 'आपका आमंत्रण कोड', bn: 'আপনার আমন্ত্রণ কোড',
    fa: 'کد دعوت شما', ms: 'Kod Jemputan Anda',
  },
  'هل لديك كود دعوة من صديق؟': {
    en: 'Have an invite code from a friend?', de: 'Hast du einen Einladungscode von einem Freund?', tr: 'Bir arkadaşından davet kodun var mı?',
    fr: 'Vous avez un code d’invitation ?', es: '¿Tienes un código de invitación?', id: 'Punya kode undangan dari teman?',
    ur: 'کیا آپ کے پاس دوست کا دعوتی کوڈ ہے؟', hi: 'क्या आपके पास किसी दोस्त का आमंत्रण कोड है?', bn: 'আপনার কাছে বন্ধুর আমন্ত্রণ কোড আছে?',
    fa: 'آیا کد دعوت از یک دوست دارید؟', ms: 'Ada kod jemputan daripada rakan?',
  },
};
