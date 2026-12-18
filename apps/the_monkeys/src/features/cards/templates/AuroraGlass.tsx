import { CardRenderProps, CardTemplate } from '../types';
import {
  CARD_BASE,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardAvatar,
  CardLogo,
  CardQr,
  ContactList,
  NameBlock,
  SocialLinksRow,
  fullName,
  getAvatarSize,
  getCardBackground,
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
  const { contact, socialLinks, avatarUrl, logoUrl } = input;
  const name = fullName(contact.firstName, contact.lastName);
  const showQr = c.showQr && Boolean(qrDataUrl);
  const legacy = !c.layoutVersion;
  const glow = legacy
    ? ''
    : 'radial-gradient(ellipse at 90% 0%, #9f87ff88, transparent 55%), radial-gradient(ellipse at 100% 100%, #51dfde99, transparent 48%),';

  // Fall back to an accent → primary gradient when the theme has no image.
  const background = theme.backgroundImage
    ? getCardBackground(theme)
    : {
        backgroundColor: c.primaryColor,
        backgroundImage: `${glow}linear-gradient(135deg, ${c.primaryColor} 0%, ${hexToRgba(
          c.accentColor,
          0.9
        )} 100%)`,
      };

  const onGlass = '#FFFFFF';

  return (
    <div
      style={{
        ...CARD_BASE,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        ...background,
        fontFamily: getCardFont(c),
        flexDirection: 'row',
        padding: 40,
        gap: 32,
        alignItems: 'stretch',
      }}
    >
      {/* Glass content panel */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minWidth: legacy ? undefined : 0,
          justifyContent: 'space-between',
          backgroundColor: hexToRgba('#FFFFFF', 0.12),
          border: `1px solid ${hexToRgba('#FFFFFF', 0.28)}`,
          borderRadius: 28,
          padding: 40,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 24,
          }}
        >
          {c.showAvatar !== false && (
            <CardAvatar
              legacy={legacy}
              src={avatarUrl}
              fallback={name}
              size={getAvatarSize(c) + (legacy ? 20 : 60)}
              shape={c.avatarShape}
              accent={hexToRgba('#FFFFFF', 0.25)}
              ring={hexToRgba('#FFFFFF', 0.4)}
            />
          )}
          <NameBlock
            legacy={legacy}
            name={name}
            jobTitle={contact.jobTitle}
            company={contact.company}
            department={contact.department}
            nameSize={getScaledSize(legacy ? 40 : 56, c)}
            nameColor={onGlass}
            nameWeight={700}
            foreground={onGlass}
            accent={hexToRgba('#FFFFFF', 0.9)}
            muted={hexToRgba('#FFFFFF', 0.72)}
          />
        </div>

        <ContactList
          legacy={legacy}
          contact={contact}
          color={hexToRgba('#FFFFFF', 0.92)}
          accent={hexToRgba('#FFFFFF', 0.9)}
          fontSize={getScaledSize(legacy ? 15 : 22, c)}
        />

        <SocialLinksRow
          links={socialLinks}
          iconColor={c.primaryColor}
          iconBg={hexToRgba('#FFFFFF', 0.92)}
          iconSize={getScaledSize(24, c)}
        />
      </div>

      {/* Side rail: logo + QR */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent:
            showQr && (legacy || logoUrl) ? 'space-between' : 'center',
          gap: 20,
          flexShrink: 0,
        }}
      >
        <CardLogo src={logoUrl} size={getLogoSize(c)} />
        {showQr && (
          <CardQr
            src={qrDataUrl}
            size={150}
            border={hexToRgba('#FFFFFF', 0.4)}
          />
        )}
      </div>
    </div>
  );
};

export const auroraGlass: CardTemplate = {
  id: 'aurora-glass',
  label: 'Aurora Glass',
  description:
    'A gradient and glass panel for creative agencies and visual designers.',
  width: CARD_WIDTH,
  height: CARD_HEIGHT,
  Render,
};
