// 통신이 되면 새 파일을, 안 되거나 3초 넘게 답이 없으면 전에 받은 파일을 쓴다. 모델 조각은 identify.js가 따로 보관한다.
// 이 헤더가 있어야 CPU 코어를 여러 개 쓴다. GitHub Pages에서는 서버에서 붙일 수 없어 여기서 붙인다.
const ISOLATE = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' };
let stalled = -Infinity;  // 한 번 기다렸으면 30초 동안은 나머지 파일을 기다리지 않는다
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || /-\d\d\.bin$/.test(e.request.url)) return;
  const fresh = fetch(e.request).then(r => {
    if (r.type === 'basic') r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: { ...Object.fromEntries(r.headers), ...ISOLATE } });
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open('shell').then(c => c.put(e.request, copy))) }
    return r;
  });
  e.respondWith(answer(e.request, fresh));
});
async function answer(request, fresh) {
  const old = await caches.match(request, { ignoreSearch: true });
  if (!old) return fresh;
  if (Date.now() - stalled < 3e4) { fresh.catch(() => {}); return old }
  let timer;
  const late = new Promise(done => timer = setTimeout(() => { stalled = Date.now(); done(old) }, 3000));
  return Promise.race([fresh.catch(() => old), late]).finally(() => clearTimeout(timer));
}
