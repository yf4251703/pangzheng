import { useId } from 'react'
import type { Example } from '../shared/examples'

export function Seal({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <rect x="1" y="1" width="62" height="62" rx="16" fill="var(--red)" />
      <g stroke="#fffaf1" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 32Q22 13 37 17Q50 20 55 32Q42 51 27 47Q14 44 9 32Z" />
        <circle cx="32" cy="32" r="8.5" />
        <path d="m43 9-4 8m-14 30-4 8" />
      </g>
    </svg>
  )
}
export function Brand() {
  return (
    <span className="brand">
      <Seal />
      <span>旁证</span>
    </span>
  )
}
export function ExampleArt({ art }: { art: Example['art'] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const ink = '#314c44',
    paper = '#fffcf2',
    red = '#cf552f'
  const tone = {
    pen: '#ebcf9f',
    bell: '#e8b49e',
    bars: '#b1cbbf',
    sign: '#c6d0af',
    eye: '#b9ccdb',
    key: '#e8c29f',
    shelf: '#e8ca9f',
    timer: '#b3c5b8',
    seed: '#efb59e',
  }[art]
  const hatch = 'url(#p' + id + ')'
  const obj = {
    bell: (
      <g transform="rotate(13 57 55)">
        <path fill={paper} d="M52 23Q51 12 57 12T62 23" />
        <circle cx="57" cy="17" r="2.5" />
        <path d="M28 75Q38 67 38 46Q37 25 57 23Q77 23 77 46Q77 67 86 75Z" fill={paper} />
        <path d="M54 24Q40 32 42 47T35 71L47 68Q49 60 49 44T54 24Z" fill={hatch} strokeWidth=".7" />
        <path d="M38 46Q55 40 77 46M38 50Q55 44 77 50M35 64Q55 59 79 64M33 68Q55 63 81 68" strokeWidth=".85" />
        <ellipse cx="57" cy="75" rx="30" ry="6.6" fill={paper} />
        <ellipse cx="57" cy="76" rx="26.5" ry="4.2" fill={ink} />
        <path d="M51 73Q57 71 63 73L65 78Q64 86 57 86Q49 85 49 78Z" fill={red} />
        <path d="M72 22Q80 23 83 30M74 15Q87 18 90 29M33 24Q26 28 24 34M30 17Q18 23 17 34" strokeWidth="1.45" />
        <path d="M50 27Q57 22 65 28M65 33Q71 38 70 44M53 39L53 33" strokeWidth=".9" />
      </g>
    ),
    pen: (
      <g transform="rotate(-8 55 52)">
        <path d="M38 78C30 73 28 81 19 79S12 86 24 86S39 82 50 86S78 83 87 86" strokeWidth="1.45" />
        <path d="M34 79Q42 50 48 47L52 43L70 54L64 61Q49 61 34 79Z" fill={paper} />
        <path d="M34 79L53 57M45 55L63 60M36 76Q49 60 63 60" strokeWidth=".9" />
        <circle cx="53" cy="57" r="2.3" fill={ink} />
        <path fill={ink} d="M48 47L56 37L74 48L67 58Z" />
        <path fill={hatch} d="M55 37L77 8Q85 3 98 18L74 49Z" />
        <path fill={ink} d="M55 37L77 8L83 7L61 40Z" />
        <path d="M72 44L93 15" strokeWidth="1" />
        <path fill={red} d="M52 40L55 36L75 48L72 52Z" />
        <path d="M18 39H34M26 31V47M21 34L31 44M31 34L21 44" strokeWidth=".9" />
      </g>
    ),
    bars: (
      <g>
        <path d="M15 82H95M19 86H88" strokeWidth="1" />
        <path d="M21 82V63H32V82M40 82V46H51V82M60 82V54H71V82M79 82V25H90V82" fill={hatch} />
        <g transform="rotate(12 56 56)">
          <path d="M58 66L78 85Q83 89 87 84Q91 79 85 75L63 59Z" fill={ink} />
          <path d="M70 74L81 82" stroke={paper} strokeWidth=".9" />
          <circle cx="45" cy="44" r="25.5" fill={paper} />
          <circle cx="45" cy="44" r="21.5" fill={tone} fillOpacity=".35" />
          <path d="M28 55L37 40L48 45L60 29M52 30L60 29L61 37" stroke={red} strokeWidth="2.6" />
          <circle cx="37" cy="40" r="2.7" fill={paper} />
          <circle cx="48" cy="45" r="2.7" fill={paper} />
          <path d="M25 38Q28 29 35 27M59 59Q62 56 64 50" strokeWidth="1" />
        </g>
      </g>
    ),
    sign: (
      <g transform="rotate(4 55 50)">
        <path d="M51 86V14Q54 10 59 14V86Z" fill={hatch} />
        <path d="M27 21H83L95 30L83 40H27Z" fill={paper} />
        <path d="M84 45H26L16 55L26 64H84Z" fill={paper} />
        <path d="M38 31H82L76 25M82 31L76 36" stroke={red} strokeWidth="2.5" />
        <path d="M30 55H65M40 51H75M45 59H76" strokeWidth="1.25" />
        <path d="M24 86H85M45 86L36 76M46 85L45 73M64 86L71 76" />
      </g>
    ),
    eye: (
      <g>
        <path d="M11 53Q52 5 97 53Q55 96 11 53Z" fill={paper} />
        <circle cx="54" cy="52" r="19" fill={hatch} />
        <circle cx="54" cy="52" r="10" fill={ink} />
        <circle cx="59" cy="47" r="3.6" stroke="none" fill={paper} />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d="M54 23V14" transform={'rotate(' + (i - 3) * 17 + ' 54 52)'} />
        ))}
        <path d="M40 77Q59 87 82 69M54 24V12" strokeWidth="1.5" />
      </g>
    ),
    key: (
      <g transform="rotate(39 56 50)">
        <path d="M51 39V87L60 91L74 88V80H67V76H74V67H62V38Z" fill={hatch} />
        <ellipse cx="56" cy="28" rx="19" ry="17" fill={paper} />
        <path d="M56 37Q37 32 45 22Q50 18 56 23Q63 16 68 23Q74 32 56 37Z" fill={tone} />
        <path d="M52 45H62M49 49H64M50 53H64" strokeWidth="3" />
        <path d="M56 57V86M69 69L70 73" stroke={ink} strokeWidth="1" />
      </g>
    ),
    shelf: (
      <g transform="rotate(-6 50 60)">
        <path d="M16 81H99M25 81V29H38V81M38 81V18H54V81M54 81V34H63V81" fill={hatch} />
        <path d="M66 31L81 28L93 78L77 81Z" fill={paper} />
        <path
          d="M27 35H36M42 25H50M43 31H50M25 69H38M39 69H53M71 41L82 38M77 70L89 67"
          strokeWidth="2.5"
          stroke={red}
        />
      </g>
    ),
    timer: (
      <g>
        <circle cx="55" cy="57" r="31" fill={hatch} />
        <circle cx="55" cy="57" r="27" fill={paper} />
        <path d="M50 26V16H60V26M44 16H66V10H44ZM77 34L85 25M80 21L89 30" fill={ink} />
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M55 33V37" transform={'rotate(' + i * 30 + ' 55 57)'} />
        ))}
        <path d="M55 42V57L70 65" stroke={red} strokeWidth="2.4" />
        <circle cx="55" cy="57" r="2.5" fill={ink} />
        <path d="M14 44H27M6 52H23M12 60H23" />
      </g>
    ),
    seed: (
      <g>
        <path d="M30 85H80M37 89H73M55 84Q58 52 38 40" />
        <path d="M54 67Q21 65 21 30Q52 33 54 67Z" fill={hatch} />
        <path d="M52 48Q48 19 85 15Q85 46 52 48Z" fill={paper} />
        <path d="M54 62Q56 36 78 22M27 38L52 66M58 42L72 37M65 34L65 27" />
        <circle cx="28" cy="17" r="6.5" fill={red} stroke="none" />
      </g>
    ),
  }[art]
  return (
    <svg
      className="example-art"
      viewBox="0 0 110 100"
      fill="none"
      stroke={ink}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <defs>
        <pattern
          id={'p' + id}
          width="3.2"
          height="3.2"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(27)"
        >
          <path d="M1.8 0V3.2" strokeWidth=".65" />
        </pattern>
      </defs>
      <circle cx="55" cy="53" r="36" fill={tone} stroke="none" opacity=".56" />
      <path d="M12 90L95 90M18 93L79 93" strokeWidth=".6" opacity=".42" />
      {obj}
    </svg>
  )
}
