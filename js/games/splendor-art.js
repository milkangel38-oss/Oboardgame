// 스플렌더 그림: 보석 6종·금화(사진), 보석 토큰, 카드 배경(단계×보석 15장), 귀족 초상 10명
// 그라데이션은 SPL_DEFS 한 곳에만 정의해요 (화면 맨 위에 한 번 넣기)

export const SPL_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="spg-bg" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fbf3e2"/><stop offset="1" stop-color="#d9c39c"/></radialGradient>
</defs></svg>`;

// 보석·금화는 사진 그림(img/splendor/gem-*.webp)을 써요
const gemImg = (c, x = 0, y = 0, w = 40) => `<image href="img/splendor/gem-${c}.webp" x="${x}" y="${y}" width="${w}" height="${w}"/>`;
// 그림은 SVG <image> 대신 CSS 배경으로 넣어요 — 화면을 다시 그릴 때마다 그림을 새로 풀지 않아 훨씬 가벼워요
const bg = (url, pad) => `background:url(${url}) center/${pad} no-repeat`;
export const gemSvg = (c, cls = 'gem') => `<svg viewBox="0 0 40 40" class="${cls}" style="${bg(`img/splendor/gem-${c}.webp`, '90%')}"></svg>`;

// 보석 토큰: 테두리 없이 보석(금화) 그림만
export const tokenSvg = (c) => `<svg viewBox="0 0 40 40" class="tok" style="${bg(`img/splendor/gem-${c}.webp`, '95%')}"></svg>`;

// 카드 배경: 단계(1 생산 · 2 도시 · 3 궁정) × 보너스 보석 색마다 다른 그림 15장
// 같은 단계·보석은 그림이 2장 — 카드 id로 늘 같은 쪽을 골라요
const bgVar = (id) => ([...String(id ?? '')].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0) % 2 ? '2' : '';
export const sceneSvg = (color, lv = 2, id) => `<span class="spl-scene" style="${bg(`img/splendor/bg-${lv}${color}${bgVar(id)}.webp`, 'cover')}"></span>`;

export const portraitSvg = (i) => `<span class="spl-portrait" style="background:url(img/splendor/noble-${i % 10}.webp) center top/cover no-repeat"></span>`;
