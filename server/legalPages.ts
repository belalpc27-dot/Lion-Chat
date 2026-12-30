/**
 * Standalone, zero-dependency public legal & account-deletion HTML pages
 * required for Google Play / App Store submission (Privacy Policy, Terms, Web Deletion).
 */

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapPage(title: string, activePath: '/privacy' | '/terms' | '/delete-account', bodyHtml: string): string {
  const safeTitle = escapeHtml(title);
  const navItem = (href: '/privacy' | '/terms' | '/delete-account', label: string) =>
    `<a href="${href}" class="nav-link${activePath === href ? ' active' : ''}">${label}</a>`;

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} | Lion Chat</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif;
      background: radial-gradient(circle at top, #1f143b 0%, #0d0a18 55%);
      color: #f4f1ff;
      line-height: 1.85;
      min-height: 100vh;
    }
    .wrap { max-width: 780px; margin: 0 auto; padding: 28px 18px 56px; }
    .brand {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      padding-bottom: 18px; border-bottom: 1px solid rgba(167, 139, 250, 0.25); margin-bottom: 22px;
    }
    .brand h1 { margin: 0; font-size: 22px; color: #ffffff; }
    .brand span { font-size: 13px; color: #c4b5fd; display: block; }
    nav { display: flex; gap: 8px; flex-wrap: wrap; }
    .nav-link {
      text-decoration: none; color: #ddd6fe; font-size: 13px; font-weight: 700;
      padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(167, 139, 250, 0.3);
      background: rgba(124, 58, 237, 0.12);
    }
    .nav-link.active { background: #7c3aed; color: #ffffff; border-color: #a78bfa; }
    .card {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(167, 139, 250, 0.22);
      border-radius: 18px;
      padding: 22px 20px;
      margin-bottom: 16px;
    }
    h2 { margin: 0 0 10px; font-size: 18px; color: #ede9fe; }
    h3 { margin: 16px 0 6px; font-size: 15px; color: #ddd6fe; }
    p, li { margin: 6px 0; font-size: 14px; color: #e2daf8; }
    ul { padding-right: 20px; margin: 8px 0; }
    .note {
      background: rgba(245, 158, 11, 0.12);
      border: 1px solid rgba(251, 191, 36, 0.4);
      border-radius: 12px; padding: 12px 14px; color: #fde68a; font-size: 13px;
    }
    .danger-box {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(248, 113, 113, 0.45);
      border-radius: 14px; padding: 16px;
    }
    label { display: block; font-size: 13px; font-weight: 700; margin: 10px 0 4px; color: #ede9fe; }
    input {
      width: 100%; padding: 10px 12px; border-radius: 10px;
      border: 1px solid rgba(167, 139, 250, 0.35);
      background: rgba(13, 10, 24, 0.8); color: #ffffff; font-size: 14px;
    }
    button {
      margin-top: 14px; width: 100%; padding: 12px; border-radius: 12px; border: 0;
      background: #dc2626; color: #ffffff; font-size: 14px; font-weight: 800; cursor: pointer;
    }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .msg { margin-top: 12px; font-size: 13px; font-weight: 700; padding: 10px 12px; border-radius: 10px; display: none; }
    .msg.ok { display: block; background: rgba(16, 185, 129, 0.18); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.4); }
    .msg.err { display: block; background: rgba(239, 68, 68, 0.18); color: #fca5a5; border: 1px solid rgba(248, 113, 113, 0.4); }
    footer { text-align: center; font-size: 12px; color: #a78bfa; margin-top: 26px; }
    footer a { color: #ddd6fe; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="brand">
      <div>
        <h1>Lion Chat</h1>
        <span>غرف الدردشة الصوتية العربية</span>
      </div>
      <nav>
        ${navItem('/privacy', 'سياسة الخصوصية')}
        ${navItem('/terms', 'شروط الاستخدام')}
        ${navItem('/delete-account', 'حذف الحساب')}
      </nav>
    </div>
    ${bodyHtml}
    <footer>
      آخر تحديث: 2026 &middot; <a href="/">العودة إلى التطبيق</a>
    </footer>
  </div>
</body>
</html>`;
}

export function renderPrivacyPolicyHtml(contactEmail: string): string {
  const safeEmail = escapeHtml(contactEmail || 'support@lionchat.app');
  return wrapPage(
    'سياسة الخصوصية',
    '/privacy',
    `<div class="card">
      <h2>سياسة الخصوصية</h2>
      <p>نلتزم في تطبيق <strong>Lion Chat</strong> بحماية خصوصية المستخدمين وبياناتهم الشخصية. توضح هذه الصفحة البيانات التي نستخدمها، سبب استخدامها، وكيف يمكنك حذف حسابك في أي وقت.</p>

      <h3>1. البيانات التي يجمعها التطبيق</h3>
      <ul>
        <li>بيانات الحساب الأساسية: الاسم المعروض، الصورة الشخصية، البلد، والبريد الإلكتروني عند التسجيل.</li>
        <li>نشاط الحساب داخل التطبيق: الغرف التي تنشئها أو تنضم إليها، الرسائل النصية، الهدايا الافتراضية، وسجل الكوينز والألماس.</li>
        <li>معلومات تقنية أساسية لمنع الإساءة وحماية الحسابات (مثل رمز الجلسة وحماية تسجيل الدخول من المحاولات المتكررة).</li>
      </ul>

      <h3>2. الصوت والميكروفون</h3>
      <p>يستخدم التطبيق إذن الميكروفون فقط عند جلوسك على مقعد صوتي أو إجراء مكالمة خاصة. يُنقل الصوت بشكل مباشر ولحظي داخل الغرفة ولا يُسجَّل أو يُخزَّن بشكل دائم على خوادمنا.</p>

      <h3>3. مشاركة البيانات</h3>
      <p>لا نبيع بياناتك الشخصية لأي طرف ثالث. نستخدم فقط البنية التقنية اللازمة لتشغيل التطبيق وتسجيل الدخول والإشعارات.</p>

      <h3>4. العملات والعناصر الافتراضية</h3>
      <div class="note">
        الكوينز والألماس والهدايا داخل التطبيق عناصر افتراضية مخصصة للترفيه فقط، ولا تحمل أي قيمة نقدية حقيقية ولا يمكن سحبها أو استبدالها بأموال خارج التطبيق.
      </div>

      <h3>5. الاحتفاظ بالبيانات وحذف الحساب</h3>
      <p>نحتفظ ببيانات حسابك طالما كان الحساب نشطاً. يمكنك حذف حسابك نهائياً في أي وقت من داخل التطبيق (الملف الشخصي &larr; الإعدادات &larr; حذف الحساب نهائياً) أو مباشرة عبر <a href="/delete-account" style="color:#c4b5fd;">صفحة حذف الحساب</a>.</p>

      <h3>6. التواصل معنا</h3>
      <p>لأي استفسار يخص الخصوصية أو البيانات: <strong dir="ltr">${safeEmail}</strong></p>
    </div>`
  );
}

export function renderTermsHtml(contactEmail: string): string {
  const safeEmail = escapeHtml(contactEmail || 'support@lionchat.app');
  return wrapPage(
    'شروط الاستخدام',
    '/terms',
    `<div class="card">
      <h2>شروط الاستخدام</h2>
      <p>باستخدامك لتطبيق <strong>Lion Chat</strong> فإنك توافق على الشروط التالية للحفاظ على مجتمع صوتي آمن ومحترم للجميع.</p>

      <h3>1. العمر المسموح</h3>
      <p>التطبيق مخصص للبالغين (18 عاماً فأكثر) خاصة فيما يتعلق بالألعاب الترفيهية الافتراضية والغرف الصوتية المفتوحة.</p>

      <h3>2. قواعد السلوك والمحتوى</h3>
      <ul>
        <li>يُمنع التنمر أو السب أو المحتوى غير اللائق أو التحريض أو انتحال شخصية الإدارة أو المستخدمين الآخرين.</li>
        <li>يُمنع استغلال الثغرات أو إرسال طلبات آلية أو التلاعب بالرصيد أو الصوت.</li>
        <li>تحتفظ الإدارة بحق كتم أو طرد أو حظر أي حساب يخالف هذه القواعد لحماية بقية الأعضاء.</li>
      </ul>

      <h3>3. العملات والألعاب الافتراضية</h3>
      <div class="note">
        جميع الألعاب الموجودة داخل التطبيق هي ألعاب ترفيهية افتراضية بالكامل. الكوينز والألماس والهدايا لا تمثل أموالاً حقيقية، ولا يوجد أي سحب مالي أو استرداد نقدي خارج التطبيق.
      </div>

      <h3>4. حذف الحساب</h3>
      <p>يمكنك إنهاء استخدامك وحذف حسابك نهائياً في أي وقت عبر الإعدادات داخل التطبيق أو عبر <a href="/delete-account" style="color:#c4b5fd;">صفحة حذف الحساب</a>.</p>

      <h3>5. الدعم والشكاوى</h3>
      <p>للتواصل مع إدارة التطبيق أو الإبلاغ عن مخالفة: <strong dir="ltr">${safeEmail}</strong></p>
    </div>`
  );
}

export function renderDeleteAccountHtml(contactEmail: string): string {
  const safeEmail = escapeHtml(contactEmail || 'support@lionchat.app');
  return wrapPage(
    'حذف الحساب نهائياً',
    '/delete-account',
    `<div class="card">
      <h2>حذف حسابك في Lion Chat</h2>
      <p>يمكنك حذف حسابك نهائياً بطريقتين:</p>
      <ul>
        <li><strong>من داخل التطبيق:</strong> افتح حسابك &larr; <strong>الإعدادات</strong> &larr; <strong>حذف الحساب نهائياً</strong> ثم اكتب كلمة <strong>حذف</strong> للتأكيد.</li>
        <li><strong>من هذه الصفحة مباشرة:</strong> أدخل بريدك الإلكتروني وكلمة المرور للتحقق من ملكية الحساب وحذفه فوراً.</li>
      </ul>
      <div class="note">
        عند تأكيد الحذف يتم حذف بيانات ملفك الشخصي وإخراجك من الغرف والمقاعد وإبطال جلسات الدخول وتصفير رصيد الكوينز والألماس الافتراضي فوراً. هذه العملية نهائية ولا يمكن التراجع عنها.
      </div>
    </div>

    <div class="card danger-box">
      <h2>تأكيد حذف الحساب عبر الويب</h2>
      <form id="delForm">
        <label for="email">البريد الإلكتروني للحساب</label>
        <input id="email" type="email" required autocomplete="email" placeholder="example@mail.com" dir="ltr" />

        <label for="password">كلمة المرور</label>
        <input id="password" type="password" required autocomplete="current-password" placeholder="••••••••" dir="ltr" />

        <label for="confirmText">اكتب كلمة <strong>حذف</strong> للتأكيد</label>
        <input id="confirmText" type="text" required placeholder="حذف" />

        <button id="submitBtn" type="submit">حذف الحساب نهائياً</button>
        <div id="statusMsg" class="msg"></div>
      </form>
      <p style="margin-top:14px; font-size:12px; color:#fecaca;">إذا كان تسجيل دخولك عبر بريد مؤقت بدون كلمة مرور يمكنك الحذف من داخل التطبيق أو مراسلة الدعم: <strong dir="ltr">${safeEmail}</strong></p>
    </div>

    <script>
      (function () {
        var form = document.getElementById('delForm');
        var btn = document.getElementById('submitBtn');
        var msg = document.getElementById('statusMsg');
        function showMsg(text, ok) {
          msg.textContent = text;
          msg.className = 'msg ' + (ok ? 'ok' : 'err');
        }
        form.addEventListener('submit', async function (e) {
          e.preventDefault();
          var email = document.getElementById('email').value.trim();
          var password = document.getElementById('password').value;
          var confirmText = document.getElementById('confirmText').value.trim();
          if (confirmText !== 'حذف') {
            showMsg('يرجى كتابة كلمة حذف بالضبط للتأكيد.', false);
            return;
          }
          btn.disabled = true;
          btn.textContent = 'جاري التحقق والحذف...';
          msg.className = 'msg';
          try {
            var loginRes = await fetch('/api/auth/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: email, password: password })
            });
            var loginData = await loginRes.json().catch(function () { return {}; });
            if (!loginRes.ok || !loginData.token) {
              showMsg(loginData.error || 'تعذر التحقق من البريد الإلكتروني أو كلمة المرور.', false);
              return;
            }
            var delRes = await fetch('/api/auth/delete-account', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + loginData.token
              },
              body: JSON.stringify({ confirmText: 'حذف' })
            });
            var delData = await delRes.json().catch(function () { return {}; });
            if (!delRes.ok) {
              showMsg(delData.error || 'تعذر حذف الحساب الآن.', false);
              return;
            }
            form.reset();
            showMsg('تم حذف حسابك نهائياً بنجاح.', true);
          } catch (_) {
            showMsg('حدث خطأ في الاتصال بالخادم. حاول مجدداً.', false);
          } finally {
            btn.disabled = false;
            btn.textContent = 'حذف الحساب نهائياً';
          }
        });
      })();
    </script>`
  );
}
