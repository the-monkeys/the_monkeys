import { CSSProperties, useState } from 'react';

import { StudioFitText as Fit } from '@/components/StudioFitText';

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
export const placements = ['left', 'center', 'right'] as const;
type Alignment = (typeof placements)[number];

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
    align: design.align as Alignment,
    placement: 'left' as Alignment,
    size: 100,
    x: 50,
    y: 35,
    zoom: 100,
    position: 100,
    editionX: 0,
    editionY: 0,
    dateX: 100,
    dateY: 0,
    theme: 'dark',
    tint: 0,
    overlap: false,
  };
}
export type CoverData = ReturnType<typeof sample>;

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
  const samplePhoto = photo.startsWith('/magazine/');
  const [landscape, setLandscape] = useState(false);
  const split = wide && !d.overlap && (samplePhoto || !landscape);
  const centered = wide && d.placement === 'center';
  const right = wide && d.placement === 'right';
  const column = right ? '43%' : centered ? '23.5%' : '4%';
  const couple = design.id === 'couple';
  const creator = design.id === 'creator';
  const professional = design.id === 'professional';
  const graduate = design.id === 'graduate';
  const story = design.id === 'cover-story' || design.id === 'lifestyle';
  const italic = story || couple;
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
    letterSpacing: graduate ? 7 : 4,
    textTransform: 'uppercase',
  };
  const side =
    wide && !centered
      ? right
        ? 'to left'
        : 'to right'
      : professional && !centered
        ? '30deg'
        : 'to top';
  const top =
    height *
    (wide ? 0.34 + 0.1 * (d.position / 100) : 0.36 + 0.22 * (d.position / 100));
  const labelTravel = Math.min(
    height * (wide ? 0.15 : 0.3),
    top - titleH - height * 0.023 - 42
  );
  const blockHeight = height * (wide ? 0.46 : 0.34);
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
      <div
        style={{
          ...layer,
          ...(split && {
            left: right ? 0 : centered ? '29%' : '58%',
            width: '42%',
            maskImage: centered
              ? 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)'
              : undefined,
          }),
          overflow: 'hidden',
          zIndex: d.overlap ? 2 : 0,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo}
          alt=''
          draggable={false}
          loading={samplePhoto ? 'lazy' : 'eager'}
          onLoad={({ currentTarget: img }) =>
            setLandscape(img.naturalWidth > img.naturalHeight)
          }
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: d.x + '% ' + d.y + '%',
            transform: 'scale(' + d.zoom / 100 + ')',
            transformOrigin: d.x + '% ' + d.y + '%',
          }}
        />
      </div>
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
          left: right ? '44%' : '4%',
          top: '2.3%',
          width: wide && !centered ? '52%' : '92%',
          color: d.color,
          textAlign:
            professional || creator ? (wide ? d.placement : 'left') : 'center',
          fontFamily: font,
        }}
      >
        <Fit
          text={d.masthead}
          max={(professional ? 146 : 200) * scale}
          height={titleH}
          style={{
            fontWeight: italic ? 400 : 900,
            position: 'relative',
            zIndex: d.overlap ? 1 : 4,
            fontStyle: italic || creator ? 'italic' : 'normal',
            letterSpacing:
              design.id === 'lifestyle'
                ? '.16em'
                : graduate
                  ? '.05em'
                  : bold || creator
                    ? '-.075em'
                    : '-.045em',
          }}
        />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            color: ink,
          }}
        >
          {(['edition', 'date'] as const).map((key) => {
            const x = d[key === 'edition' ? 'editionX' : 'dateX'];
            const y = d[key === 'edition' ? 'editionY' : 'dateY'];
            return (
              <div
                key={key}
                style={{
                  width: key === 'edition' ? '57%' : '40%',
                  display: 'flex',
                  alignItems: 'flex-start',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    zIndex: 4,
                    textShadow: `0 0 2px rgba(${shade},.95), 0 1px 5px rgba(${shade},.85)`,
                    maxWidth: centered ? width * 0.24 : '100%',
                    left: x + '%',
                    transform:
                      'translate(-' +
                      x +
                      '%, ' +
                      Math.round((y * labelTravel) / 100) +
                      'px)',
                  }}
                >
                  <Fit
                    text={d[key]}
                    max={wide ? 19 : 26}
                    height={35}
                    style={label}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          fontFamily: font,
          left: wide
            ? column
            : align === 'right'
              ? '15%'
              : align === 'center'
                ? '7.5%'
                : '5%',
          width: wide ? '53%' : align === 'center' ? '85%' : '80%',
          top,
          height: blockHeight,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          gap: blockHeight * 0.023,
          ...(professional &&
            !centered && {
              [right ? 'borderRight' : 'borderLeft']: '8px solid ' + d.color,
              [right ? 'paddingRight' : 'paddingLeft']: 32,
            }),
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
            textTransform: italic || professional ? 'none' : 'uppercase',
            fontStyle: couple ? 'italic' : 'normal',
            ...(creator && {
              backgroundColor: d.color,
              color: lightInk ? '#151515' : '#fff',
              paddingInline: 14,
            }),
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
            max={(wide ? 55 : graduate ? 96 : 73) * scale}
            height={blockHeight * 0.29}
            wrap
            style={{
              fontWeight: bold || professional ? 700 : 400,
              fontStyle: graduate ? 'italic' : 'normal',
              letterSpacing: '-.025em',
            }}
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
            left: wide ? column : '4%',
            ...(wide && { width: '53%', textAlign: d.placement }),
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
