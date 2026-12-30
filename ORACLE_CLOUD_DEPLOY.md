# دليل تشغيل Lion Chat على سيرفر Oracle Cloud Free Tier (4 OCPU / 24 GB RAM)

هذا الدليل يشرح خطوة بخطوة كيفية نقل وتشغيل سيرفر التطبيق على خادم **Oracle Cloud Always Free (Ampere A1 - ARM64)** بحيث تكون **كل العمليات الحساسة** (الأرصدة، الكوينز، الهدايا، المتجر، الدخوليات، الألعاب، والصوت) محمية بالكامل على السيرفر.

> ملاحظة: لا يمكن إنشاء حساب Oracle Cloud أو تفعيل السيرفر تلقائياً من داخل بيئة التصميم — يجب إنشاء الخادم من حسابك في Oracle Cloud Console ثم تنفيذ الأوامر أدناه.

---

## 1. إنشاء السيرفر في Oracle Cloud
1. ادخل إلى **Oracle Cloud Console** ← **Compute** ← **Instances** ← **Create Instance**.
2. اختر نظام التشغيل: **Ubuntu 24.04 Minimal (aarch64 / ARM)**.
3. اختر الشكل (Shape): **`VM.Standard.A1.Flex`** ← اضبط **4 OCPU** و **24 GB RAM** (ضمن الباقة المجانية Always Free).
4. نزّل مفتاح **SSH** عند الإنشاء.
5. افتح المنافذ **80** و **443** (TCP) من **VCN → Security Lists → Ingress Rules**.

---

## 2. تجهيز السيرفر وتثبيت Node.js 22 وPM2 وCaddy
اتصل بالسيرفر عبر SSH ثم نفّذ:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git ufw caddy

# فتح المنافذ على جدار الحماية الداخلي لـ Ubuntu (مهم جداً في Oracle)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

sudo npm install -g pm2
```

---

## 3. رفع وبناء التطبيق
```bash
git clone https://github.com/YOUR_USER/YOUR_REPO.git lion-chat
cd lion-chat

npm ci
cp .env.example .env
nano .env # املأ مفاتيحك (OWNER_EMAIL, OWNER_INITIAL_PASSWORD, واختيارياً Cloudflare SFU / SMTP)

npm run build
```

---

## 4. تشغيل السيرفر بشكل دائم مع PM2
```bash
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup
```

> لا تضبط `instances` على أكثر من `1` لأن الصوت والغرف وقاعدة `data/economy.sqlite` تعمل داخل نفس العملية لضمان عدم تضارب الأرصدة أو انفصال الصوت.

---

## 5. تفعيل HTTPS / WSS للصوت (ضروري جداً للأندرويد والمايك)
1. اربط دومينك (مثل `api.yourdomain.com`) بسجل **A Record** إلى عنوان IP العام لسيرفر Oracle.
2. انسخ ملف Caddyfile وعدّل اسم الدومين:
```bash
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile
sudo systemctl restart caddy
```
Caddy سيُفعّل شهادة SSL تلقائياً ويمرّر حزم الصوت (`wss://`) بدون تأخير أو تخزين مؤقت (`flush_interval -1`).

---

## 6. ربط تطبيق الأندرويد (GitHub Actions / Capacitor)
- عند بناء APK عبر GitHub Actions، اضبط رابط السيرفر الجديد على دومينك (مثل `https://api.yourdomain.com`) في:
  - متغير البيئة `VITE_APP_SERVER_ORIGIN` عند بناء الويب.
  - أو في `capacitor.config.json` (`allowNavigation`).
- **الأمان:** جميع عمليات الكوينز، الألماس، شراء الإطارات والدخوليات، إرسال الهدايا، ونتائج الألعاب تُحسب وتُتحقّق **على السيرفر فقط** داخل `data/economy.sqlite` (مع معاملات ACID وتوقيع الجلسات)، فلا يمكن التلاعب بها من ملف الـ APK.

---

## 7. تحسين الصوت الإضافي (اختياري لآلاف المستخدمين)
إذا زاد عدد المتصلين في الغرف بشكل كبير جداً، يمكنك إضافة مفاتيح **Cloudflare Realtime SFU** في `.env`:
```env
REALTIME_SFU_APP_ID="..."
REALTIME_SFU_BEARER_TOKEN="..."
```
وعندها ينتقل الصوت تلقائياً إلى WebRTC عالي الجودة عبر شبكة Cloudflare مع بقاء خادم WebSocket جاهزاً كبديل فوري تلقائي.

---

## 8. نسخ احتياطي يومي لقاعدة البيانات
أضف مهمة cron يومية لنسخ `data/economy.sqlite` و`local-db-fallback.json`:
```bash
crontab -e
# مثال: نسخ احتياطي يومي الساعة 4 صباحاً
0 4 * * * mkdir -p /root/backups && cp /root/lion-chat/data/economy.sqlite /root/backups/economy-$(date +\%F).sqlite && cp /root/lion-chat/local-db-fallback.json /root/backups/db-$(date +\%F).json 2>/dev/null || true
```
