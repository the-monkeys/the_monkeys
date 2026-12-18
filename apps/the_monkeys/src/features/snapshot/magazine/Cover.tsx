import { CSSProperties, useEffect, useRef } from 'react';

import { hexLuminance } from '../lib/canvasContrast';
import { MAGAZINE_TEMPLATES } from '../registry';
import { getThemeById } from '../themes';

export const formats = {
  'Instagram feed': [1080, 1350],
  'Instagram story': [1080, 1920],
  'WhatsApp status': [1080, 1920],
  X: [1200, 675],
  LinkedIn: [1200, 627],
  Square: [1080, 1080],
} as const;
export type Design = (typeof MAGAZINE_TEMPLATES)[number];

export function sample(design: Design) {
  return {
    masthead: String(design.masthead),
    name: String(design.name),
    role: String(design.role),
    headline: String(design.headline),
    secondary: String(design.secondary),
    edition: design.label + ' edition',
    date: new Date().toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    font: String(design.font),
    color: String(design.color),
    align: design.align as 'left' | 'center' | 'right',
    size: 100,
    x: 50,
    y: 35,
    zoom: 100,
    position: 100,
    theme: 'dark',
    tint: 0,
    overlap: false,
  };
}
export type CoverData = ReturnType<typeof sample>;

// Fit the actual glyphs, including wide characters and unbroken names, at export size.
function Fit({
  text,
  max,
  height,
  style,
  wrap = false,
}: {
  text: string;
  max: number;
  height: number;
  style?: CSSProperties;
  wrap?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    let low = 1,
      high = Math.floor(max);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      el.style.fontSize = mid + 'px';
      if (el.scrollWidth > el.clientWidth || el.scrollHeight > height)
        high = mid - 1;
      else low = mid;
    }
    el.style.fontSize = low + 'px';
  });
  if (!text.trim()) return null;
  return (
    <div
      ref={ref}
      style={{
        fontFamily: 'inherit',
        fontSize: max,
        lineHeight: 1.06,
        whiteSpace: wrap ? 'pre-line' : 'nowrap',
        overflowWrap: 'anywhere',
        ...style,
      }}
    >
      {text}
    </div>
  );
}

export function Cover({
  design,
  data: d,
  showCredit = true,
  photo,
  width,
  height,
}: {
  design: Design;
  data: CoverData;
  showCredit?: boolean;
  photo: string;
  width: number;
  height: number;
}) {
  const wide = width > height;
  const story = design.id === 'cover-story';
  const bold = design.id === 'spotlight';
  const theme = getThemeById(d.theme);
  const bg = theme.backgroundImage || theme.background;
  const lightInk = hexLuminance(d.color) > 0.19;
  const ink = lightInk ? '#ffffff' : '#141414';
  const shade = lightInk ? '0,0,0' : '255,255,255';
  const layer: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width,
    height,
  };
  const scale = d.size / 100;
  const align = d.align;
  const titleH = wide ? 105 : Math.min(185, height * 0.15);
  const label: CSSProperties = {
    fontFamily: 'Arial, sans-serif',
    fontWeight: 700,
    letterSpacing: 4,
    textTransform: 'uppercase',
  };
  const side = wide ? 'to right' : 'to top';
  const top = wide ? 0.19 : 0.36 + 0.22 * (d.position / 100);
  const blockHeight = height * (wide ? 0.61 : 0.34);
  const font = d.font + ', ' + (d.font === 'Arial' ? 'sans-serif' : 'serif');
  return (
    <div
      style={{
        ...layer,
        position: 'relative',
        overflow: 'hidden',
        background: bg,
        color: ink,
        fontFamily: font,
        textAlign: align,
        letterSpacing: 'normal',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo}
        alt=''
        draggable={false}
        style={{
          ...layer,
          objectFit: 'cover',
          objectPosition: d.x + '% ' + d.y + '%',
          transform: 'scale(' + d.zoom / 100 + ')',
          transformOrigin: d.x + '% ' + d.y + '%',
          maxWidth: 'none',
          zIndex: d.overlap ? 2 : 0,
        }}
      />
      <div
        style={{ ...layer, background: bg, opacity: d.tint / 100, zIndex: 2 }}
      />
      <div
        style={{
          ...layer,
          background: `linear-gradient(to bottom,rgba(${shade},.7), transparent 33%)`,
        }}
      />
      <div
        style={{
          ...layer,
          zIndex: 3,
          background: `linear-gradient(${side}, rgba(${shade},.89), rgba(${shade},.55) ${wide ? 39 : 26}%, transparent ${wide ? 76 : 68}%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          zIndex: d.overlap ? 1 : 4,
          left: '4%',
          top: '2.3%',
          width: wide ? '52%' : '92%',
          color: d.color,
          textAlign: 'center',
          fontFamily: font,
        }}
      >
        <Fit
          text={d.masthead}
          max={200 * scale}
          height={titleH}
          style={{
            fontWeight: story ? 400 : 900,
            fontStyle: story ? 'italic' : 'normal',
            letterSpacing: bold ? '-0.075em' : '-0.045em',
          }}
        />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 24,
            color: ink,
          }}
        >
          <div style={{ maxWidth: '62%' }}>
            <Fit
              text={d.edition}
              max={wide ? 19 : 26}
              height={35}
              style={label}
            />
          </div>
          <div style={{ maxWidth: '35%' }}>
            <Fit text={d.date} max={wide ? 19 : 26} height={35} style={label} />
          </div>
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          fontFamily: font,
          left: wide
            ? '4%'
            : align === 'right'
              ? '15%'
              : align === 'center'
                ? '7.5%'
                : '5%',
          width: wide ? '53%' : align === 'center' ? '85%' : '80%',
          top: height * top + (wide ? (height * 0.09 * d.position) / 100 : 0),
          height: blockHeight,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          gap: blockHeight * 0.023,
          zIndex: 4,
        }}
      >
        {story && (
          <Fit
            text={d.headline}
            max={(wide ? 76 : 112) * scale}
            height={blockHeight * 0.41}
            wrap
            style={{
              fontStyle: 'italic',
              color: d.color,
              letterSpacing: '-.035em',
            }}
          />
        )}
        <Fit
          text={d.name}
          max={(story ? 64 : 170) * scale}
          height={blockHeight * (story ? 0.18 : 0.33)}
          style={{
            letterSpacing: '-.04em',
            fontWeight: story ? 400 : 900,
            color: story ? ink : d.color,
            textTransform: story ? 'none' : 'uppercase',
          }}
        />
        <Fit
          text={d.role}
          max={wide ? 21 : 29}
          height={blockHeight * 0.085}
          style={label}
        />
        {!story && (
          <Fit
            text={d.headline}
            max={(wide ? 55 : 73) * scale}
            height={blockHeight * 0.29}
            wrap
            style={{ fontWeight: bold ? 700 : 400, letterSpacing: '-.025em' }}
          />
        )}
        <Fit
          text={d.secondary}
          max={(wide ? 26 : 36) * scale}
          height={blockHeight * 0.18}
          wrap
          style={{ fontFamily: 'Arial, sans-serif', lineHeight: 1.2 }}
        />
      </div>
      {showCredit && (
        <div
          style={{
            position: 'absolute',
            zIndex: 4,
            bottom: '2.4%',
            left: '4%',
            font: '500 ' + (wide ? 17 : 22) + 'px Arial, sans-serif',
            letterSpacing: 1.2,
            opacity: 0.86,
          }}
        >
          Made with Monkeys Studio · monkeys.com.co
        </div>
      )}
    </div>
  );
}
