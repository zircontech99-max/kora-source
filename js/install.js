/* تثبيت التطبيق على الهاتف (PWA). التثبيت المباشر يعمل في النسخة المرفوعة على استضافة HTTPS */
(function () {
  const K = window.K;
  const inArtifact = !!(window.claude && window.claude.use);
  const canPWA = () => !!document.querySelector('link[rel="manifest"]') && window.isSecureContext && location.protocol !== 'file:';
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let prompt = null;

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
  window.addEventListener('appinstalled', () => { prompt = null; K.closeAll(); K.toast('تم تثبيت التطبيق'); });
  if (canPWA() && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  K.acts.install = async () => {
    if (installed()) return K.toast('التطبيق مثبّت بالفعل');
    if (!prompt) return K.openModal('install');
    const e = prompt;
    prompt = null; /* نافذة المتصفح تُعرض مرة واحدة لكل حدث */
    try { await e.prompt(); } catch (err) { K.openModal('install'); }
  };

  const steps = (list) => '<ol style="margin:0;padding-inline-start:22px;display:flex;flex-direction:column;gap:8px">' + list.map((x) => '<li>' + x + '</li>').join('') + '</ol>';
  const ios = ['افتح هذه الصفحة في متصفح <b>Safari</b>', 'اضغط زر <b>المشاركة</b> (مربع يخرج منه سهم لأعلى)', 'اختر <b>إضافة إلى الشاشة الرئيسية</b>', 'اضغط <b>إضافة</b>'];
  const android = ['افتح هذه الصفحة في متصفح <b>Chrome</b>', 'اضغط قائمة المتصفح <b>⋮</b>', 'اختر <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>', 'أكّد التثبيت'];

  K.modals.install = {
    title: 'تثبيت التطبيق',
    body: () => {
      const note = inArtifact
        ? 'هذه الصفحة لا تسمح بالتثبيت المباشر. يمكنك إضافة اختصار لها على الشاشة الرئيسية بالخطوات التالية، وسيحتاج فتحه إلى إنترنت. للتثبيت كتطبيق يعمل دون إنترنت استخدم نسخة التثبيت بعد رفعها على استضافة.'
        : canPWA() ? 'ثبّت التطبيق من متصفح الهاتف بالخطوات التالية.'
          : 'لا يمكن التثبيت من ملف محفوظ على الجهاز. ارفع نسخة التثبيت على استضافة تبدأ بـ https ثم افتحها من الهاتف.';
      const show = inArtifact || canPWA();
      return '<p style="margin:0">' + note + '</p>' + (show
        ? '<h3>' + (isIOS ? 'آيفون وآيباد' : 'أندرويد') + '</h3>' + steps(isIOS ? ios : android) +
          '<details><summary>' + (isIOS ? 'أندرويد' : 'آيفون وآيباد') + '</summary><div>' + steps(isIOS ? android : ios) + '</div></details>'
        : '');
    },
  };
})();
