import { useId, useState } from 'react';
import type { DrinkCategory, DrinkVisualSpec } from '../types/kavezo';

interface DrinkVisualProps {
  name: string;
  category: DrinkCategory;
  image?: string;
  visual: DrinkVisualSpec['variant'];
  className?: string;
}

interface Palette {
  bgFrom: string;
  bgTo: string;
  liquidTop: string;
  liquidBottom: string;
  foam?: string;
  cupFill?: string;
  strawColor?: string;
  vessel: 'demitasse' | 'mug' | 'tall-glass' | 'frappee' | 'mojito' | 'shake';
  latteArt?: 'heart' | 'tulip' | 'rosetta' | 'crema-ring';
  garnish?:
    | 'cocoa'
    | 'caramel'
    | 'choco'
    | 'white-curls'
    | 'mint-lime'
    | 'berry'
    | 'mango'
    | 'peach'
    | 'apple'
    | 'marshmallow'
    | 'oreo'
    | 'ice'
    | 'hazelnut'
    | 'orange'
    | 'kiwi'
    | 'beans'
    | 'vanilla-bean';
}

const PALETTES: Record<DrinkVisualSpec['variant'], Palette> = {
  espresso: {
    bgFrom: '#F4EBE0',
    bgTo: '#E8DAC6',
    liquidTop: '#9A5421',
    liquidBottom: '#2B140A',
    foam: '#D48A45',
    cupFill: '#EFE6D8',
    vessel: 'demitasse',
    latteArt: 'crema-ring',
    garnish: 'beans',
  },
  doppio: {
    bgFrom: '#F3EAD8',
    bgTo: '#E9DCC6',
    liquidTop: '#8E491B',
    liquidBottom: '#241007',
    foam: '#BF7637',
    cupFill: '#FBF7F0',
    vessel: 'demitasse',
    latteArt: 'crema-ring',
    garnish: 'beans',
  },
  macchiato: {
    bgFrom: '#F5ECE0',
    bgTo: '#E9D8C4',
    liquidTop: '#7B3F1A',
    liquidBottom: '#2D1409',
    foam: '#FFFDF8',
    cupFill: '#E6D6C3',
    vessel: 'demitasse',
    latteArt: 'heart',
  },
  americano: {
    bgFrom: '#F2E8DB',
    bgTo: '#E5D5C1',
    liquidTop: '#3E2215',
    liquidBottom: '#1A0B05',
    foam: '#6E4228',
    cupFill: '#B83B14',
    vessel: 'mug',
    latteArt: 'crema-ring',
    garnish: 'beans',
  },
  cappuccino: {
    bgFrom: '#F3EAD8',
    bgTo: '#E9DCC6',
    liquidTop: '#BA8355',
    liquidBottom: '#653A20',
    foam: '#FFF8F0',
    cupFill: '#FAF6EF',
    vessel: 'mug',
    latteArt: 'rosetta',
    garnish: 'cocoa',
  },
  latte: {
    bgFrom: '#F4ECDF',
    bgTo: '#EADBC7',
    liquidTop: '#D4A57B',
    liquidBottom: '#9E683E',
    foam: '#FFF9F3',
    cupFill: '#F8EFE3',
    vessel: 'mug',
    latteArt: 'tulip',
  },
  hazelnut: {
    bgFrom: '#F3EAD8',
    bgTo: '#E9DCC6',
    liquidTop: '#C99464',
    liquidBottom: '#8C5932',
    foam: '#FFF7ED',
    cupFill: '#EEDCC8',
    vessel: 'mug',
    latteArt: 'rosetta',
    garnish: 'hazelnut',
  },
  butterscotch: {
    bgFrom: '#F6ECD8',
    bgTo: '#EAD8BA',
    liquidTop: '#E29E44',
    liquidBottom: '#A35E1C',
    foam: '#FFF7EA',
    cupFill: '#E8B87E',
    vessel: 'mug',
    latteArt: 'heart',
    garnish: 'caramel',
  },
  vanilla: {
    bgFrom: '#F7EFE3',
    bgTo: '#EDE0CE',
    liquidTop: '#DFC39D',
    liquidBottom: '#AE7E4F',
    foam: '#FFFCF8',
    cupFill: '#FAF6EF',
    vessel: 'mug',
    latteArt: 'rosetta',
    garnish: 'vanilla-bean',
  },
  'caramel-macchiato': {
    bgFrom: '#F3EAD8',
    bgTo: '#E9DCC6',
    liquidTop: '#8A4C25',
    liquidBottom: '#F5E7D3',
    foam: '#FFF8F0',
    cupFill: '#F3E5D5',
    vessel: 'mug',
    garnish: 'caramel',
  },
  'dark-mocha': {
    bgFrom: '#F2E8D8',
    bgTo: '#E7D8C5',
    liquidTop: '#4A2416',
    liquidBottom: '#261009',
    foam: '#FFFDF9',
    cupFill: '#3D1F12',
    vessel: 'mug',
    garnish: 'choco',
  },
  'white-mocha': {
    bgFrom: '#F5EFE6',
    bgTo: '#EAE0D2',
    liquidTop: '#DFC5A7',
    liquidBottom: '#B58D65',
    foam: '#FFFFFF',
    cupFill: '#EFE6DA',
    vessel: 'mug',
    latteArt: 'heart',
    garnish: 'white-curls',
  },
  'hot-chocolate': {
    bgFrom: '#F3E7DA',
    bgTo: '#E6D4C1',
    liquidTop: '#5B2B1A',
    liquidBottom: '#34160C',
    foam: '#F9E8D9',
    cupFill: '#9E310F',
    vessel: 'mug',
    garnish: 'marshmallow',
  },

  'iced-americano': {
    bgFrom: '#F4ECE2',
    bgTo: '#E8DAC8',
    liquidTop: '#3E2012',
    liquidBottom: '#190A04',
    strawColor: '#361C11',
    vessel: 'tall-glass',
    garnish: 'ice',
  },
  'iced-latte': {
    bgFrom: '#F3EAD8',
    bgTo: '#E9DCC6',
    liquidTop: '#844F2A',
    liquidBottom: '#EFE2D1',
    strawColor: '#361C11',
    vessel: 'tall-glass',
    garnish: 'ice',
  },
  'iced-cappuccino': {
    bgFrom: '#F4ECE0',
    bgTo: '#E9DAC6',
    liquidTop: '#8F5732',
    liquidBottom: '#EBD6BE',
    foam: '#FFF9F2',
    strawColor: '#6D3E23',
    vessel: 'tall-glass',
    garnish: 'cocoa',
  },
  'iced-hazelnut': {
    bgFrom: '#F3EAD8',
    bgTo: '#E9DCC6',
    liquidTop: '#965F35',
    liquidBottom: '#EAD3BA',
    strawColor: '#4A2B18',
    vessel: 'tall-glass',
    garnish: 'hazelnut',
  },
  'iced-butterscotch': {
    bgFrom: '#F6ECD8',
    bgTo: '#EAD7BB',
    liquidTop: '#D28733',
    liquidBottom: '#F3DFC3',
    strawColor: '#B8621B',
    vessel: 'tall-glass',
    garnish: 'caramel',
  },
  'iced-vanilla': {
    bgFrom: '#F6EFE4',
    bgTo: '#ECE0CE',
    liquidTop: '#AE7D51',
    liquidBottom: '#F7EDE0',
    strawColor: '#8B6240',
    vessel: 'tall-glass',
    garnish: 'vanilla-bean',
  },
  'iced-mocha': {
    bgFrom: '#F2E8DA',
    bgTo: '#E6D6C3',
    liquidTop: '#4A2215',
    liquidBottom: '#A6785A',
    strawColor: '#2B130B',
    vessel: 'tall-glass',
    garnish: 'choco',
  },

  'caramel-frappee': {
    bgFrom: '#F3EAD8',
    bgTo: '#E8D9C3',
    liquidTop: '#B87A45',
    liquidBottom: '#7E4A22',
    foam: '#FFFDF8',
    strawColor: '#B83B14',
    vessel: 'frappee',
    garnish: 'caramel',
  },
  'choco-crusher': {
    bgFrom: '#F1E7D7',
    bgTo: '#E5D5C1',
    liquidTop: '#562A1B',
    liquidBottom: '#2B130B',
    foam: '#F8ECE0',
    strawColor: '#361C11',
    vessel: 'frappee',
    garnish: 'choco',
  },
  'hazelnut-mocha-frappee': {
    bgFrom: '#F3E9DB',
    bgTo: '#E7D6C2',
    liquidTop: '#7B472B',
    liquidBottom: '#3F2014',
    foam: '#FFFBF5',
    strawColor: '#6D3B20',
    vessel: 'frappee',
    garnish: 'hazelnut',
  },
  'blood-orange-frappee': {
    bgFrom: '#F7EAE0',
    bgTo: '#EED6C2',
    liquidTop: '#EE6D33',
    liquidBottom: '#BD3E16',
    foam: '#FFF8F2',
    strawColor: '#C84218',
    vessel: 'frappee',
    garnish: 'orange',
  },
  'oreo-frappee': {
    bgFrom: '#F2E9DF',
    bgTo: '#E5D9CA',
    liquidTop: '#7B675B',
    liquidBottom: '#3B2C24',
    foam: '#FFFDF9',
    strawColor: '#2B1E18',
    vessel: 'frappee',
    garnish: 'oreo',
  },
  'strawberry-frappee': {
    bgFrom: '#F7EAE8',
    bgTo: '#EED8D5',
    liquidTop: '#E98796',
    liquidBottom: '#CE576B',
    foam: '#FFF9FA',
    strawColor: '#D4425B',
    vessel: 'frappee',
    garnish: 'berry',
  },

  'passion-melon-mojito': {
    bgFrom: '#F5ECD7',
    bgTo: '#ECE0C5',
    liquidTop: '#F7C948',
    liquidBottom: '#E0911E',
    strawColor: '#C79F6E',
    vessel: 'mojito',
    garnish: 'mango',
  },
  'green-apple-mojito': {
    bgFrom: '#EDF2E2',
    bgTo: '#DEE8CE',
    liquidTop: '#9AD466',
    liquidBottom: '#5FA735',
    strawColor: '#3D7E26',
    vessel: 'mojito',
    garnish: 'apple',
  },
  'bluelagoon-mojito': {
    bgFrom: '#E8F1F5',
    bgTo: '#D7E7F0',
    liquidTop: '#4EC2E8',
    liquidBottom: '#167DB5',
    strawColor: '#13608B',
    vessel: 'mojito',
    garnish: 'mint-lime',
  },
  'virgin-mojito': {
    bgFrom: '#EEF3E9',
    bgTo: '#DFEBDC',
    liquidTop: '#D8EED5',
    liquidBottom: '#9BD292',
    strawColor: '#488844',
    vessel: 'mojito',
    garnish: 'mint-lime',
  },
  'kiwi-mojito': {
    bgFrom: '#EDF2E2',
    bgTo: '#DEE8CE',
    liquidTop: '#A4CF4B',
    liquidBottom: '#5D8E1D',
    strawColor: '#476E15',
    vessel: 'mojito',
    garnish: 'kiwi',
  },

  'raspberry-tea': {
    bgFrom: '#F6E8E8',
    bgTo: '#ECD6D7',
    liquidTop: '#CC2F47',
    liquidBottom: '#8C1528',
    strawColor: '#7C1324',
    vessel: 'tall-glass',
    garnish: 'berry',
  },
  'mango-tea': {
    bgFrom: '#F7EDE0',
    bgTo: '#EFE0CA',
    liquidTop: '#F2A92C',
    liquidBottom: '#D47613',
    strawColor: '#A65B0F',
    vessel: 'tall-glass',
    garnish: 'mango',
  },
  'peach-tea': {
    bgFrom: '#F6EBE0',
    bgTo: '#EEDCCC',
    liquidTop: '#EB9750',
    liquidBottom: '#C86424',
    strawColor: '#A34E18',
    vessel: 'tall-glass',
    garnish: 'peach',
  },

  'strawberry-shake': {
    bgFrom: '#F7EAE9',
    bgTo: '#EED8D7',
    liquidTop: '#F3B4BE',
    liquidBottom: '#DF7D8F',
    foam: '#FFF9FA',
    strawColor: '#CE425B',
    vessel: 'shake',
    garnish: 'berry',
  },
  'mango-shake': {
    bgFrom: '#F7EEDF',
    bgTo: '#EFE0CA',
    liquidTop: '#FAC857',
    liquidBottom: '#E4981D',
    foam: '#FFFBF2',
    strawColor: '#D67C0D',
    vessel: 'shake',
    garnish: 'mango',
  },
  'green-apple-shake': {
    bgFrom: '#EEF2E4',
    bgTo: '#E1E9D2',
    liquidTop: '#BDE08E',
    liquidBottom: '#8CC054',
    foam: '#FAFFF5',
    strawColor: '#5C982F',
    vessel: 'shake',
    garnish: 'apple',
  },
  'chocolate-shake': {
    bgFrom: '#F2E8DD',
    bgTo: '#E6D8C7',
    liquidTop: '#7B4930',
    liquidBottom: '#4A2516',
    foam: '#FAF0E6',
    strawColor: '#3D1E12',
    vessel: 'shake',
    garnish: 'choco',
  },
};

export function DrinkVisual({ name, category, image, visual, className = '' }: DrinkVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const uid = useId().replace(/:/g, '');

  if (image && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#EFE7DA] ${className}`}>
        <img
          src={image}
          alt={`${name} — ${category} at KÁVÉZÓ`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  const p = PALETTES[visual] ?? PALETTES.latte;
  const gradId = `grad-${visual}-${uid}`;
  const cupShadeId = `cup-${visual}-${uid}`;
  const cupColor = p.cupFill ?? '#FAF6EF';
  const straw = p.strawColor ?? '#361C11';

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 35%, rgba(255,255,255,0.45) 0%, transparent 62%), linear-gradient(155deg, ${p.bgFrom} 0%, ${p.bgTo} 100%)`,
      }}
      role="img"
      aria-label={`${name} — ${category}`}
    >
      <div className="pointer-events-none absolute inset-x-4 bottom-2.5 h-5 rounded-full bg-[#361C11]/12 blur-md" />
      <svg
        viewBox="0 0 180 180"
        className="h-[88%] w-[88%] drop-shadow-sm transition-transform duration-500 ease-out group-hover:scale-[1.05]"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.liquidTop} />
            <stop offset="100%" stopColor={p.liquidBottom} />
          </linearGradient>
          <linearGradient id={cupShadeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={cupColor} />
            <stop offset="75%" stopColor={cupColor} />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        {p.vessel === 'demitasse' && (
          <g>
            {/* Saucer */}
            <ellipse cx="90" cy="138" rx="54" ry="12" fill="#FDFBF7" stroke="#DFD4C3" strokeWidth="1.5" />
            <ellipse cx="90" cy="136" rx="34" ry="7" fill="#EFE6D8" />
            {/* Handle */}
            <path d="M126 86 C144 86, 144 114, 124 116" fill="none" stroke={cupColor} strokeWidth="8" strokeLinecap="round" />
            <path d="M126 86 C144 86, 144 114, 124 116" fill="none" stroke="#D2C3AF" strokeWidth="1.5" strokeLinecap="round" />
            {/* Cup */}
            <path
              d="M52 74 L128 74 C128 118, 114 134, 90 134 C66 134, 52 118, 52 74 Z"
              fill={`url(#${cupShadeId})`}
              stroke="#D2C3AF"
              strokeWidth="1.5"
            />
            {/* Coffee crema */}
            <ellipse cx="90" cy="74" rx="36" ry="11" fill={`url(#${gradId})`} />
            {p.latteArt === 'crema-ring' && (
              <ellipse cx="90" cy="74" rx="28" ry="7.5" fill="none" stroke={p.foam ?? '#C8803F'} strokeWidth="2.5" opacity="0.8" />
            )}
            {p.latteArt === 'heart' && (
              <path
                d="M90 79 C84 74, 80 71, 84 68 C87 66, 90 69, 90 71 C90 69, 93 66, 96 68 C100 71, 96 74, 90 79 Z"
                fill={p.foam ?? '#FFFDF8'}
              />
            )}
            {p.garnish === 'beans' && (
              <g fill="#422110">
                <ellipse cx="53" cy="139" rx="5" ry="3.2" transform="rotate(-18 53 139)" />
                <ellipse cx="64" cy="142" rx="4.8" ry="3" transform="rotate(14 64 142)" />
              </g>
            )}
          </g>
        )}

        {p.vessel === 'mug' && (
          <g>
            {/* Steam wisps */}
            <path d="M74 42 C70 32, 78 26, 74 16" fill="none" stroke="#C5B5A2" strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
            <path d="M94 38 C90 28, 98 22, 94 12" fill="none" stroke="#C5B5A2" strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
            {/* Saucer */}
            <ellipse cx="86" cy="146" rx="48" ry="9" fill="#E6DAC8" opacity="0.6" />
            {/* Mug handle */}
            <path d="M125 76 C146 76, 146 116, 123 118" fill="none" stroke={cupColor} strokeWidth="9" strokeLinecap="round" />
            <path d="M125 76 C146 76, 146 116, 123 118" fill="none" stroke="#D5C5B2" strokeWidth="1.5" strokeLinecap="round" />
            {/* Mug body */}
            <path
              d="M46 62 L126 62 L122 130 C121 140, 108 145, 86 145 C64 145, 51 140, 50 130 Z"
              fill={cupColor}
              stroke="#D5C5B2"
              strokeWidth="1.5"
            />
            {/* Liquid rim / visible crema */}
            <path
              d="M51 70 L121 70 L118 128 C117 135, 106 139, 86 139 C66 139, 55 135, 54 128 Z"
              fill={`url(#${gradId})`}
              opacity={cupColor === '#B83B14' || cupColor === '#3D1F12' || cupColor === '#9E310F' ? 0.12 : 0.88}
            />
            {/* Foam top */}
            <ellipse cx="86" cy="64" rx="38" ry="12" fill={p.foam ?? p.liquidTop} stroke="#E4D8C7" strokeWidth="1" />
            {p.latteArt === 'tulip' && (
              <g fill="#B37A4C" opacity="0.72">
                <ellipse cx="86" cy="64" rx="22" ry="6" fill="none" stroke="#A66B3F" strokeWidth="1.8" />
                <path d="M86 70 C79 66, 77 61, 82 59 C84 58, 86 60, 86 62 C86 60, 88 58, 90 59 C95 61, 93 66, 86 70 Z" />
              </g>
            )}
            {p.latteArt === 'rosetta' && (
              <g stroke="#9D6237" strokeWidth="1.6" fill="none" opacity="0.75">
                <path d="M68 64 Q86 56 104 64" />
                <path d="M74 66 Q86 60 98 66" />
                <path d="M80 68 Q86 64 92 68" />
              </g>
            )}
            {p.latteArt === 'heart' && (
              <path
                d="M86 69 C80 65, 76 61, 80 58 C83 56, 86 59, 86 61 C86 59, 89 56, 92 58 C96 61, 92 65, 86 69 Z"
                fill="#A86939"
                opacity="0.75"
              />
            )}
            {p.garnish === 'cocoa' && (
              <g fill="#5C2E14" opacity="0.72">
                <circle cx="80" cy="62" r="1.5" /><circle cx="88" cy="65" r="1.8" /><circle cx="95" cy="61" r="1.4" />
                <circle cx="74" cy="65" r="1.2" /><circle cx="85" cy="59" r="1.3" /><circle cx="92" cy="67" r="1.2" />
              </g>
            )}
            {p.garnish === 'caramel' && (
              <path d="M62 63 Q74 58 86 63 T110 62" fill="none" stroke="#C96A1B" strokeWidth="2.6" strokeLinecap="round" />
            )}
            {p.garnish === 'vanilla-bean' && (
              <g fill="#4F2E1A" opacity="0.68">
                <circle cx="72" cy="64" r="1" /><circle cx="81" cy="61" r="1" /><circle cx="92" cy="65" r="1.1" />
                <circle cx="99" cy="62" r="0.9" /><circle cx="86" cy="66" r="1" />
              </g>
            )}
            {p.garnish === 'hazelnut' && (
              <g>
                <circle cx="104" cy="144" r="5" fill="#9A6032" />
                <ellipse cx="104" cy="142" rx="3.2" ry="1.8" fill="#D4A67A" />
              </g>
            )}
            {p.garnish === 'white-curls' && (
              <g fill="#FFFDF8" stroke="#DECBB4" strokeWidth="0.9">
                <rect x="74" y="57" width="8" height="4" rx="1.5" transform="rotate(-15 74 57)" />
                <rect x="89" y="59" width="9" height="4" rx="1.5" transform="rotate(20 89 59)" />
                <rect x="81" y="63" width="7" height="3.5" rx="1.5" transform="rotate(-8 81 63)" />
              </g>
            )}
            {p.garnish === 'choco' && (
              <g fill="#3B1A0D">
                <rect x="74" y="57" width="8" height="4" rx="1" transform="rotate(-15 74 57)" />
                <rect x="89" y="59" width="9" height="4" rx="1" transform="rotate(20 89 59)" />
                <rect x="81" y="63" width="7" height="3.5" rx="1" transform="rotate(-8 81 63)" />
              </g>
            )}
            {p.garnish === 'marshmallow' && (
              <g fill="#FFFFFF" stroke="#E2D3C5" strokeWidth="1">
                <rect x="66" y="54" width="12" height="10" rx="3" />
                <rect x="80" y="52" width="12" height="10" rx="3" />
                <rect x="94" y="55" width="12" height="10" rx="3" />
              </g>
            )}
            {p.garnish === 'beans' && (
              <g fill="#3B1E10">
                <ellipse cx="114" cy="144" rx="5.5" ry="3.4" transform="rotate(-22 114 144)" />
                <ellipse cx="126" cy="142" rx="5" ry="3.2" transform="rotate(15 126 142)" />
              </g>
            )}
          </g>
        )}

        {(p.vessel === 'tall-glass' || p.vessel === 'mojito') && (
          <g>
            {/* Straw */}
            <rect x="106" y="20" width="6" height="80" rx="3" transform="rotate(11 106 20)" fill={straw} />
            {/* Glass body */}
            <path
              d="M56 44 L124 44 L115 148 C114 152, 104 154, 90 154 C76 154, 66 152, 65 148 Z"
              fill="#FFFFFF"
              fillOpacity="0.48"
              stroke="#D8CCB9"
              strokeWidth="2"
            />
            {/* Liquid */}
            <path
              d="M60 56 L120 56 L112 144 C111 147, 102 149, 90 149 C78 149, 69 147, 68 144 Z"
              fill={`url(#${gradId})`}
              opacity="0.93"
            />
            {/* Cold-foam cap if iced cappuccino */}
            {p.foam && <ellipse cx="90" cy="56" rx="29" ry="6" fill={p.foam} />}
            {/* Ice cubes */}
            <g fill="#FFFFFF" fillOpacity="0.38" stroke="#FFFFFF" strokeOpacity="0.58" strokeWidth="1">
              <rect x="68" y="64" width="18" height="16" rx="4" transform="rotate(-10 68 64)" />
              <rect x="92" y="66" width="17" height="15" rx="4" transform="rotate(14 92 66)" />
              <rect x="78" y="86" width="18" height="16" rx="4" transform="rotate(6 78 86)" />
            </g>
            {/* Mojito fizz bubbles */}
            {p.vessel === 'mojito' && (
              <g fill="#FFFFFF" opacity="0.65">
                <circle cx="72" cy="116" r="2" />
                <circle cx="96" cy="126" r="2.2" />
                <circle cx="84" cy="134" r="1.5" />
                <circle cx="104" cy="110" r="1.8" />
              </g>
            )}
            {/* Kiwi seeds */}
            {p.garnish === 'kiwi' && (
              <g>
                <circle cx="118" cy="46" r="14" fill="#99CC3B" stroke="#EBF6D1" strokeWidth="2.5" />
                <g fill="#26380B">
                  <circle cx="74" cy="112" r="1.3" /><circle cx="98" cy="108" r="1.4" />
                  <circle cx="86" cy="126" r="1.2" /><circle cx="103" cy="128" r="1.3" />
                </g>
              </g>
            )}
            {p.garnish === 'mint-lime' && (
              <g>
                <circle cx="118" cy="46" r="14" fill="#6BB33B" stroke="#ECF7DF" strokeWidth="2.5" />
                <ellipse cx="78" cy="40" rx="12" ry="6" transform="rotate(-25 78 40)" fill="#3F8E35" />
                <ellipse cx="90" cy="36" rx="11" ry="5" transform="rotate(18 90 36)" fill="#52A843" />
              </g>
            )}
            {p.garnish === 'apple' && (
              <g>
                <path d="M108 32 C126 30, 130 50, 114 58 Z" fill="#82CC44" stroke="#E9F7D6" strokeWidth="2" />
                <ellipse cx="82" cy="39" rx="11" ry="5" transform="rotate(-20 82 39)" fill="#3F8E35" />
              </g>
            )}
            {p.garnish === 'berry' && (
              <g>
                <circle cx="78" cy="52" r="7" fill="#B51B32" />
                <circle cx="92" cy="48" r="7" fill="#D42642" />
                <ellipse cx="86" cy="37" rx="10" ry="5" transform="rotate(-20 86 37)" fill="#4D9C3F" />
              </g>
            )}
            {p.garnish === 'mango' && (
              <g>
                <path d="M108 30 C120 26, 128 38, 120 52 Z" fill="#FFB627" />
                <ellipse cx="84" cy="38" rx="11" ry="5" transform="rotate(-18 84 38)" fill="#4D9C3F" />
              </g>
            )}
            {p.garnish === 'peach' && (
              <path d="M98 34 C116 30, 126 48, 114 62 Z" fill="#F48942" stroke="#FFD6AE" strokeWidth="1.5" />
            )}
            {p.garnish === 'caramel' && (
              <path d="M64 82 Q90 96 114 78 M68 108 Q90 120 112 104" fill="none" stroke="#C96A1B" strokeWidth="2.5" opacity="0.85" />
            )}
            {p.garnish === 'hazelnut' && (
              <g>
                <circle cx="52" cy="150" r="6" fill="#9A6032" />
                <ellipse cx="52" cy="148" rx="3.8" ry="2" fill="#D4A67A" />
              </g>
            )}
            {p.garnish === 'vanilla-bean' && (
              <g fill="#5C3A21" opacity="0.55">
                <circle cx="74" cy="114" r="1.2" /><circle cx="92" cy="124" r="1.2" /><circle cx="101" cy="108" r="1.2" />
              </g>
            )}
            {p.garnish === 'choco' && (
              <path d="M64 90 Q90 108 115 88" fill="none" stroke="#36160B" strokeWidth="3.2" opacity="0.82" />
            )}
            {p.garnish === 'cocoa' && (
              <g fill="#5C2E14" opacity="0.7">
                <circle cx="80" cy="54" r="1.4" /><circle cx="92" cy="57" r="1.5" /><circle cx="100" cy="54" r="1.3" />
              </g>
            )}
            <ellipse cx="90" cy="44" rx="34" ry="5" fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.8" />
          </g>
        )}

        {(p.vessel === 'frappee' || p.vessel === 'shake') && (
          <g>
            {/* Straw */}
            <rect x="105" y="18" width="7" height="72" rx="3.5" transform="rotate(12 105 18)" fill={straw} />
            {/* Glass */}
            <path
              d="M56 58 L124 58 L113 148 C112 152, 102 154, 90 154 C78 154, 68 152, 67 148 Z"
              fill="#FFFFFF"
              fillOpacity="0.48"
              stroke="#D8CCB9"
              strokeWidth="2"
            />
            {/* Blended body */}
            <path
              d="M59 62 L121 62 L111 145 C110 148, 101 150, 90 150 C79 150, 70 148, 69 145 Z"
              fill={`url(#${gradId})`}
            />
            {/* Whipped cream dome */}
            <path
              d="M62 60 C62 42, 74 34, 90 32 C106 34, 118 42, 118 60 Z"
              fill={p.foam ?? '#FFFFFF'}
              stroke="#EFE4D6"
              strokeWidth="1.5"
            />
            <path d="M72 44 C76 32, 86 24, 90 20 C96 26, 105 34, 108 44 Z" fill={p.foam ?? '#FFFFFF'} />
            {p.garnish === 'caramel' && (
              <path d="M74 36 Q88 42 102 38 M70 50 Q88 58 110 50" fill="none" stroke="#C96A1B" strokeWidth="2.8" strokeLinecap="round" />
            )}
            {p.garnish === 'orange' && (
              <g>
                <circle cx="116" cy="52" r="12" fill="#E85820" stroke="#FFD6AE" strokeWidth="2" />
                <circle cx="116" cy="52" r="7" fill="#F98F48" />
              </g>
            )}
            {p.garnish === 'hazelnut' && (
              <g>
                <path d="M72 38 Q90 48 106 40" fill="none" stroke="#5A2C16" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx="88" cy="24" r="5" fill="#9A6032" />
              </g>
            )}
            {p.garnish === 'oreo' && (
              <g fill="#231815">
                <circle cx="80" cy="40" r="3" /><circle cx="96" cy="44" r="3.5" /><circle cx="88" cy="31" r="2.5" />
                <circle cx="72" cy="52" r="2.5" /><circle cx="104" cy="54" r="2.8" />
              </g>
            )}
            {p.garnish === 'choco' && (
              <path d="M72 38 Q90 48 106 40 M68 52 Q90 60 112 50" fill="none" stroke="#421C0D" strokeWidth="3" strokeLinecap="round" />
            )}
            {p.garnish === 'berry' && (
              <path d="M84 22 C84 14, 98 14, 98 24 C98 31, 91 34, 91 34 C91 34, 84 31, 84 22 Z" fill="#D22644" />
            )}
            {p.garnish === 'mango' && (
              <g fill="#FFB224">
                <rect x="80" y="25" width="9" height="8" rx="2" transform="rotate(-10 80 25)" />
                <rect x="91" y="27" width="9" height="8" rx="2" transform="rotate(14 91 27)" />
              </g>
            )}
            {p.garnish === 'apple' && (
              <path d="M108 38 C124 34, 128 52, 114 60 Z" fill="#7EC942" stroke="#ECF7DF" strokeWidth="2" />
            )}
          </g>
        )}
      </svg>
    </div>
  );
}
