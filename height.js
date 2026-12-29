// 나무 높이: 기울기 센서로 잰 두 각도와 거리로 삼각형을 푼다. 각도는 수평이 0도, 위쪽이 +다.
const tan = deg => Math.tan(deg * Math.PI / 180);

// 센서의 beta, gamma를 뒷면 카메라가 향한 각도로 바꾼다. 가로로 들어도 같다
export function elevation(beta, gamma) {
  const r = Math.PI / 180;
  return Math.asin(-Math.cos(beta * r) * Math.cos(gamma * r)) / r;
}

// 키(cm)로 가슴 높이(m)를 어림한다. ANSUR II의 한국계 59명: 남 0.726, 여 0.711
export const chest = stature => stature * .0072;

// 거리를 재지 않았으면 휴대폰 높이와 밑동 각도로 거리를 구한다(평지일 때만 맞다)
const solve = (base, top, phone, distance) => {
  const d = distance || phone / tan(-base);
  return { distance: d, height: d * (tan(top) - tan(base)) };
};

// low~high는 두 각도가 1도씩 어긋났을 때의 범위
export function measure({ base, top, phone, distance }) {
  if (top - base < 2) return { error: '꼭대기와 밑동의 각도가 거의 같습니다. 다시 재주세요.' };
  if (top > 80) return { error: '나무와 너무 가깝습니다. 뒤로 물러나 다시 재주세요.' };
  if (!distance && base > -2) return { error: '밑동이 눈높이와 비슷해 거리를 구할 수 없습니다. 나무까지 거리를 재서 넣어주세요.' };
  const near = [-1, 1].flatMap(a => [-1, 1].map(b => solve(base + a, top + b, phone, distance).height));
  return { ...solve(base, top, phone, distance), low: Math.min(...near), high: Math.max(...near) };
}
