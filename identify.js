// 사진 → 식물 후보(목재 판정은 wood.js). 모든 계산을 휴대폰 안에서 하며 사진은 어디로도 보내지 않는다.
const SIZE = 224, DIM = 768, MEAN = [.48145466, .4578275, .40821073], STD = [.26862954, .26130258, .27577711];
const SURE = .9, UNKNOWN = .2;
const url = f => new URL('model/' + f, import.meta.url).href;

export const softmax = x => {
  const m = x.reduce((a, b) => Math.max(a, b), -Infinity), e = x.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / s);
};
const dot = (a, b) => { let s = 0; for (let i = 0; i < DIM; i++) s += a[i] * b[i]; return s };

// data.json 과 벡터를 계산하기 좋게 묶는다. 벡터는 16비트 실수이고 라벨 벡터 뒤에 ETF 분류기가 온다
const half = h => (h >> 15 ? -1 : 1) * (h >> 10 & 31 ? 2 ** ((h >> 10 & 31) - 25) * (1024 + (h & 1023)) : 2 ** -24 * (h & 1023));
export function unpack(data, buffer) {
  const all = Float32Array.from(new Uint16Array(buffer), half), row = i => all.subarray(i * DIM, i * DIM + DIM);
  return { ...data, vec: data.label.map((_, i) => row(i)), etf: data.plants.map((_, i) => row(data.label.length + i)) };
}

// 식물마다의 로그확률
export function score(e, d) {
  let p = new Float64Array(d.plants.length).fill(-Infinity);
  d.vec.forEach((v, i) => { const s = dot(e, v) * 100, k = d.label[i]; if (s > p[k]) p[k] = s });  // 이명이 여럿이면 높은 쪽
  p = softmax(p.map((v, k) => v + d.bias[k]));
  // 배운 종이 나눠 가질 확률의 합은 그대로 두고, 그 안에서만 ETF 점수를 반반 섞는다
  const etf = p.map((_, k) => dot(e, d.etf[k]) + d.etfBias[k]), scale = d.etfScale / Math.hypot(...etf);
  const q = softmax(p.map((v, k) => d.seen[k] ? (Math.log(v) + etf[k] * scale + d.bias[k]) / 2 : -Infinity));
  const total = p.reduce((a, v, k) => d.seen[k] ? a + v : a, 0);
  return p.map((v, k) => Math.log((d.seen[k] ? q[k] * total : v) + 1e-12));
}

export const decide = p => p < UNKNOWN ? 'unknown' : p >= SURE ? 'sure' : 'candidates';

export function rank(embeddings, d) {
  const s = embeddings.map(e => score(e, d)), p = softmax(s[0].map((_, k) => s.reduce((a, x) => a + x[k], 0)));
  const order = [...p.keys()].sort((a, b) => p[b] - p[a]);
  const results = order.slice(0, 5).filter((k, i) => !i || p[k] >= .01).map(k => ({ ...d.plants[k], p: p[k] }));
  const top = results[0], names = results.map(r => r.sci);
  const tip = d.tips.find(t => t.sci.includes(top.sci) && names.filter(n => t.sci.includes(n)).length > 1);  // 닮은 나무 비교표
  for (const r of results) r.tip = tip?.tips[r.sci];
  const genus = order.slice(0, 30).filter(k => d.plants[k].genus === top.genus).reduce((a, k) => a + p[k], 0);
  return { state: decide(top.p), results, genus: { name: top.genus, p: genus }, shoot: tip?.shoot ?? '잎이나 꽃을 가까이 찍어주세요' };
}

async function pixels(blob) {
  const b = await createImageBitmap(blob), c = document.createElement('canvas'), k = SIZE / Math.min(b.width, b.height);
  c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, (SIZE - b.width * k) / 2, (SIZE - b.height * k) / 2, b.width * k, b.height * k);
  const px = g.getImageData(0, 0, SIZE, SIZE).data, x = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) for (let j = 0; j < 3; j++) x[j * SIZE * SIZE + i] = (px[i * 4 + j] / 255 - MEAN[j]) / STD[j];
  return x;
}

let info;
const table = () => info ??= fetch(url('data.json')).then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(e => { info = null; throw e });

// 받아야 할 대략의 용량(MB). 이미 받아 두었으면 0
export async function pending() {
  const d = await table(), c = await caches.open('model');
  const have = (await c.keys()).map(q => q.url), need = d.parts.filter(n => !have.includes(url(n))).length;
  return Math.ceil(d.mb * need / d.parts.length);
}

let ready;
export const load = progress => ready ??= start(progress).catch(e => { ready = null; throw e });
async function start(progress = () => {}) {
  const d = await table(), c = await caches.open('model'), keep = d.parts.map(url);
  for (const q of await c.keys()) if (!keep.includes(q.url)) await c.delete(q);  // 예전 모델
  navigator.storage?.persist?.();
  const parts = [];
  for (const u of keep) {
    if (!await c.match(u)) await c.add(u);
    parts.push(await (await c.match(u)).blob());
    progress(parts.length / keep.length);
  }
  const vectors = await parts.pop().arrayBuffer();
  const ort = await import(url('ort.wasm.min.mjs'));
  ort.env.wasm.wasmPaths = url('');
  ort.env.wasm.proxy = true;  // 계산하는 동안 화면이 멈추지 않게 한다
  const model = new Uint8Array(await new Blob(parts).arrayBuffer());
  const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  return { ort, session, d: unpack(d, vectors) };
}

const seen = new WeakMap();  // 한 장 더 찍을 때 앞 사진을 다시 계산하지 않는다
// e: 사진 전체의 벡터, cells: 16×16칸마다의 벡터(목재 결함의 위치를 찾는 데 쓴다)
export async function look(blob) {
  const { ort, session, d } = await load();
  if (!seen.has(blob)) {
    const out = await session.run({ x: new ort.Tensor('float32', await pixels(blob), [1, 3, SIZE, SIZE]) }), [e, cells] = session.outputNames.map(n => out[n]);
    const n = Math.sqrt(dot(e.data, e.data));
    seen.set(blob, { e: e.data.map(v => v / n), cells: cells.data, wood: d.wood });
  }
  return seen.get(blob);
}

export async function identify(photos) {
  const { d } = await load(), all = [];
  for (const p of photos) all.push((await look(p)).e);
  return rank(all, d);
}
