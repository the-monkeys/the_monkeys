import { CardRenderProps, CardTemplate } from '../types';
import {
  CARD_BASE,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardLogo,
  CardQr,
  ContactList,
  NameBlock,
  SocialLinksRow,
  fullName,
  getCardFont,
  getLogoSize,
  getScaledSize,
  hexToRgba,
} from './_shared';

const Render = ({
  input,
  theme,
  customization: c,
  qrDataUrl,
}: CardRenderProps): JSX.Element => {
  const { contact, socialLinks, logoUrl } = input;
  const name = fullName(contact.firstName, contact.lastName);
  const showQr = c.showQr && Boolean(qrDataUrl);
  const legacy = !c.layoutVersion;

  return (
    <div
      style={{
        ...CARD_BASE,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        backgroundColor: c.accentColor,
        fontFamily: getCardFont(c),
        flexDirection: 'column',
      }}
    >
      {/* Accent hero */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          padding: legacy ? '48px 56px 28px' : '48px 56px',
          backgroundImage: legacy
            ? undefined
            : 'radial-gradient(circle at 91% 120%, transparent 35%, #ffffff2b 35.2% 43%, transparent 43.2% 52%, #ffffff18 52.2% 64%, transparent 64.2%)',
          flex: 1,
          gap: 32,
        }}
      >
        <NameBlock
          legacy={legacy}
          name={name}
          jobTitle={contact.jobTitle}
          nameSize={getScaledSize(legacy ? 52 : 72, c)}
          nameColor='#FFFFFF'
          nameWeight={800}
          foreground='#FFFFFF'
          accent={hexToRgba('#FFFFFF', 0.85)}
          muted={hexToRgba('#FFFFFF', 0.7)}
          titleUppercase
        />
        <CardLogo src={logoUrl} size={getLogoSize(c)} />
      </div>

      {/* Info bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          backgroundColor: theme.background,
          padding: '26px 56px',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 28,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flex: 1,
            minWidth: legacy ? undefined : 0,
            overflowWrap: legacy ? undefined : 'anywhere',
          }}
        >
          {(contact.company || contact.department) && (
            <div
              style={{
                display: 'flex',
                fontSize: getScaledSize(legacy ? 16 : 23, c),
                color: theme.foreground,
                fontWeight: 700,
                marginBottom: 2,
              }}
            >
              {[contact.company, contact.department]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
          <ContactList
            legacy={legacy}
            contact={contact}
            color={theme.muted}
            accent={c.accentColor}
            fontSize={getScaledSize(legacy ? 14 : 22, c)}
            gap={6}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 12,
            flexShrink: 0,
          }}
        >
          <SocialLinksRow
            links={socialLinks}
            iconColor='#FFFFFF'
            iconBg={c.accentColor}
            iconSize={getScaledSize(22, c)}
          />
        </div>

        {showQr && <CardQr src={qrDataUrl} size={116} border={theme.border} />}
      </div>
    </div>
  );
};

export const modernMinimal: CardTemplate = {
  id: 'modern-minimal',
  label: 'Modern Minimal',
  description:
    'A bold name and a clear contact strip for sales teams and conference introductions.',
  width: CARD_WIDTH,
  height: CARD_HEIGHT,
  Render,
};
