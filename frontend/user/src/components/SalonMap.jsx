import { useId } from 'react'
import { SALON_ADDRESS, SALON_MAP_URL } from '../lib/salon.js'

// Street geometry is projected from OpenStreetMap data for the streets around
// 0001 A. Walnut Street, Rainbow Village 5. The blocks are a light illustrative texture, not building
// footprints. The map stays an inline SVG so it needs no tile key, loads with
// the page, and keeps the salon palette. Google Maps handles live directions.
const BLOCK_FILLS = ['#e9e0d0', '#ece3d4', '#e5dbc9']
const BLOCK_PATHS = [
  'M20 24h48v35h-48Z M195 24h49v32h-49Z M366 19h35v31h-35Z M534 24h41v31h-41Z M245 68h52v34h-52Z M544 65h36v31h-36Z M80 120h49v24h-49Z M427 122h39v28h-39Z M596 118h44v35h-44Z M361 168h49v31h-49Z M653 169h36v24h-36Z M253 272h52v22h-52Z M74 424h39v25h-39Z',
  'M78 21h48v29h-48Z M251 16h39v23h-39Z M418 20h39v31h-39Z M599 21h48v27h-48Z M370 62h36v22h-36Z M593 66h42v27h-42Z M136 115h40v29h-40Z M476 114h52v23h-52Z M651 115h36v23h-36Z M419 162h35v23h-35Z M544 213h34v31h-34Z M600 274h51v23h-51Z',
  'M140 20h40v24h-40Z M310 24h38v23h-38Z M476 15h36v22h-36Z M708 22h43v29h-43Z M482 68h46v33h-46Z M12 119h37v22h-37Z M250 115h37v28h-37Z M538 112h40v29h-40Z M247 164h41v33h-41Z M600 164h49v26h-49Z M603 216h49v23h-49Z M24 321h37v29h-37Z',
]

const BUILDING_PATH =
  'M 370.7 110.7 L 378.3 103.6 L 388.7 112.0 L 363.0 136.2 L 352.4 127.7 L 360.9 119.7 L 357.1 116.7 L 366.8 107.6 L 370.7 110.7 Z M 310.7 83.7 L 337.9 84.3 L 337.0 121.8 L 309.7 121.3 L 310.7 83.7 Z M 311.6 122.0 L 330.4 126.2 L 326.3 145.1 L 306.0 140.5 L 311.6 122.0 Z M 352.2 143.4 L 358.0 147.1 L 367.5 153.3 L 348.9 174.9 L 338.5 187.2 L 330.9 182.3 L 323.2 177.4 L 343.8 152.0 L 352.2 143.4 Z M 722.1 272.6 L 736.2 272.5 L 736.3 294.8 L 722.3 294.9 L 722.1 272.6 Z M 681.2 219.0 L 696.3 218.7 L 697.1 255.5 L 682.0 255.8 L 681.2 219.0 Z M 697.5 217.5 L 706.4 217.5 L 706.4 235.4 L 697.5 235.4 L 697.5 217.5 Z M 703.6 245.7 L 704.2 257.3 L 698.0 257.5 L 697.4 245.9 L 703.6 245.7 Z M 704.2 244.2 L 720.6 243.2 L 721.2 250.8 L 704.8 251.7 L 704.2 244.2 Z M 16.3 256.2 L 16.3 264.5 L 27.2 264.6 L 27.2 256.2 L 16.3 256.2 Z'

const PARK_PATH = 'M350 296 H760 V470 H350 Z'
const PARK_PATHS = 'M350 296 H760 M374 316 V470 M481 313 V470'

const ROADS = [
  {
    id: 'redwood',
    casing: '#d8ccb9',
    casingWidth: 9,
    width: 5,
    d: 'M 262.0 490.0 L 262.8 396.3',
  },
  {
    id: 'cherry',
    casing: '#d8ccb9',
    casingWidth: 10,
    width: 6,
    d: 'M -11.1 400.6 L -20.0 409.1 M 112.1 490.0 L 116.6 486.1 M 116.6 486.1 L 123.8 475.1 M 123.8 475.1 L 130.4 455.9 M 130.4 455.9 L 153.9 419.4 M 153.9 419.4 L 180.8 393.5 M 180.8 393.5 L 217.6 357.5 M 217.6 357.5 L 250.2 348.5 M 250.2 348.5 L 319.9 304.8',
  },
  {
    id: 'hemlock',
    casing: '#d8ccb9',
    casingWidth: 10,
    width: 6,
    d: 'M 320.1 342.2 L 262.8 396.3 M 262.8 396.3 L 201.6 453.8 M 201.6 453.8 L 163.1 490.0',
  },
  {
    id: 'palm',
    casing: '#d8ccb9',
    casingWidth: 10,
    width: 6,
    d: 'M -20.0 297.3 L 181.8 297.3',
  },
  {
    id: 'ilang',
    casing: '#d8ccb9',
    casingWidth: 11,
    width: 7,
    d: 'M -20.0 485.8 L 70.8 401.3 M 70.8 401.3 L 124.1 349.4 M 124.1 349.4 L 181.8 297.3 M 181.8 297.3 L 238.1 243.4',
  },
  {
    id: 'acacia',
    casing: '#d8ccb9',
    casingWidth: 11,
    width: 7,
    d: 'M 196.2 242.7 L 197.5 188.6 M 197.5 188.6 L 198.4 134.6 M 198.4 134.6 L 195.2 87.5 M 195.2 87.5 L 194.6 84.7 M 194.6 84.7 L 193.2 82.6 M 193.2 82.6 L 189.7 80.5 M 189.7 80.5 L -20.0 81.9',
  },
  {
    id: 'santol',
    casing: '#d8ccb9',
    casingWidth: 11,
    width: 7,
    d: 'M 197.5 188.6 L -20.0 187.3',
  },
  {
    id: 'pomelo',
    casing: '#d8ccb9',
    casingWidth: 12,
    width: 8,
    d: 'M 421.1 248.5 L 406.4 264.6 M 709.6 203.8 L 479.5 201.9 M 479.5 201.9 L 470.0 204.3 M 470.0 204.3 L 464.2 208.8 M 464.2 208.8 L 421.1 248.5 M 733.6 204.7 L 723.4 203.8 M 723.4 203.8 L 709.6 203.8 M 376.0 202.0 L 479.5 201.9',
  },
  {
    id: 'walnut',
    casing: '#d8ccb9',
    casingWidth: 11,
    width: 7,
    d: 'M 321.2 490.0 L 320.1 342.2 M 320.1 342.2 L 319.9 304.8 M 319.9 304.8 L 320.1 281.3 M 320.1 281.3 L 321.0 278.5 M 321.0 278.5 L 331.2 246.7',
  },
  {
    id: 'makiling',
    casing: '#d8ccb9',
    casingWidth: 11,
    width: 7,
    d: 'M 429.6 100.8 L 453.4 117.6 M 453.4 117.6 L 454.7 124.9 M 454.7 124.9 L 452.2 132.0 M 452.2 132.0 L 441.0 144.5 M 441.0 144.5 L 416.6 165.9 M 416.6 165.9 L 379.5 198.3 M 379.5 198.3 L 373.5 203.6 M 373.5 203.6 L 367.7 207.9 M 367.7 207.9 L 355.0 212.5 M 355.0 212.5 L 349.4 215.7 M 349.4 215.7 L 345.1 220.1 M 345.1 220.1 L 324.7 244.3',
  },
  {
    id: 'rainbow',
    casing: '#cdbfa8',
    casingWidth: 26,
    width: 19,
    d: 'M 752.5 262.6 L 739.7 262.5 M 739.7 262.5 L 406.4 264.6 M 406.4 264.6 L 365.2 264.7 M 365.2 264.7 L 362.2 264.0 M 362.2 264.0 L 359.3 262.9 M 359.3 262.9 L 347.2 255.3 M 347.2 255.3 L 331.2 246.7 M 331.2 246.7 L 324.7 244.3 M 324.7 244.3 L 304.8 243.0 M 304.8 243.0 L 238.1 243.4 M 238.1 243.4 L 196.2 242.7 M 196.2 242.7 L -20.0 241.5 M 780.0 263.0 L 752.5 262.6',
  },
  {
    id: 'congressional',
    casing: '#cdbfa8',
    casingWidth: 28,
    width: 21,
    d: 'M 780.0 339.2 L 767.6 300.3 M 767.6 300.3 L 752.5 262.6 M 752.5 262.6 L 733.6 204.7 M 733.6 204.7 L 717.7 151.8 M 717.7 151.8 L 690.5 60.9 M 690.5 60.9 L 683.7 52.3 M 683.7 52.3 L 683.1 61.7 M 683.7 52.3 L 682.8 49.0 M 682.8 49.0 L 675.6 29.5 M 675.6 29.5 L 653.8 -20.0',
  },
]

const roadLabel = {
  fill: '#746650',
  fontFamily: 'Jost, system-ui, sans-serif',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '2.2px',
  paintOrder: 'stroke',
  stroke: '#f3ecdf',
  strokeWidth: 4,
}

const ROAD_LABELS = [
  { text: 'A. WALNUT ST', x: 500, y: 267 },
  { text: 'CONGRESSIONAL RD EXT', x: 690, y: 340, rotate: -90 },
  { text: 'ACACIA', x: 190, y: 160, rotate: -90 },
  { text: 'SANTOL', x: 100, y: 192 },
  { text: 'POMELO', x: 520, y: 208 },
  { text: 'PALM', x: 38, y: 300 },
  { text: 'ILANG-ILANG', x: 120, y: 350, rotate: -42 },
  { text: 'CHERRY', x: 270, y: 345, rotate: -40 },
  { text: 'HEMLOCK', x: 195, y: 450, rotate: -40 },
  { text: 'RED WOOD', x: 270, y: 462, rotate: -90 },
  { text: 'MAKILING ST', x: 380, y: 200, rotate: -55 },
]

const SMALL_LABELS = [
  { text: 'BAGUMBONG HIGH SCHOOL', x: 70, y: 420 },
  { text: 'PALMARIS RESORT', x: 390, y: 420, fill: '#7c8f70' },
]

const PIN = { x: 331.5, y: 246.8 }
const LABEL_BOX = { x: 355, y: 70, width: 168, height: 44 }

function SalonMap({ className = '' }) {
  const mapId = useId()
  const titleId = `${mapId}-title`
  const descriptionId = `${mapId}-description`

  return (
    <figure
      className={`salon-map flex h-full min-h-[340px] flex-col overflow-hidden rounded-[18px] border border-[rgba(212,180,92,0.32)] bg-[#12100c] ${className}`}
    >
      <div className="relative min-h-[250px] flex-1 bg-[#f3ecdf] sm:min-h-[310px]">
        <svg
          aria-describedby={descriptionId}
          aria-labelledby={titleId}
          className="absolute inset-0 size-full"
          focusable="false"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          viewBox="0 0 760 470"
        >
          <title id={titleId}>Illustrated map to Royalty Hair and Nails Studio</title>
          <desc id={descriptionId}>
            A stylized map of Barangay 171, Caloocan, showing A. Walnut Street,
            Congressional Road Extension, Makiling Street, and nearby streets. A gold
            crown pin marks Royalty Hair and Nails Studio at 0001 A. Walnut Street,
            Rainbow Village 5.
          </desc>

          <rect fill="#f3ecdf" height="470" width="760" />

          {/* The park and block texture sit under the roads so the road strokes
              read as one continuous map. */}
          {BLOCK_PATHS.map((path, index) => (
            <path
              d={path}
              fill={BLOCK_FILLS[index]}
              key={BLOCK_FILLS[index]}
              stroke="#d8ccb9"
              strokeWidth="1"
            />
          ))}
          <path d={BUILDING_PATH} fill="#e9e0d0" stroke="#d8ccb9" strokeWidth="1" />
          <path d={PARK_PATH} fill="#dce7d3" />
          <path
            d={PARK_PATHS}
            fill="none"
            stroke="#c6d6b9"
            strokeLinecap="round"
            strokeWidth="4"
          />
          <circle cx="481" cy="457" fill="none" r="17" stroke="#c6d6b9" strokeWidth="4" />
          <g fill="#c2d3b4">
            <circle cx="400" cy="350" r="5" />
            <circle cx="455" cy="382" r="4" />
            <circle cx="600" cy="345" r="6" />
            <circle cx="680" cy="400" r="5" />
            <circle cx="560" cy="440" r="4" />
          </g>

          {ROADS.map((road) => (
            <g
              fill="none"
              key={road.id}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={road.d} stroke={road.casing} strokeWidth={road.casingWidth} />
              <path d={road.d} stroke="#fbf7ef" strokeWidth={road.width} />
            </g>
          ))}

          <g {...roadLabel}>
            {ROAD_LABELS.map(({ text, x, y, rotate = 0 }) => (
              <text
                key={text}
                transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
                x={x}
                y={y}
              >
                {text}
              </text>
            ))}
          </g>

          <g {...roadLabel} fontSize="9" letterSpacing="1.6px" opacity="0.8">
            {SMALL_LABELS.map(({ text, x, y, fill = '#8b7b63' }) => (
              <text fill={fill} key={text} x={x} y={y}>
                {text}
              </text>
            ))}
          </g>

          <g
            fill="#8b7b63"
            fontFamily="Jost, system-ui, sans-serif"
            fontSize="9"
            fontWeight="600"
            letterSpacing="3px"
          >
            <text opacity="0.78" x="560" y="48">
              BARANGAY 171
            </text>
            <text opacity="0.65" x="22" y="34">
              CALOOCAN
            </text>
          </g>

          <g transform="translate(690 48)" aria-hidden="true">
            <circle fill="#fbf7ef" r="18" stroke="#d4c6b0" strokeWidth="1.5" />
            <path d="M0 -12 L4.5 3 L0 0.5 L-4.5 3 Z" fill="#8b7655" />
            <text
              fill="#8b7655"
              fontFamily="Jost, system-ui, sans-serif"
              fontSize="8"
              fontWeight="700"
              textAnchor="middle"
              x="0"
              y="-22"
            >
              N
            </text>
          </g>

          <g transform={`translate(${LABEL_BOX.x} ${LABEL_BOX.y})`}>
            <rect fill="#18140f" height={LABEL_BOX.height} rx="10" width={LABEL_BOX.width} />
            <rect
              fill="none"
              height={LABEL_BOX.height - 1}
              rx="9.5"
              stroke="#c5a15b"
              strokeOpacity="0.55"
              width={LABEL_BOX.width - 1}
              x="0.5"
              y="0.5"
            />
            <text
              fill="#d6b77a"
              fontFamily="Jost, system-ui, sans-serif"
              fontSize="8"
              fontWeight="600"
              letterSpacing="2.5px"
              x="14"
              y="17"
            >
              SALON
            </text>
            <text
              fill="#f5f2ed"
              fontFamily="Cormorant Garamond, Georgia, serif"
              fontSize="19"
              fontWeight="600"
              x="13"
              y="35"
            >
              Royalty
            </text>
          </g>
          <path
            d={`M${LABEL_BOX.x} ${LABEL_BOX.y + 22} H${LABEL_BOX.x - 14} L${PIN.x + 4} ${PIN.y - 26}`}
            fill="none"
            stroke="#c5a15b"
            strokeLinecap="round"
            strokeWidth="1.5"
          />

          <g transform={`translate(${PIN.x} ${PIN.y})`} aria-hidden="true">
            <circle cx="0" cy="-44" fill="#c5a15b" opacity="0.12" r="54" />
            <circle
              cx="0"
              cy="-44"
              fill="none"
              opacity="0.55"
              r="41"
              stroke="#c5a15b"
              strokeDasharray="2 6"
            />
            <path
              d="M0 0 C-8 -12 -29 -29 -29 -50 A29 29 0 0 1 29 -50 C29 -29 8 -12 0 0Z"
              fill="#18140f"
              stroke="#c5a15b"
              strokeWidth="2.5"
            />
            <circle cx="0" cy="-50" fill="#c5a15b" r="20" />
            <path
              d="M-10 -45 L-7 -55 L-2 -49 L0 -58 L2 -49 L7 -55 L10 -45 Z"
              fill="#18140f"
            />
            <rect fill="#18140f" height="3.5" rx="1" width="21" x="-10.5" y="-43" />
          </g>
        </svg>
      </div>

      <figcaption className="flex flex-col gap-3 border-t border-[rgba(212,180,92,0.32)] p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:p-5">
        <div className="min-w-0">
          <p className="salon-map__eyebrow m-0 text-[10px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
            Find the studio
          </p>
          <p className="m-0 mt-1 text-[12px] leading-[1.6] text-[#d8d2c8]">
            {SALON_ADDRESS.line1}, {SALON_ADDRESS.line2}
          </p>
          <p className="m-0 mt-1 text-[10px] text-[#9f988c]">
            Illustrated guide — not to scale. Street layout based on{' '}
            <a
              className="underline underline-offset-2 transition-colors hover:text-[#d8d2c8]"
              href="https://www.openstreetmap.org/copyright"
              rel="noreferrer"
              target="_blank"
            >
              OpenStreetMap
            </a>
            .
          </p>
        </div>
        <a
          className="salon-map__directions inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[rgba(212,180,92,0.55)] px-4 py-2 text-[10px] font-bold tracking-[0.12em] text-[var(--gold)] uppercase no-underline transition-colors hover:bg-[rgba(212,180,92,0.12)]"
          href={SALON_MAP_URL}
          rel="noreferrer"
          target="_blank"
        >
          Open in Google Maps
          <svg
            aria-hidden="true"
            className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]"
            viewBox="0 0 24 24"
          >
            <path d="M7 17 17 7M9 7h8v8" />
          </svg>
        </a>
      </figcaption>
    </figure>
  )
}

export default SalonMap
