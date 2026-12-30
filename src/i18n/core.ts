export type AppLanguage =
  | 'ar'
  | 'en'
  | 'de'
  | 'tr'
  | 'fr'
  | 'es'
  | 'id'
  | 'ur'
  | 'hi'
  | 'bn'
  | 'fa'
  | 'ms';

export type NonArabicLanguage = Exclude<AppLanguage, 'ar'>;

export type TranslationRow = Record<NonArabicLanguage, string>;

export const CORE_TRANSLATIONS: Record<string, TranslationRow> = {
  // === Navigation & Global Shell ===
  'الرئيسية': {
    en: 'Home', de: 'Start', tr: 'Ana Sayfa', fr: 'Accueil', es: 'Inicio',
    id: 'Beranda', ur: 'ہوم', hi: 'होम', bn: 'হোম', fa: 'خانه', ms: 'Utama',
  },
  'الرسالة': {
    en: 'Messages', de: 'Nachrichten', tr: 'Mesajlar', fr: 'Messages', es: 'Mensajes',
    id: 'Pesan', ur: 'پیغامات', hi: 'संदेश', bn: 'বার্তা', fa: 'پیام‌ها', ms: 'Mesej',
  },
  'الرسائل': {
    en: 'Messages', de: 'Nachrichten', tr: 'Mesajlar', fr: 'Messages', es: 'Mensajes',
    id: 'Pesan', ur: 'پیغامات', hi: 'संदेश', bn: 'বার্তা', fa: 'پیام‌ها', ms: 'Mesej',
  },
  'مشهور': {
    en: 'Popular', de: 'Beliebt', tr: 'Popüler', fr: 'Populaire', es: 'Popular',
    id: 'Populer', ur: 'مقبول', hi: 'लोकप्रिय', bn: 'জনপ্রিয়', fa: 'محبوب', ms: 'Popular',
  },
  'الخاص بي': {
    en: 'Mine', de: 'Meine', tr: 'Benim', fr: 'À moi', es: 'Mío',
    id: 'Milik Saya', ur: 'میرا', hi: 'मेरा', bn: 'আমার', fa: 'اختصاصی من', ms: 'Milik Saya',
  },
  'المتابَعون': {
    en: 'Following', de: 'Gefolgt', tr: 'Takip Edilen', fr: 'Abonnements', es: 'Siguiendo',
    id: 'Mengikuti', ur: 'فالوونگ', hi: 'फ़ॉलोइंग', bn: 'অনুসরণ', fa: 'دنبال‌شده‌ها', ms: 'Mengikuti',
  },
  'المتابِعون': {
    en: 'Followers', de: 'Follower', tr: 'Takipçiler', fr: 'Abonnés', es: 'Seguidores',
    id: 'Pengikut', ur: 'فالوورز', hi: 'फ़ॉलोअर्स', bn: 'অনুসারী', fa: 'دنبال‌کنندگان', ms: 'Pengikut',
  },
  'صورة': {
    en: 'Photo', de: 'Foto', tr: 'Fotoğraf', fr: 'Photo', es: 'Foto',
    id: 'Foto', ur: 'تصویر', hi: 'फ़ोटो', bn: 'ছবি', fa: 'عکس', ms: 'Foto',
  },
  'تم حذف المنشور': {
    en: 'Post deleted', de: 'Beitrag gelöscht', tr: 'Gönderi silindi', fr: 'Publication supprimée', es: 'Publicación eliminada',
    id: 'Postingan dihapus', ur: 'پوسٹ حذف کر دی گئی', hi: 'पोस्ट हटाई गई', bn: 'পোস্ট মুছে ফেলা হয়েছে', fa: 'پست حذف شد', ms: 'Siaran dipadamkan',
  },
  'اللحظات': {
    en: 'Moments', de: 'Momente', tr: 'Anlar', fr: 'Moments', es: 'Momentos',
    id: 'Momen', ur: 'لمحات', hi: 'पल', bn: 'মুহূর্ত', fa: 'لحظه‌ها', ms: 'Momen',
  },
  'حسابي': {
    en: 'Profile', de: 'Profil', tr: 'Profilim', fr: 'Profil', es: 'Perfil',
    id: 'Profil', ur: 'پروفائل', hi: 'प्रोफ़ाइल', bn: 'প্রোফাইল', fa: 'پروفایل', ms: 'Profil',
  },
  'أنا': {
    en: 'Me', de: 'Ich', tr: 'Ben', fr: 'Moi', es: 'Yo',
    id: 'Saya', ur: 'میں', hi: 'मैं', bn: 'আমি', fa: 'من', ms: 'Saya',
  },

  // === Splash & Boot & Offline ===
  'ملتقى النخبة للتواصل الصوتي الراقي': {
    en: 'Elite Voice Chat & Social Lounge',
    de: 'Exklusive Sprachchat- & Social-Plattform',
    tr: 'Seçkin Sesli Sohbet ve Sosyal Buluşma Noktası',
    fr: 'Salon vocal social d’élite',
    es: 'Sala social de chat de voz de élite',
    id: 'Ruang Obrolan Suara & Sosial Elite',
    ur: 'اعلیٰ معیار کی وائس چیٹ اور سوشل محفل',
    hi: 'एलीट वॉयस चैट और सोशल लाउंज',
    bn: 'এলিট ভয়েস চ্যাট ও সোশ্যাল লাউঞ্জ',
    fa: 'محفل برگزیده گفتگوی صوتی و اجتماعی',
    ms: 'Ruang Sembang Suara & Sosial Elit',
  },
  'جاري تشغيل المنصة...': {
    en: 'Launching platform...',
    de: 'Plattform wird gestartet...',
    tr: 'Platform başlatılıyor...',
    fr: 'Lancement de la plateforme...',
    es: 'Iniciando plataforma...',
    id: 'Memulai platform...',
    ur: 'ایپ شروع ہو رہی ہے...',
    hi: 'प्लेटफ़ॉर्म शुरू हो रहा है...',
    bn: 'প্ল্যাটফর্ম চালু হচ্ছে...',
    fa: 'در حال راه‌اندازی پلتفرم...',
    ms: 'Melancarkan platform...',
  },
  'لا يوجد اتصال بالإنترنت': {
    en: 'No Internet Connection',
    de: 'Keine Internetverbindung',
    tr: 'İnternet Bağlantısı Yok',
    fr: 'Aucune connexion Internet',
    es: 'Sin conexión a Internet',
    id: 'Tidak Ada Koneksi Internet',
    ur: 'انٹرنیٹ کنکشن نہیں ہے',
    hi: 'इंटरनेट कनेक्शन नहीं है',
    bn: 'ইন্টারনেট সংযোগ নেই',
    fa: 'اتصال اینترنت برقرار نیست',
    ms: 'Tiada Sambungan Internet',
  },
  'لا يزال الجهاز غير متصل بالإنترنت. تأكد من تشغيل الشبكة وأعد المحاولة.': {
    en: 'Device is still offline. Please check your network and try again.',
    de: 'Das Gerät ist noch offline. Bitte prüfen Sie Ihr Netzwerk und versuchen Sie es erneut.',
    tr: 'Cihaz hâlâ çevrimdışı. Lütfen ağınızı kontrol edip tekrar deneyin.',
    fr: 'L’appareil est toujours hors ligne. Vérifiez votre réseau et réessayez.',
    es: 'El dispositivo sigue sin conexión. Verifica tu red e inténtalo de nuevo.',
    id: 'Perangkat masih offline. Periksa jaringan Anda dan coba lagi.',
    ur: 'ڈیوائس ابھی آف لائن ہے۔ براہ کرم نیٹ ورک چیک کریں اور دوبارہ کوشش کریں۔',
    hi: 'डिवाइस अभी भी ऑफ़लाइन है। नेटवर्क जांचें और पुनः प्रयास करें।',
    bn: 'ডিভাইসটি এখনো অফলাইনে আছে। নেটওয়ার্ক পরীক্ষা করে আবার চেষ্টা করুন।',
    fa: 'دستگاه هنوز آفلاین است. لطفاً شبکه را بررسی کرده و دوباره تلاش کنید.',
    ms: 'Peranti masih di luar talian. Sila semak rangkaian anda dan cuba lagi.',
  },
  'جاري التحقق من الاتصال...': {
    en: 'Checking connection...',
    de: 'Verbindung wird geprüft...',
    tr: 'Bağlantı kontrol ediliyor...',
    fr: 'Vérification de la connexion...',
    es: 'Comprobando conexión...',
    id: 'Memeriksa koneksi...',
    ur: 'کنکشن چیک کیا جا رہا ہے...',
    hi: 'कनेक्शन जांचा जा रहा है...',
    bn: 'সংযোগ যাচাই করা হচ্ছে...',
    fa: 'در حال بررسی اتصال...',
    ms: 'Menyemak sambungan...',
  },
  'إعادة المحاولة الآن': {
    en: 'Try Again Now', de: 'Jetzt erneut versuchen', tr: 'Şimdi Tekrar Dene', fr: 'Réessayer maintenant', es: 'Reintentar ahora',
    id: 'Coba Lagi Sekarang', ur: 'ابھی دوبارہ کوشش کریں', hi: 'अभी पुनः प्रयास करें', bn: 'এখনই আবার চেষ্টা করুন', fa: 'تلاش مجدد', ms: 'Cuba Lagi Sekarang',
  },
  'أنت غير متصل بالإنترنت — يتطلب دخول الغرفة الصوتية اتصالاً بالشبكة': {
    en: 'You are offline — joining a voice room requires an active network connection.',
    de: 'Sie sind offline — für den Beitritt zu einem Sprachraum ist eine Internetverbindung erforderlich.',
    tr: 'Çevrimdışısınız — sesli odaya katılmak için internet bağlantısı gerekir.',
    fr: 'Vous êtes hors ligne — rejoindre un salon vocal nécessite une connexion réseau.',
    es: 'Estás sin conexión — entrar a una sala de voz requiere conexión a Internet.',
    id: 'Anda sedang offline — masuk ruang suara memerlukan koneksi internet.',
    ur: 'آپ آف لائن ہیں — وائس روم میں شامل ہونے کے لیے انٹرنیٹ درکار ہے۔',
    hi: 'आप ऑफ़लाइन हैं — वॉयस रूम में शामिल होने के लिए इंटरनेट आवश्यक है।',
    bn: 'আপনি অফলাইনে আছেন — ভয়েস রুমে যোগ দিতে ইন্টারনেট সংযোগ প্রয়োজন।',
    fa: 'شما آفلاین هستید — ورود به اتاق صوتی نیازمند اتصال اینترنت است.',
    ms: 'Anda berada di luar talian — masuk bilik suara memerlukan sambungan internet.',
  },
  'أنت غير متصل بالإنترنت — يتم استخدام الوضع المؤقت': {
    en: 'You are offline — using temporary offline mode',
    de: 'Sie sind offline — temporärer Offline-Modus aktiv',
    tr: 'Çevrimdışısınız — geçici çevrimdışı mod kullanılıyor',
    fr: 'Vous êtes hors ligne — mode hors ligne temporaire',
    es: 'Sin conexión — usando modo sin conexión temporal',
    id: 'Anda sedang offline — menggunakan mode sementara',
    ur: 'آپ آف لائن ہیں — عارضی آف لائن موڈ استعمال ہو رہا ہے',
    hi: 'आप ऑफ़लाइन हैं — अस्थायी ऑफ़लाइन मोड उपयोग हो रहा है',
    bn: 'আপনি অফলাইনে আছেন — অস্থায়ী অফলাইন মোড চলছে',
    fa: 'شما آفلاین هستید — حالت موقت آفلاین فعال است',
    ms: 'Anda di luar talian — mod luar talian sementara digunakan',
  },

  // === Login & Auth ===
  'تسجيل الدخول بالبريد الإلكتروني': {
    en: 'Sign in with Email', de: 'Mit E-Mail anmelden', tr: 'E-posta ile Giriş Yap',
    fr: 'Se connecter par e-mail', es: 'Iniciar sesión con correo', id: 'Masuk dengan Email',
    ur: 'ای میل کے ذریعے لاگ ان کریں', hi: 'ईमेल से साइन इन करें', bn: 'ইমেইল দিয়ে সাইন ইন করুন',
    fa: 'ورود با ایمیل', ms: 'Log masuk dengan E-mel',
  },
  'تسجيل الدخول بجوجل': {
    en: 'Continue with Google', de: 'Mit Google fortfahren', tr: 'Google ile Devam Et',
    fr: 'Continuer avec Google', es: 'Continuar con Google', id: 'Lanjutkan dengan Google',
    ur: 'گوگل کے ساتھ لاگ ان کریں', hi: 'Google से जारी रखें', bn: 'Google দিয়ে চালিয়ে যান',
    fa: 'ورود با گوگل', ms: 'Teruskan dengan Google',
  },
  'جاري الاتصال بجوجل...': {
    en: 'Connecting to Google...', de: 'Verbindung zu Google...', tr: 'Google’a bağlanılıyor...',
    fr: 'Connexion à Google...', es: 'Conectando con Google...', id: 'Menghubungkan ke Google...',
    ur: 'گوگل سے رابطہ ہو رہا ہے...', hi: 'Google से कनेक्ट हो रहा है...', bn: 'Google-এর সাথে সংযুক্ত হচ্ছে...',
    fa: 'در حال اتصال به گوگل...', ms: 'Menyambung ke Google...',
  },
  'بالمتابعة، أنت توافق على': {
    en: 'By continuing, you agree to the', de: 'Mit dem Fortfahren stimmen Sie zu:', tr: 'Devam ederek şunları kabul etmiş olursunuz:',
    fr: 'En continuant, vous acceptez la', es: 'Al continuar, aceptas la', id: 'Dengan melanjutkan, Anda menyetujui',
    ur: 'جاری رکھ کر آپ متفق ہیں', hi: 'जारी रखकर, आप सहमत हैं', bn: 'চালিয়ে যাওয়ার মাধ্যমে আপনি সম্মত হচ্ছেন',
    fa: 'با ادامه دادن، شما موافقت می‌کنید با', ms: 'Dengan meneruskan, anda bersetuju dengan',
  },
  'سياسة الخصوصية': {
    en: 'Privacy Policy', de: 'Datenschutzrichtlinie', tr: 'Gizlilik Politikası',
    fr: 'Politique de confidentialité', es: 'Política de privacidad', id: 'Kebijakan Privasi',
    ur: 'رازداری کی پالیسی', hi: 'गोपनीयता नीति', bn: 'গোপনীয়তা নীতি',
    fa: 'سیاست حفظ حریم خصوصی', ms: 'Dasar Privasi',
  },
  'الشروط': {
    en: 'Terms', de: 'AGB', tr: 'Şartlar', fr: 'Conditions', es: 'Términos',
    id: 'Ketentuan', ur: 'شرائط', hi: 'शर्तें', bn: 'শর্তাবলী', fa: 'شرایط', ms: 'Terma',
  },
  'يرجى تفعيل الموافقة على سياسة الخصوصية للمتابعة': {
    en: 'Please accept the Privacy Policy to continue',
    de: 'Bitte akzeptieren Sie die Datenschutzrichtlinie, um fortzufahren',
    tr: 'Devam etmek için lütfen Gizlilik Politikasını onaylayın',
    fr: 'Veuillez accepter la politique de confidentialité pour continuer',
    es: 'Acepta la Política de privacidad para continuar',
    id: 'Harap setujui Kebijakan Privasi untuk melanjutkan',
    ur: 'جاری رکھنے کے لیے براہ کرم رازداری کی پالیسی قبول کریں',
    hi: 'जारी रखने के लिए कृपया गोपनीयता नीति स्वीकार करें',
    bn: 'চালিয়ে যেতে অনুগ্রহ করে গোপনীয়তা নীতিতে সম্মত হন',
    fa: 'لطفاً برای ادامه، سیاست حفظ حریم خصوصی را تأیید کنید',
    ms: 'Sila setujui Dasar Privasi untuk meneruskan',
  },
  'الموافقة على سياسة الخصوصية': {
    en: 'Agree to Privacy Policy', de: 'Datenschutzrichtlinie zustimmen', tr: 'Gizlilik Politikasını Onayla',
    fr: 'Accepter la politique de confidentialité', es: 'Aceptar Política de privacidad', id: 'Setujui Kebijakan Privasi',
    ur: 'رازداری کی پالیسی سے اتفاق کریں', hi: 'गोपनीयता नीति से सहमत हों', bn: 'গোপনীয়তা নীতিতে সম্মত হন',
    fa: 'موافقت با سیاست حفظ حریم خصوصی', ms: 'Setuju dengan Dasar Privasi',
  },
  'الدخول وإنشاء الحساب بالبريد الإلكتروني الحقيقي': {
    en: 'Sign in or create an account with a real email',
    de: 'Anmeldung & Registrierung mit echter E-Mail-Adresse',
    tr: 'Gerçek e-posta ile giriş yapın veya hesap oluşturun',
    fr: 'Connexion et inscription avec une vraie adresse e-mail',
    es: 'Inicia sesión o regístrate con un correo real',
    id: 'Masuk & daftar menggunakan email asli',
    ur: 'حقیقی ای میل کے ذریعے لاگ ان یا نیا اکاؤنٹ بنائیں',
    hi: 'असली ईमेल से साइन इन या नया खाता बनाएं',
    bn: 'আসল ইমেইল দিয়ে লগইন বা নতুন অ্যাকাউন্ট খুলুন',
    fa: 'ورود و ساخت حساب با ایمیل واقعی',
    ms: 'Log masuk atau daftar menggunakan e-mel sebenar',
  },
  'تسجيل الدخول': {
    en: 'Sign In', de: 'Anmelden', tr: 'Giriş Yap', fr: 'Connexion', es: 'Iniciar sesión',
    id: 'Masuk', ur: 'لاگ ان', hi: 'साइन इन', bn: 'লগইন', fa: 'ورود', ms: 'Log Masuk',
  },
  'حساب جديد': {
    en: 'Sign Up', de: 'Registrieren', tr: 'Yeni Hesap', fr: 'Créer un compte', es: 'Registrarse',
    id: 'Daftar', ur: 'نیا اکاؤنٹ', hi: 'नया खाता', bn: 'নতুন অ্যাকাউন্ট', fa: 'ثبت نام', ms: 'Daftar Akaun',
  },
  'الدخول بكود البريد': {
    en: 'Email Code', de: 'E-Mail-Code', tr: 'E-posta Kodu', fr: 'Code e-mail', es: 'Código de correo',
    id: 'Kode Email', ur: 'ای میل کوڈ', hi: 'ईमेल कोड', bn: 'ইমেইল কোড', fa: 'کد ایمیل', ms: 'Kod E-mel',
  },
  'الدخول بكلمة المرور': {
    en: 'Password', de: 'Passwort', tr: 'Şifre ile Giriş', fr: 'Mot de passe', es: 'Contraseña',
    id: 'Kata Sandi', ur: 'پاس ورڈ', hi: 'पासवर्ड', bn: 'পাসওয়ার্ড', fa: 'رمز عبور', ms: 'Kata Laluan',
  },
  'يتطلب فتح حساب جديد بريداً إلكترونياً حقيقياً لاستلام رمز التحقق المكون من ٦ أرقام.': {
    en: 'Creating a new account requires a real email address to receive the 6-digit verification code.',
    de: 'Für ein neues Konto ist eine echte E-Mail-Adresse erforderlich, um den 6-stelligen Code zu erhalten.',
    tr: 'Yeni hesap açmak için 6 haneli doğrulama kodunu alabileceğiniz gerçek bir e-posta gereklidir.',
    fr: 'La création d’un compte nécessite une vraie adresse e-mail pour recevoir le code à 6 chiffres.',
    es: 'Crear una cuenta nueva requiere un correo real para recibir el código de 6 dígitos.',
    id: 'Pembuatan akun baru memerlukan email asli untuk menerima kode verifikasi 6 digit.',
    ur: 'نیا اکاؤنٹ بنانے کے لیے 6 ہندسوں کا تصدیقی کوڈ حاصل کرنے کو حقیقی ای میل درکار ہے۔',
    hi: 'नया खाता बनाने के लिए 6-अंकीय सत्यापन कोड प्राप्त करने हेतु असली ईमेल आवश्यक है।',
    bn: 'নতুন অ্যাকাউন্ট খুলতে ৬-অঙ্কের ভেরিফিকেশন কোড পাওয়ার জন্য আসল ইমেইল প্রয়োজন।',
    fa: 'ساخت حساب جدید نیازمند ایمیل واقعی برای دریافت کد تأیید ۶ رقمی است.',
    ms: 'Mencipta akaun baharu memerlukan e-mel sebenar untuk menerima kod pengesahan 6 digit.',
  },
  'البريد الإلكتروني الحقيقي': {
    en: 'Real Email Address', de: 'Echte E-Mail-Adresse', tr: 'Gerçek E-posta Adresi',
    fr: 'Adresse e-mail réelle', es: 'Correo electrónico real', id: 'Alamat Email Asli',
    ur: 'حقیقی ای میل ایڈریس', hi: 'असली ईमेल पता', bn: 'আসল ইমেইল ঠিকানা',
    fa: 'ایمیل واقعی', ms: 'Alamat E-mel Sebenar',
  },
  'إرسال الكود': {
    en: 'Send Code', de: 'Code senden', tr: 'Kod Gönder', fr: 'Envoyer le code', es: 'Enviar código',
    id: 'Kirim Kode', ur: 'کوڈ بھیجیں', hi: 'कोड भेजें', bn: 'কোড পাঠান', fa: 'ارسال کد', ms: 'Hantar Kod',
  },
  'إعادة إرسال': {
    en: 'Resend', de: 'Erneut senden', tr: 'Tekrar Gönder', fr: 'Renvoyer', es: 'Reenviar',
    id: 'Kirim Ulang', ur: 'دوبارہ بھیجیں', hi: 'पुनः भेजें', bn: 'আবার পাঠান', fa: 'ارسال مجدد', ms: 'Hantar Semula',
  },
  'جاري الإرسال': {
    en: 'Sending...', de: 'Wird gesendet...', tr: 'Gönderiliyor...', fr: 'Envoi...', es: 'Enviando...',
    id: 'Mengirim...', ur: 'بھیجا جا رہا ہے...', hi: 'भेजा जा रहा है...', bn: 'পাঠানো হচ্ছে...', fa: 'در حال ارسال...', ms: 'Menghantar...',
  },
  'رمز التحقق المرسل إلى بريدك (٦ أرقام)': {
    en: 'Verification Code Sent to Your Email (6 Digits)',
    de: 'Bestätigungscode an Ihre E-Mail (6 Ziffern)',
    tr: 'E-postanıza Gönderilen Doğrulama Kodu (6 Hane)',
    fr: 'Code de vérification envoyé par e-mail (6 chiffres)',
    es: 'Código de verificación enviado a tu correo (6 dígitos)',
    id: 'Kode Verifikasi ke Email Anda (6 Digit)',
    ur: 'آپ کے ای میل پر بھیجا گیا تصدیقی کوڈ (6 ہندسے)',
    hi: 'आपके ईमेल पर भेजा गया सत्यापन कोड (6 अंक)',
    bn: 'আপনার ইমেইলে পাঠানো ভেরিফিকেশন কোড (৬ সংখ্যা)',
    fa: 'کد تأیید ارسال‌شده به ایمیل شما (۶ رقم)',
    ms: 'Kod Pengesahan Dihantar ke E-mel Anda (6 Digit)',
  },
  'كلمة المرور': {
    en: 'Password', de: 'Passwort', tr: 'Şifre', fr: 'Mot de passe', es: 'Contraseña',
    id: 'Kata Sandi', ur: 'پاس ورڈ', hi: 'पासवर्ड', bn: 'পাসওয়ার্ড', fa: 'رمز عبور', ms: 'Kata Laluan',
  },
  'جاري التحقق...': {
    en: 'Verifying...', de: 'Wird überprüft...', tr: 'Doğrulanıyor...', fr: 'Vérification...', es: 'Verificando...',
    id: 'Memverifikasi...', ur: 'تصدیق ہو رہی ہے...', hi: 'सत्यापन हो रहा है...', bn: 'যাচাই করা হচ্ছে...', fa: 'در حال بررسی...', ms: 'Mengesahkan...',
  },
  'تأكيد الرمز وإنشاء الحساب': {
    en: 'Verify Code & Create Account', de: 'Code bestätigen & Konto erstellen', tr: 'Kodu Doğrula ve Hesap Oluştur',
    fr: 'Vérifier et créer le compte', es: 'Verificar y crear cuenta', id: 'Verifikasi & Buat Akun',
    ur: 'کوڈ کی تصدیق کریں اور اکاؤنٹ بنائیں', hi: 'कोड सत्यापित करें और खाता बनाएं', bn: 'কোড যাচাই করে অ্যাকাউন্ট খুলুন',
    fa: 'تأیید کد و ساخت حساب', ms: 'Sahkan Kod & Cipta Akaun',
  },
  'تأكيد الرمز والدخول': {
    en: 'Verify Code & Sign In', de: 'Code bestätigen & Anmelden', tr: 'Kodu Doğrula ve Giriş Yap',
    fr: 'Vérifier et se connecter', es: 'Verificar e iniciar sesión', id: 'Verifikasi & Masuk',
    ur: 'کوڈ کی تصدیق کریں اور لاگ ان کریں', hi: 'कोड सत्यापित करें और साइन इन करें', bn: 'কোড যাচাই করে লগইন করুন',
    fa: 'تأیید کد و ورود', ms: 'Sahkan Kod & Log Masuk',
  },
  'تأكيد الدخول': {
    en: 'Sign In', de: 'Anmelden', tr: 'Giriş Yap', fr: 'Se connecter', es: 'Iniciar sesión',
    id: 'Masuk', ur: 'لاگ ان کریں', hi: 'साइन इन करें', bn: 'লগইন করুন', fa: 'ورود', ms: 'Log Masuk',
  },
  'تعبئة دخول حساب المالك': {
    en: 'Fill Owner Account Login', de: 'Inhaber-Zugang ausfüllen', tr: 'Sahip Hesabı Bilgilerini Doldur',
    fr: 'Remplir le compte propriétaire', es: 'Rellenar cuenta de propietario', id: 'Isi Login Akun Pemilik',
    ur: 'مالک کے اکاؤنٹ کی تفصیلات بھریں', hi: 'ओनर खाता लॉगिन भरें', bn: 'ওনার অ্যাকাউন্টের তথ্য পূরণ করুন',
    fa: 'پر کردن ورود حساب مالک', ms: 'Isi Log Masuk Akaun Pemilik',
  },
  'شروط الخدمة — Lion Chat': {
    en: 'Terms of Service — Lion Chat', de: 'Nutzungsbedingungen — Lion Chat', tr: 'Hizmet Şartları — Lion Chat',
    fr: 'Conditions d’utilisation — Lion Chat', es: 'Términos de servicio — Lion Chat', id: 'Ketentuan Layanan — Lion Chat',
    ur: 'سروس کی شرائط — Lion Chat', hi: 'सेवा की शर्तें — Lion Chat', bn: 'সেবার শর্তাবলী — Lion Chat',
    fa: 'شرایط استفاده — Lion Chat', ms: 'Terma Perkhidmatan — Lion Chat',
  },
  'سياسة الخصوصية — Lion Chat': {
    en: 'Privacy Policy — Lion Chat', de: 'Datenschutzrichtlinie — Lion Chat', tr: 'Gizlilik Politikası — Lion Chat',
    fr: 'Politique de confidentialité — Lion Chat', es: 'Política de privacidad — Lion Chat', id: 'Kebijakan Privasi — Lion Chat',
    ur: 'رازداری کی پالیسی — Lion Chat', hi: 'गोपनीयता नीति — Lion Chat', bn: 'গোপনীয়তা নীতি — Lion Chat',
    fa: 'سیاست حفظ حریم خصوصی — Lion Chat', ms: 'Dasar Privasi — Lion Chat',
  },
  'إخفاء كلمة المرور': {
    en: 'Hide password', de: 'Passwort verbergen', tr: 'Şifreyi gizle', fr: 'Masquer le mot de passe', es: 'Ocultar contraseña',
    id: 'Sembunyikan sandi', ur: 'پاس ورڈ چھپائیں', hi: 'पासवर्ड छिपाएं', bn: 'পাসওয়ার্ড লুকান', fa: 'مخفی کردن رمز', ms: 'Sembunyi kata laluan',
  },
  'إظهار كلمة المرور': {
    en: 'Show password', de: 'Passwort anzeigen', tr: 'Şifreyi göster', fr: 'Afficher le mot de passe', es: 'Mostrar contraseña',
    id: 'Tampilkan sandi', ur: 'پاس ورڈ دکھائیں', hi: 'पासवर्ड दिखाएं', bn: 'পাসওয়ার্ড দেখুন', fa: 'نمایش رمز', ms: 'Tunjuk kata laluan',
  },

  // === Auth & Profile Validation Messages ===
  'يرجى إدخال بريد إلكتروني صحيح': {
    en: 'Please enter a valid email address', de: 'Bitte geben Sie eine gültige E-Mail-Adresse ein', tr: 'Lütfen geçerli bir e-posta adresi girin',
    fr: 'Veuillez saisir une adresse e-mail valide', es: 'Introduce un correo electrónico válido', id: 'Harap masukkan email yang valid',
    ur: 'براہ کرم درست ای میل درج کریں', hi: 'कृपया एक मान्य ईमेल दर्ज करें', bn: 'অনুগ্রহ করে একটি সঠিক ইমেইল লিখুন',
    fa: 'لطفاً یک ایمیل معتبر وارد کنید', ms: 'Sila masukkan alamat e-mel yang sah',
  },
  'يرجى إدخال بريد إلكتروني حقيقي بصيغة صحيحة (مثل name@gmail.com)': {
    en: 'Please enter a real email address (e.g. name@gmail.com)', de: 'Bitte geben Sie eine echte E-Mail ein (z. B. name@gmail.com)',
    tr: 'Lütfen geçerli bir gerçek e-posta girin (örn. name@gmail.com)', fr: 'Veuillez saisir un véritable e-mail (ex. name@gmail.com)',
    es: 'Introduce un correo real válido (ej. name@gmail.com)', id: 'Harap masukkan email asli (mis. name@gmail.com)',
    ur: 'براہ کرم درست حقیقی ای میل درج کریں (جیسے name@gmail.com)', hi: 'कृपया सही वास्तविक ईमेल दर्ज करें (जैसे name@gmail.com)',
    bn: 'অনুগ্রহ করে সঠিক আসল ইমেইল লিখুন (যেমন name@gmail.com)', fa: 'لطفاً ایمیل واقعی معتبر وارد کنید (مثلاً name@gmail.com)',
    ms: 'Sila masukkan e-mel sebenar yang sah (cth. name@gmail.com)',
  },
  'لا يُسمح بالبريد الوهمي أو المؤقت، يرجى استخدام بريدك الإلكتروني الحقيقي': {
    en: 'Disposable or temporary emails are not allowed. Please use your real email.',
    de: 'Wegwerf- oder temporäre E-Mails sind nicht erlaubt. Bitte nutzen Sie Ihre echte E-Mail.',
    tr: 'Geçici veya sahte e-postalar kabul edilmez, lütfen gerçek e-postanızı kullanın.',
    fr: 'Les e-mails jetables ne sont pas autorisés. Utilisez votre véritable adresse.',
    es: 'No se permiten correos temporales. Usa tu correo real.',
    id: 'Email sementara tidak diizinkan. Gunakan email asli Anda.',
    ur: 'عارضی ای میل کی اجازت نہیں ہے، براہ کرم اپنا حقیقی ای میل استعمال کریں۔',
    hi: 'अस्थायी ईमेल की अनुमति नहीं है, कृपया अपना असली ईमेल उपयोग करें।',
    bn: 'অস্থায়ী বা ভুয়া ইমেইল অনুমোদিত নয়, অনুগ্রহ করে আসল ইমেইল ব্যবহার করুন।',
    fa: 'ایمیل موقت مجاز نیست، لطفاً از ایمیل واقعی خود استفاده کنید.',
    ms: 'E-mel sementara tidak dibenarkan, sila guna e-mel sebenar anda.',
  },
  'يرجى إدخال بريدك الإلكتروني أولاً': {
    en: 'Please enter your email first', de: 'Bitte geben Sie zuerst Ihre E-Mail ein', tr: 'Lütfen önce e-postanızı girin',
    fr: 'Veuillez d’abord saisir votre e-mail', es: 'Introduce primero tu correo electrónico', id: 'Masukkan email Anda terlebih dahulu',
    ur: 'براہ کرم پہلے اپنا ای میل درج کریں', hi: 'कृपया पहले अपना ईमेल दर्ज करें', bn: 'প্রথমে আপনার ইমেইল লিখুন',
    fa: 'لطفاً ابتدا ایمیل خود را وارد کنید', ms: 'Sila masukkan e-mel anda dahulu',
  },
  'يجب أن تكون كلمة المرور ٦ أحرف على الأقل': {
    en: 'Password must be at least 6 characters', de: 'Das Passwort muss mindestens 6 Zeichen lang sein',
    tr: 'Şifre en az 6 karakter olmalıdır', fr: 'Le mot de passe doit contenir au moins 6 caractères',
    es: 'La contraseña debe tener al menos 6 caracteres', id: 'Kata sandi minimal harus 6 karakter',
    ur: 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے', hi: 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए',
    bn: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', fa: 'رمز عبور باید حداقل ۶ کاراکتر باشد', ms: 'Kata laluan mestilah sekurang-kurangnya 6 aksara',
  },
  'رمز التحقق غير صحيح أو منتهي الصلاحية': {
    en: 'Verification code is invalid or expired', de: 'Bestätigungscode ungültig oder abgelaufen',
    tr: 'Doğrulama kodu geçersiz veya süresi dolmuş', fr: 'Code de vérification invalide ou expiré',
    es: 'Código de verificación inválido o caducado', id: 'Kode verifikasi salah atau kedaluwarsa',
    ur: 'تصدیقی کوڈ غلط یا میعاد ختم ہو چکی ہے', hi: 'सत्यापन कोड अमान्य या समाप्त हो गया है',
    bn: 'ভেরিফিকেশন কোড ভুল অথবা মেয়াদোত্তীর্ণ', fa: 'کد تأیید نادرست یا منقضی شده است', ms: 'Kod pengesahan tidak sah atau tamat tempoh',
  },
  'بيانات الدخول أو كلمة المرور غير صحيحة': {
    en: 'Invalid email or password', de: 'Ungültige Anmeldedaten oder falsches Passwort',
    tr: 'E-posta veya şifre hatalı', fr: 'Identifiants ou mot de passe incorrects',
    es: 'Correo o contraseña incorrectos', id: 'Email atau kata sandi salah',
    ur: 'ای میل یا پاس ورڈ غلط ہے', hi: 'ईमेल या पासवर्ड गलत है',
    bn: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়', fa: 'اطلاعات ورود یا رمز عبور اشتباه است', ms: 'E-mel atau kata laluan tidak sah',
  },
  'يرجى إدخال رمز التحقق المكوّن من ٦ أرقام المرسل إلى بريدك الإلكتروني': {
    en: 'Please enter the 6-digit code sent to your email', de: 'Bitte geben Sie den 6-stelligen Code aus Ihrer E-Mail ein',
    tr: 'E-postanıza gönderilen 6 haneli kodu girin', fr: 'Saisissez le code à 6 chiffres envoyé par e-mail',
    es: 'Introduce el código de 6 dígitos enviado a tu correo', id: 'Masukkan kode 6 digit yang dikirim ke email Anda',
    ur: 'براہ کرم ای میل پر بھیجا گیا 6 ہندسوں کا کوڈ درج کریں', hi: 'कृपया अपने ईमेल पर भेजा गया 6-अंकीय कोड दर्ज करें',
    bn: 'আপনার ইমেইলে পাঠানো ৬-অঙ্কের কোডটি লিখুন', fa: 'لطفاً کد ۶ رقمی ارسال‌شده به ایمیل خود را وارد کنید',
    ms: 'Sila masukkan kod 6 digit yang dihantar ke e-mel anda',
  },
  'يرجى طلب رمز التحقق على بريدك الإلكتروني وإدخال الرمز المكوّن من ٦ أرقام': {
    en: 'Please request a verification code and enter the 6 digits', de: 'Bitte fordern Sie einen Bestätigungscode an und geben Sie die 6 Ziffern ein',
    tr: 'Lütfen doğrulama kodu isteyin ve 6 haneli kodu girin', fr: 'Veuillez demander un code et saisir les 6 chiffres',
    es: 'Solicita un código de verificación e introduce los 6 dígitos', id: 'Silakan minta kode verifikasi dan masukkan 6 digitnya',
    ur: 'براہ کرم تصدیقی کوڈ منگوائیں اور 6 ہندسے درج کریں', hi: 'कृपया सत्यापन कोड मंगवाएं और 6 अंक दर्ज करें',
    bn: 'অনুগ্রহ করে ভেরিফিকেশন কোড চান এবং ৬টি সংখ্যা লিখুন', fa: 'لطفاً کد تأیید را درخواست کرده و ۶ رقم را وارد کنید',
    ms: 'Sila minta kod pengesahan dan masukkan 6 digit tersebut',
  },

  // === Edit Profile Screen ===
  'تعديل': {
    en: 'Edit Profile', de: 'Profil bearbeiten', tr: 'Profili Düzenle', fr: 'Modifier le profil', es: 'Editar perfil',
    id: 'Edit Profil', ur: 'پروفائل میں ترمیم', hi: 'प्रोफ़ाइल संपादित करें', bn: 'প্রোফাইল সম্পাদনা',
    fa: 'ویرایش پروفایل', ms: 'Sunting Profil',
  },
  'صورة الملف الشخصي': {
    en: 'Profile Photo', de: 'Profilbild', tr: 'Profil Fotoğrafı', fr: 'Photo de profil', es: 'Foto de perfil',
    id: 'Foto Profil', ur: 'پروفائل فوٹو', hi: 'प्रोफ़ाइल फ़ोटो', bn: 'প্রোফাইল ছবি', fa: 'عکس پروفایل', ms: 'Foto Profil',
  },
  'ألبومي': {
    en: 'My Album', de: 'Mein Album', tr: 'Albümüm', fr: 'Mon album', es: 'Mi álbum',
    id: 'Album Saya', ur: 'میرا البم', hi: 'मेरा एल्बम', bn: 'আমার অ্যালবাম', fa: 'آلبوم من', ms: 'Album Saya',
  },
  'إضافة إلى ألبومي': {
    en: 'Add to Album', de: 'Zum Album hinzufügen', tr: 'Albüme Ekle', fr: 'Ajouter à l’album', es: 'Añadir al álbum',
    id: 'Tambah ke Album', ur: 'البم میں شامل کریں', hi: 'एल्बम में जोड़ें', bn: 'অ্যালবামে যোগ করুন', fa: 'افزودن به آلبوم', ms: 'Tambah ke Album',
  },
  'حذف الصورة': {
    en: 'Delete photo', de: 'Foto löschen', tr: 'Fotoğrafı sil', fr: 'Supprimer la photo', es: 'Eliminar foto',
    id: 'Hapus foto', ur: 'تصویر حذف کریں', hi: 'फ़ोटो हटाएं', bn: 'ছবি মুছুন', fa: 'حذف عکس', ms: 'Padam foto',
  },
  'تعديل السيرة الذاتية': {
    en: 'Edit Bio', de: 'Bio bearbeiten', tr: 'Biyografiyi Düzenle', fr: 'Modifier la bio', es: 'Editar biografía',
    id: 'Edit Bio', ur: 'تعارف میں ترمیم', hi: 'बायो संपादित करें', bn: 'বায়ো সম্পাদনা', fa: 'ویرایش بیوگرافی', ms: 'Sunting Bio',
  },
  'معلومات': {
    en: 'Information', de: 'Informationen', tr: 'Bilgiler', fr: 'Informations', es: 'Información',
    id: 'Informasi', ur: 'معلومات', hi: 'जानकारी', bn: 'তথ্য', fa: 'اطلاعات', ms: 'Maklumat',
  },
  'الاسم': {
    en: 'Name', de: 'Name', tr: 'İsim', fr: 'Nom', es: 'Nombre',
    id: 'Nama', ur: 'نام', hi: 'नाम', bn: 'নাম', fa: 'نام', ms: 'Nama',
  },
  'تاريخ الميلاد': {
    en: 'Birth Date', de: 'Geburtsdatum', tr: 'Doğum Tarihi', fr: 'Date de naissance', es: 'Fecha de nacimiento',
    id: 'Tanggal Lahir', ur: 'تاریخ پیدائش', hi: 'जन्म तिथि', bn: 'জন্ম তারিখ', fa: 'تاریخ تولد', ms: 'Tarikh Lahir',
  },
  'الجنس': {
    en: 'Gender', de: 'Geschlecht', tr: 'Cinsiyet', fr: 'Genre', es: 'Género',
    id: 'Jenis Kelamin', ur: 'جنس', hi: 'लिंग', bn: 'লিঙ্গ', fa: 'جنسیت', ms: 'Jantina',
  },
  'بلد الإقامة': {
    en: 'Country / Region', de: 'Land / Region', tr: 'Ülke / Bölge', fr: 'Pays / Région', es: 'País / Región',
    id: 'Negara / Wilayah', ur: 'ملک / علاقہ', hi: 'देश / क्षेत्र', bn: 'দেশ / অঞ্চল', fa: 'کشور / منطقه', ms: 'Negara / Wilayah',
  },
  'اختر الجنس': {
    en: 'Select Gender', de: 'Geschlecht wählen', tr: 'Cinsiyet Seç', fr: 'Choisir le genre', es: 'Seleccionar género',
    id: 'Pilih Jenis Kelamin', ur: 'جنس منتخب کریں', hi: 'लिंग चुनें', bn: 'লিঙ্গ নির্বাচন করুন', fa: 'انتخاب جنسیت', ms: 'Pilih Jantina',
  },
  'اختر بلد الإقامة': {
    en: 'Select Country', de: 'Land auswählen', tr: 'Ülke Seç', fr: 'Choisir un pays', es: 'Seleccionar país',
    id: 'Pilih Negara', ur: 'ملک منتخب کریں', hi: 'देश चुनें', bn: 'দেশ নির্বাচন করুন', fa: 'انتخاب کشور', ms: 'Pilih Negara',
  },
  'ذكر': {
    en: 'Male', de: 'Männlich', tr: 'Erkek', fr: 'Homme', es: 'Masculino',
    id: 'Laki-laki', ur: 'مرد', hi: 'पुरुष', bn: 'পুরুষ', fa: 'مرد', ms: 'Lelaki',
  },
  'أنثى': {
    en: 'Female', de: 'Weiblich', tr: 'Kadın', fr: 'Femme', es: 'Femenino',
    id: 'Perempuan', ur: 'عورت', hi: 'महिला', bn: 'মহিলা', fa: 'زن', ms: 'Perempuan',
  },
  'حفظ': {
    en: 'Save', de: 'Speichern', tr: 'Kaydet', fr: 'Enregistrer', es: 'Guardar',
    id: 'Simpan', ur: 'محفوظ کریں', hi: 'सहेजें', bn: 'সংরক্ষণ করুন', fa: 'ذخیره', ms: 'Simpan',
  },
  'رجوع': {
    en: 'Back', de: 'Zurück', tr: 'Geri', fr: 'Retour', es: 'Volver',
    id: 'Kembali', ur: 'واپس', hi: 'वापस', bn: 'ফিরে যান', fa: 'بازگشت', ms: 'Kembali',
  },
  'إغلاق': {
    en: 'Close', de: 'Schließen', tr: 'Kapat', fr: 'Fermer', es: 'Cerrar',
    id: 'Tutup', ur: 'بند کریں', hi: 'बंद करें', bn: 'বন্ধ করুন', fa: 'بستن', ms: 'Tutup',
  },
  'معاينة الصورة': {
    en: 'Photo Preview', de: 'Bildvorschau', tr: 'Fotoğraf Önizleme', fr: 'Aperçu photo', es: 'Vista previa',
    id: 'Pratinjau Foto', ur: 'تصویر کا پیش نظارہ', hi: 'फ़ोटो पूर्वावलोकन', bn: 'ছবির প্রিভিউ', fa: 'پیش‌نمایش عکس', ms: 'Pratonton Foto',
  },
  'يرجى إدخال الاسم': {
    en: 'Please enter a name', de: 'Bitte geben Sie einen Namen ein', tr: 'Lütfen bir isim girin',
    fr: 'Veuillez saisir un nom', es: 'Introduce un nombre', id: 'Masukkan nama Anda',
    ur: 'براہ کرم نام درج کریں', hi: 'कृपया नाम दर्ज करें', bn: 'অনুগ্রহ করে নাম লিখুন',
    fa: 'لطفاً نام را وارد کنید', ms: 'Sila masukkan nama',
  },
  'يرجى اختيار تاريخ ميلادك': {
    en: 'Please select your birth date', de: 'Bitte wählen Sie Ihr Geburtsdatum', tr: 'Lütfen doğum tarihinizi seçin',
    fr: 'Veuillez choisir votre date de naissance', es: 'Selecciona tu fecha de nacimiento', id: 'Pilih tanggal lahir Anda',
    ur: 'براہ کرم اپنی تاریخ پیدائش منتخب کریں', hi: 'कृपया अपनी जन्म तिथि चुनें', bn: 'আপনার জন্ম তারিখ নির্বাচন করুন',
    fa: 'لطفاً تاریخ تولد خود را انتخاب کنید', ms: 'Sila pilih tarikh lahir anda',
  },
  'تاريخ ميلاد غير صالح': {
    en: 'Invalid birth date', de: 'Ungültiges Geburtsdatum', tr: 'Geçersiz doğum tarihi',
    fr: 'Date de naissance invalide', es: 'Fecha de nacimiento no válida', id: 'Tanggal lahir tidak valid',
    ur: 'تاریخ پیدائش درست نہیں ہے', hi: 'अमान्य जन्म तिथि', bn: 'অকার্যকর জন্ম তারিখ',
    fa: 'تاریخ تولد نامعتبر است', ms: 'Tarikh lahir tidak sah',
  },

  // === Home Screen ===
  'تم التحديث ✓': {
    en: 'Updated ✓', de: 'Aktualisiert ✓', tr: 'Güncellendi ✓', fr: 'Mis à jour ✓', es: 'Actualizado ✓',
    id: 'Diperbarui ✓', ur: 'اپ ڈیٹ ہوگیا ✓', hi: 'अपडेट हुआ ✓', bn: 'আপডেট হয়েছে ✓', fa: 'به‌روزرسانی شد ✓', ms: 'Dikemas kini ✓',
  },
  'جاري التحديث...': {
    en: 'Refreshing...', de: 'Wird aktualisiert...', tr: 'Yenileniyor...', fr: 'Actualisation...', es: 'Actualizando...',
    id: 'Memperbarui...', ur: 'ریفریش ہو رہا ہے...', hi: 'रीफ़्रेश हो रहा है...', bn: 'রিফ্রেশ হচ্ছে...', fa: 'در حال به‌روزرسانی...', ms: 'Menyegar semula...',
  },
  'اترك للتحديث': {
    en: 'Release to refresh', de: 'Zum Aktualisieren loslassen', tr: 'Yenilemek için bırakın', fr: 'Relâcher pour actualiser', es: 'Suelta para actualizar',
    id: 'Lepas untuk segarkan', ur: 'ریفریش کرنے کے لیے چھوڑ دیں', hi: 'रीफ़्रेश करने के लिए छोड़ें', bn: 'রিফ্রেশ করতে ছেড়ে দিন', fa: 'رها کنید تا به‌روز شود', ms: 'Lepas untuk segar semula',
  },
  'اسحب للتحديث': {
    en: 'Pull to refresh', de: 'Zum Aktualisieren ziehen', tr: 'Yenilemek için çekin', fr: 'Tirer pour actualiser', es: 'Desliza para actualizar',
    id: 'Tarik untuk segarkan', ur: 'ریفریش کرنے کے لیے کھینچیں', hi: 'रीफ़्रेश करने के लिए खींचें', bn: 'রিফ্রেশ করতে টানুন', fa: 'برای به‌روزرسانی بکشید', ms: 'Tarik untuk segar semula',
  },
  'أسف': {
    en: 'Followed', de: 'Gefolgt', tr: 'Takip', fr: 'Suivis', es: 'Seguidos',
    id: 'Diikuti', ur: 'فالوڈ', hi: 'फ़ॉलो किए गए', bn: 'অনুসরণকৃত', fa: 'دنبال‌شده', ms: 'Diikuti',
  },
  'القائمة': {
    en: 'Ranking', de: 'Rangliste', tr: 'Sıralama', fr: 'Classement', es: 'Ranking',
    id: 'Peringkat', ur: 'رینکنگ', hi: 'रैंकिंग', bn: 'র‍্যাংকিং', fa: 'رتبه‌بندی', ms: 'Kedudukan',
  },
  'الجاذبية': {
    en: 'Charm', de: 'Charme', tr: 'Cazibe', fr: 'Charme', es: 'Encanto',
    id: 'Pesona', ur: 'دلکشی', hi: 'आकर्षण', bn: 'আকর্ষণ', fa: 'جذابیت', ms: 'Pesona',
  },
  'رم': {
    en: 'Rooms', de: 'Räume', tr: 'Odalar', fr: 'Salons', es: 'Salas',
    id: 'Ruang', ur: 'رومز', hi: 'रूम्स', bn: 'রুম', fa: 'اتاق‌ها', ms: 'Bilik',
  },
  'العائلة': {
    en: 'Family', de: 'Familie', tr: 'Aile', fr: 'Famille', es: 'Familia',
    id: 'Keluarga', ur: 'فیملی', hi: 'परिवार', bn: 'পরিবার', fa: 'خانواده', ms: 'Keluarga',
  },
  'قن': {
    en: 'Live', de: 'Live', tr: 'Canlı', fr: 'Direct', es: 'En vivo',
    id: 'Live', ur: 'لائیو', hi: 'लाइव', bn: 'লাইভ', fa: 'زنده', ms: 'Langsung',
  },
  'شائع': {
    en: 'Popular', de: 'Beliebt', tr: 'Popüler', fr: 'Populaire', es: 'Popular',
    id: 'Populer', ur: 'مقبول', hi: 'लोकप्रिय', bn: 'জনপ্রিয়', fa: 'محبوب', ms: 'Popular',
  },
  'ألعاب': {
    en: 'Games', de: 'Spiele', tr: 'Oyunlar', fr: 'Jeux', es: 'Juegos',
    id: 'Game', ur: 'گیمز', hi: 'गेम्स', bn: 'গেমস', fa: 'بازی‌ها', ms: 'Permainan',
  },
  'فيديو/موسيقى': {
    en: 'Music/Party', de: 'Musik/Party', tr: 'Müzik/Parti', fr: 'Musique/Fête', es: 'Música/Fiesta',
    id: 'Musik/Pesta', ur: 'موسیقی/پارٹی', hi: 'संगीत/पार्टी', bn: 'মিউজিক/পার্টি', fa: 'موزیک/مهمانی', ms: 'Muzik/Parti',
  },
  'حفلة': {
    en: 'Party', de: 'Party', tr: 'Parti', fr: 'Fête', es: 'Fiesta',
    id: 'Pesta', ur: 'پارٹی', hi: 'पार्टी', bn: 'পার্টি', fa: 'مهمانی', ms: 'Parti',
  },
  'صوتية': {
    en: 'Voice', de: 'Sprache', tr: 'Sesli', fr: 'Vocal', es: 'Voz',
    id: 'Suara', ur: 'وائس', hi: 'वॉयस', bn: 'ভয়েস', fa: 'صوتی', ms: 'Suara',
  },
  'غرفة صوتية': {
    en: 'Voice Room', de: 'Sprachraum', tr: 'Sesli Oda', fr: 'Salon vocal', es: 'Sala de voz',
    id: 'Ruang Suara', ur: 'وائس روم', hi: 'वॉयस रूम', bn: 'ভয়েস রুম', fa: 'اتاق صوتی', ms: 'Bilik Suara',
  },
  'غرفة دردشة صوتية حية': {
    en: 'Live voice chat room', de: 'Live-Sprachchat-Raum', tr: 'Canlı sesli sohbet odası',
    fr: 'Salon de discussion vocale en direct', es: 'Sala de chat de voz en vivo', id: 'Ruang obrolan suara langsung',
    ur: 'لائیو وائس چیٹ روم', hi: 'लाइव वॉयस चैट रूम', bn: 'লাইভ ভয়েস চ্যাট রুম',
    fa: 'اتاق گفتگوی صوتی زنده', ms: 'Bilik sembang suara langsung',
  },
  'لا توجد غرف نشطة حالياً': {
    en: 'No active rooms right now', de: 'Derzeit keine aktiven Räume', tr: 'Şu anda aktif oda yok',
    fr: 'Aucun salon actif pour le moment', es: 'No hay salas activas ahora', id: 'Belum ada ruang aktif saat ini',
    ur: 'اس وقت کوئی فعال روم نہیں ہے', hi: 'अभी कोई सक्रिय रूम नहीं है', bn: 'এই মুহূর্তে কোনো সক্রিয় রুম নেই',
    fa: 'در حال حاضر اتاق فعالی وجود ندارد', ms: 'Tiada bilik aktif buat masa ini',
  },
  'لا توجد غرف نشطة في هذا القسم حالياً': {
    en: 'No active rooms in this category', de: 'Keine aktiven Räume in dieser Kategorie', tr: 'Bu kategoride aktif oda yok',
    fr: 'Aucun salon actif dans cette catégorie', es: 'No hay salas activas en esta categoría', id: 'Belum ada ruang aktif di kategori ini',
    ur: 'اس زمرے میں کوئی فعال روم نہیں ہے', hi: 'इस श्रेणी में कोई सक्रिय रूम नहीं है', bn: 'এই বিভাগে কোনো সক্রিয় রুম নেই',
    fa: 'اتاق فعالی در این بخش وجود ندارد', ms: 'Tiada bilik aktif dalam kategori ini',
  },
  'تظهر الغرف هنا تلقائياً فور دخول الأعضاء إليها، وتتصدر الغرف الأكثر تواجداً في الأعلى.': {
    en: 'Rooms appear here automatically as members join, ranked by active listeners.',
    de: 'Räume erscheinen automatisch, sobald Mitglieder beitreten, sortiert nach Aktivität.',
    tr: 'Üyeler katıldıkça odalar otomatik olarak burada görünür ve yoğunluğa göre sıralanır.',
    fr: 'Les salons apparaissent automatiquement dès que des membres rejoignent.',
    es: 'Las salas aparecen aquí automáticamente cuando entran usuarios.',
    id: 'Ruang muncul otomatis saat anggota bergabung, diurutkan dari yang paling ramai.',
    ur: 'ممبران کے شامل ہوتے ہی رومز خود بخود یہاں نظر آتے ہیں۔',
    hi: 'सदस्यों के जुड़ते ही रूम यहाँ अपने आप दिखते हैं।',
    bn: 'সদস্যরা যোগ দিলেই রুমগুলো এখানে স্বয়ংক্রিয়ভাবে দেখা যায়।',
    fa: 'اتاق‌ها به محض ورود اعضا به‌صورت خودکار اینجا نمایش داده می‌شوند.',
    ms: 'Bilik muncul secara automatik apabila ahli menyertai.',
  },
  'تظهر الغرف هنا عند وجود أعضاء بداخلها.': {
    en: 'Rooms appear here when members are inside.', de: 'Räume erscheinen hier, wenn Mitglieder darin sind.',
    tr: 'İçeride üye olduğunda odalar burada görünür.', fr: 'Les salons apparaissent ici lorsqu’il y a des membres.',
    es: 'Las salas aparecen aquí cuando hay miembros dentro.', id: 'Ruang muncul di sini saat ada anggota di dalamnya.',
    ur: 'اندر ممبران موجود ہونے پر رومز یہاں نظر آتے ہیں۔', hi: 'अंदर सदस्य होने पर रूम यहाँ दिखते हैं।',
    bn: 'ভেতরে সদস্য থাকলে রুমগুলো এখানে দেখা যায়।', fa: 'هنگام حضور اعضا، اتاق‌ها اینجا نمایش داده می‌شوند.',
    ms: 'Bilik muncul di sini apabila ada ahli di dalamnya.',
  },
  'اختر الدولة أو المنطقة 🌍': {
    en: 'Select Country / Region 🌍', de: 'Land / Region wählen 🌍', tr: 'Ülke veya Bölge Seç 🌍',
    fr: 'Choisir le pays ou la région 🌍', es: 'Elige país o región 🌍', id: 'Pilih Negara atau Wilayah 🌍',
    ur: 'ملک یا علاقہ منتخب کریں 🌍', hi: 'देश या क्षेत्र चुनें 🌍', bn: 'দেশ বা অঞ্চল নির্বাচন করুন 🌍',
    fa: 'انتخاب کشور یا منطقه 🌍', ms: 'Pilih Negara atau Wilayah 🌍',
  },
  'المهام اليومية': {
    en: 'Daily Tasks', de: 'Tägliche Aufgaben', tr: 'Günlük Görevler', fr: 'Tâches quotidiennes', es: 'Tareas diarias',
    id: 'Tugas Harian', ur: 'روزانہ کے کام', hi: 'दैनिक कार्य', bn: 'দৈনিক কাজ', fa: 'ماموریت‌های روزانه', ms: 'Tugasan Harian',
  },
  'مركز الإشعارات': {
    en: 'Notifications', de: 'Benachrichtigungen', tr: 'Bildirimler', fr: 'Notifications', es: 'Notificaciones',
    id: 'Notifikasi', ur: 'اطلاعات', hi: 'सूचनाएं', bn: 'বিজ্ঞপ্তি', fa: 'اعلان‌ها', ms: 'Pemberitahuan',
  },
  'خدمة العملاء والدعم': {
    en: 'Customer Support', de: 'Kundensupport', tr: 'Müşteri Desteği', fr: 'Service client', es: 'Soporte al cliente',
    id: 'Layanan Pelanggan', ur: 'کسٹمر سپورٹ', hi: 'ग्राहक सहायता', bn: 'গ্রাহক সহায়তা', fa: 'پشتیبانی مشتریان', ms: 'Khidmat Pelanggan',
  },
  'البحث عن روم أو مستخدم': {
    en: 'Search room or user', de: 'Raum oder Nutzer suchen', tr: 'Oda veya kullanıcı ara',
    fr: 'Rechercher un salon ou utilisateur', es: 'Buscar sala o usuario', id: 'Cari ruang atau pengguna',
    ur: 'روم یا صارف تلاش کریں', hi: 'रूम या उपयोगकर्ता खोजें', bn: 'রুম বা ব্যবহারকারী খুঁজুন',
    fa: 'جستجوی اتاق یا کاربر', ms: 'Cari bilik atau pengguna',
  },
  'إضافة للمفضلة': {
    en: 'Add to Favorites', de: 'Zu Favoriten hinzufügen', tr: 'Favorilere Ekle', fr: 'Ajouter aux favoris', es: 'Añadir a favoritos',
    id: 'Tambah ke Favorit', ur: 'پسندیدہ میں شامل کریں', hi: 'पसंदीदा में जोड़ें', bn: 'পছন্দে যোগ করুন', fa: 'افزودن به علاقه‌مندی', ms: 'Tambah ke Kegemaran',
  },
  'إلغاء من المفضلة': {
    en: 'Remove from Favorites', de: 'Aus Favoriten entfernen', tr: 'Favorilerden Çıkar', fr: 'Retirer des favoris', es: 'Quitar de favoritos',
    id: 'Hapus dari Favorit', ur: 'پسندیدہ سے ہٹائیں', hi: 'पसंदीदा से हटाएं', bn: 'পছন্দ থেকে সরান', fa: 'حذف از علاقه‌مندی', ms: 'Buang dari Kegemaran',
  },
  'غرفتي الصوتية': {
    en: 'My Voice Room', de: 'Mein Sprachraum', tr: 'Sesli Odam', fr: 'Mon salon vocal', es: 'Mi sala de voz',
    id: 'Ruang Suara Saya', ur: 'میرا وائس روم', hi: 'मेरा वॉयस रूम', bn: 'আমার ভয়েস রুম', fa: 'اتاق صوتی من', ms: 'Bilik Suara Saya',
  },
  'مركز الدعم والمساعدة 🎧': {
    en: 'Support & Help Center 🎧', de: 'Hilfe- & Support-Center 🎧', tr: 'Destek ve Yardım Merkezi 🎧',
    fr: 'Centre d’aide et de support 🎧', es: 'Centro de ayuda y soporte 🎧', id: 'Pusat Bantuan & Dukungan 🎧',
    ur: 'سپورٹ اور مدد کا مرکز 🎧', hi: 'सहायता और समर्थन केंद्र 🎧', bn: 'সাপোর্ট ও সহায়তা কেন্দ্র 🎧',
    fa: 'مرکز پشتیبانی و راهنما 🎧', ms: 'Pusat Sokongan & Bantuan 🎧',
  },
  'محادثة الدعم المباشر': {
    en: 'Live Support Chat', de: 'Live-Support-Chat', tr: 'Canlı Destek Sohbeti', fr: 'Chat d’assistance', es: 'Chat de soporte en vivo',
    id: 'Obrolan Dukungan Langsung', ur: 'لائیو سپورٹ چیٹ', hi: 'लाइव सपोर्ट चैट', bn: 'লাইভ সাপোর্ট চ্যাট', fa: 'گفتگوی پشتیبانی آنلاین', ms: 'Sembang Sokongan Langsung',
  },
  'آخر 10 رومات زرتها': {
    en: 'Last 10 Visited Rooms', de: 'Letzte 10 besuchte Räume', tr: 'Son Ziyaret Edilen 10 Oda',
    fr: '10 derniers salons visités', es: 'Últimas 10 salas visitadas', id: '10 Ruang Terakhir Dikunjungi',
    ur: 'آخری 10 دیکھے گئے رومز', hi: 'पिछले 10 विज़िट किए गए रूम', bn: 'সর্বশেষ দেখা ১০টি রুম',
    fa: '۱۰ اتاق بازدیدشده اخیر', ms: '10 Bilik Terakhir Dilawati',
  },
  'مسح السجل': {
    en: 'Clear History', de: 'Verlauf löschen', tr: 'Geçmişi Temizle', fr: 'Effacer l’historique', es: 'Borrar historial',
    id: 'Hapus Riwayat', ur: 'تاریخچہ صاف کریں', hi: 'इतिहास साफ़ करें', bn: 'ইতিহাস মুছুন', fa: 'پاک کردن تاریخچه', ms: 'Padam Sejarah',
  },
  'المهام اليومية وتسجيل الدخول': {
    en: 'Daily Tasks & Check-In', de: 'Tägliche Aufgaben & Check-in', tr: 'Günlük Görevler ve Giriş',
    fr: 'Tâches quotidiennes et connexion', es: 'Tareas diarias y registro', id: 'Tugas Harian & Check-in',
    ur: 'روزانہ کے کام اور چیک ان', hi: 'दैनिक कार्य और चेक-इन', bn: 'দৈনিক কাজ ও চেক-ইন',
    fa: 'ماموریت‌های روزانه و ورود', ms: 'Tugasan Harian & Daftar Masuk',
  },
  'لا تتابع أي مستخدم بعد': {
    en: 'Not following anyone yet', de: 'Sie folgen noch niemandem', tr: 'Henüz kimseyi takip etmiyorsunuz',
    fr: 'Vous ne suivez encore personne', es: 'Aún no sigues a nadie', id: 'Belum mengikuti siapa pun',
    ur: 'ابھی کسی کو فالو نہیں کیا', hi: 'अभी किसी को फ़ॉलो नहीं किया है', bn: 'এখনো কাউকে অনুসরণ করেননি',
    fa: 'هنوز کسی را دنبال نمی‌کنید', ms: 'Belum mengikuti sesiapa lagi',
  },
  'لا يوجد متابعون لك بعد': {
    en: 'No followers yet', de: 'Noch keine Follower', tr: 'Henüz takipçiniz yok',
    fr: 'Aucun abonné pour le moment', es: 'Aún no tienes seguidores', id: 'Belum ada pengikut',
    ur: 'ابھی کوئی فالوور نہیں ہے', hi: 'अभी कोई फ़ॉलोअर नहीं है', bn: 'এখনো কোনো ফলোয়ার নেই',
    fa: 'هنوز دنبال‌کننده‌ای ندارید', ms: 'Belum ada pengikut lagi',
  },
  'محادثة': {
    en: 'Chat', de: 'Chat', tr: 'Sohbet', fr: 'Discuter', es: 'Chat',
    id: 'Obrolan', ur: 'چیٹ', hi: 'चैट', bn: 'চ্যাট', fa: 'گفتگو', ms: 'Sembang',
  },
  'إلغاء': {
    en: 'Cancel', de: 'Abbrechen', tr: 'İptal', fr: 'Annuler', es: 'Cancelar',
    id: 'Batal', ur: 'منسوخ کریں', hi: 'रद्द करें', bn: 'বাতিল', fa: 'لغو', ms: 'Batal',
  },
  'رد المتابعة': {
    en: 'Follow Back', de: 'Zurück folgen', tr: 'Geri Takip Et', fr: 'Suivre en retour', es: 'Seguir también',
    id: 'Ikuti Balik', ur: 'واپس فالو کریں', hi: 'वापस फ़ॉलो करें', bn: 'পাল্টা অনুসরণ করুন', fa: 'دنبال کردن متقابل', ms: 'Ikut Semula',
  },

  // === Room HUD, Voice & Room Creation ===
  'إنشاء غرفة صوتية': {
    en: 'Create Voice Room', de: 'Sprachraum erstellen', tr: 'Sesli Oda Oluştur',
    fr: 'Créer un salon vocal', es: 'Crear sala de voz', id: 'Buat Ruang Suara',
    ur: 'وائس روم بنائیں', hi: 'वॉयस रूम बनाएं', bn: 'ভয়েস রুম তৈরি করুন', fa: 'ساخت اتاق صوتی', ms: 'Cipta Bilik Suara',
  },
  'لديك غرفة صوتية بالفعل': {
    en: 'You already have a voice room', de: 'Sie haben bereits einen Sprachraum', tr: 'Zaten bir sesli odanız var',
    fr: 'Vous avez déjà un salon vocal', es: 'Ya tienes una sala de voz', id: 'Anda sudah memiliki ruang suara',
    ur: 'آپ کا پہلے سے ایک وائس روم ہے', hi: 'आपका पहले से ही एक वॉयस रूम है', bn: 'আপনার ইতিমধ্যে একটি ভয়েস রুম আছে',
    fa: 'شما از قبل یک اتاق صوتی دارید', ms: 'Anda sudah mempunyai bilik suara',
  },
  'صورة الغرفة': {
    en: 'Room Photo', de: 'Raumbild', tr: 'Oda Fotoğrafı', fr: 'Photo du salon', es: 'Foto de la sala',
    id: 'Foto Ruang', ur: 'روم کی تصویر', hi: 'रूम फ़ोटो', bn: 'রুমের ছবি', fa: 'عکس اتاق', ms: 'Foto Bilik',
  },
  'اسم الغرفة': {
    en: 'Room Name', de: 'Raumname', tr: 'Oda Adı', fr: 'Nom du salon', es: 'Nombre de la sala',
    id: 'Nama Ruang', ur: 'روم کا نام', hi: 'रूम का नाम', bn: 'রুমের নাম', fa: 'نام اتاق', ms: 'Nama Bilik',
  },
  'تغيير الصورة': {
    en: 'Change Photo', de: 'Bild ändern', tr: 'Fotoğrafı Değiştir', fr: 'Changer la photo', es: 'Cambiar foto',
    id: 'Ubah Foto', ur: 'تصویر تبدیل کریں', hi: 'फ़ोटो बदलें', bn: 'ছবি পরিবর্তন', fa: 'تغییر عکس', ms: 'Tukar Foto',
  },
  'إزالة الصورة': {
    en: 'Remove Photo', de: 'Bild entfernen', tr: 'Fotoğrafı Kaldır', fr: 'Supprimer la photo', es: 'Quitar foto',
    id: 'Hapus Foto', ur: 'تصویر ہٹائیں', hi: 'फ़ोटो हटाएं', bn: 'ছবি সরান', fa: 'حذف عکس', ms: 'Buang Foto',
  },
  'اكتب شيئاً...': {
    en: 'Type something...', de: 'Etwas schreiben...', tr: 'Bir şey yaz...', fr: 'Écrire quelque chose...', es: 'Escribe algo...',
    id: 'Ketik sesuatu...', ur: 'کچھ لکھیں...', hi: 'कुछ लिखें...', bn: 'কিছু লিখুন...', fa: 'چیزی بنویسید...', ms: 'Taip sesuatu...',
  },
  'قل مرحبا': {
    en: 'Say hello', de: 'Sag Hallo', tr: 'Merhaba de', fr: 'Dire bonjour', es: 'Di hola',
    id: 'Ucapkan halo', ur: 'ہیلو کہیں', hi: 'नमस्ते कहें', bn: 'হ্যালো বলুন', fa: 'سلام کن', ms: 'Ucap hai',
  },
  'مكتوم من الإدارة 🔇': {
    en: 'Muted by Admin 🔇', de: 'Vom Admin stummgeschaltet 🔇', tr: 'Yönetici tarafından susturuldu 🔇',
    fr: 'Rendu muet par l’admin 🔇', es: 'Silenciado por admin 🔇', id: 'Dibisukan Admin 🔇',
    ur: 'ایڈمن کی طرف سے میوٹ 🔇', hi: 'एडमिन द्वारा म्यूट 🔇', bn: 'অ্যাডমিন দ্বারা মিউট 🔇',
    fa: 'توسط مدیریت بی‌صدا شده 🔇', ms: 'Disenyapkan oleh Admin 🔇',
  },
  'المايكروفون 🎙️': {
    en: 'Microphone 🎙️', de: 'Mikrofon 🎙️', tr: 'Mikrofon 🎙️', fr: 'Microphone 🎙️', es: 'Micrófono 🎙️',
    id: 'Mikrofon 🎙️', ur: 'مائیکروفون 🎙️', hi: 'माइक्रोफ़ोन 🎙️', bn: 'মাইক্রোফোন 🎙️', fa: 'میکروفون 🎙️', ms: 'Mikrofon 🎙️',
  },
  'تشغيل صوت الغرفة': {
    en: 'Unmute Room Audio', de: 'Raumton aktivieren', tr: 'Oda Sesini Aç', fr: 'Activer le son du salon', es: 'Activar sonido',
    id: 'Aktifkan Audio Ruang', ur: 'روم آڈیو آن کریں', hi: 'रूम ऑडियो चालू करें', bn: 'রুমের সাউন্ড চালু করুন', fa: 'وصل صدای اتاق', ms: 'Nyahsenyap Audio Bilik',
  },
  'كتم صوت الغرفة': {
    en: 'Mute Room Audio', de: 'Raumton stummschalten', tr: 'Oda Sesini Kapat', fr: 'Couper le son du salon', es: 'Silenciar sala',
    id: 'Bisukan Audio Ruang', ur: 'روم آڈیو بند کریں', hi: 'रूम ऑडियो बंद करें', bn: 'রুমের সাউন্ড বন্ধ করুন', fa: 'قطع صدای اتاق', ms: 'Senyapkan Audio Bilik',
  },
  'تفاعلات الإيموجي الملكية': {
    en: 'Emoji Reactions', de: 'Emoji-Reaktionen', tr: 'Emoji Tepkileri', fr: 'Réactions emoji', es: 'Reacciones emoji',
    id: 'Reaksi Emoji', ur: 'ایموجی ری ایکشنز', hi: 'इमोजी प्रतिक्रियाएं', bn: 'ইমোজি রিঅ্যাকশন', fa: 'واکنش‌های ایموجی', ms: 'Reaksi Emoji',
  },
  'طلبات الصعود للمايك ✋': {
    en: 'Mic Requests ✋', de: 'Mikrofon-Anfragen ✋', tr: 'Mikrofon İstekleri ✋', fr: 'Demandes de micro ✋', es: 'Solicitudes de mic ✋',
    id: 'Permintaan Mikrofon ✋', ur: 'مائیک کی درخواستیں ✋', hi: 'माइक अनुरोध ✋', bn: 'মাইক অনুরোধ ✋', fa: 'درخواست‌های میکروفون ✋', ms: 'Permintaan Mikrofon ✋',
  },
  'إلغاء طلب المايك ✋': {
    en: 'Cancel Mic Request ✋', de: 'Mikrofon-Anfrage abbrechen ✋', tr: 'Mikrofon İsteğini İptal Et ✋', fr: 'Annuler demande micro ✋', es: 'Cancelar solicitud ✋',
    id: 'Batalkan Permintaan Mik ✋', ur: 'مائیک کی درخواست منسوخ ✋', hi: 'माइक अनुरोध रद्द ✋', bn: 'মাইক অনুরোধ বাতিল ✋', fa: 'لغو درخواست میکروفون ✋', ms: 'Batal Permintaan Mik ✋',
  },
  'طلب الصعود للمايك ✋': {
    en: 'Request Mic ✋', de: 'Mikrofon anfordern ✋', tr: 'Mikrofon İste ✋', fr: 'Demander le micro ✋', es: 'Pedir micrófono ✋',
    id: 'Minta Mikrofon ✋', ur: 'مائیک کی درخواست کریں ✋', hi: 'माइक मांगें ✋', bn: 'মাইক অনুরোধ করুন ✋', fa: 'درخواست میکروفون ✋', ms: 'Minta Mikrofon ✋',
  },
  'إدارة الغرفة والتفاعل': {
    en: 'Room Tools & Controls', de: 'Raum-Werkzeuge', tr: 'Oda Araçları', fr: 'Outils du salon', es: 'Herramientas de sala',
    id: 'Alat & Kontrol Ruang', ur: 'روم ٹولز', hi: 'रूम टूल्स', bn: 'রুম টুলস', fa: 'ابزارهای اتاق', ms: 'Alatan Bilik',
  },
  'لوحة الألعاب': {
    en: 'Games', de: 'Spiele', tr: 'Oyunlar', fr: 'Jeux', es: 'Juegos',
    id: 'Permainan', ur: 'گیمز', hi: 'गेम्स', bn: 'গেমস', fa: 'بازی‌ها', ms: 'Permainan',
  },
  'الهدايا': {
    en: 'Gifts', de: 'Geschenke', tr: 'Hediyeler', fr: 'Cadeaux', es: 'Regalos',
    id: 'Hadiah', ur: 'تحائف', hi: 'उपहार', bn: 'উপহার', fa: 'هدایا', ms: 'Hadiah',
  },
  'يحفظ': {
    en: 'Minimize', de: 'Minimieren', tr: 'Küçült', fr: 'Réduire', es: 'Minimizar',
    id: 'Perkecil', ur: 'چھوٹا کریں', hi: 'छोटा करें', bn: 'ছোট করুন', fa: 'کوچک‌سازی', ms: 'Minimumkan',
  },
  'مخرج': {
    en: 'Exit', de: 'Verlassen', tr: 'Çıkış', fr: 'Quitter', es: 'Salir',
    id: 'Keluar', ur: 'باہر نکلیں', hi: 'बाहर निकलें', bn: 'বের হন', fa: 'خروج', ms: 'Keluar',
  },
  'إرسال': {
    en: 'Send', de: 'Senden', tr: 'Gönder', fr: 'Envoyer', es: 'Enviar',
    id: 'Kirim', ur: 'بھیجیں', hi: 'भेजें', bn: 'পাঠান', fa: 'ارسال', ms: 'Hantar',
  },
  'المتواجدون في الغرفة 👥': {
    en: 'Online in Room 👥', de: 'Im Raum online 👥', tr: 'Odadakiler 👥', fr: 'Présents dans le salon 👥', es: 'En la sala 👥',
    id: 'Pengguna di Ruang 👥', ur: 'روم میں موجود 👥', hi: 'रूम में मौजूद 👥', bn: 'রুমে উপস্থিত 👥', fa: 'حاضرین در اتاق 👥', ms: 'Dalam Bilik 👥',
  },
  'المتواجدون في الغرفة': {
    en: 'Room Listeners', de: 'Raum-Teilnehmer', tr: 'Odadaki Kullanıcılar', fr: 'Membres du salon', es: 'Usuarios en sala',
    id: 'Anggota di Ruang', ur: 'روم کے شرکاء', hi: 'रूम में मौजूद लोग', bn: 'রুমের সদস্যরা', fa: 'حاضرین اتاق', ms: 'Ahli di Bilik',
  },
  'لا يوجد متواجدون حالياً': {
    en: 'No one is here yet', de: 'Derzeit niemand anwesend', tr: 'Şu anda kimse yok',
    fr: 'Personne ici pour le moment', es: 'No hay nadie aquí ahora', id: 'Belum ada pengguna di sini',
    ur: 'اس وقت کوئی موجود نہیں ہے', hi: 'अभी कोई मौजूद नहीं है', bn: 'এই মুহূর্তে কেউ নেই', fa: 'فعلاً کسی حضور ندارد', ms: 'Tiada sesiapa buat masa ini',
  },
  '🎧 في الغرفة': {
    en: '🎧 In Room', de: '🎧 Im Raum', tr: '🎧 Odada', fr: '🎧 Dans le salon', es: '🎧 En sala',
    id: '🎧 Di Ruang', ur: '🎧 روم میں', hi: '🎧 रूम में', bn: '🎧 রুমে', fa: '🎧 در اتاق', ms: '🎧 Dalam Bilik',
  },
  'دعم': {
    en: 'Support', de: 'Support', tr: 'Destek', fr: 'Soutien', es: 'Apoyo',
    id: 'Dukung', ur: 'سپورٹ', hi: 'सपोर्ट', bn: 'সাপোর্ট', fa: 'حمایت', ms: 'Sokong',
  },
  'المضيف': {
    en: 'Host', de: 'Gastgeber', tr: 'Ev Sahibi', fr: 'Hôte', es: 'Anfitrión',
    id: 'Host', ur: 'میزبان', hi: 'होस्ट', bn: 'হোস্ট', fa: 'میزبان', ms: 'Hos',
  },
  'المتحدث': {
    en: 'Speaker', de: 'Sprecher', tr: 'Konuşmacı', fr: 'Orateur', es: 'Orador',
    id: 'Pembicara', ur: 'مقرر', hi: 'वक्ता', bn: 'বক্তা', fa: 'سخنران', ms: 'Penceramah',
  },
  'عضو': {
    en: 'Member', de: 'Mitglied', tr: 'Üye', fr: 'Membre', es: 'Miembro',
    id: 'Anggota', ur: 'ممبر', hi: 'सदस्य', bn: 'সদস্য', fa: 'عضو', ms: 'Ahli',
  },
  'مستمع': {
    en: 'Listener', de: 'Zuhörer', tr: 'Dinleyici', fr: 'Auditeur', es: 'Oyente',
    id: 'Pendengar', ur: 'سامع', hi: 'श्रोता', bn: 'শ্রোতা', fa: 'شنونده', ms: 'Pendengar',
  },
  'مستخدم': {
    en: 'User', de: 'Benutzer', tr: 'Kullanıcı', fr: 'Utilisateur', es: 'Usuario',
    id: 'Pengguna', ur: 'صارف', hi: 'उपयोगकर्ता', bn: 'ব্যবহারকারী', fa: 'کاربر', ms: 'Pengguna',
  },
  'أنت': {
    en: 'You', de: 'Du', tr: 'Sen', fr: 'Vous', es: 'Tú',
    id: 'Anda', ur: 'آپ', hi: 'आप', bn: 'আপনি', fa: 'شما', ms: 'Anda',
  },
  'الكل': {
    en: 'All', de: 'Alle', tr: 'Tümü', fr: 'Tous', es: 'Todos',
    id: 'Semua', ur: 'سب', hi: 'सभी', bn: 'সবাই', fa: 'همه', ms: 'Semua',
  },
  'مجاناً': {
    en: 'Free', de: 'Gratis', tr: 'Ücretsiz', fr: 'Gratuit', es: 'Gratis',
    id: 'Gratis', ur: 'مفت', hi: 'मुफ़्त', bn: 'বিনামূল্যে', fa: 'رایگان', ms: 'Percuma',
  },
  'إعادة شحن الكوينز': {
    en: 'Recharge Coins', de: 'Münzen aufladen', tr: 'Coin Yükle', fr: 'Recharger des pièces', es: 'Recargar monedas',
    id: 'Isi Ulang Koin', ur: 'سکے ریچارج کریں', hi: 'सिक्के रिचार्ज करें', bn: 'কয়েন রিচার্জ করুন', fa: 'شارژ سکه', ms: 'Tambah Nilai Syiling',
  },
  'شحن فوري': {
    en: 'Instant Top-Up', de: 'Sofort-Aufladung', tr: 'Anında Yükleme', fr: 'Recharge instantanée', es: 'Recarga instantánea',
    id: 'Isi Instan', ur: 'فوری ریچارج', hi: 'तुरंत रिचार्ज', bn: 'তাৎক্ষণিক রিচার্জ', fa: 'شارژ فوری', ms: 'Tambah Nilai Segera',
  },
  'الرصيد': {
    en: 'Balance', de: 'Guthaben', tr: 'Bakiye', fr: 'Solde', es: 'Saldo',
    id: 'Saldo', ur: 'بیلنس', hi: 'बैलेंस', bn: 'ব্যালেন্স', fa: 'موجودی', ms: 'Baki',
  },
  'الرصيد:': {
    en: 'Balance:', de: 'Guthaben:', tr: 'Bakiye:', fr: 'Solde :', es: 'Saldo:',
    id: 'Saldo:', ur: 'بیلنس:', hi: 'बैलेंस:', bn: 'ব্যালেন্স:', fa: 'موجودی:', ms: 'Baki:',
  },
  'شحن': {
    en: 'Top Up', de: 'Aufladen', tr: 'Yükle', fr: 'Recharger', es: 'Recargar',
    id: 'Isi Saldo', ur: 'ریچارج', hi: 'रिचार्ज', bn: 'রিচার্জ', fa: 'شارژ', ms: 'Isi Semula',
  },
  'وكالة الشحن المعتمدة': {
    en: 'Official Recharge Agency', de: 'Offizielle Auflade-Agentur', tr: 'Yetkili Yükleme Ajansı',
    fr: 'Agence de recharge officielle', es: 'Agencia de recarga oficial', id: 'Agensi Isi Ulang Resmi',
    ur: 'مستند ریچارج ایجنسی', hi: 'आधिकारिक रिचार्ज एजेंसी', bn: 'অফিসিয়াল রিচার্জ এজেন্সি',
    fa: 'نمایندگی معتبر شارژ', ms: 'Agensi Tambah Nilai Rasmi',
  },
  'غرفة محمية برمز سري': {
    en: 'Passcode-Protected Room', de: 'Passwortgeschützter Raum', tr: 'Şifreli Oda',
    fr: 'Salon protégé par code', es: 'Sala protegida por clave', id: 'Ruang Dilindungi Kata Sandi',
    ur: 'پاس کوڈ سے محفوظ روم', hi: 'पासकोड सुरक्षित रूम', bn: 'পাসকোড সুরক্ষিত রুম',
    fa: 'اتاق دارای رمز عبور', ms: 'Bilik Dilindungi Kod Laluan',
  },
  'الرمز السري...': {
    en: 'Passcode...', de: 'Passcode...', tr: 'Şifre...', fr: 'Code secret...', es: 'Contraseña...',
    id: 'Kata sandi...', ur: 'پاس کوڈ...', hi: 'पासकोड...', bn: 'পাসকোড...', fa: 'رمز عبور...', ms: 'Kod laluan...',
  },
  'الرمز السري غير صحيح، حاول مجدداً': {
    en: 'Incorrect passcode, try again', de: 'Falscher Passcode, bitte erneut versuchen', tr: 'Yanlış şifre, tekrar deneyin',
    fr: 'Code secret incorrect, réessayez', es: 'Contraseña incorrecta, inténtalo de nuevo', id: 'Kata sandi salah, coba lagi',
    ur: 'غلط پاس کوڈ، دوبارہ کوشش کریں', hi: 'गलत पासकोड, पुनः प्रयास करें', bn: 'ভুল পাসকোড, আবার চেষ্টা করুন',
    fa: 'رمز عبور اشتباه است، دوباره تلاش کنید', ms: 'Kod laluan salah, cuba lagi',
  },
};
