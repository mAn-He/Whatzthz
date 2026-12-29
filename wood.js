// 목재: 사진에서 표면 결함 찾기와 함수율, 휨·비틀림 계산
import { look } from './identify.js';
const rad = Math.PI / 180, PHONE = .15;  // 휴대폰 길이(m)

const dot = (w, x, from = 0) => w.reduce((s, v, i) => s + v * x[from + i], 0);
const COLOR = ['#f2c500', '#ff5a3c', '#3cc8ff'], GRID = 16;

// 두 칸 안쪽으로 모인 칸끼리 묶어 [x, y, 너비, 높이](칸 단위)로 만든다. 외톨이 칸은 버린다
export function boxes(on) {
  const left = new Set(on.flatMap((v, i) => v ? [i] : [])), out = [];
  for (const first of left) {
    let x0 = GRID, y0 = GRID, x1 = 0, y1 = 0, n = 0;
    const todo = [first];
    left.delete(first);
    while (todo.length) {
      const i = todo.pop(), x = i % GRID, y = i / GRID | 0;
      n++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let v = Math.max(0, y - 2); v <= Math.min(GRID - 1, y + 2); v++)
        for (let u = Math.max(0, x - 2); u <= Math.min(GRID - 1, x + 2); u++)
          if (left.delete(v * GRID + u)) todo.push(v * GRID + u);
    }
    if (n > 1) out.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
  }
  return out;
}

// 모델은 사진 가운데 정사각형만 본다. 상자는 그 안의 칸 단위다
export async function judge(photo) {
  const { e, cells, wood: w } = await look(photo);
  if (dot(w.gate.w, e) + w.gate.b < 0) return {};  // 목재가 아니다
  const on = d => Array.from({ length: GRID * GRID }, (_, c) => dot(d.w, cells, (c + 1) * d.w.length) + d.b > d.cut);  // 0번은 사진 전체의 벡터
  return { book: w.book, defects: w.defects.map((d, i) => ({ name: d.name, color: COLOR[i], boxes: boxes(on(d)) })).filter(d => d.boxes.length) };
}

// 온도(℃)와 습도(%)에서 목재가 결국 도달하는 함수율(%). 미국 산림제품연구소 Wood Handbook의 식
export function emc(t, rh) {
  const w = 349 + 1.29 * t + .0135 * t * t, k = (.805 + .000736 * t - .00000273 * t * t) * rh / 100;
  const a = 6.27 - .00938 * t - .000303 * t * t, b = 1.91 + .0407 * t - .000293 * t * t;
  return 1800 / w * (k / (1 - k) + (a * k + 2 * a * b * k * k) / (1 + a * k + a * b * k * k));
}

// 판재 양 끝에 휴대폰을 같은 방향으로 놓고 잰 기울기의 차이로 휨과 비틀림(mm)을 구한다. 센서의 고정 오차는 빼면서 없어진다
export function warp([b1, g1], [b2, g2], length, width) {
  const whole = length / (length - PHONE);  // 휴대폰 중심 사이에서 잰 차이를 전체 길이로 늘린다
  return { bow: (b1 - b2) * rad * whole * length / 8 * 1000, twist: Math.sin((g1 - g2) * rad * whole) * width * 10 };
}
