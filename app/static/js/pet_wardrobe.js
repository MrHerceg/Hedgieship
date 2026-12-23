/* Hedgieship Pet Wardrobe (30 Accessories) & Room Decor (10 Items) — Shaded Storybook SVGs & 15-Sprite Calibrated Anchors */
(function () {
  // Calibrated normalized anchors (% of .pet-tap-rig square) verified visually against all 15 pet WebP sprites
  // Each anchor: { x, y, w } where x,y is center % and w is width % of the pet sprite box
  const PET_ANCHORS = {
    hedgehog: {
      baby: {
        head: { x: 50, y: 12, w: 46 },
        eyes: { x: 50, y: 41, w: 44 },
        neck: { x: 50, y: 60, w: 42 },
      },
      teen: {
        head: { x: 50, y: 11, w: 39 },
        eyes: { x: 50, y: 31, w: 35 },
        neck: { x: 50, y: 48, w: 38 },
      },
      adult: {
        head: { x: 50, y: 10, w: 44 },
        eyes: { x: 50, y: 39, w: 42 },
        neck: { x: 50, y: 56, w: 39 },
      },
    },
    bear: {
      baby: {
        head: { x: 50, y: 11, w: 43 },
        eyes: { x: 50, y: 36, w: 45 },
        neck: { x: 50, y: 61, w: 43 },
      },
      teen: {
        head: { x: 50, y: 10, w: 35 },
        eyes: { x: 50, y: 26, w: 34 },
        neck: { x: 50, y: 45, w: 37 },
      },
      adult: {
        head: { x: 50, y: 10, w: 40 },
        eyes: { x: 50, y: 29, w: 38 },
        neck: { x: 50, y: 49, w: 40 },
      },
    },
    cat: {
      baby: {
        head: { x: 50, y: 14, w: 42 },
        eyes: { x: 50, y: 38, w: 46 },
        neck: { x: 50, y: 60, w: 42 },
      },
      teen: {
        head: { x: 45, y: 13, w: 36 },
        eyes: { x: 45, y: 32, w: 38 },
        neck: { x: 45, y: 51, w: 39 },
      },
      adult: {
        head: { x: 45, y: 11, w: 34 },
        eyes: { x: 45, y: 26, w: 33 },
        neck: { x: 45, y: 45, w: 35 },
      },
    },
    dog: {
      baby: {
        head: { x: 50, y: 11, w: 42 },
        eyes: { x: 50, y: 32, w: 42 },
        neck: { x: 50, y: 53, w: 42 },
      },
      teen: {
        head: { x: 52, y: 11, w: 39 },
        eyes: { x: 52, y: 31, w: 39 },
        neck: { x: 52, y: 53, w: 39 },
      },
      adult: {
        head: { x: 57, y: 9, w: 30 },
        eyes: { x: 57, y: 20, w: 28 },
        neck: { x: 57, y: 40, w: 32 },
      },
    },
    reindeer: {
      baby: {
        head: { x: 50, y: 15, w: 36 },
        eyes: { x: 50, y: 38, w: 44 },
        neck: { x: 50, y: 60, w: 40 },
      },
      teen: {
        head: { x: 50, y: 22, w: 33 },
        eyes: { x: 50, y: 44, w: 38 },
        neck: { x: 50, y: 63, w: 37 },
      },
      adult: {
        head: { x: 50, y: 23, w: 27 },
        eyes: { x: 50, y: 41, w: 29 },
        neck: { x: 50, y: 56, w: 31 },
      },
    },
  };

  function getAnchor(species, stage, slot) {
    const sp = PET_ANCHORS[species] || PET_ANCHORS.hedgehog;
    const st = sp[stage] || sp.baby;
    return st[slot] || { x: 50, y: 35, w: 40 };
  }

  // =========================================================================
  // 30 Bespoke Storybook Cartoon Accessory SVGs (viewBox 0 0 120 80)
  // =========================================================================
  const ACCESSORY_SVGS = {
    // -------------------- HEAD (10) --------------------
    sprout_leaf: `
      <svg viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M60 72 C60 56, 60 44, 60 36" stroke="#5D8C57" stroke-width="4.4" stroke-linecap="round"/>
        <path d="M59 42 C46 22, 22 22, 22 39 C22 54, 46 56, 59 45 Z" fill="#92C97D" stroke="#486E43" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M61 40 C74 18, 98 18, 98 35 C98 50, 74 52, 61 43 Z" fill="#A6D990" stroke="#486E43" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M31 38 C40 37, 49 39, 55 43" stroke="#68995C" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M89 35 C80 34, 71 37, 65 41" stroke="#68995C" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="84" cy="27" r="3.4" fill="#E3F7FF" stroke="#5A8EA3" stroke-width="1.6"/>
      </svg>`,

    flower_crown: `
      <svg viewBox="0 0 120 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 54 C28 32, 92 32, 106 54" stroke="#6C9B69" stroke-width="6.5" stroke-linecap="round"/>
        <ellipse cx="26" cy="42" rx="9" ry="5" transform="rotate(-24 26 42)" fill="#89BA82" stroke="#536E4E" stroke-width="2.4"/>
        <ellipse cx="94" cy="42" rx="9" ry="5" transform="rotate(24 94 42)" fill="#89BA82" stroke="#536E4E" stroke-width="2.4"/>
        <ellipse cx="47" cy="34" rx="8" ry="4.5" transform="rotate(-10 47 34)" fill="#9AC792" stroke="#536E4E" stroke-width="2.2"/>
        <ellipse cx="73" cy="34" rx="8" ry="4.5" transform="rotate(10 73 34)" fill="#9AC792" stroke="#536E4E" stroke-width="2.2"/>
        <g transform="translate(36 39)">
          <circle cx="0" cy="-7" r="6" fill="#F9B5C9" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="7" cy="-2" r="6" fill="#F9B5C9" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="4" cy="6" r="6" fill="#F9B5C9" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="-4" cy="6" r="6" fill="#F9B5C9" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="-7" cy="-2" r="6" fill="#F9B5C9" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="0" cy="0" r="4.8" fill="#F9DC7A" stroke="#6E4452" stroke-width="2"/>
        </g>
        <g transform="translate(60 32)">
          <circle cx="0" cy="-8" r="6.5" fill="#FFF7FA" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="8" cy="-2" r="6.5" fill="#FFF7FA" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="5" cy="7" r="6.5" fill="#FFF7FA" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="-5" cy="7" r="6.5" fill="#FFF7FA" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="-8" cy="-2" r="6.5" fill="#FFF7FA" stroke="#6E4452" stroke-width="2.2"/>
          <circle cx="0" cy="0" r="5.2" fill="#F8C66B" stroke="#6E4452" stroke-width="2"/>
        </g>
        <g transform="translate(84 39)">
          <circle cx="0" cy="-7" r="6" fill="#C9B6F2" stroke="#604B7A" stroke-width="2.2"/>
          <circle cx="7" cy="-2" r="6" fill="#C9B6F2" stroke="#604B7A" stroke-width="2.2"/>
          <circle cx="4" cy="6" r="6" fill="#C9B6F2" stroke="#604B7A" stroke-width="2.2"/>
          <circle cx="-4" cy="6" r="6" fill="#C9B6F2" stroke="#604B7A" stroke-width="2.2"/>
          <circle cx="-7" cy="-2" r="6" fill="#C9B6F2" stroke="#604B7A" stroke-width="2.2"/>
          <circle cx="0" cy="0" r="4.8" fill="#F9DC7A" stroke="#604B7A" stroke-width="2"/>
        </g>
      </svg>`,

    french_beret: `
      <svg viewBox="0 0 120 76" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M58 17 C60 10, 66 10, 65 18" stroke="#6E3B49" stroke-width="4" stroke-linecap="round"/>
        <path d="M18 52 C14 27, 45 14, 72 17 C98 20, 108 35, 100 50 C90 60, 32 61, 18 52 Z" fill="#D56C87" stroke="#6E3B49" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M34 27 C48 21, 70 21, 86 27" stroke="#F6B5C6" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M25 53 C46 47, 78 47, 96 52 C92 61, 32 62, 25 53 Z" fill="#B5506B" stroke="#6E3B49" stroke-width="2.8"/>
      </svg>`,

    cozy_beanie: `
      <svg viewBox="0 0 120 82" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="14" r="10.5" fill="#FFF7F2" stroke="#664B44" stroke-width="3"/>
        <path d="M24 56 C24 28, 40 18, 60 18 C80 18, 96 28, 96 56 Z" fill="#89B5D9" stroke="#53687A" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M27 42 Q60 35 93 42" stroke="#D9ECFA" stroke-width="4" stroke-linecap="round"/>
        <path d="M40 24 C38 35, 37 45, 37 54" stroke="#6D9AC2" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M60 20 V54" stroke="#6D9AC2" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M80 24 C82 35, 83 45, 83 54" stroke="#6D9AC2" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="19" y="52" width="82" height="19" rx="9" fill="#B7D7F0" stroke="#53687A" stroke-width="3.2"/>
        <path d="M34 54 V69 M47 54 V69 M60 54 V69 M73 54 V69 M86 54 V69" stroke="#85B0D4" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,

    chef_hat: `
      <svg viewBox="0 0 120 84" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M30 48 C18 46, 16 28, 30 23 C33 11, 51 8, 60 15 C69 8, 87 11, 90 23 C104 28, 102 46, 90 48 Z" fill="#FFFDFB" stroke="#6A5A54" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M44 26 C46 34, 47 41, 47 48 M60 21 V48 M76 26 C74 34, 73 41, 73 48" stroke="#E7DDD6" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="28" y="48" width="64" height="22" rx="6" fill="#F8F3EE" stroke="#6A5A54" stroke-width="3.2"/>
        <path d="M31 62 H89" stroke="#E5A2B4" stroke-width="3.4"/>
      </svg>`,

    santa_hat: `
      <svg viewBox="0 0 120 84" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 58 C26 24, 52 12, 76 18 C92 22, 102 36, 103 48 L88 46 C84 35, 76 31, 70 33 C76 41, 81 50, 82 58 Z" fill="#DE5E6A" stroke="#6E343B" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M36 44 C41 28, 56 22, 71 23" stroke="#F79CA5" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="101" cy="51" r="9.5" fill="#FFFBF9" stroke="#6E5A58" stroke-width="3"/>
        <rect x="18" y="54" width="72" height="19" rx="9.5" fill="#FFFBF9" stroke="#6E5A58" stroke-width="3.2"/>
        <path d="M30 61 H78" stroke="#EFE6E2" stroke-width="3" stroke-linecap="round"/>
      </svg>`,

    sailor_cap: `
      <svg viewBox="0 0 120 78" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 44 C18 24, 38 14, 60 14 C82 14, 102 24, 98 44 Z" fill="#FFFDFB" stroke="#44546E" stroke-width="3.2" stroke-linejoin="round"/>
        <rect x="26" y="42" width="68" height="14" rx="5" fill="#5172A6" stroke="#354663" stroke-width="3"/>
        <path d="M20 55 C44 63, 76 63, 100 55 C94 65, 26 65, 20 55 Z" fill="#3B547D" stroke="#2D3D59" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M60 22 V35 M55 27 H65 M54 32 C55 37, 65 37, 66 32" stroke="#E4B757" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,

    wizard_hat: `
      <svg viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="60" cy="68" rx="50" ry="12" fill="#7D68B8" stroke="#473A6B" stroke-width="3.2"/>
        <path d="M28 65 L57 12 C60 8, 66 10, 69 17 L88 65 Z" fill="#8E79CC" stroke="#473A6B" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M31 58 Q60 52 86 58 L88 65 Q60 60 28 65 Z" fill="#F2C864" stroke="#473A6B" stroke-width="2.6"/>
        <path d="M58 29 L60 34 L65 35 L61 38 L62 43 L58 40 L54 43 L55 38 L51 35 L56 34 Z" fill="#FFE694"/>
        <circle cx="46" cy="46" r="2.8" fill="#FFE694"/>
        <circle cx="72" cy="44" r="2.4" fill="#FFE694"/>
      </svg>`,

    bunny_ears: `
      <svg viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M26 70 C36 56, 84 56, 94 70" stroke="#E8A2B8" stroke-width="7" stroke-linecap="round"/>
        <path d="M36 62 C26 40, 26 12, 39 10 C50 8, 52 38, 48 60 Z" fill="#FFF9FA" stroke="#7A5A64" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M38 56 C33 38, 34 20, 40 19 C45 19, 46 39, 44 55 Z" fill="#F7BACD"/>
        <path d="M84 62 C94 40, 94 12, 81 10 C70 8, 68 38, 72 60 Z" fill="#FFF9FA" stroke="#7A5A64" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M82 56 C87 38, 86 20, 80 19 C75 19, 74 39, 76 55 Z" fill="#F7BACD"/>
        <circle cx="60" cy="60" r="6" fill="#F295B2" stroke="#7A5A64" stroke-width="2.4"/>
      </svg>`,

    golden_crown: `
      <svg viewBox="0 0 120 76" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 60 L18 24 L42 40 L60 15 L78 40 L102 24 L98 60 Z" fill="#F7CF65" stroke="#7C5A24" stroke-width="3.2" stroke-linejoin="round"/>
        <rect x="22" y="54" width="76" height="12" rx="5" fill="#E8B848" stroke="#7C5A24" stroke-width="3"/>
        <circle cx="18" cy="22" r="4.5" fill="#FFE699" stroke="#7C5A24" stroke-width="2.4"/>
        <circle cx="60" cy="13" r="5.5" fill="#FFE699" stroke="#7C5A24" stroke-width="2.4"/>
        <circle cx="102" cy="22" r="4.5" fill="#FFE699" stroke="#7C5A24" stroke-width="2.4"/>
        <circle cx="60" cy="47" r="5" fill="#E67A98" stroke="#7C5A24" stroke-width="2"/>
        <circle cx="38" cy="49" r="3.6" fill="#8CC5E8" stroke="#7C5A24" stroke-width="1.8"/>
        <circle cx="82" cy="49" r="3.6" fill="#8CC5E8" stroke="#7C5A24" stroke-width="1.8"/>
      </svg>`,

    // -------------------- EYES (10) --------------------
    round_glasses: `
      <svg viewBox="0 0 120 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="34" cy="28" r="18" fill="rgba(255,255,255,0.22)" stroke="#5E463F" stroke-width="3.6"/>
        <circle cx="86" cy="28" r="18" fill="rgba(255,255,255,0.22)" stroke="#5E463F" stroke-width="3.6"/>
        <path d="M52 27 Q60 22 68 27" stroke="#5E463F" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M8 25 L16 26 M104 26 L112 25" stroke="#5E463F" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M25 21 A10 10 0 0 1 35 16" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
        <path d="M77 21 A10 10 0 0 1 87 16" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
      </svg>`,

    heart_glasses: `
      <svg viewBox="0 0 120 58" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M33 46 C20 38, 13 30, 13 21 C13 13, 20 9, 27 12 C30 13, 32 16, 33 18 C34 16, 36 13, 39 12 C46 9, 53 13, 53 21 C53 30, 46 38, 33 46 Z" fill="rgba(246,154,186,0.45)" stroke="#B84B70" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M87 46 C74 38, 67 30, 67 21 C67 13, 74 9, 81 12 C84 13, 86 16, 87 18 C88 16, 90 13, 93 12 C100 9, 107 13, 107 21 C107 30, 100 38, 87 46 Z" fill="rgba(246,154,186,0.45)" stroke="#B84B70" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M52 24 Q60 19 68 24" stroke="#B84B70" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M22 18 L27 16 M76 18 L81 16" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/>
      </svg>`,

    star_glasses: `
      <svg viewBox="0 0 120 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M34 9 L40 21 L53 23 L43 32 L46 46 L34 39 L22 46 L25 32 L15 23 L28 21 Z" fill="rgba(255,222,115,0.42)" stroke="#B88224" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M86 9 L92 21 L105 23 L95 32 L98 46 L86 39 L74 46 L77 32 L67 23 L80 21 Z" fill="rgba(255,222,115,0.42)" stroke="#B88224" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M51 25 H69" stroke="#B88224" stroke-width="3.4" stroke-linecap="round"/>
      </svg>`,

    retro_shades: `
      <svg viewBox="0 0 120 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 18 C12 14, 16 12, 22 12 H47 C52 12, 55 16, 54 22 L52 34 C50 42, 43 45, 33 45 C22 45, 15 40, 14 31 Z" fill="#463D49" stroke="#2D2530" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M108 18 C108 14, 104 12, 98 12 H73 C68 12, 65 16, 66 22 L68 34 C70 42, 77 45, 87 45 C98 45, 105 40, 106 31 Z" fill="#463D49" stroke="#2D2530" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M52 18 H68" stroke="#2D2530" stroke-width="4" stroke-linecap="round"/>
        <path d="M21 20 L31 35 M31 18 L39 30" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.4"/>
        <path d="M75 20 L85 35 M85 18 L93 30" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.4"/>
      </svg>`,

    cat_eye_glasses: `
      <svg viewBox="0 0 120 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 14 L46 20 C52 21, 54 28, 50 36 C46 43, 33 45, 23 40 C14 35, 11 24, 10 14 Z" fill="rgba(222,196,248,0.34)" stroke="#7F4F9E" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M110 14 L74 20 C68 21, 66 28, 70 36 C74 43, 87 45, 97 40 C106 35, 109 24, 110 14 Z" fill="rgba(222,196,248,0.34)" stroke="#7F4F9E" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M51 24 Q60 20 69 24" stroke="#7F4F9E" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="15" cy="17" r="2" fill="#FFF2B2"/>
        <circle cx="105" cy="17" r="2" fill="#FFF2B2"/>
      </svg>`,

    rosy_blush: `
      <svg viewBox="0 0 120 58" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="22" cy="40" rx="15" ry="9" fill="#F68FA9" opacity="0.62"/>
        <ellipse cx="98" cy="40" rx="15" ry="9" fill="#F68FA9" opacity="0.62"/>
        <path d="M15 41 L19 36 M21 42 L25 37 M27 41 L31 36" stroke="#E26786" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
        <path d="M89 41 L93 36 M95 42 L99 37 M101 41 L105 36" stroke="#E26786" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
        <path d="M19 16 L21 20 L25 21 L21 22 L19 26 L17 22 L13 21 L17 20 Z" fill="#FFE082"/>
        <path d="M101 16 L103 20 L107 21 L103 22 L101 26 L99 22 L95 21 L99 20 Z" fill="#FFE082"/>
      </svg>`,

    scholar_monocle: `
      <svg viewBox="0 0 120 68" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="85" cy="28" r="18" fill="rgba(255,248,225,0.28)" stroke="#C69332" stroke-width="3.8"/>
        <circle cx="85" cy="28" r="14" stroke="#F4D37B" stroke-width="1.5" opacity="0.8"/>
        <path d="M76 20 A11 11 0 0 1 86 16" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>
        <path d="M102 33 C109 42, 107 54, 102 64" stroke="#C69332" stroke-width="2.4" stroke-dasharray="3 3" stroke-linecap="round"/>
      </svg>`,

    aviator_shades: `
      <svg viewBox="0 0 120 58" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 14 H104" stroke="#B58A3A" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M14 16 C14 14, 24 13, 35 13 C46 13, 54 17, 54 25 C54 38, 43 47, 31 46 C19 45, 13 33, 14 16 Z" fill="rgba(76,124,158,0.72)" stroke="#9C742B" stroke-width="3"/>
        <path d="M106 16 C106 14, 96 13, 85 13 C74 13, 66 17, 66 25 C66 38, 77 47, 89 46 C101 45, 107 33, 106 16 Z" fill="rgba(76,124,158,0.72)" stroke="#9C742B" stroke-width="3"/>
        <path d="M53 21 Q60 18 67 21" stroke="#9C742B" stroke-width="3"/>
        <path d="M22 22 L33 34" stroke="#E0F4FF" stroke-width="2.8" stroke-linecap="round" opacity="0.65"/>
        <path d="M75 22 L86 34" stroke="#E0F4FF" stroke-width="2.8" stroke-linecap="round" opacity="0.65"/>
      </svg>`,

    sleep_mask: `
      <svg viewBox="0 0 120 56" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 24 C12 13, 28 10, 45 14 C53 16, 56 18, 60 18 C64 18, 67 16, 75 14 C92 10, 108 13, 108 24 C108 38, 94 46, 77 44 C68 43, 64 36, 60 36 C56 36, 52 43, 43 44 C26 46, 12 38, 12 24 Z" fill="#C4B5E8" stroke="#5A4C7C" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M26 27 Q35 33 44 27" stroke="#5A4C7C" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M76 27 Q85 33 94 27" stroke="#5A4C7C" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M56 23 A5 5 0 1 0 64 29 A4 4 0 1 1 56 23 Z" fill="#FFE694"/>
      </svg>`,

    masquerade_mask: `
      <svg viewBox="0 0 120 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 18 C20 12, 42 12, 60 22 C78 12, 100 12, 110 18 C108 36, 94 48, 76 44 C68 42, 64 36, 60 36 C56 36, 52 42, 44 44 C26 48, 12 36, 10 18 Z" fill="#9E62A8" stroke="#4D2B54" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="35" cy="29" rx="12" ry="8" fill="#FFFDF9" stroke="#E8C266" stroke-width="2.6"/>
        <ellipse cx="85" cy="29" rx="12" ry="8" fill="#FFFDF9" stroke="#E8C266" stroke-width="2.6"/>
        <path d="M60 15 L64 23 L60 29 L56 23 Z" fill="#F5C967" stroke="#4D2B54" stroke-width="1.8"/>
        <path d="M16 19 C24 16, 36 16, 46 20 M104 19 C96 16, 84 16, 74 20" stroke="#F5C967" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,

    // -------------------- AURA / WINGS / FLOATING COMPANIONS (10) --------------------
    floating_hearts: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-bob a1">
          <path d="M36 74 C27 67, 22 61, 22 55 C22 50, 26 47, 30 49 C33 50, 35 52, 36 54 C37 52, 39 50, 42 49 C46 47, 50 50, 50 55 C50 61, 45 67, 36 74 Z" fill="#F6A2BD" stroke="#7D4357" stroke-width="2.6" stroke-linejoin="round"/>
        </g>
        <g class="aura-bob a2">
          <path d="M186 64 C178 58, 174 53, 174 48 C174 44, 177 41, 181 43 C183 44, 185 46, 186 47 C187 46, 189 44, 191 43 C195 41, 198 44, 198 48 C198 53, 194 58, 186 64 Z" fill="#F9B8CE" stroke="#7D4357" stroke-width="2.4" stroke-linejoin="round"/>
        </g>
        <g class="aura-bob a3">
          <path d="M26 132 C20 127, 17 123, 17 119 C17 116, 20 114, 22 115 C24 116, 25 117, 26 118 C27 117, 28 116, 30 115 C32 114, 35 116, 35 119 C35 123, 32 127, 26 132 Z" fill="#FFD1DF" stroke="#8C4F63" stroke-width="2.2" stroke-linejoin="round"/>
        </g>
        <g class="aura-bob a2">
          <path d="M194 128 C187 122, 183 117, 183 113 C183 109, 186 107, 189 108 C191 109, 193 111, 194 112 C195 111, 197 109, 199 108 C202 107, 205 109, 205 113 C205 117, 201 122, 194 128 Z" fill="#F294B2" stroke="#7D4357" stroke-width="2.4" stroke-linejoin="round"/>
        </g>
        <circle cx="48" cy="36" r="3" fill="#FFD9E6"/>
        <circle cx="172" cy="96" r="2.6" fill="#FFD9E6"/>
      </svg>`,

    angel_wings: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-wing-l">
          <path d="M74 118 C48 92, 16 88, 12 108 C8 122, 22 130, 34 128 C20 135, 16 149, 28 154 C38 158, 52 152, 60 146 C50 156, 52 166, 64 166 C74 166, 82 154, 84 140 Z" fill="#FFFDF9" stroke="#8A7680" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="M32 112 C46 112, 60 118, 70 128 M34 139 C46 138, 58 138, 68 142" stroke="#E8DCE2" stroke-width="2.6" stroke-linecap="round"/>
        </g>
        <g class="aura-wing-r">
          <path d="M146 118 C172 92, 204 88, 208 108 C212 122, 198 130, 186 128 C200 135, 204 149, 192 154 C182 158, 168 152, 160 146 C170 156, 168 166, 156 166 C146 166, 138 154, 136 140 Z" fill="#FFFDF9" stroke="#8A7680" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="M188 112 C174 112, 160 118, 150 128 M186 139 C174 138, 162 138, 152 142" stroke="#E8DCE2" stroke-width="2.6" stroke-linecap="round"/>
        </g>
      </svg>`,

    butterfly_duo: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-bob a1" transform="translate(30 56) rotate(-14)">
          <ellipse cx="-10" cy="-6" rx="11" ry="8" fill="#F9B8CE" stroke="#7A4658" stroke-width="2.2"/>
          <ellipse cx="10" cy="-6" rx="11" ry="8" fill="#F9B8CE" stroke="#7A4658" stroke-width="2.2"/>
          <ellipse cx="-8" cy="7" rx="8" ry="6.5" fill="#FCD6E3" stroke="#7A4658" stroke-width="2.2"/>
          <ellipse cx="8" cy="7" rx="8" ry="6.5" fill="#FCD6E3" stroke="#7A4658" stroke-width="2.2"/>
          <rect x="-2.2" y="-9" width="4.4" height="20" rx="2.2" fill="#6E4452"/>
          <path d="M-1 -9 C-3 -14, -7 -16, -9 -14 M1 -9 C3 -14, 7 -16, 9 -14" stroke="#6E4452" stroke-width="1.8" stroke-linecap="round"/>
        </g>
        <g class="aura-bob a2" transform="translate(188 86) rotate(16)">
          <ellipse cx="-10" cy="-6" rx="11" ry="8" fill="#CBB8F4" stroke="#5B497D" stroke-width="2.2"/>
          <ellipse cx="10" cy="-6" rx="11" ry="8" fill="#CBB8F4" stroke="#5B497D" stroke-width="2.2"/>
          <ellipse cx="-8" cy="7" rx="8" ry="6.5" fill="#E3D8FA" stroke="#5B497D" stroke-width="2.2"/>
          <ellipse cx="8" cy="7" rx="8" ry="6.5" fill="#E3D8FA" stroke="#5B497D" stroke-width="2.2"/>
          <rect x="-2.2" y="-9" width="4.4" height="20" rx="2.2" fill="#534273"/>
          <path d="M-1 -9 C-3 -14, -7 -16, -9 -14 M1 -9 C3 -14, 7 -16, 9 -14" stroke="#534273" stroke-width="1.8" stroke-linecap="round"/>
        </g>
        <path d="M22 92 Q28 84 36 88" stroke="#E6B2C3" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/>
        <path d="M180 116 Q188 112 194 118" stroke="#C5B5E8" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/>
      </svg>`,

    sparkle_aura: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-twinkle a1">
          <path d="M36 46 L40 58 L52 62 L40 66 L36 78 L32 66 L20 62 L32 58 Z" fill="#FFE285" stroke="#B5842A" stroke-width="2.2" stroke-linejoin="round"/>
        </g>
        <g class="aura-twinkle a2">
          <path d="M186 52 L189 61 L198 64 L189 67 L186 76 L183 67 L174 64 L183 61 Z" fill="#FFF3B8" stroke="#B5842A" stroke-width="2" stroke-linejoin="round"/>
        </g>
        <g class="aura-twinkle a3">
          <path d="M26 138 L29 146 L37 149 L29 152 L26 160 L23 152 L15 149 L23 146 Z" fill="#FFE285" stroke="#B5842A" stroke-width="2" stroke-linejoin="round"/>
        </g>
        <g class="aura-twinkle a1">
          <path d="M192 132 L196 143 L207 147 L196 151 L192 162 L188 151 L177 147 L188 143 Z" fill="#FFE285" stroke="#B5842A" stroke-width="2.2" stroke-linejoin="round"/>
        </g>
        <circle cx="52" cy="102" r="3.5" fill="#FFF4C2"/>
        <circle cx="174" cy="108" r="3.2" fill="#FFF4C2"/>
        <circle cx="66" cy="30" r="3" fill="#FFE285"/>
        <circle cx="158" cy="32" r="3.5" fill="#FFE285"/>
      </svg>`,

    fairy_wings: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-wing-l">
          <path d="M78 118 C46 72, 12 72, 14 102 C16 124, 44 134, 74 130 Z" fill="rgba(208,192,248,0.78)" stroke="#6B5699" stroke-width="3" stroke-linejoin="round"/>
          <path d="M76 132 C42 132, 22 150, 32 166 C42 180, 68 164, 80 144 Z" fill="rgba(246,192,216,0.78)" stroke="#7E506A" stroke-width="2.8" stroke-linejoin="round"/>
          <circle cx="38" cy="104" r="6" fill="#FFF8FF" opacity="0.72"/>
          <circle cx="48" cy="152" r="4.5" fill="#FFF8FF" opacity="0.72"/>
        </g>
        <g class="aura-wing-r">
          <path d="M142 118 C174 72, 208 72, 206 102 C204 124, 176 134, 146 130 Z" fill="rgba(208,192,248,0.78)" stroke="#6B5699" stroke-width="3" stroke-linejoin="round"/>
          <path d="M144 132 C178 132, 198 150, 188 166 C178 180, 152 164, 140 144 Z" fill="rgba(246,192,216,0.78)" stroke="#7E506A" stroke-width="2.8" stroke-linejoin="round"/>
          <circle cx="182" cy="104" r="6" fill="#FFF8FF" opacity="0.72"/>
          <circle cx="172" cy="152" r="4.5" fill="#FFF8FF" opacity="0.72"/>
        </g>
      </svg>`,

    petal_swirl: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-bob a1">
          <path d="M24 64 C28 50, 44 50, 46 64 C40 72, 28 72, 24 64 Z" transform="rotate(-24 35 62)" fill="#F9B8CC" stroke="#854B5F" stroke-width="2.2"/>
        </g>
        <g class="aura-bob a2">
          <path d="M174 48 C178 36, 192 36, 194 48 C188 56, 178 56, 174 48 Z" transform="rotate(28 184 46)" fill="#FCD4E0" stroke="#854B5F" stroke-width="2.2"/>
        </g>
        <g class="aura-bob a3">
          <path d="M18 128 C22 116, 36 116, 38 128 C32 136, 22 136, 18 128 Z" transform="rotate(18 28 126)" fill="#F8C0D2" stroke="#854B5F" stroke-width="2.2"/>
        </g>
        <g class="aura-bob a1">
          <path d="M180 116 C184 102, 200 102, 202 116 C196 124, 184 124, 180 116 Z" transform="rotate(-32 191 114)" fill="#F9B8CC" stroke="#854B5F" stroke-width="2.2"/>
        </g>
        <g class="aura-bob a2">
          <path d="M164 168 C168 158, 180 158, 182 168 C176 174, 168 174, 164 168 Z" transform="rotate(14 173 166)" fill="#FFE0EA" stroke="#854B5F" stroke-width="2"/>
        </g>
        <circle cx="44" cy="96" r="3" fill="#FFD1E0"/>
        <circle cx="172" cy="84" r="3" fill="#FFD1E0"/>
      </svg>`,

    tiny_bird: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-bob a1" transform="translate(178 68)">
          <path d="M18 6 L28 0 L24 11 Z" fill="#9BC8ED" stroke="#466580" stroke-width="2.2" stroke-linejoin="round"/>
          <ellipse cx="0" cy="4" rx="18" ry="15" fill="#B5DBFA" stroke="#466580" stroke-width="2.6"/>
          <ellipse cx="-2" cy="9" rx="11" ry="8" fill="#EBF6FF"/>
          <path d="M2 2 C10 -2, 16 4, 11 11 C6 13, 0 9, 2 2 Z" fill="#8EBAE0" stroke="#466580" stroke-width="2"/>
          <polygon points="-17,3 -25,6 -16,9" fill="#F5BA54" stroke="#7A561E" stroke-width="2" stroke-linejoin="round"/>
          <circle cx="-9" cy="0" r="2.6" fill="#3B2E36"/>
          <circle cx="-9.8" cy="-0.8" r="0.9" fill="#FFFFFF"/>
          <ellipse cx="-6" cy="5" rx="3.2" ry="1.8" fill="#F5A6BC" opacity="0.7"/>
          <path d="M-2 -11 C-4 -16, 1 -17, 3 -12" stroke="#466580" stroke-width="2" stroke-linecap="round"/>
        </g>
        <path d="M150 56 C146 53, 144 50, 146 48 C147 47, 149 48, 150 49 C151 48, 153 47, 154 48 C156 50, 154 53, 150 56 Z" fill="#F49CB8"/>
      </svg>`,

    rainbow_arc: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 146 A88 88 0 0 1 198 146" stroke="#F6A6BC" stroke-width="11" stroke-linecap="round" opacity="0.88"/>
        <path d="M33 146 A77 77 0 0 1 187 146" stroke="#FBD196" stroke-width="11" stroke-linecap="round" opacity="0.88"/>
        <path d="M44 146 A66 66 0 0 1 176 146" stroke="#B7E4C7" stroke-width="11" stroke-linecap="round" opacity="0.88"/>
        <path d="M55 146 A55 55 0 0 1 165 146" stroke="#B5D4F8" stroke-width="10" stroke-linecap="round" opacity="0.88"/>
        <path d="M12 154 C12 144, 22 140, 29 144 C33 136, 46 136, 50 145 C58 144, 62 154, 56 160 H18 C12 160, 12 157, 12 154 Z" fill="#FFFDFB" stroke="#9B8D98" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M164 154 C164 144, 174 140, 181 144 C185 136, 198 136, 202 145 C210 144, 214 154, 208 160 H170 C164 160, 164 157, 164 154 Z" fill="#FFFDFB" stroke="#9B8D98" stroke-width="2.4" stroke-linejoin="round"/>
      </svg>`,

    floating_lanterns: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="aura-twinkle a1">
          <circle cx="32" cy="64" r="14" fill="#FFE699" opacity="0.38"/>
          <circle cx="32" cy="64" r="7" fill="#FFF5C4" stroke="#B5862A" stroke-width="2"/>
        </g>
        <g class="aura-twinkle a2">
          <circle cx="188" cy="76" r="15" fill="#FFD1DC" opacity="0.4"/>
          <circle cx="188" cy="76" r="7.5" fill="#FFEAF0" stroke="#9E566B" stroke-width="2"/>
        </g>
        <g class="aura-twinkle a3">
          <circle cx="24" cy="138" r="12" fill="#C9F0DD" opacity="0.42"/>
          <circle cx="24" cy="138" r="6" fill="#E8FAF1" stroke="#4D8067" stroke-width="2"/>
        </g>
        <g class="aura-twinkle a1">
          <circle cx="194" cy="144" r="13" fill="#FFE699" opacity="0.38"/>
          <circle cx="194" cy="144" r="6.5" fill="#FFF5C4" stroke="#B5862A" stroke-width="2"/>
        </g>
        <circle cx="52" cy="36" r="4" fill="#FFF3B8"/>
        <circle cx="170" cy="40" r="3.5" fill="#FFE0EC"/>
      </svg>`,

    galaxy_halo: `
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="110" cy="108" r="88" stroke="#D5C8F5" stroke-width="3.2" stroke-dasharray="10 8" opacity="0.8"/>
        <ellipse cx="110" cy="110" rx="98" ry="42" transform="rotate(-16 110 110)" stroke="#F4D58D" stroke-width="3" opacity="0.72"/>
        <path d="M36 42 A14 14 0 1 0 54 60 A10.5 10.5 0 1 1 36 42 Z" fill="#FFE48F" stroke="#9E762A" stroke-width="2.2" stroke-linejoin="round"/>
        <g transform="translate(182 54) rotate(-18)">
          <circle cx="0" cy="0" r="11" fill="#C9B4F2" stroke="#5B4882" stroke-width="2.4"/>
          <ellipse cx="0" cy="0" rx="19" ry="5.5" stroke="#F6CF72" stroke-width="2.4"/>
        </g>
        <path d="M188 136 L191 143 L198 145 L191 147 L188 154 L185 147 L178 145 L185 143 Z" fill="#FFE694"/>
        <path d="M28 136 L30 142 L36 144 L30 146 L28 152 L26 146 L20 144 L26 142 Z" fill="#FFE694"/>
      </svg>`,

    // -------------------- SPECIAL HOLIDAY PARTY HAT --------------------
    holiday_party_hat: `
      <svg viewBox="0 0 120 88" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M28 70 L58 14 C59 11, 61 11, 62 14 L92 70 C74 78, 46 78, 28 70 Z" fill="#F29EB8" stroke="#6E3B4E" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M40 50 L82 40 M34 62 L88 53" stroke="#FFE699" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="57" cy="33" r="4" fill="#A6DCBE"/>
        <circle cx="60" cy="11" r="8.5" fill="#FFE699" stroke="#6E3B4E" stroke-width="2.8"/>
        <circle cx="30" cy="70" r="4.5" fill="#FFFDFB" stroke="#6E3B4E" stroke-width="2.2"/>
        <circle cx="45" cy="74" r="4.5" fill="#FFFDFB" stroke="#6E3B4E" stroke-width="2.2"/>
        <circle cx="60" cy="75" r="4.5" fill="#FFFDFB" stroke="#6E3B4E" stroke-width="2.2"/>
        <circle cx="75" cy="74" r="4.5" fill="#FFFDFB" stroke="#6E3B4E" stroke-width="2.2"/>
        <circle cx="90" cy="70" r="4.5" fill="#FFFDFB" stroke="#6E3B4E" stroke-width="2.2"/>
      </svg>`,
  };

  // =========================================================================
  // 10 Bespoke Room Decor SVGs (3 top, 3 left, 4 right)
  // =========================================================================
  const DECOR_SVGS = {
    // --- TOP (3) ---
    fairy_garland: `
      <svg viewBox="0 0 260 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 10 Q65 44 130 20 Q195 44 256 10" stroke="#7A6258" stroke-width="2.8" stroke-linecap="round"/>
        <g class="decor-bulb b1"><circle cx="38" cy="26" r="9" fill="#FFE99A" opacity="0.45"/><circle cx="38" cy="26" r="5" fill="#FFF5C4" stroke="#8C6B38" stroke-width="1.6"/></g>
        <g class="decor-bulb b2"><circle cx="76" cy="31" r="9" fill="#FFD1DE" opacity="0.45"/><circle cx="76" cy="31" r="5" fill="#FFE8EF" stroke="#8C5364" stroke-width="1.6"/></g>
        <g class="decor-bulb b3"><circle cx="114" cy="23" r="9" fill="#FFE99A" opacity="0.45"/><circle cx="114" cy="23" r="5" fill="#FFF5C4" stroke="#8C6B38" stroke-width="1.6"/></g>
        <g class="decor-bulb b4"><circle cx="148" cy="23" r="9" fill="#C9F0DF" opacity="0.45"/><circle cx="148" cy="23" r="5" fill="#E6FAF1" stroke="#4D7864" stroke-width="1.6"/></g>
        <g class="decor-bulb b5"><circle cx="186" cy="31" r="9" fill="#FFE99A" opacity="0.45"/><circle cx="186" cy="31" r="5" fill="#FFF5C4" stroke="#8C6B38" stroke-width="1.6"/></g>
        <g class="decor-bulb b6"><circle cx="222" cy="25" r="9" fill="#FFD1DE" opacity="0.45"/><circle cx="222" cy="25" r="5" fill="#FFE8EF" stroke="#8C5364" stroke-width="1.6"/></g>
      </svg>`,

    paper_bunting: `
      <svg viewBox="0 0 260 66" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 12 Q130 42 256 12" stroke="#856A62" stroke-width="2.6" stroke-linecap="round"/>
        <polygon points="24,18 48,24 33,44" fill="#F5B4C8" stroke="#7A4C5B" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="58,25 84,29 70,50" fill="#FCE29C" stroke="#7E6431" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="94,30 120,32 107,54" fill="#B6E0CE" stroke="#4B7361" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="140,32 166,30 153,54" fill="#CFC0F0" stroke="#5B4D7C" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="176,29 202,25 190,50" fill="#F9C7AD" stroke="#7E5641" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="212,24 236,18 227,44" fill="#F5B4C8" stroke="#7A4C5B" stroke-width="2" stroke-linejoin="round"/>
      </svg>`,

    dream_catcher: `
      <svg viewBox="0 0 120 116" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M60 4 V16" stroke="#8D6E62" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="60" cy="42" r="24" fill="rgba(255,250,245,0.45)" stroke="#B5836B" stroke-width="3.6"/>
        <path d="M42 28 L78 56 M78 28 L42 56 M60 18 V66 M36 42 H84" stroke="#D8B6A4" stroke-width="1.6"/>
        <circle cx="60" cy="42" r="5" fill="#F4A4BD" stroke="#7A4A5A" stroke-width="1.8"/>
        <path d="M46 63 V86 M60 66 V94 M74 63 V86" stroke="#B5836B" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="46" cy="94" rx="5.5" ry="11" fill="#F6C4D4" stroke="#7A4A5A" stroke-width="1.8"/>
        <ellipse cx="60" cy="102" rx="6" ry="12" fill="#C7B6EB" stroke="#5A4B7A" stroke-width="1.8"/>
        <ellipse cx="74" cy="94" rx="5.5" ry="11" fill="#B5E0CE" stroke="#4D7563" stroke-width="1.8"/>
      </svg>`,

    // --- LEFT (3) ---
    cozy_bed: `
      <svg viewBox="0 0 110 82" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="55" cy="64" rx="46" ry="13" fill="rgba(75,52,58,0.12)"/>
        <path d="M12 52 C12 36, 26 28, 55 28 C84 28, 98 36, 98 52 C98 66, 82 72, 55 72 C28 72, 12 66, 12 52 Z" fill="#E8A2B8" stroke="#6E4452" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="55" cy="50" rx="34" ry="13" fill="#FFF7F9" stroke="#C78A9E" stroke-width="2.2"/>
        <path d="M38 48 C46 44, 64 44, 72 48" stroke="#F0CCD8" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M55 61 C51 58, 49 55, 51 53 C53 51, 55 53, 55 54 C55 53, 57 51, 59 53 C61 55, 59 58, 55 61 Z" fill="#D97292"/>
      </svg>`,

    potted_plant: `
      <svg viewBox="0 0 96 108" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="48" cy="98" rx="28" ry="6" fill="rgba(70,56,50,0.12)"/>
        <path d="M48 64 C44 46, 32 34, 20 34 C14 48, 26 62, 46 64 Z" fill="#77B07B" stroke="#446947" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M48 62 C52 40, 68 28, 82 32 C84 48, 70 62, 50 64 Z" fill="#88BE89" stroke="#446947" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M48 60 C42 36, 44 16, 54 12 C64 22, 60 44, 50 62 Z" fill="#9ACC97" stroke="#446947" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M28 64 H68 L62 96 H34 Z" fill="#E49E82" stroke="#7A4F3E" stroke-width="3" stroke-linejoin="round"/>
        <rect x="24" y="58" width="48" height="10" rx="4" fill="#F0B49A" stroke="#7A4F3E" stroke-width="2.8"/>
      </svg>`,

    warm_lamp: `
      <svg viewBox="0 0 92 108" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="46" cy="46" r="38" fill="rgba(255,226,142,0.34)"/>
        <ellipse cx="46" cy="98" rx="24" ry="5.5" fill="rgba(75,52,58,0.12)"/>
        <path d="M36 58 C34 72, 32 88, 35 95 H57 C60 88, 58 72, 56 58 Z" fill="#FFF7EB" stroke="#7A6252" stroke-width="3" stroke-linejoin="round"/>
        <path d="M14 58 C14 30, 30 16, 46 16 C62 16, 78 30, 78 58 C66 64, 26 64, 14 58 Z" fill="#F29B7B" stroke="#7A4A3B" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="32" cy="36" r="5.5" fill="#FFF4E0"/>
        <circle cx="52" cy="28" r="4.5" fill="#FFF4E0"/>
        <circle cx="62" cy="44" r="5" fill="#FFF4E0"/>
        <path d="M24 60 H68" stroke="#FFE9A3" stroke-width="3" stroke-linecap="round"/>
      </svg>`,

    // --- RIGHT (4) ---
    food_bowl: `
      <svg viewBox="0 0 104 78" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="52" cy="66" rx="40" ry="9" fill="rgba(75,52,58,0.12)"/>
        <circle cx="38" cy="36" r="8" fill="#E87A8E" stroke="#6E3540" stroke-width="2.2"/>
        <circle cx="54" cy="32" r="8.5" fill="#F2B86B" stroke="#78562A" stroke-width="2.2"/>
        <circle cx="68" cy="37" r="7.5" fill="#E87A8E" stroke="#6E3540" stroke-width="2.2"/>
        <path d="M16 42 H88 L82 65 C76 70, 28 70, 22 65 Z" fill="#92C5B1" stroke="#44695A" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="52" cy="42" rx="36" ry="7" fill="#B8DECE" stroke="#44695A" stroke-width="2.6"/>
        <path d="M52 60 C48 57, 46 54, 48 52 C50 50, 52 52, 52 53 C52 52, 54 50, 56 52 C58 54, 56 57, 52 60 Z" fill="#FFF8FA"/>
      </svg>`,

    mini_tree: `
      <svg viewBox="0 0 96 112" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="48" cy="102" rx="28" ry="6" fill="rgba(60,55,55,0.12)"/>
        <rect x="40" y="84" width="16" height="16" rx="3" fill="#A67456" stroke="#5E3E2C" stroke-width="2.6"/>
        <path d="M48 16 L76 52 H20 Z" fill="#77B08A" stroke="#3F664D" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M48 34 L82 70 H14 Z" fill="#67A27B" stroke="#3F664D" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M48 52 L86 88 H10 Z" fill="#5A946E" stroke="#3F664D" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M48 6 L50.5 12 L57 12.8 L52 17 L53.4 23 L48 19.8 L42.6 23 L44 17 L39 12.8 L45.5 12 Z" fill="#F8D568" stroke="#7A5B1F" stroke-width="2"/>
        <circle cx="38" cy="46" r="4" fill="#F28AA4"/>
        <circle cx="58" cy="56" r="4" fill="#FFE282"/>
        <circle cx="34" cy="74" r="4.2" fill="#9BC8F2"/>
        <circle cx="62" cy="76" r="4.2" fill="#F28AA4"/>
      </svg>`,

    yarn_basket: `
      <svg viewBox="0 0 104 86" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="52" cy="76" rx="38" ry="7" fill="rgba(75,52,58,0.12)"/>
        <circle cx="38" cy="36" r="14" fill="#F4A8C0" stroke="#784758" stroke-width="2.6"/>
        <path d="M29 31 C36 28, 43 34, 47 41 M27 38 C34 39, 42 36, 47 29" stroke="#C97490" stroke-width="2" stroke-linecap="round"/>
        <circle cx="64" cy="34" r="15" fill="#B9D7F5" stroke="#4D6680" stroke-width="2.6"/>
        <path d="M54 29 C62 27, 70 33, 74 40 M53 38 C62 39, 69 34, 73 27" stroke="#7FA8D4" stroke-width="2" stroke-linecap="round"/>
        <path d="M16 44 H88 L80 74 H24 Z" fill="#DFB285" stroke="#735437" stroke-width="3" stroke-linejoin="round"/>
        <path d="M18 54 H86 M21 64 H83" stroke="#BD8E62" stroke-width="2.4"/>
        <rect x="13" y="40" width="78" height="9" rx="4.5" fill="#ECC59C" stroke="#735437" stroke-width="2.8"/>
      </svg>`,

    treasure_chest: `
      <svg viewBox="0 0 104 86" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="52" cy="76" rx="38" ry="7" fill="rgba(75,52,58,0.12)"/>
        <path d="M18 42 C18 24, 34 18, 52 18 C70 18, 86 24, 86 42 Z" fill="#C98A5B" stroke="#5E3C24" stroke-width="3" stroke-linejoin="round"/>
        <rect x="16" y="42" width="72" height="32" rx="7" fill="#B57548" stroke="#5E3C24" stroke-width="3"/>
        <path d="M32 21 V73 M72 21 V73" stroke="#F4CB64" stroke-width="5"/>
        <path d="M16 44 H88" stroke="#5E3C24" stroke-width="3"/>
        <rect x="44" y="38" width="16" height="16" rx="4" fill="#F7D26B" stroke="#6E4E1B" stroke-width="2.6"/>
        <circle cx="52" cy="46" r="2.6" fill="#6E4E1B"/>
        <path d="M84 18 L86 23 L91 24 L86 25 L84 30 L82 25 L77 24 L82 23 Z" fill="#FFE694"/>
      </svg>`,
  };

  const BACK_AURA_KEYS = new Set(["angel_wings", "fairy_wings", "rainbow_arc", "galaxy_halo"]);

  function getItemSvg(key) {
    return ACCESSORY_SVGS[key] || DECOR_SVGS[key] || "";
  }

  // Render wings / rainbow / galaxy behind the pet sprite (z-index 1)
  function renderPetBackAuraHtml(pet, overrideEquipped) {
    if (!pet) return "";
    const eq = overrideEquipped || pet.wardrobe || {};
    const auraKey = eq.aura;
    if (!auraKey || auraKey === "none" || !BACK_AURA_KEYS.has(auraKey) || !ACCESSORY_SVGS[auraKey]) {
      return "";
    }
    return `<div class="pet-aura-layer is-back" data-acc-slot="aura" data-acc-key="${auraKey}" aria-hidden="true">${ACCESSORY_SVGS[auraKey]}</div>`;
  }

  // Render equipped eyes/head + front side-auras + holiday hat + sleep Zzz in front of the pet sprite
  function renderPetAccessoriesHtml(pet, overrideEquipped) {
    if (!pet) return "";
    const eq = overrideEquipped || pet.wardrobe || {};
    const species = pet.species || "hedgehog";
    const stage = pet.display_stage || pet.stage || "baby";

    const layers = [];
    for (const slot of ["eyes", "head"]) {
      const key = eq[slot];
      if (!key || key === "none" || !ACCESSORY_SVGS[key]) continue;
      const a = getAnchor(species, stage, slot);
      layers.push(`
        <div
          class="pet-acc-layer slot-${slot}"
          style="left:${a.x}%;top:${a.y}%;width:${a.w}%;"
          data-acc-slot="${slot}"
          data-acc-key="${key}"
          aria-hidden="true"
        >${ACCESSORY_SVGS[key]}</div>
      `);
    }

    const auraKey = eq.aura;
    if (auraKey && auraKey !== "none" && !BACK_AURA_KEYS.has(auraKey) && ACCESSORY_SVGS[auraKey]) {
      layers.push(`
        <div class="pet-aura-layer is-front" data-acc-slot="aura" data-acc-key="${auraKey}" aria-hidden="true">${ACCESSORY_SVGS[auraKey]}</div>
      `);
    }

    // Automatic Holiday Party Hat when today is an ImportantDate / Anniversary and head slot is free
    if (pet.holiday_today && (!eq.head || eq.head === "none")) {
      const ha = getAnchor(species, stage, "head");
      layers.push(`
        <div
          class="pet-acc-layer slot-head is-holiday-hat"
          style="left:${ha.x}%;top:${ha.y - 2}%;width:${Math.round(ha.w * 0.92)}%;"
          aria-hidden="true"
        >${ACCESSORY_SVGS.holiday_party_hat}</div>
      `);
    }

    // Peaceful Night Mode sleeping Zzz overlay (23:00–07:00)
    if (pet.is_sleeping) {
      const ha = getAnchor(species, stage, "head");
      layers.push(`
        <div class="pet-sleep-zzz" style="left:${Math.min(84, ha.x + 22)}%;top:${Math.max(4, ha.y)}%;" aria-hidden="true">
          <span class="zzz-char z1">z</span>
          <span class="zzz-char z2">z</span>
          <span class="zzz-char z3">Z</span>
        </div>
      `);
    }

    return layers.join("");
  }

  // Render equipped room decor items (top, left, right) inside .pet-stage
  function renderRoomDecorHtml(pet, overrideEquipped) {
    if (!pet) return "";
    const eq = overrideEquipped || pet.wardrobe || {};
    const parts = [];

    if (eq.top && eq.top !== "none" && DECOR_SVGS[eq.top]) {
      const extraCls = eq.top === "dream_catcher" ? " is-dreamcatcher" : "";
      parts.push(`<div class="room-decor-item zone-top${extraCls}" data-decor-key="${eq.top}" aria-hidden="true">${DECOR_SVGS[eq.top]}</div>`);
    }
    if (eq.left && eq.left !== "none" && DECOR_SVGS[eq.left]) {
      parts.push(`<div class="room-decor-item zone-left" data-decor-key="${eq.left}" aria-hidden="true">${DECOR_SVGS[eq.left]}</div>`);
    }
    if (eq.right && eq.right !== "none" && DECOR_SVGS[eq.right]) {
      parts.push(`<div class="room-decor-item zone-right" data-decor-key="${eq.right}" aria-hidden="true">${DECOR_SVGS[eq.right]}</div>`);
    }

    if (parts.length === 0) return "";
    return `<div class="room-decor-layer" aria-hidden="true">${parts.join("")}</div>`;
  }

  // =========================================================================
  // Interactive Wardrobe & Room Decor Studio Sheet
  // =========================================================================
  function openWardrobeStudioSheet(ctx) {
    const { api, icons, esc, haptic, showToast, openSheet, getPet, onPetUpdated, initialTab } = ctx;
    let activeTab = initialTab || "head"; // head | eyes | neck | room
    let activeRoomZone = "left"; // left | right | top
    let wardrobeData = null;
    let saving = false;

    openSheet(
      `
        <div class="sheet-header">
          <div>
            <h3 class="sheet-title">Гардероб и комната</h3>
            <p class="wardrobe-sub" id="wardrobe-sub-counter">Загружаем шкатулку аксессуаров...</p>
          </div>
          <button type="button" class="sheet-close-btn" data-close-sheet>${icons.close}</button>
        </div>
        <div id="wardrobe-studio-root">
          <div class="card empty-state" style="box-shadow:none;background:var(--surface-soft);margin-bottom:0;">
            <p class="empty-state-desc">Открываем гардероб...</p>
          </div>
        </div>
      `,
      (panel) => {
        const root = panel.querySelector("#wardrobe-studio-root");
        const subEl = panel.querySelector("#wardrobe-sub-counter");

        function renderStudio() {
          const pet = getPet();
          if (!pet || !wardrobeData) return;
          const sum = wardrobeData.summary || {};
          if (subEl) {
            subEl.textContent = `Открыто: ${sum.total_unlocked || 0} из ${sum.total_items || 40} · всё бесплатно за активность`;
          }

          const eq = wardrobeData.equipped || pet.wardrobe || {};
          const sceneImg = pet.scene_image_url || null;
          const isRoomTab = activeTab === "room";
          const currentSlotKey = isRoomTab ? activeRoomZone : activeTab;
          const items = (wardrobeData.slots && wardrobeData.slots[currentSlotKey]) || [];
          const equippedKey = eq[currentSlotKey] || "none";

          const tabs = [
            { id: "head", label: "Голова", count: 10 },
            { id: "eyes", label: "Очки", count: 10 },
            { id: "aura", label: "Аура", count: 10 },
            { id: "room", label: "Комната", count: 10 },
          ];

          const roomZones = [
            { id: "left", label: "Слева · 3" },
            { id: "right", label: "Справа · 4" },
            { id: "top", label: "Сверху · 3" },
          ];

          root.innerHTML = `
            <div class="wardrobe-preview-stage ${sceneImg ? "has-scene" : ""} ${pet.is_sleeping ? "is-night" : ""}">
              ${sceneImg ? `<img src="${esc(sceneImg)}" alt="" class="wardrobe-preview-bg" />` : ""}
              ${renderRoomDecorHtml(pet, eq)}
              <div class="wardrobe-preview-pet-wrap">
                <div class="pet-tap-rig wardrobe-preview-rig">
                  <div class="pet-wardrobe-back">${renderPetBackAuraHtml(pet, eq)}</div>
                  <img src="${esc(pet.image_url)}" alt="${esc(pet.name)}" class="pet-sprite" />
                  <div class="pet-wardrobe-mount">${renderPetAccessoriesHtml(pet, eq)}</div>
                </div>
              </div>
              <div class="wardrobe-preview-caption">${esc(pet.name)} · ${esc(pet.species_label)} (${esc(pet.stage_label)})</div>
            </div>

            <div class="wardrobe-tabs" role="tablist">
              ${tabs
                .map(
                  (t) => `
                  <button type="button" class="wardrobe-tab-btn ${activeTab === t.id ? "active" : ""}" data-wtab="${t.id}">
                    <span>${t.label}</span>
                  </button>`
                )
                .join("")}
            </div>

            ${
              isRoomTab
                ? `
                  <div class="wardrobe-zone-pills">
                    ${roomZones
                      .map(
                        (z) => `
                        <button type="button" class="filter-pill ${activeRoomZone === z.id ? "active" : ""}" data-wzone="${z.id}">
                          ${z.label}
                        </button>`
                      )
                      .join("")}
                  </div>
                  <p class="wardrobe-zone-note">Можно сочетать до 3 предметов декора одновременно: сверху, слева и справа.</p>
                `
                : ""
            }

            <div class="wardrobe-grid">
              <button
                type="button"
                class="wardrobe-card is-none ${equippedKey === "none" ? "equipped" : ""}"
                data-equip-slot="${currentSlotKey}"
                data-equip-key="none"
              >
                <div class="wardrobe-card-art is-empty-art">${icons.close}</div>
                <div class="wardrobe-card-title">${isRoomTab ? "Убрать" : "Снять"}</div>
                <div class="wardrobe-card-status ${equippedKey === "none" ? "on" : ""}">
                  ${equippedKey === "none" ? "Выбрано" : "Без предмета"}
                </div>
              </button>

              ${items
                .map((it) => {
                  const pct = Math.min(100, Math.round((it.progress / Math.max(1, it.target)) * 100));
                  return `
                    <button
                      type="button"
                      class="wardrobe-card ${it.unlocked ? "unlocked" : "locked"} ${it.is_equipped ? "equipped" : ""}"
                      data-equip-slot="${currentSlotKey}"
                      data-equip-key="${esc(it.key)}"
                      data-unlocked="${it.unlocked ? "1" : "0"}"
                      data-hint="${esc(it.hint)}"
                    >
                      <div class="wardrobe-card-art">
                        ${getItemSvg(it.key)}
                        ${!it.unlocked ? `<span class="wardrobe-lock-pill">${icons.lock}</span>` : ""}
                        ${it.is_equipped ? `<span class="wardrobe-check-pill">${icons.check}</span>` : ""}
                      </div>
                      <div class="wardrobe-card-title">${esc(it.title)}</div>
                      ${
                        it.unlocked
                          ? `<div class="wardrobe-card-status ${it.is_equipped ? "on" : ""}">${it.is_equipped ? "Надето" : "Надеть"}</div>`
                          : `
                            <div class="wardrobe-progress-wrap">
                              <div class="wardrobe-progress-track"><span style="width:${pct}%"></span></div>
                              <span class="wardrobe-progress-txt">${it.progress}/${it.target}</span>
                            </div>
                            <div class="wardrobe-card-hint">${esc(it.hint)}</div>
                          `
                      }
                    </button>`;
                })
                .join("")}
            </div>
          `;

          root.querySelectorAll("[data-wtab]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              activeTab = btn.getAttribute("data-wtab");
              renderStudio();
            });
          });

          root.querySelectorAll("[data-wzone]").forEach((btn) => {
            btn.addEventListener("click", () => {
              haptic("select");
              activeRoomZone = btn.getAttribute("data-wzone");
              renderStudio();
            });
          });

          root.querySelectorAll("[data-equip-key]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              if (saving) return;
              const slot = btn.getAttribute("data-equip-slot");
              const key = btn.getAttribute("data-equip-key");
              const isUnlocked = key === "none" || btn.getAttribute("data-unlocked") === "1";
              if (!isUnlocked) {
                haptic("notify", "warning");
                showToast(`Как открыть: ${btn.getAttribute("data-hint")}`);
                return;
              }
              if ((wardrobeData.equipped || {})[slot] === key) return;

              haptic("impact", "light");
              saving = true;
              // Optimistic preview update
              wardrobeData.equipped[slot] = key;
              (wardrobeData.slots[slot] || []).forEach((x) => {
                x.is_equipped = x.key === key;
              });
              renderStudio();

              try {
                const payload = {};
                payload[slot] = key;
                const res = await api.updatePetWardrobe(payload);
                if (res.wardrobe) wardrobeData = res.wardrobe;
                if (res.pet && onPetUpdated) onPetUpdated(res.pet);
                haptic("notify", "success");
                renderStudio();
              } catch (err) {
                haptic("notify", "error");
                showToast(err.message);
                await loadWardrobe();
              } finally {
                saving = false;
              }
            });
          });
        }

        async function loadWardrobe() {
          try {
            const res = await api.getPetWardrobe();
            wardrobeData = res.wardrobe;
            renderStudio();
          } catch (err) {
            root.innerHTML = `<div class="card empty-state" style="box-shadow:none;"><p class="empty-state-desc">${esc(err.message)}</p></div>`;
          }
        }

        loadWardrobe();
      }
    );
  }

  window.HedgeWardrobe = {
    PET_ANCHORS,
    ACCESSORY_SVGS,
    DECOR_SVGS,
    getAnchor,
    getItemSvg,
    renderPetBackAuraHtml,
    renderPetAccessoriesHtml,
    renderRoomDecorHtml,
    openWardrobeStudioSheet,
  };
})();

