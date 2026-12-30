import { useId } from 'react'

const paints: [RegExp, string, string, string][] = [
  [/roj|guind|vino|bord/, '#ff7467', '#de2926', '#871621'],
  [/azul|celeste/, '#76b7ee', '#3878b8', '#1e406e'],
  [/negr|grafito|oscur/, '#848892', '#424753', '#22242c'],
  [/blanco|blanca|perla/, '#fff', '#f5f6f8', '#bcc4cd'],
  [/verd|oliva/, '#7eb7a9', '#3b8474', '#23504c'],
  [/amarill|oro|naranja/, '#ffd980', '#edaa31', '#ab641e'],
  [/./, '#e9ecf0', '#b9c1cc', '#737d90'],
]

// La silueta ilustra el tipo y el color del vehículo. No necesita fotos ni red.
export function Vehicle({ model, color }: { model: string; color: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const short = /swift|hatch|march|vitz|fit\b|picanto|alto|spark|yaris|golf/i.test(model)
  const round = /march|fit\b|vitz|picanto|spark/i.test(model)
  const tall = /rav|suv|4x4|jeep|vitara|patrol|cruiser|tucson|cr-?v|camioneta|forester/i.test(model)
  const [, light, paint, dark] = paints.find(([p]) => p.test(color.toLowerCase())) ?? paints.at(-1)!
  const fill = (name: string) => 'url(#' + uid + name + ')'
  const back = short || tall ? 278 : 302
  const front = 69
  const rearEnd = short || tall ? 327 : 369
  const silhouette = tall
    ? 'M111 70 Q149 26 165 24 Q200 18 294 24 L314 62 L325 76'
    : round
      ? 'M98 76 Q128 37 166 30 C229 17 267 34 302 64 L323 85'
      : short
        ? 'M97 74 Q144 28 166 30 Q223 26 279 34 L312 71 L324 79'
        : 'M108 75 Q158 39 180 37 C213 33 237 35 252 38 Q272 43 313 66 L366 75'
  return (
    <svg className="vehicle" viewBox={short || tall ? '-14 0 370 164' : '-4 0 390 164'} aria-hidden="true">
      <defs>
        <linearGradient id={uid + 'body'} x2="0" y2="1">
          <stop stopColor={light} />
          <stop offset=".1" stopColor={paint} />
          <stop offset=".41" stopColor={paint} />
          <stop offset=".48" stopColor={light} />
          <stop offset=".52" stopColor={paint} />
          <stop offset=".77" stopColor={paint} />
          <stop offset=".94" stopColor={dark} />
          <stop offset="1" stopColor={paint} />
        </linearGradient>
        <linearGradient id={uid + 'glass'} x2="0.15" y2="1">
          <stop stopColor="#7d8997" />
          <stop offset=".6" stopColor="#3f4a58" />
          <stop offset="1" stopColor="#252b37" />
        </linearGradient>
        <linearGradient id={uid + 'rim'} x2="0" y2="1">
          <stop stopColor="#f5f6f8" />
          <stop offset="1" stopColor="#929ca8" />
        </linearGradient>
        <radialGradient id={uid + 'shadow'}>
          <stop stopOpacity=".3" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
        <g id={uid + 'wheel'}>
          <circle r="29.6" fill="#161921" />
          <circle r="26" fill="#232833" stroke="#444b57" strokeWidth=".75" />
          <circle r="20" fill="#131720" stroke="#090a0c" strokeWidth="1.5" />
          <circle r="18.5" stroke={fill('rim')} strokeWidth="2.6" fill="#393e48" />
          <circle r="13" stroke="#767e88" strokeWidth="3.7" fill="#4c535f" />
          {Array.from({ length: 5 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + 72 * i + ')'}
              d="M-2.6 -3 L-6 -17.7 L-2 -18 L0 -11 L2 -18 L6 -17.7 L2.6 -3Z"
              fill="#c9d0d8"
              stroke="#eff2f6"
              strokeWidth=".5"
            />
          ))}
          <circle r="6" fill={fill('rim')} stroke="#717983" />
          <circle r="3" fill="#545d68" />
        </g>
      </defs>
      <ellipse cx={rearEnd / 2} cy="144" rx={rearEnd / 2} ry="11" fill={fill('shadow')} />
      <path
        d={
          'M17 118 L46 91 H' +
          (rearEnd - 34) +
          ' L' +
          (rearEnd - 22) +
          ' 119 L' +
          (back + 18) +
          ' 129 L50 129 Z'
        }
        fill="#15181f"
      />
      <path
        d={
          silhouette +
          ' L' +
          rearEnd +
          ' 93 L' +
          (rearEnd + 2) +
          ' 98 L' +
          rearEnd +
          ' 118 Q' +
          (rearEnd - 6) +
          ' 123 ' +
          (back + 32) +
          ' 124 C' +
          (back + 34) +
          ' 71 ' +
          (back - 35) +
          ' 71 ' +
          (back - 32) +
          ' 126 H102 C105 74 34 72 37 125 L13 123 L9 118 L12 111 L12 99 Q15 87 29 83 Q53 76 105 73Z'
        }
        fill={fill('body')}
        stroke={dark}
        strokeWidth="1.35"
      />
      <path
        d={'M15 97 Q96 85 140 82 L' + (rearEnd - 14) + ' 76 M116 118 L' + (back - 37) + ' 114'}
        fill="none"
        stroke="#fff"
        strokeOpacity=".4"
        strokeWidth="1.3"
      />
      <path d={'M99 126 H' + (back - 29)} stroke="#353a43" strokeWidth="2.6" />
      <path
        d={
          tall
            ? 'M119 70 Q149 32 168 30 Q237 26 289 30 L300 65Z'
            : short
              ? round
                ? 'M110 75 Q173 -6 284 64 L278 67Z'
                : 'M108 74 Q146 35 169 35 Q222 32 272 39 L291 65Z'
              : 'M119 75 Q161 44 182 43 Q222 39 247 44 Q270 52 291 68Z'
        }
        fill={fill('glass')}
        stroke="#242833"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M148 68 L176 43 L196 41 L167 67 Z M235 64 L252 48 L258 51 L245 64Z"
        fill="#fff"
        opacity=".1"
      />
      <path
        d={
          'M206 ' +
          (tall ? 29 : short ? 36 : 42) +
          ' L202 71 M257 ' +
          (tall ? 29 : short ? 38 : 49) +
          ' L266 68'
        }
        stroke="#252932"
        strokeWidth="6"
      />
      <path d={'M109 76 L' + (tall ? 302 : 289) + ' 67'} stroke="#e7ebef" strokeWidth="1.8" />
      <path
        d={'M125 76 Q117 92 126 120 H' + (back - 40) + ' Q246 95 265 86 L266 70 M204 73 Q201 103 204 120'}
        stroke={dark}
        strokeWidth="1"
        strokeOpacity=".75"
        fill="none"
      />
      <path d="M118 76 L125 67 Q136 61 142 68 L142 72 Q140 78 123 78Z" stroke="#363843" fill={paint} />
      <path d="M122 76 L140 73" stroke="#282c33" strokeWidth="3.5" />
      {[181, 239].map((x) => (
        <g key={x} transform={'translate(' + x + ' ' + (x === 181 ? 82 : 79) + ')'}>
          <rect width="15" height="4" rx="2" fill={dark} />
          <path d="M1 1 H14" stroke={light} strokeWidth="1.6" />
        </g>
      ))}
      <path d="M14 99 L25 87 L51 84 L38 95Z" fill="#e3ecf3" stroke="#565f70" strokeWidth="1.3" />
      <path d="M22 94 L40 90" stroke="#fff" strokeWidth="3.5" />
      <path d="M12 105 L26 104 L20 114 H12 M12 118 L35 120 L34 123 H14" fill="#252932" />
      <path
        transform={'translate(' + rearEnd + ' 0)'}
        d="M-1 80 L-30 77 L-22 87 L0 91Z"
        fill="#c21d25"
        stroke="#88242c"
        strokeWidth="1"
      />
      <path
        transform={'translate(' + rearEnd + ' 0)'}
        d="M-24 81 L-4 84"
        stroke="#ffb29e"
        strokeWidth="2.5"
      />
      <path transform={'translate(' + rearEnd + ' 0)'} d="M-14 112 H-1 L-4 117 H-15Z" fill="#2f3139" />
      {[front, back].map((x) => (
        <use key={x} href={'#' + uid + 'wheel'} x={x} y="115" />
      ))}
    </svg>
  )
}
