/** EXFCT frame geometry - unified across all three sites. */
export const FRAME = {
  top: 96,
  bottom: 120,
  bottomMobile: 64,
  left: 54,
  right: 54,
  subBar: 36,
  desktopMin: 1024,
} as const;

// EXFCT color palette (spec Section 3)
// Void #050505 - page background
// Card Ink #0A0A1A - card/panel backgrounds  
// Hairline #1A1A1A - borders, dividers, inactive dots, toggle track
// Gold #C9A227 - buttons, links, accents, funnel-stage active word highlight, MENU/site-section active pill
// Burnt Orange #CC5500 - hero spark, active-page marker, tags
// Warm White #F0F0F0 - secondary text
// White #FFFFFF - primary text and pill type
export const HAIRLINE = "#1A1A1A";

// Color definitions
export const VOID = "#050505";
export const CARD_INK = "#0A0A1A";
export const GOLD = "#C9A227";
export const BURNT_ORANGE = "#CC5500";
export const WARM_WHITE = "#F0F0F0";
export const WHITE = "#FFFFFF";
