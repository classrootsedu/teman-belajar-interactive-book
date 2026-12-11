/* Teman Belajar: "Save for offline" panel.
   Registers the service worker, then downloads every lesson video into the device's cache
   so the whole book (and its videos) works with no internet. */
(() => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;

  const MEDIA = 'media-v1';
  const VIDEOS = ['EN1c', 'EN2c', 'EN3c', 'EN4c', 'ID1c', 'ID2c', 'ID3c', 'ID4c'].map(n => 'Videos/' + n + '.mp4');
  const TOTAL_MB = 333;

  let lang = 'en';
  try { lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem('area-v2-lang') || 'en'; } catch (e) {}
  const t = (en, id) => lang === 'id' ? id : en;

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW failed', err));

  /* ---------- UI ---------- */
  const css = `
  #tb-off{position:fixed;left:12px;bottom:12px;z-index:99999;font:600 13px/1.3 system-ui,-apple-system,sans-serif;color:#fff;
    background:#22306B;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:min(340px,calc(100vw - 24px));
    padding:10px 12px;display:flex;flex-direction:column;gap:8px;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}
  #tb-off.min{padding:6px 10px;border-radius:999px;cursor:pointer;opacity:.85}
  #tb-off.min>*:not(.tb-row){display:none}
  #tb-off .tb-row{display:flex;align-items:center;gap:8px}
  #tb-off .tb-msg{flex:1}
  #tb-off button{font:inherit;border:0;border-radius:10px;padding:7px 12px;cursor:pointer;background:#E8A317;color:#22306B}
  #tb-off button.ghost{background:transparent;color:#fff;opacity:.7;padding:4px 6px}
  #tb-off .tb-bar{height:6px;background:rgba(255,255,255,.2);border-radius:3px;overflow:hidden}
  #tb-off .tb-bar i{display:block;height:100%;width:0;background:#E8A317;transition:width .2s}
  #tb-off .tb-hint{font-weight:500;opacity:.85}
  #tb-off[hidden]{display:none}`;
  const style = document.createElement('style'); style.textContent = css; document.head.append(style);

  const box = document.createElement('div'); box.id = 'tb-off'; box.hidden = true;
  box.innerHTML = `<div class="tb-row"><span class="tb-msg"></span><button class="tb-go"></button><button class="ghost tb-x" aria-label="${t('Hide', 'Sembunyikan')}">✕</button></div>
    <div class="tb-bar" hidden><i></i></div><div class="tb-hint" hidden></div>`;
  const msg = box.querySelector('.tb-msg'), go = box.querySelector('.tb-go'), x = box.querySelector('.tb-x');
  const bar = box.querySelector('.tb-bar'), fill = bar.querySelector('i'), hint = box.querySelector('.tb-hint');
  const ready = () => document.body ? document.body.append(box) : addEventListener('DOMContentLoaded', () => document.body.append(box));
  ready();

  const minimise = on => box.classList.toggle('min', on);
  box.addEventListener('click', e => { if (box.classList.contains('min') && e.target !== x) minimise(false); });
  x.onclick = e => { e.stopPropagation(); minimise(true); };

  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; refresh(); });

  async function savedCount(){
    const c = await caches.open(MEDIA);
    const have = await Promise.all(VIDEOS.map(v => c.match(new URL(v, location.href).href)));
    return have.filter(Boolean).length;
  }

  async function refresh(){
    const n = await savedCount();
    box.hidden = false; go.hidden = false; bar.hidden = true; hint.hidden = true;
    if (n === VIDEOS.length){
      msg.textContent = t('✓ Ready offline', '✓ Siap tanpa internet');
      if (installEvt){ go.textContent = t('Install app', 'Pasang aplikasi'); go.onclick = install; }
      else { go.hidden = true; minimise(true); }
      return;
    }
    msg.textContent = n ? t(`Videos saved: ${n}/${VIDEOS.length}`, `Video tersimpan: ${n}/${VIDEOS.length}`)
      : t(`Save for offline use (${TOTAL_MB} MB)`, `Simpan untuk dipakai tanpa internet (${TOTAL_MB} MB)`);
    go.textContent = n ? t('Finish saving', 'Lanjutkan') : t('Save', 'Simpan');
    go.onclick = download;
    if (ios && !standalone){
      hint.hidden = false;
      hint.textContent = t('On iPad/iPhone: first tap Share → "Add to Home Screen", open the app from the home screen, then tap Save there.',
        'Di iPad/iPhone: ketuk Bagikan → "Tambah ke Layar Utama", buka aplikasinya dari layar utama, lalu ketuk Simpan di sana.');
    } else if (installEvt){
      hint.hidden = false; hint.textContent = t('Tip: install the app too, so it opens like a normal app.', 'Tips: pasang juga aplikasinya agar terbuka seperti aplikasi biasa.');
    }
  }

  async function install(){ if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; refresh(); }

  let busy = false;
  async function download(){
    if (busy) return; busy = true;
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
    go.hidden = true; hint.hidden = true; bar.hidden = false;
    const cache = await caches.open(MEDIA);
    try {
      for (let i = 0; i < VIDEOS.length; i++){
        const url = new URL(VIDEOS[i], location.href).href;
        if (await cache.match(url)) continue;
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + VIDEOS[i]);
        const len = Number(res.headers.get('content-length')) || 0;
        const reader = res.body.getReader(); const parts = []; let got = 0;
        for (;;){
          const { done, value } = await reader.read(); if (done) break;
          parts.push(value); got += value.length;
          msg.textContent = t(`Saving video ${i + 1} of ${VIDEOS.length}…`, `Menyimpan video ${i + 1} dari ${VIDEOS.length}…`);
          fill.style.width = (((i + (len ? got / len : 0)) / VIDEOS.length) * 100).toFixed(1) + '%';
        }
        const blob = new Blob(parts, { type: 'video/mp4' });
        if (len && blob.size !== len) throw new Error('incomplete ' + VIDEOS[i]);
        await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(blob.size), 'Accept-Ranges': 'bytes' } }));
      }
    } catch (err) {
      console.warn(err);
      busy = false; await refresh();
      hint.hidden = false;
      hint.textContent = /quota/i.test(String(err && err.name) + err)
        ? t('Not enough free space on this device. Free up some space and try again.', 'Ruang penyimpanan tidak cukup. Kosongkan sedikit ruang lalu coba lagi.')
        : t('Download stopped (check the internet connection). Tap to continue — saved videos are kept.', 'Unduhan terhenti (periksa koneksi internet). Ketuk untuk melanjutkan — video yang sudah tersimpan tetap ada.');
      return;
    }
    busy = false; refresh();
  }

  refresh();
})();
