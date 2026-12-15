import { CATEGORIES, type CardDoc } from '../types'
import { D, I, S, T, backSide, makeDoc, qrStrip, tokensFor, type EventTokens } from './helpers'

export interface TemplateDef { id: string; name: string; category: string; build: (t: EventTokens) => CardDoc }

const wedding = (t: EventTokens): CardDoc => {
  const wine = '#a50f4e', gold = '#a67c1e', panel = '#7a1236'
  return makeDoc([
    D('damask', 0, 0, 120, 840, { color: panel, color2: '#ffffff', name: 'Side panel', locked: true }),
    D('rose', 400, -34, 120, 120, { color: '#f4e4c4', color2: '#cfa24a' }), D('rose', 478, -18, 110, 110, { color: '#f9efd8', color2: '#d8b25c' }),
    D('leaves', 350, -6, 100, 100, { color: '#b9a35a', color2: '#8a7434' }),
    D('crown', 330, 30, 40, 24, { color: '#c8932a' }),
    T('Leula Event', 150, 52, 420, { font: 'Great Vibes', fontSize: 44, color: wine, name: 'Brand' }),
    T('Create · Invite · Celebrate', 150, 104, 420, { fontSize: 11, letterSpacing: 1, color: wine }),
    T('The families of', 150, 134, 420, { font: 'Cormorant Garamond', fontSize: 22, fontWeight: 700, color: gold }),
    T('Mr. Hamisi Juma\nMrs. Rehema Juma', 150, 168, 170, { fontSize: 13, fontWeight: 700, color: gold, align: 'right', lineHeight: 1.3 }),
    T('&', 322, 160, 50, { font: 'Parisienne', fontSize: 54, color: gold }),
    T('Mr. Peter Mushi\nMrs. Grace Mushi', 374, 168, 196, { fontSize: 13, fontWeight: 700, color: gold, align: 'left', lineHeight: 1.3 }),
    T('request the honour of your presence at the', 150, 228, 420, { font: 'Lora', italic: true, fontSize: 14, color: wine }),
    T('Wedding\nCeremony', 160, 252, 410, { font: 'Abril Fatface', fontSize: 58, color: gold, lineHeight: 0.95, shadowColor: 'rgba(0,0,0,.2)', shadowBlur: 1, name: 'Title' }),
    S('rect', 260, 372, 250, 4, { fill: wine, radius: 2 }),
    T('of their children', 150, 388, 420, { fontSize: 11, letterSpacing: 3, color: panel }),
    S('ellipse', 34, 400, 158, 158, { fill: '#ffffff', name: 'Photo ring' }), S('ellipse', 44, 410, 138, 138, { fill: panel }),
    I(54, 420, 118, 118, { radius: 5000, placeholder: 'Couple photo', name: 'Couple photo' }),
    T('Said Juma', 190, 410, 380, { font: 'Parisienne', fontSize: 28, color: wine }),
    T('John', 190, 442, 380, { fontSize: 38, fontWeight: 800, color: wine }),
    T('&', 190, 488, 380, { font: 'Parisienne', fontSize: 36, color: gold }),
    T('Amina Mushi', 190, 528, 380, { font: 'Parisienne', fontSize: 28, color: wine }),
    T('Neema', 190, 560, 380, { fontSize: 38, fontWeight: 800, color: wine }),
    S('rect', 150, 640, 120, 66, { fill: gold, name: 'Date box' }),
    T(`${t.weekday}\n${t.dateShort}`, 150, 648, 120, { fontSize: 15, fontWeight: 800, color: '#ffffff', lineHeight: 1.2 }),
    S('rect', 278, 640, 96, 66, { fill: wine, name: 'Time box' }),
    T(t.time.replace(' ', '\n'), 278, 652, 96, { fontSize: 22, fontWeight: 800, color: '#ffffff', lineHeight: 1.1 }),
    T(`${t.venue}\n${t.address}`, 384, 646, 190, { fontSize: 12, fontWeight: 700, color: gold, align: 'left', lineHeight: 1.3 }),
    T(`R.S.V.P\nContact\n${t.contact}`, 150, 728, 120, { fontSize: 11, fontWeight: 700, color: wine, align: 'left', lineHeight: 1.35 }),
    S('rect', 276, 728, 2, 90, { fill: panel }), S('rect', 366, 728, 2, 90, { fill: panel }),
    T('Colour of the day', 282, 730, 80, { fontSize: 8, fontWeight: 700, color: panel }),
    S('rect', 292, 748, 60, 18, { fill: gold, radius: 4 }), T('GOLD', 292, 751, 60, { fontSize: 9, fontWeight: 800, color: '#fff' }),
    S('rect', 292, 772, 60, 18, { fill: '#ffffff', stroke: wine, strokeWidth: 1.5, radius: 4 }), T('WHITE', 292, 775, 60, { fontSize: 9, fontWeight: 800, color: wine }),
    S('rect', 292, 796, 60, 18, { fill: wine, radius: 4 }), T('WINE', 292, 799, 60, { fontSize: 9, fontWeight: 800, color: '#fff' }),
    S('heart', 376, 724, 196, 106, { fill: 'none', stroke: wine, strokeWidth: 3, name: 'Heart' }),
    T('“To everything there is time and season. His banner over us is love.”', 408, 746, 132, { font: 'Lora', italic: true, fontSize: 8.5, color: '#333333', lineHeight: 1.25 }),
    ...qrStrip(panel),
  ], { color: '#fbf3e4' },
  [D('damask', 0, 0, 600, 960, { color: panel, color2: '#ffffff', locked: true }), ...backSide(t, { bg: panel, text: '#fbf3e4', accent: '#e8c777', script: 'Great Vibes' })], { color: panel })
}

const birthday = (t: EventTokens): CardDoc => {
  const pink = '#d81b60'
  return makeDoc([
    D('balloon', -6, 12, 92, 150, { color: '#e3b94e', rotation: -8 }), D('balloon', 62, -4, 80, 130, { color: '#f48fb1', rotation: 6 }),
    D('balloon', 470, 16, 88, 142, { color: '#e3b94e', rotation: 8 }), D('balloon', 530, 104, 66, 108, { color: '#f48fb1', rotation: -6 }),
    D('crown', 288, 24, 40, 24, { color: '#c8932a' }),
    T('Leula Event', 150, 48, 300, { font: 'Great Vibes', fontSize: 44, color: '#c2185b', name: 'Brand' }),
    T('Create · Invite · Celebrate', 150, 100, 300, { fontSize: 11, letterSpacing: 1, color: '#c2185b' }),
    S('ellipse', 142, 128, 316, 316, { fill: '#d4a017', name: 'Gold ring' }), S('ellipse', 150, 136, 300, 300, { fill: '#ffffff' }),
    I(156, 142, 288, 288, { radius: 5000, placeholder: 'Birthday photo', name: 'Birthday photo' }),
    T('You are warmly invited to my', 60, 460, 480, { font: 'Dancing Script', fontWeight: 600, fontSize: 28, color: '#4a1a2c' }),
    T('Birthday\nParty', 60, 496, 480, { font: 'Pacifico', fontSize: 66, color: pink, lineHeight: 1.0, name: 'Title' }),
    T('Join me in celebrating my special day', 60, 646, 480, { font: 'Lora', fontSize: 17, color: '#3a2a30' }),
    S('rect', 150, 682, 300, 38, { fill: '#c2185b', radius: 19 }), T(t.dateLong, 150, 691, 300, { fontSize: 15, fontWeight: 600, color: '#ffffff' }),
    T(`⏰ ${t.timeRange}\n📍 ${t.venue}\n     ${t.address}`, 150, 734, 300, { fontSize: 15, color: '#3a2a30', align: 'left', lineHeight: 1.45 }),
    S('rect', 450, 744, 120, 56, { fill: '#e3b94e', radius: 10, stroke: '#a8791a', strokeWidth: 1.5 }),
    T(`RSVP\n${t.contact}`, 450, 752, 120, { fontSize: 13, fontWeight: 800, color: '#4a2a00', lineHeight: 1.3 }),
    D('rose', -30, 732, 112, 112, { color: '#e91e63', color2: '#880e4f' }), D('gift', 66, 756, 78, 78),
    T("Let's Celebrate Together!", 260, 806, 320, { font: 'Great Vibes', fontSize: 28, color: pink }),
    ...qrStrip(pink),
  ], { color: '#ffd1e0', gradientTo: '#fff4f8', gradientAngle: 160 },
  backSide(t, { bg: '#ffe4ee', text: '#4a1a2c', accent: pink, script: 'Dancing Script' }), { color: '#ffe4ee', gradientTo: '#fff4f8', gradientAngle: 160 })
}

const graduation = (t: EventTokens): CardDoc => {
  const gold = '#f3c64a'
  return makeDoc([
    I(290, 40, 310, 520, { radius: 0, placeholder: 'Graduate photo', name: 'Graduate photo' }),
    D('swoosh', -20, -10, 340, 140, { color: '#f3d27a', color2: '#a8791a' }),
    D('swoosh', 330, 600, 320, 130, { rotation: -28, color: '#f3d27a', color2: '#a8791a' }),
    D('crown', 30, 34, 36, 22, { color: '#e8c777' }),
    T('Leula Event', 24, 56, 240, { font: 'Great Vibes', fontSize: 40, color: '#ffffff', align: 'left', name: 'Brand' }),
    T('Create · Invite · Celebrate', 24, 104, 240, { fontSize: 10, letterSpacing: 1, color: '#dbe6ff', align: 'left' }),
    T('Graduation', 24, 176, 440, { font: 'Playfair Display', fontWeight: 900, italic: true, fontSize: 60, color: gold, align: 'left', shadowColor: 'rgba(0,0,0,.35)', shadowBlur: 4, name: 'Title' }),
    T('Ceremony', 24, 248, 440, { font: 'Playfair Display', fontWeight: 700, italic: true, fontSize: 52, color: '#ffffff', align: 'left', shadowColor: 'rgba(0,0,0,.35)', shadowBlur: 4 }),
    T('You are cordially invited to celebrate the achievement of', 24, 336, 300, { font: 'Lora', fontSize: 17, color: '#ffffff', align: 'left', lineHeight: 1.3 }),
    T('Salome J. Mushi', 24, 410, 420, { font: 'Great Vibes', fontSize: 52, color: gold, align: 'left', name: 'Graduate name' }),
    T('Bachelor of Science\nin Computer Science', 24, 484, 360, { fontSize: 19, fontWeight: 600, color: gold, align: 'left', lineHeight: 1.3 }),
    T(`📅  ${t.dateLong}\n🕙  ${t.timeRange}\n📍  ${t.venue}\n       ${t.address}`, 24, 568, 400, { fontSize: 17, color: '#ffffff', align: 'left', lineHeight: 1.6 }),
    T('Your presence will make this day more special.', 24, 738, 330, { font: 'Lora', italic: true, fontSize: 17, color: gold, align: 'left' }),
    T('— Congratulations! —', 24, 800, 300, { font: 'Lora', italic: true, fontSize: 14, color: '#ffffff', align: 'left' }),
    D('cap', 440, 700, 150, 125),
    ...qrStrip('#f3c64a'),
  ], { color: '#0b1f5c', gradientTo: '#1e4fa8', gradientAngle: 160 },
  backSide(t, { bg: '#0b1f5c', text: '#ffffff', accent: gold, script: 'Great Vibes' }), { color: '#0b1f5c', gradientTo: '#1e4fa8', gradientAngle: 160 })
}

const corporate = (t: EventTokens): CardDoc => {
  const navy = '#0b1f4a', blue = '#1d4ed8'
  return makeDoc([
    I(0, 0, 330, 470, { placeholder: 'Building or venue photo', name: 'Cover photo' }),
    S('rect', 0, 440, 330, 60, { fill: blue, name: 'Blue band' }), S('rect', 330, 360, 6, 140, { fill: blue }),
    D('dots', 440, 10, 150, 100),
    S('diamond', 190, 44, 40, 40, { fill: '#2563eb' }),
    T('Leula Event', 238, 42, 230, { fontSize: 22, fontWeight: 700, color: navy, align: 'left', name: 'Brand' }),
    T('Business Solutions', 238, 70, 230, { fontSize: 11, color: '#2563eb', align: 'left' }),
    T('Corporate\nEvent', 340, 130, 250, { fontSize: 44, fontWeight: 800, color: navy, align: 'left', lineHeight: 1.05, name: 'Title' }),
    T('Invitation', 340, 232, 260, { font: 'Dancing Script', fontWeight: 700, fontSize: 56, color: '#1d6ff2', align: 'left' }),
    T('You are invited to our', 340, 330, 250, { fontSize: 15, color: '#333333', align: 'left' }),
    T(t.title, 340, 356, 250, { fontSize: 20, fontWeight: 700, color: navy, align: 'left' }),
    T('Theme:', 340, 440, 250, { fontSize: 16, fontWeight: 700, color: blue, align: 'left' }),
    T('“Innovating for a\nBetter Tomorrow”', 340, 466, 250, { fontSize: 18, fontWeight: 700, color: navy, align: 'left', lineHeight: 1.25 }),
    S('rect', 20, 540, 560, 90, { fill: '#ffffff', stroke: '#dbe5f5', strokeWidth: 1.5, radius: 10 }),
    T(`📅\n${t.weekday},\n${t.dateShort}`, 34, 548, 150, { fontSize: 14, color: navy, align: 'left', lineHeight: 1.3 }),
    S('rect', 200, 556, 1.5, 58, { fill: '#c9d6ee' }),
    T(`🕘\n${t.timeRange}`, 214, 548, 170, { fontSize: 14, color: navy, align: 'left', lineHeight: 1.3 }),
    S('rect', 392, 556, 1.5, 58, { fill: '#c9d6ee' }),
    T(`📍\n${t.venue}\n${t.address}`, 406, 548, 170, { fontSize: 13, color: navy, align: 'left', lineHeight: 1.3 }),
    T("Let's connect, share ideas and grow together.", 30, 666, 540, { fontSize: 16, color: blue }),
    S('rect', 170, 716, 260, 50, { fill: blue, radius: 25 }), T(`RSVP: ${t.contact}`, 170, 730, 260, { fontSize: 17, fontWeight: 700, color: '#ffffff' }),
    ...qrStrip(blue),
  ], { color: '#eef4ff', gradientTo: '#ffffff', gradientAngle: 180 },
  backSide(t, { bg: '#eef4ff', text: navy, accent: blue, script: 'Dancing Script' }), { color: '#eef4ff', gradientTo: '#ffffff', gradientAngle: 180 })
}

const engagement = (t: EventTokens): CardDoc => {
  const crimson = '#b0124f'
  return makeDoc([
    D('rose', -34, 6, 140, 140, { color: '#f7a1b8', color2: '#d9577b' }), D('rose', 36, -34, 104, 104, { color: '#fbc3d1', color2: '#e57a99' }),
    D('leaves', 70, 70, 110, 110, { color: '#c8a45a', color2: '#a07f32', flipX: true }),
    D('rose', -36, 640, 170, 170, { color: '#c81e4d', color2: '#7a0f2e' }), D('rose', 70, 724, 120, 120, { color: '#d93a64', color2: '#7a0f2e' }),
    D('leaves', 120, 690, 120, 120, { color: '#c8a45a', color2: '#a07f32' }),
    D('crown', 288, 26, 40, 24, { color: '#c8932a' }),
    T('Leula Event', 150, 50, 300, { font: 'Great Vibes', fontSize: 44, color: crimson, name: 'Brand' }),
    T('Create · Invite · Celebrate', 150, 102, 300, { fontSize: 11, letterSpacing: 1, color: crimson }),
    T('Together with our families,\nwe joyfully invite you to our', 100, 134, 400, { font: 'Lora', fontSize: 17, color: '#2d2226', lineHeight: 1.3 }),
    I(60, 204, 240, 320, { radius: 5000, borderWidth: 6, borderColor: '#d4a017', placeholder: 'Couple photo', name: 'Couple photo' }),
    T('Engagement\nCeremony', 300, 214, 290, { font: 'Alex Brush', fontSize: 58, color: crimson, lineHeight: 1.0, name: 'Title' }),
    S('heart', 430, 360, 28, 26, { fill: crimson }), S('rect', 330, 372, 90, 2, { fill: crimson }), S('rect', 468, 372, 90, 2, { fill: crimson }),
    T('David & Grace', 50, 540, 500, { font: 'Parisienne', fontSize: 54, color: crimson, name: 'Names' }),
    T(`📅  ${t.dateLong}\n🕔  ${t.timeRange}\n📍  ${t.venue}, ${t.address}`, 150, 622, 440, { fontSize: 15, color: '#2d2226', align: 'left', lineHeight: 1.6 }),
    T('Your presence will make our journey more meaningful.', 150, 728, 420, { font: 'Lora', italic: true, fontSize: 15, color: crimson }),
    S('rect', 200, 782, 260, 42, { fill: crimson, radius: 21 }), T(`RSVP: ${t.contact}`, 200, 792, 260, { fontSize: 16, fontWeight: 700, color: '#ffffff' }),
    ...qrStrip(crimson),
  ], { color: '#ffe9e4', gradientTo: '#fff7f3', gradientAngle: 160 },
  backSide(t, { bg: '#ffe9e4', text: '#2d2226', accent: crimson, script: 'Alex Brush' }), { color: '#ffe9e4', gradientTo: '#fff7f3', gradientAngle: 160 })
}

const traditional = (t: EventTokens): CardDoc => {
  const green = '#14633c', gold = '#b58a1f'
  return makeDoc([
    D('kente', 0, 0, 90, 840, { color: green, color2: '#e0b13a', name: 'Pattern strip', locked: true }),
    D('leaves', -20, 470, 160, 160), D('drum', 18, 580, 110, 165),
    D('crown', 328, 28, 40, 24, { color: '#c8932a' }),
    T('Leula Event', 120, 50, 460, { font: 'Great Vibes', fontSize: 44, color: '#2b2b2b', name: 'Brand' }),
    T('Create · Invite · Celebrate', 120, 102, 460, { fontSize: 11, letterSpacing: 1, color: '#2b2b2b' }),
    T('You are invited to the', 120, 150, 460, { font: 'Lora', fontSize: 24, color: '#2b2b2b' }),
    T('Traditional\nCeremony', 120, 192, 460, { font: 'Playfair Display', fontWeight: 700, italic: true, fontSize: 52, color: green, lineHeight: 1.0, shadowColor: 'rgba(0,0,0,.2)', shadowBlur: 2, name: 'Title' }),
    D('ornament', 270, 306, 180, 30, { color: gold, color2: gold }),
    T('of', 120, 340, 460, { font: 'Lora', italic: true, fontSize: 26, color: '#2b2b2b' }),
    T('Mzee Josephat\nand\nMama Amina', 120, 380, 460, { font: 'Playfair Display', fontWeight: 700, italic: true, fontSize: 36, color: green, lineHeight: 1.15, name: 'Names' }),
    D('ornament', 270, 520, 180, 30, { color: gold, color2: gold }),
    T(`📅  ${t.dateLong}\n🕚  ${t.timeRange}\n📍  ${t.venue}\n       ${t.address}`, 190, 570, 390, { fontSize: 17, color: '#2b2b2b', align: 'left', lineHeight: 1.6 }),
    D('banner', 130, 770, 450, 58, { color: green, color2: '#e0b13a' }),
    T('Your presence is highly appreciated.', 150, 786, 410, { font: 'Lora', italic: true, fontSize: 17, color: '#fff3c4' }),
    ...qrStrip(green),
  ], { color: '#fbf3d8', gradientTo: '#f4e6c3', gradientAngle: 160 },
  backSide(t, { bg: '#fbf3d8', text: '#2b2b2b', accent: green, script: 'Great Vibes' }), { color: '#fbf3d8', gradientTo: '#f4e6c3', gradientAngle: 160 })
}

export const TEMPLATES: TemplateDef[] = [
  { id: 'wedding', name: 'Wedding ceremony', category: 'wedding', build: wedding },
  { id: 'birthday', name: 'Birthday party', category: 'birthday', build: birthday },
  { id: 'graduation', name: 'Graduation ceremony', category: 'graduation', build: graduation },
  { id: 'corporate', name: 'Corporate event', category: 'corporate', build: corporate },
  { id: 'engagement', name: 'Engagement ceremony', category: 'engagement', build: engagement },
  { id: 'traditional', name: 'Traditional ceremony', category: 'traditional', build: traditional },
]
export const blankDoc = (t: EventTokens): CardDoc =>
  makeDoc([...qrStrip('#6A47F0')], { color: '#ffffff' }, backSide(t, { bg: '#ffffff', text: '#222222', accent: '#6A47F0', script: 'Great Vibes' }), { color: '#ffffff' })
export { tokensFor, CATEGORIES }
