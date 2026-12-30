import React, { useLayoutEffect, useRef } from 'react'

type Point = [number, number]
function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function landscape(canvas: HTMLCanvasElement) {
  const W = 744,
    H = 246,
    s = 2.5,
    rng = random(50275)
  canvas.width = W * s
  canvas.height = H * s
  const c = canvas.getContext('2d')!
  c.scale(s, s)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const rand = (lo: number, hi: number) => lerp(lo, hi, rng())
  const paper = '#f9f8f3',
    ink = '#213d39',
    red = '#d04c2e'
  const line = (pts: Point[], color: string, w = 0.6, a = 1) => {
    c.beginPath()
    c.globalAlpha = a
    c.strokeStyle = color
    c.lineWidth = w
    for (const [x, y] of pts) c.lineTo(x, y)
    c.stroke()
  }
  const poly = (pts: Point[], color: string | CanvasGradient, a = 1) => {
    c.beginPath()
    c.globalAlpha = a
    c.fillStyle = color
    for (const [x, y] of pts) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  const dot = (x: number, y: number, w: number, h: number, color: string, a = 1, angle = 0) => {
    c.globalAlpha = a
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    c.fill()
  }
  function rough(points: Point[], noise: number) {
    let p = points
    for (let i = 0; i < 6; i++) {
      const z: Point[] = [p[0]]
      for (let j = 1; j < p.length; j++) {
        const [x1, y1] = p[j - 1],
          [x2, y2] = p[j]
        if (Math.hypot(x2 - x1, y2 - y1) > 1.5) {
          const t = rand(0.36, 0.64)
          z.push([lerp(x1, x2, t) + rand(-noise, noise) * 0.1, lerp(y1, y2, t) + rand(-noise, noise)])
        }
        z.push([x2, y2])
      }
      p = z
      noise *= 0.59
    }
    return p
  }
  function pine(x: number, y: number, h: number, lean: number, clr: string, detail = false) {
    const w = h * rand(0.16, 0.29)
    const trunk = (t: number): Point => [x + lean * t + Math.sin(t * 5) * w * 0.09, y - t * h]
    const [tx, ty] = trunk(1)
    if (h < 8) {
      poly(
        [
          [x - w, y - 0.4],
          [tx, ty],
          [x + w, y - 0.5],
        ],
        clr,
        rand(0.65, 0.94),
      )
      return
    }
    poly(
      [
        [x - h * 0.027, y],
        [tx, ty],
        [x + h * 0.028, y + 0.5],
      ],
      clr,
    )
    for (let k = 0; k < (detail ? 17 : 10); k++) {
      const f = 0.18 + k / (detail ? 20 : 12)
      const side = k % 2 === 1 ? 1 : -1
      const [x0, y0] = trunk(f)
      const tx = x0 + side * w * rand(0.55, 1.2) * (1.35 - f),
        ty = y0 - h * rand(-0.06, 0.04)
      line(
        [
          [x0, y0],
          [tx, ty + h * 0.02],
          [tx + w * 0.09 * side, ty - h * 0.045],
        ],
        clr,
        Math.max(0.35, h * rand(0.008, 0.016)),
      )
      for (let i = 0; i < (detail ? 19 : 5); i++) {
        const v = rand(0.06, 1.07)
        const cx = lerp(x0, tx, v) + rand(-1, 1) * w * 0.22,
          cy = lerp(y0, ty, v) - h * rand(0.01, 0.08)
        dot(cx, cy, w * rand(0.09, 0.35), h * rand(0.012, 0.036), clr, rand(0.68, 1), rand(-0.4, 0.4))
        if (detail)
          line(
            [
              [cx, cy + h * 0.034],
              [cx + rand(-1, 1) * w * 0.32, cy - h * 0.045],
            ],
            clr,
            0.38,
            0.8,
          )
      }
    }
    dot(tx, ty + 0.03 * h, w * 0.19, h * 0.04, clr, 0.94)
  }
  function ridge(
    pts: Point[],
    color: string,
    shadow: string,
    base: number,
    noise = 6,
    trees = 0,
    opacity = 1,
    hatch = 1,
  ) {
    const edge = rough(pts, noise)
    const g = c.createLinearGradient(0, Math.min(...pts.map((p) => p[1])), 0, base)
    g.addColorStop(0, color)
    g.addColorStop(0.54, color)
    g.addColorStop(0.98, paper)
    poly([...edge, [edge.at(-1)![0], base], [edge[0][0], base]], g, opacity)
    c.save()
    c.clip()
    for (let i = 1; i < edge.length; i++) {
      const [x, y] = edge[i],
        [px, py] = edge[i - 1]
      const slope = (y - py) / Math.max(1, x - px)
      const len = base - y
      if (len < 1) continue
      const tone = slope < -0.06 ? shadow : paper
      for (let t = 0; t < Math.ceil((x - px) * hatch); t++) {
        const xx = rand(px, x),
          yy = y + rand(0, len * 0.14)
        const dy = rand(0.1, 0.9) * len
        const dx = dy * rand(-0.54, -0.21)
        line(
          [
            [xx, yy - 5],
            [xx + dx * 0.33, yy + dy * 0.32],
            [xx + dx * 0.79, yy + dy * 0.65],
            [xx + dx, yy + dy],
          ],
          tone,
          rand(0.1, 0.9),
          rand(0.04, 0.42) * opacity,
        )
        if (trees > 0) {
          const start = rand(0, 0.86)
          line(
            [
              [xx + dx * start, yy + dy * start],
              [xx + dx * (start + 0.13), yy + dy * (start + 0.11)],
            ],
            shadow,
            rand(0.15, 0.9),
            rand(0.12, 0.68) * opacity,
          )
        }
      }
    }
    for (let k = 0; k < (trees > 0 ? 650 : 420); k++) {
      const x = rand(edge[0][0], edge.at(-1)![0]),
        y = rand(base - 89, base)
      line(
        [
          [x, y],
          [x + rand(1, 21), y],
        ],
        paper,
        0.55,
        rand(0.15, 0.8) * Math.max(0, (y - base + 65) / 65),
      )
    }
    c.restore()
    if (trees > 0) {
      for (let j = 2; j < edge.length - 2; j++) {
        if (rng() > 0.8) continue
        const [x, y] = edge[j]
        if (y >= base - 8) continue
        pine(x, y + 1, rand(0.18, 1.1) * trees, rand(-1.4, 1), shadow)
      }
    }
    return edge
  }
  function mist(x: number, y: number, width: number, count: number, tint: string, a: number) {
    for (let i = 0; i < count; i++) {
      const q = rng(),
        x0 = x + rand(-width, width) * 0.49,
        len = width * rand(0.03, 0.55)
      line(
        [
          [x0, y + q * 13],
          [x0 + len, y + q * 13 + rand(-0.32, 0.32)],
        ],
        tint,
        rand(0.13, 1.1),
        rand(0.15, a),
      )
    }
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  // The setting sun is printed as a solid disk with fine horizontal cuts.
  dot(389, 84, 46, 46, '#df6441')
  c.save()
  c.clip()
  for (let k = 0; k < 96; k++)
    line(
      [
        [331, 38 + k],
        [448, 38 + k],
      ],
      paper,
      0.38,
      k / 260,
    )
  for (let i = 0; i < 2600; i++)
    dot(rand(338, 436), rand(36, 131), rand(0.12, 0.65), 0.24, rng() > 0.5 ? paper : '#b84128', rand(0.05, 0.29))
  mist(366, 85, 153, 16, paper, 0.95)
  c.restore()
  ridge(
    [
      [21, 159],
      [72, 128],
      [110, 129],
      [156, 95],
      [182, 102],
      [216, 81],
      [261, 108],
      [301, 94],
      [329, 88],
      [356, 102],
      [380, 98],
      [410, 111],
      [468, 116],
      [510, 137],
      [695, 100],
    ],
    '#dce0d5',
    '#a3b1a8',
    172,
    5,
    0,
    0.83,
    1,
  )
  ridge(
    [
      [272, 137],
      [305, 123],
      [339, 131],
      [367, 114],
      [405, 95],
      [420, 97],
      [451, 74],
      [470, 78],
      [497, 59],
      [522, 83],
      [535, 77],
      [587, 35],
      [626, 70],
      [650, 58],
      [730, 94],
    ],
    '#c0cec2',
    '#769487',
    148,
    6.4,
    0,
    0.9,
    1.15,
  )
  mist(537, 89, 247, 34, paper, 0.97)
  ridge(
    [
      [20, 166],
      [55, 136],
      [92, 126],
      [138, 79],
      [155, 89],
      [173, 91],
      [212, 123],
      [260, 100],
      [284, 126],
      [312, 125],
      [354, 155],
      [381, 168],
    ],
    '#a5b9ac',
    '#486d64',
    174,
    4.1,
    0,
    0.82,
    1.2,
  )
  ridge(
    [
      [250, 171],
      [297, 159],
      [311, 162],
      [353, 135],
      [384, 144],
      [428, 115],
      [451, 113],
      [474, 96],
      [515, 122],
      [545, 101],
      [606, 115],
      [681, 89],
      [728, 102],
    ],
    '#96aea2',
    '#496f65',
    181,
    5,
    4.2,
    0.87,
    1.1,
  )
  mist(241, 132, 156, 13, paper, 0.9)
  mist(428, 146, 175, 13, paper, 0.92)
  // An inlet. Individual broken hatch marks leave the paper visible.
  for (let i = 0; i < 1030; i++) {
    const x = rand(62, 715),
      y = rand(164, 235),
      dx = rand(1.3, 35)
    const wave = (y - 163) / 70
    const color = Math.abs(x - 383) < rng() * wave * 34 + 5 ? '#cd734b' : '#4d746d'
    line(
      [
        [x, y],
        [x + dx * 0.37, y + rand(-0.3, 0.3)],
        [x + dx, y + rand(-0.23, 0.23)],
      ],
      color,
      rand(0.18, 0.83),
      rand(0.12, 0.61) * (1 - wave * 0.71),
    )
  }
  ridge(
    [
      [14, 172],
      [83, 156],
      [125, 126],
      [167, 127],
      [189, 149],
      [207, 141],
      [229, 154],
      [279, 157],
      [324, 181],
    ],
    '#7e9c8e',
    '#3b665b',
    185,
    3.8,
    8,
    0.94,
    1.8,
  )
  ridge(
    [
      [437, 192],
      [463, 168],
      [487, 171],
      [509, 147],
      [522, 152],
      [572, 103],
      [617, 141],
      [656, 94],
      [741, 76],
    ],
    '#708e81',
    '#385d54',
    198,
    4,
    10,
    0.94,
    1.7,
  )
  function outcrop(points: Point[], end: number, mirror = false) {
    const p = rough(points, 3)
    const right = p.at(-1)![0]
    poly([...p, [right, end], [p[0][0], end]], '#3e6056')
    c.save()
    c.clip()
    for (let k = 0; k < 185; k++) {
      const j = Math.floor(rand(0, p.length - 1)),
        [x, y] = p[j]
      const len = (end - y) * rand(0.27, 1)
      const slope = (mirror ? -1 : 1) * len * rand(-0.6, 0.13)
      const dx = rand(-23, 24)
      const base: Point[] = [
        [x + dx + 4, y - 2],
        [x + dx - 4, y + len * 0.54],
        [x + dx + slope, y + len],
      ]
      const shade = ['#25473f', '#26473f', '#849986', '#b7bd9f', '#43665a'][Math.floor(rand(0, 5))]
      poly(base, shade, rand(0.18, 0.5))
    }
    for (let k = 0; k < 1460; k++) {
      const [x, y] = p[Math.floor(rand(0, p.length - 1))]
      const yy = rand(y - 4, end)
      const xx = x + rand(-4, 5)
      const len = rand(1, 21)
      line(
        [
          [xx, yy],
          [xx + (mirror ? -1 : 1) * len * rand(-0.54, 0.19), yy + len],
        ],
        rng() > 0.6 ? '#eae9cd' : ink,
        rand(0.18, 0.85),
        rand(0.18, 0.84),
      )
    }
    mist((p[0][0] + right) / 2, end - 11, right - p[0][0], 180, paper, 0.94)
    c.restore()
    line(p, ink, 0.73, 0.87)
    for (const [x, y] of p) {
      if (rng() > 0.65 || y > end - 23) continue
      pine(x, y + 1, rand(3.5, 16), rand(-1.5, 1.7), ink)
    }
  }
  outcrop(
    [
      [26, 168],
      [62, 155],
      [99, 154],
      [126, 136],
      [147, 138],
      [173, 122],
      [207, 125],
      [219, 128],
      [230, 138],
      [227, 157],
      [254, 171],
      [264, 194],
      [278, 199],
    ],
    205,
  )
  outcrop(
    [
      [457, 202],
      [503, 180],
      [516, 156],
      [525, 142],
      [526, 115],
      [535, 108],
      [561, 110],
      [574, 94],
      [594, 81],
      [615, 86],
      [644, 115],
      [664, 118],
      [692, 129],
      [742, 146],
    ],
    213,
    true,
  )
  const a = 215,
    b = 535,
    deck = (x: number) => {
      const t = (x - a) / (b - a)
      return 123 - 16 * t + 4 * t * (1 - t) * 29
    }
  // Footbridge and hangers.
  for (const x of [a, b]) {
    const y = deck(x)
    for (const j of [-3, 3])
      line(
        [
          [x + j, y + 6],
          [x + j, y - 25],
        ],
        ink,
        1.9,
      )
    line(
      [
        [x - 5, y - 23],
        [x + 5, y - 23],
      ],
      ink,
      1.65,
    )
    line(
      [
        [x - 34, y + 6],
        [x, y - 24],
        [x + 38, y + 2],
      ],
      ink,
      0.86,
    )
  }
  const wire = (x: number) => deck(x) - 9 - 14 * Math.pow((2 * (x - a)) / (b - a) - 1, 2)
  for (let i = 0; i < 4; i++) {
    const pts: Point[] = []
    for (let x = a; x <= b; x += 1) {
      const y = (i < 2 ? deck(x) : wire(x)) + (i % 2 ? 1.9 : 0)
      pts.push([x, y + rand(-0.14, 0.14)])
    }
    line(pts, ink, i === 0 ? 1.6 : 0.72, 0.98)
  }
  for (let x = a; x <= b; x += 3.4) {
    const y = deck(x)
    line(
      [
        [x, y - 0.28],
        [x + 1.1, y + 2.9],
      ],
      ink,
      0.74,
    )
    if (Math.floor((x - a) / 3.4 + 0.1) % 2 === 0)
      line(
        [
          [x, y],
          [x, wire(x)],
        ],
        ink,
        0.71,
        0.88,
      )
  }
  const px = 351,
    py = deck(px) - 0.5
  line(
    [
      [px - 3, py],
      [px, py - 7],
      [px + 2.7, py],
    ],
    ink,
    1.6,
  )
  dot(px + 0.45, py - 16, 1.97, 2.24, ink)
  poly(
    [
      [px - 2, py - 14],
      [px + 1.8, py - 14],
      [px + 3.4, py - 6],
      [px - 4, py - 5],
    ],
    red,
  )
  line(
    [
      [px + 1, py - 12],
      [px + 4, py - 8],
    ],
    red,
    1.25,
  )
  poly(
    [
      [px, py - 14],
      [px - 7, py - 15],
      [px - 11, py - 13],
      [px - 15, py - 14],
      [px - 11, py - 11],
      [px - 6, py - 13],
    ],
    red,
  )
  for (const [x, y, h, d] of [
    [154, 135, 30, -3],
    [167, 130, 22, 1],
    [185, 130, 43, -2],
    [193, 128, 24, 1],
    [543, 114, 24, -1.5],
    [555, 112, 44, 2],
    [568, 107, 32, 0],
    [580, 104, 57, -4],
    [593, 93, 29, -1],
    [603, 91, 30, 2],
    [625, 105, 36, 4],
    [652, 125, 41, 4],
    [693, 144, 27, 3],
  ])
    pine(x, y, h, d, ink, true)
  for (let k = 0; k < 220; k++) {
    const x = rand(65, 715),
      y = rand(201, 226)
    if (x > 279 && x < 499) continue
    line(
      [
        [x, y],
        [x + rand(2, 25), y],
      ],
      paper,
      rand(0.8, 2),
      rand(0.4, 1),
    )
  }
  function bird(x: number, y: number, size: number, angle: number) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(size, size)
    c.globalAlpha = 1
    c.fillStyle = ink
    c.beginPath()
    c.moveTo(-7, -3)
    c.quadraticCurveTo(-2.3, -3.4, 0, 0)
    c.quadraticCurveTo(2, -5, 7, -4.3)
    c.quadraticCurveTo(2, -2, 0.45, 1.5)
    c.lineTo(-0.42, 1.4)
    c.quadraticCurveTo(-2, -1.55, -7, -3)
    c.fill()
    c.restore()
  }
  bird(289, 50, 0.88, 0.25)
  bird(267, 64, 0.67, -0.31)
  bird(312, 58, 0.59, -0.19)
  bird(463, 39, 0.49, 0.06)
  bird(477, 33, 0.63, -0.17)
  // Small fishing boat.
  poly(
    [
      [390, 197],
      [414, 197],
      [408, 199.3],
      [395, 199],
    ],
    ink,
    0.88,
  )
  line(
    [
      [400, 197],
      [400, 183],
    ],
    ink,
    0.65,
  )
  poly(
    [
      [401, 185],
      [409, 195],
      [401, 196],
    ],
    '#b96244',
    0.96,
  )
  line(
    [
      [393, 201],
      [408, 201.2],
    ],
    ink,
    0.56,
    0.61,
  )
  // Fade into the untouched margins of the sheet.
  c.globalAlpha = 1
  c.globalCompositeOperation = 'destination-in'
  const g = c.createLinearGradient(0, 0, W, 0)
  for (const [p, a] of [
    [0, 0],
    [0.07, 0.04],
    [0.2, 0.75],
    [0.315, 1],
    [0.83, 1],
    [0.965, 0.2],
    [1, 0],
  ])
    g.addColorStop(p, 'rgba(0,0,0,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  const gy = c.createLinearGradient(0, 0, 0, H)
  for (const [p, a] of [
    [0, 0],
    [0.12, 1],
    [0.75, 1],
    [0.89, 0.55],
    [1, 0],
  ])
    gy.addColorStop(p, 'rgba(0,0,0,' + a + ')')
  c.fillStyle = gy
  c.fillRect(0, 0, W, H)
}
let art: HTMLCanvasElement | undefined
export const Landscape = React.memo(function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (!art) {
      art = document.createElement('canvas')
      landscape(art)
    }
    const canvas = ref.current!
    canvas.width = art.width
    canvas.height = art.height
    canvas.getContext('2d')!.drawImage(art, 0, 0)
  }, [])
  return <canvas className="landscape" ref={ref} aria-hidden="true" />
})
