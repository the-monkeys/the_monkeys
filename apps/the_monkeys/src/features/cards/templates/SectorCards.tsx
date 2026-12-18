import { CSSProperties } from 'react';

import { StudioFitText as Fit } from '@/components/StudioFitText';

import { CardRenderProps, CardTemplate } from '../types';
import {
  CARD_BASE,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardAvatar,
  CardLogo,
  CardQr,
  SocialLinksRow,
  fullName,
  getCardBackground,
  getCardFont,
  getLogoSize,
  getScaledSize,
  hexToRgba,
} from './_shared';

const designs = [
  [
    'practice',
    'Practice',
    'Healthcare and wellness professionals can add a booking QR code beside their contact details.',
  ],
  [
    'blueprint',
    'Blueprint',
    'A gridded layout for architects and real estate agents to share a portfolio or listing.',
  ],
  [
    'terminal',
    'Terminal',
    'A dark, code-inspired card for developers and engineers sharing a project link.',
  ],
  [
    'atelier',
    'Atelier',
    'A prominent portrait and a portfolio QR code for photographers and designers.',
  ],
] as const;

type Layout = (typeof designs)[number][0];

function SectorCard({
  layout,
  input,
  customization: c,
  theme,
  qrDataUrl,
}: CardRenderProps & { layout: Layout }) {
  const { contact, avatarUrl, logoUrl, socialLinks } = input;
  const name = fullName(contact.firstName, contact.lastName) || 'Your Name';
  const terminal = layout === 'terminal',
    art = layout === 'atelier',
    studio = layout === 'blueprint',
    clinic = layout === 'practice';
  const dark = theme.mode === 'dark';
  const accent = c.accentColor;
  const ink = terminal ? '#f0fdf4' : theme.foreground;
  const secondary = terminal ? '#a7f3d0' : ink;
  const type = (size: number) => getScaledSize(size, c);
  const photo = c.showAvatar !== false && (
    <CardAvatar
      src={avatarUrl}
      fallback={name}
      size={art ? 205 : clinic ? 142 : 108}
      shape={c.avatarShape}
      accent={accent}
      ring={clinic ? '#fff' : undefined}
    />
  );
  const brand = <CardLogo src={logoUrl} size={getLogoSize(c)} />;
  const qr = c.showQr && qrDataUrl && <CardQr src={qrDataUrl} size={156} />;
  const socials = (
    <SocialLinksRow
      links={socialLinks}
      iconBg={terminal ? '#a7f3d0' : ink}
      iconColor={terminal ? '#102826' : theme.background}
      iconSize={31}
    />
  );
  const identity = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Fit
        text={name}
        max={type(art ? 83 : 65)}
        height={88}
        style={{
          fontWeight: art ? 500 : 700,
          letterSpacing: terminal ? -2 : -2.7,
          fontStyle: art ? 'italic' : undefined,
        }}
      />
      <Fit
        text={contact.jobTitle || ''}
        max={type(28)}
        height={37}
        style={{ fontWeight: 500, color: secondary }}
      />
      <Fit
        text={[contact.company, contact.department].filter(Boolean).join(' · ')}
        max={type(20)}
        height={28}
        style={{
          letterSpacing: 1.6,
          textTransform: 'uppercase',
          opacity: 0.85,
        }}
      />
    </div>
  );
  const details = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {[contact.phone, contact.email, contact.website, contact.address].map(
        (text, i) =>
          text && (
            <Fit
              key={i}
              text={text}
              max={type(23)}
              height={i === 3 ? 51 : 30}
              wrap={i === 3}
              style={{
                color: ink,
                fontFamily: terminal ? 'monospace' : 'Arial, sans-serif',
              }}
            />
          )
      )}
    </div>
  );
  const column: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minWidth: 0,
  };
  const row: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 22,
  };
  const base: CSSProperties = {
    ...CARD_BASE,
    ...getCardBackground(theme),
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    color: ink,
    fontFamily:
      c.fontFamily === 'inter' && (art || studio)
        ? 'Georgia, serif'
        : getCardFont(c),
  };
  if (terminal)
    return (
      <div
        style={{
          ...base,
          ...column,
          backgroundColor: dark ? theme.background : c.primaryColor,
          backgroundImage:
            'radial-gradient(ellipse at 100% 0%, ' +
            hexToRgba(accent, 0.55) +
            ', transparent 60%)',
          padding: 54,
        }}
      >
        <div style={row}>
          <div style={{ ...row, justifyContent: 'start' }}>
            {photo}
            <span style={{ font: 'bold 46px monospace', color: secondary }}>
              &gt;_
            </span>
          </div>
          {brand}
        </div>
        <div style={{ ...row, alignItems: 'end' }}>
          <div style={{ ...column, width: 680, gap: 28 }}>
            {identity}
            {details}
          </div>
          <div style={{ ...column, alignItems: 'end', gap: 36 }}>
            {qr}
            {socials}
          </div>
        </div>
      </div>
    );
  if (clinic)
    return (
      <div
        style={{
          ...base,
          ...column,
          padding: '40px 58px',
          backgroundImage:
            'radial-gradient(ellipse at 90% -45%, ' +
            hexToRgba(accent, 0.24) +
            ' 58%, transparent 58.2%),linear-gradient(115deg,' +
            hexToRgba('#32b799', 0.15) +
            ',transparent)',
        }}
      >
        <div style={row}>
          {photo}
          {brand}
        </div>
        <div style={{ ...row, alignItems: 'end' }}>
          <div style={{ ...column, gap: 23, width: 665 }}>
            {identity}
            {details}
          </div>
          <div style={{ ...column, alignItems: 'end', gap: 36 }}>
            {socials}
            {qr}
          </div>
        </div>
      </div>
    );
  const artPanel: CSSProperties = {
    backgroundColor: accent,
    backgroundImage:
      'radial-gradient(circle at 100% 0%, #ffd696 0 32%,transparent 32.3%),radial-gradient(circle at 0% 84%, #ff8c75 0 35%,transparent 35.3%)',
  };
  const gridPanel: CSSProperties = {
    borderLeft: '2px solid ' + accent,
    backgroundImage: ['0deg', '90deg']
      .map(
        (angle) =>
          'linear-gradient(' +
          angle +
          ', ' +
          hexToRgba(accent, 0.18) +
          ' 1px, transparent 1px)'
      )
      .join(','),
    backgroundSize: '38px 38px',
  };
  return (
    <div style={{ ...base, flexDirection: art ? 'row-reverse' : 'row' }}>
      <div style={{ ...column, flex: 1, padding: '48px 55px' }}>
        <div style={{ ...row, justifyContent: 'start' }}>
          {brand}
          {socials}
        </div>
        {identity}
        <div style={{ paddingTop: 22, borderTop: '2px solid ' + accent }}>
          {details}
        </div>
      </div>
      <div
        style={{
          ...column,
          alignItems: 'center',
          width: art ? 342 : 297,
          paddingBlock: 58,
          justifyContent: photo && qr ? 'space-between' : 'center',
          ...(art ? artPanel : gridPanel),
        }}
      >
        {photo}
        {qr}
      </div>
    </div>
  );
}

export const sectorTemplates: CardTemplate[] = designs.map(
  ([id, label, description]) => ({
    id,
    label,
    description,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    Render: (props) => <SectorCard {...props} layout={id} />,
  })
);
