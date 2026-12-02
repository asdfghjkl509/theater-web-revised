/* 座席数据的唯一来源：二维座位图和三维厅内共用同一份 seats.json，
 * 保证平面图上点的那一张椅子，就是三维里坐下去的那一张。 */

let cache = null;
let inflight = null;

export function loadSeats() {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = fetch('/assets/shop/seats.json')
    .then((r) => {
      if (!r.ok) throw new Error('seats.json ' + r.status);
      return r.json();
    })
    .then((d) => {
      cache = d;
      inflight = null;
      return d;
    })
    .catch((e) => {
      inflight = null;
      throw e;
    });
  return inflight;
}

export const ZONES = {
  A: { name: 'A 区', note: '内侧折角席 · 贴台' },
  B: { name: 'B 区', note: '左侧分级看台' },
  C: { name: 'C 区', note: '右侧分级看台' },
};

export function seatLabel(s) {
  if (!s) return '';
  return `${s.zone} 区 ${s.row} 排 ${s.number} 座`;
}

/** 按区 → 排 分组，供图例和列表使用。 */
export function groupSeats(seats) {
  const out = {};
  for (const s of seats) {
    (out[s.zone] ||= {});
    (out[s.zone][s.row] ||= []).push(s);
  }
  for (const z of Object.values(out)) {
    for (const r of Object.values(z)) r.sort((a, b) => a.number - b.number);
  }
  return out;
}
