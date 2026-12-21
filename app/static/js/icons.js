/* Crisp custom SVG icon library for Hedgieship (strictly zero Unicode emojis) */
window.HedgeIcons = {
  brandHeart: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 20.6c-.4 0-.8-.15-1.1-.42C6.4 16.2 3.5 13.2 3.5 9.4 3.5 6.5 5.75 4.3 8.55 4.3c1.55 0 3.05.72 3.45 1.85.4-1.13 1.9-1.85 3.45-1.85 2.8 0 5.05 2.2 5.05 5.1 0 3.8-2.9 6.8-7.4 10.78-.3.27-.7.42-1.1.42Z"/>
    </svg>`,
  heart: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M19.5 12.6 12 20l-7.5-7.4a5 5 0 0 1 7.5-6.56 5 5 0 0 1 7.5 6.56Z"/>
    </svg>`,
  heartFilled: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 20.5c-.35 0-.7-.13-.96-.38C6.6 16.08 3.6 13.15 3.6 9.35 3.6 6.45 5.88 4.2 8.7 4.2c1.62 0 3.02.82 3.3 1.96.28-1.14 1.68-1.96 3.3-1.96 2.82 0 5.1 2.25 5.1 5.15 0 3.8-3 6.73-7.44 10.77-.26.25-.61.38-.96.38Z"/>
    </svg>`,
  home: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5"/>
      <path d="M5 9.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5"/>
      <path d="M9.5 21v-6a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 15v6"/>
    </svg>`,
  sparkles: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/>
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>
    </svg>`,
  sparkleFilled: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5 14.2 9.8 21.5 12 14.2 14.2 12 21.5 9.8 14.2 2.5 12 9.8 9.8 12 2.5Z"/>
    </svg>`,
  calendar: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16.5" rx="3"/>
      <path d="M16 2.5v4M8 2.5v4M3 9.5h18"/>
      <path d="M12 13.3c-.6-.8-2-.8-2.5.1-.5.9 0 2.1 2.5 3.6 2.5-1.5 3-2.7 2.5-3.6-.5-.9-1.9-.9-2.5-.1Z"/>
    </svg>`,
  settings: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>
    </svg>`,
  flame: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.7 2.4c.2 2.4-.9 4.2-2.2 5.7-1.4 1.6-3 3.2-3 6 0 2.9 2.2 5.4 5.2 5.4 3.4 0 5.8-2.6 5.8-6.2 0-3.2-1.8-5.9-3.6-8.1-.4-.5-1.1-.3-1.2.3-.1.9-.5 1.7-1.2 2.2.3-1.9.1-3.8-.8-5.3Z"/>
    </svg>`,
  plus: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14"/>
    </svg>`,
  edit: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5Z"/>
    </svg>`,
  trash: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/>
      <path d="M10 11v6M14 11v6"/>
    </svg>`,
  check: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 12.5 9.8 17.3 19 8"/>
    </svg>`,
  swap: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 7h11l-3-3M17 17H6l3 3"/>
    </svg>`,
  cart: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="9" cy="20" r="1.5"/>
      <circle cx="17.5" cy="20" r="1.5"/>
      <path d="M3 4h2.5l2.2 11h10.8l2-8H6.3"/>
    </svg>`,
  checklist: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 7l2 2 3.5-3.5M12 7h8M4 17l2 2 3.5-3.5M12 17h8"/>
    </svg>`,
  lock: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="3"/>
      <path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>
    </svg>`,
  gift: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1"/>
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M12 8v13"/>
      <path d="M12 8H8.5a2.2 2.2 0 1 1 0-4.4C10.8 3.6 12 8 12 8Zm0 0h3.5a2.2 2.2 0 1 0 0-4.4C13.2 3.6 12 8 12 8Z"/>
    </svg>`,
  link: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11 6.5"/>
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0L5 12.6A4.5 4.5 0 0 0 11.4 19L13 17.5"/>
    </svg>`,
  copy: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2.5"/>
      <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>
    </svg>`,
  share: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3v12M8 7l4-4 4 4"/>
      <path d="M5 14v4a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-4"/>
    </svg>`,
  camera: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.6-2h4.8L16 6h1.5A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"/>
      <circle cx="12" cy="13" r="3.2"/>
    </svg>`,
  close: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>`,
  chevronRight: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6"/>
    </svg>`,
  eye: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/>
      <circle cx="12" cy="12" r="2.8"/>
    </svg>`,
  chevronLeft: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M15 6l-6 6 6 6"/>
    </svg>`,
  snowflake: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 2.5v19M4.2 7.2l15.6 9.6M19.8 7.2 4.2 16.8"/>
      <path d="m9.5 4.8 2.5 2.4 2.5-2.4M9.5 19.2 12 16.8l2.5 2.4"/>
      <path d="m5.2 10.6 3.2-.8-.8-3.2M18.8 13.4l-3.2.8.8 3.2"/>
      <path d="m18.8 10.6-3.2-.8.8-3.2M5.2 13.4l3.2.8-.8 3.2"/>
    </svg>`,
  rotateCw: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 11a8 8 0 1 0-2.3 5.65"/>
      <path d="M20 4v7h-7"/>
    </svg>`,
  crop: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 2v14a2 2 0 0 0 2 2h14"/>
      <path d="M18 22V8a2 2 0 0 0-2-2H2"/>
    </svg>`,
  chartLine: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 19.5h16"/>
      <path d="m4.5 15 4.8-5.2 4 3.2 6.2-7"/>
      <circle cx="9.3" cy="9.8" r="1.4" fill="currentColor" stroke="none"/>
      <circle cx="13.3" cy="13" r="1.4" fill="currentColor" stroke="none"/>
      <circle cx="19.5" cy="6" r="1.4" fill="currentColor" stroke="none"/>
    </svg>`,
  users: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2"/>
      <path d="M3.2 19.2a5.8 5.8 0 0 1 11.6 0"/>
      <circle cx="16.5" cy="9.2" r="2.5"/>
      <path d="M16.5 14.5c2.2 0 4.1 1.6 4.5 4.2"/>
    </svg>`,
  chevronDown: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6"/>
    </svg>`,
  layers: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m12 3 9 4.8-9 4.8-9-4.8L12 3Z"/>
      <path d="m3 12.2 9 4.8 9-4.8"/>
      <path d="m3 16.6 9 4.8 9-4.8"/>
    </svg>`,
  mapPin: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z"/>
      <circle cx="12" cy="10" r="2.4"/>
    </svg>`,
  compass: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/>
      <polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" fill="currentColor" stroke="none"/>
    </svg>`,
  dice: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3.5"/>
      <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none"/>
    </svg>`,
  eyeOff: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 3l18 18"/>
      <path d="M10.6 10.6a2.5 2.5 0 0 0 2.8 2.8"/>
      <path d="M9.9 5.3A9.7 9.7 0 0 1 12 5c5.5 0 9 7 9 7a16.8 16.8 0 0 1-3.1 4"/>
      <path d="M6.4 6.6A16.5 16.5 0 0 0 3 12s3.5 7 9 7a9.7 9.7 0 0 0 3.7-.7"/>
    </svg>`,
  clock: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/>
      <path d="M12 7v5l3.5 2"/>
    </svg>`,
  bell: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z"/>
      <path d="M10 19a2.2 2.2 0 0 0 4 0"/>
    </svg>`,
  search: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="6.8"/>
      <path d="m20 20-4.2-4.2"/>
    </svg>`,
  image: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="3"/>
      <circle cx="8.5" cy="9.5" r="1.5"/>
      <path d="m21 15.5-5-5L7 19.5"/>
    </svg>`,
  tag: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12.2 3.5H5.5a2 2 0 0 0-2 2v6.7a2 2 0 0 0 .58 1.41l6.9 6.9a2 2 0 0 0 2.83 0l6.1-6.1a2 2 0 0 0 0-2.83l-6.9-6.9a2 2 0 0 0-1.41-.58Z"/>
      <circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/>
    </svg>`,
  wallet: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="3"/>
      <path d="M16 12.5h5M6 6V5a2 2 0 0 1 2-2h9"/>
      <circle cx="16.5" cy="12.5" r="1" fill="currentColor" stroke="none"/>
    </svg>`,
  palette: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18h1.2a2.2 2.2 0 0 0 1.6-3.7 1.8 1.8 0 0 1 1.3-3H18a3 3 0 0 0 3-3A8.3 8.3 0 0 0 12 3Z"/>
      <circle cx="7.8" cy="10.5" r="1.1" fill="currentColor" stroke="none"/>
      <circle cx="11.2" cy="7.5" r="1.1" fill="currentColor" stroke="none"/>
      <circle cx="15.5" cy="9" r="1.1" fill="currentColor" stroke="none"/>
    </svg>`,
  trophy: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M8 21h8M12 17v4"/>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/>
      <path d="M7 6H4.5a1.5 1.5 0 0 0-1.5 1.5v1A3.5 3.5 0 0 0 6.5 12H7"/>
      <path d="M17 6h2.5A1.5 1.5 0 0 1 21 7.5v1A3.5 3.5 0 0 1 17.5 12H17"/>
    </svg>`,
  gamepad: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2.5" y="6.5" width="19" height="11" rx="5.5"/>
      <path d="M8 10v4M6 12h4"/>
      <circle cx="15.5" cy="10.8" r="1" fill="currentColor" stroke="none"/>
      <circle cx="17.8" cy="13.2" r="1" fill="currentColor" stroke="none"/>
    </svg>`,
  star: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m12 3 2.7 5.5 6 .9-4.35 4.2 1 6L12 16.8 6.65 19.6l1-6L3.3 9.4l6-.9L12 3Z"/>
    </svg>`,
  starFilled: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="m12 2.6 2.9 5.9 6.5.95-4.7 4.55 1.1 6.45L12 17.4l-5.8 3.05 1.1-6.45-4.7-4.55 6.5-.95L12 2.6Z"/>
    </svg>`,
  bolt: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6l1-8Z"/>
    </svg>`,
  arrowsH: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>
    </svg>`,
  arrowsV: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>
    </svg>`,
  info: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/>
      <path d="M12 11v5"/>
      <circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>
    </svg>`,
  medal: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="9.5" r="5.5"/>
      <path d="M9 14.2 7.5 21l4.5-2.2L16.5 21 15 14.2"/>
    </svg>`,
  mail: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2.8"/>
      <path d="m4.2 7 7.8 5.6L19.8 7"/>
    </svg>`,
  ticket: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5V10a2 2 0 1 0 0 4v2.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5V14a2 2 0 1 0 0-4V7.5Z"/>
      <path d="M12 10.5c-.6-.7-1.9-.7-2.4.1-.5.8 0 2 2.4 3.4 2.4-1.4 2.9-2.6 2.4-3.4-.5-.8-1.8-.8-2.4-.1Z" fill="currentColor" stroke="none"/>
    </svg>`,
  piggyBank: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18.5 11.5c0-3.3-3-5.8-6.8-5.8-3.2 0-5.8 1.7-6.5 4.2L3.5 10.8v2.8l1.8.8c.6 1.6 1.8 2.8 3.3 3.4V20h2.3v-1.6h2.8V20h2.3v-2c1.5-.9 2.5-2.5 2.5-4.2H20v-2.3h-1.5Z"/>
      <path d="M10 8.5h3.5"/>
      <circle cx="7.8" cy="11.5" r="0.8" fill="currentColor" stroke="none"/>
    </svg>`,
  hanger: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 7a2 2 0 1 0-2-2"/>
      <path d="M12 7v2.2L3.8 15.6A1.5 1.5 0 0 0 4.7 18h14.6a1.5 1.5 0 0 0 .9-2.4L12 9.2Z"/>
    </svg>`,
  moon: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"/>
    </svg>`,
  handHeart: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 11.5c-.6-.7-1.9-.7-2.4.1-.5.8 0 2 2.4 3.4 2.4-1.4 2.9-2.6 2.4-3.4-.5-.8-1.8-.8-2.4-.1Z" fill="currentColor" stroke="none"/>
      <path d="M4 14.5h3.5l2.5 2h4.5a2 2 0 0 1 0 4H9.2L4 18.2v-3.7Z"/>
    </svg>`,
  party: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 20 9.5 6.5 17.5 14.5 4 20Z"/>
      <path d="m14 5 1 2M19 8l-2 1M17 4l-1.5 1.5M19.5 13l1.5.5"/>
    </svg>`,
};

