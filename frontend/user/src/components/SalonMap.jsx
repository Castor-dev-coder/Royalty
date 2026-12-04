import { useId } from 'react'
import { SALON_ADDRESS, SALON_MAP_URL } from '../lib/salon.js'

// Hand-drawn neighbourhood guide. This is deliberately an inline SVG rather
// than a tile embed: it needs no third-party map key, loads with the page, and
// keeps the salon palette. The Google Maps link below handles live directions.
const CITY_BLOCKS = [
  [18, 22, 58, 38],
  [18, 72, 58, 48],
  [18, 132, 58, 52],
  [18, 198, 58, 72],
  [134, 22, 44, 40],
  [188, 22, 54, 40],
  [252, 22, 42, 56],
  [134, 82, 44, 48],
  [188, 82, 54, 48],
  [252, 82, 42, 42],
  [134, 145, 46, 42],
  [190, 145, 55, 42],
  [255, 145, 42, 42],
  [134, 205, 44, 62],
  [188, 205, 52, 46],
  [250, 205, 48, 58],
  [363, 22, 50, 40],
  [426, 22, 54, 40],
  [493, 22, 56, 40],
  [562, 22, 54, 40],
  [629, 22, 47, 40],
  [363, 82, 46, 45],
  [422, 82, 52, 45],
  [487, 82, 56, 45],
  [556, 82, 54, 45],
  [623, 82, 53, 45],
  [360, 172, 44, 46],
  [417, 172, 48, 42],
  [478, 172, 55, 52],
  [546, 172, 50, 44],
  [610, 172, 68, 46],
  [20, 345, 58, 42],
  [20, 400, 58, 50],
  [96, 340, 58, 46],
  [174, 330, 48, 46],
  [236, 330, 50, 42],
  [300, 326, 48, 44],
  [362, 322, 48, 46],
  [174, 397, 54, 46],
  [240, 397, 58, 52],
  [312, 397, 62, 50],
]

const BLOCK_FILLS = ['#e9e0d0', '#ece3d4', '#e5dbc9']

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

function SalonMap({ className = '' }) {
  const mapId = useId()
  const titleId = `${mapId}-title`
  const descriptionId = `${mapId}-description`

  return (
    <figure
      className={`flex h-full min-h-[340px] flex-col overflow-hidden rounded-[18px] border border-[rgba(212,180,92,0.32)] bg-[#12100c] ${className}`}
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
            A stylized map of Barangay 171, Caloocan, showing Rainbow Avenue and nearby
            streets. A gold crown pin marks Royalty Hair and Nails Studio at 35 Rainbow
            Avenue.
          </desc>

          <rect fill="#f3ecdf" height="470" width="760" />

          {/* Park and neighbourhood blocks sit under the roads so the road
              strokes read as a continuous map. */}
          <path
            d="M420 346 Q512 326 602 338 T760 320 L760 470 L420 470 Z"
            fill="#dce7d3"
          />
          <path
            d="M456 426 Q532 392 608 411 T758 390"
            fill="none"
            stroke="#c6d6b9"
            strokeWidth="5"
          />
          <path
            d="M516 350 Q550 392 546 454"
            fill="none"
            stroke="#c6d6b9"
            strokeWidth="4"
          />
          <g fill="#c2d3b4">
            <circle cx="492" cy="366" r="9" />
            <circle cx="518" cy="382" r="6" />
            <circle cx="578" cy="356" r="7" />
            <circle cx="618" cy="382" r="9" />
            <circle cx="662" cy="352" r="6" />
            <circle cx="704" cy="390" r="8" />
            <circle cx="580" cy="430" r="6" />
            <circle cx="646" cy="440" r="8" />
          </g>
          <g fill="none" stroke="#d1ddc7" strokeWidth="1.5">
            <circle cx="492" cy="366" r="14" />
            <circle cx="618" cy="382" r="14" />
            <circle cx="704" cy="390" r="13" />
          </g>

          <g stroke="#d8ccb9" strokeWidth="1">
            {CITY_BLOCKS.map(([x, y, width, height], index) => (
              <rect
                fill={BLOCK_FILLS[index % BLOCK_FILLS.length]}
                height={height}
                key={`${x}-${y}`}
                rx="3"
                width={width}
                x={x}
                y={y}
              />
            ))}
          </g>

          {/* Minor streets */}
          <g fill="none" strokeLinecap="round">
            <path d="M0 360 L198 470" stroke="#d7cab5" strokeWidth="13" />
            <path d="M0 360 L198 470" stroke="#fbf7ef" strokeWidth="8" />
            <path d="M0 392 L270 470" stroke="#d7cab5" strokeWidth="14" />
            <path d="M0 392 L270 470" stroke="#fbf7ef" strokeWidth="9" />
            <path d="M116 300 L260 470" stroke="#d3c5ae" strokeWidth="18" />
            <path d="M116 300 L260 470" stroke="#fbf7ef" strokeWidth="12" />
          </g>

          {/* Main streets */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M104 -10 L104 305" stroke="#d4c6b0" strokeWidth="21" />
            <path d="M104 -10 L104 305" stroke="#fbf7ef" strokeWidth="15" />
            <path d="M330 -10 L441 275" stroke="#d4c6b0" strokeWidth="21" />
            <path d="M330 -10 L441 275" stroke="#fbf7ef" strokeWidth="15" />
            <path d="M330 150 L700 156" stroke="#d4c6b0" strokeWidth="19" />
            <path d="M330 150 L700 156" stroke="#fbf7ef" strokeWidth="13" />
            <path d="M0 308 L760 256" stroke="#cdbfa8" strokeWidth="35" />
            <path d="M0 308 L760 256" stroke="#fbf7ef" strokeWidth="28" />
            <path d="M700 -8 L700 478" stroke="#cdbfa8" strokeWidth="31" />
            <path d="M700 -8 L700 478" stroke="#fbf7ef" strokeWidth="24" />
          </g>

          <g {...roadLabel}>
            <text transform="rotate(-4 176 287)" x="176" y="287">
              RAINBOW AVE
            </text>
            <text transform="translate(714 388) rotate(-90)" x="0" y="0">
              CONGRESSIONAL RD EXT
            </text>
            <text transform="translate(95 196) rotate(-90)" x="0" y="0">
              ACACIA
            </text>
            <text transform="rotate(69 367 92)" x="367" y="92">
              MABINI ST
            </text>
            <text transform="rotate(1 558 141)" x="558" y="141">
              POMELO
            </text>
          </g>

          <g {...roadLabel} fontSize="9" letterSpacing="1.6px" opacity="0.8">
            <text transform="rotate(16 64 405)" x="64" y="405">
              CHERRY
            </text>
            <text transform="rotate(30 45 375)" x="45" y="375">
              HEMLOCK
            </text>
            <text transform="rotate(50 158 350)" x="158" y="350">
              ILANG-ILANG
            </text>
          </g>

          <g
            fill="#8b7b63"
            fontFamily="Jost, system-ui, sans-serif"
            fontSize="9"
            fontWeight="600"
            letterSpacing="3px"
          >
            <text opacity="0.78" x="512" y="64">
              BARANGAY 171
            </text>
            <text opacity="0.65" x="22" y="34">
              CALOOCAN
            </text>
            <text fill="#7c8f70" letterSpacing="2px" opacity="0.9" x="568" y="414">
              PALMARIS
            </text>
          </g>

          <g transform="translate(626 44)" aria-hidden="true">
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

          {/* A small cross-street label makes the pin's location legible
              without relying on the tiny SVG text alone. */}
          <g transform="translate(483 178)">
            <rect fill="#18140f" height="48" rx="10" width="168" />
            <rect
              fill="none"
              height="47"
              rx="9.5"
              stroke="#c5a15b"
              strokeOpacity="0.55"
              width="167"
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
              y="19"
            >
              SALON
            </text>
            <text
              fill="#f5f2ed"
              fontFamily="Cormorant Garamond, Georgia, serif"
              fontSize="20"
              fontWeight="600"
              x="13"
              y="39"
            >
              Royalty
            </text>
          </g>
          <path
            d="M483 204 H461 L444 228"
            fill="none"
            stroke="#c5a15b"
            strokeLinecap="round"
            strokeWidth="1.5"
          />

          <g transform="translate(440 278)" aria-hidden="true">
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
          <p className="m-0 text-[10px] font-semibold tracking-[0.18em] text-[var(--gold)] uppercase">
            Find the studio
          </p>
          <p className="m-0 mt-1 text-[12px] leading-[1.6] text-[#d8d2c8]">
            {SALON_ADDRESS.line1}, {SALON_ADDRESS.line2}
          </p>
          <p className="m-0 mt-1 text-[10px] text-[#9f988c]">
            Illustrated guide — not to scale.
          </p>
        </div>
        <a
          className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[rgba(212,180,92,0.55)] px-4 py-2 text-[10px] font-bold tracking-[0.12em] text-[var(--gold)] uppercase no-underline transition-colors hover:bg-[rgba(212,180,92,0.12)]"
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
