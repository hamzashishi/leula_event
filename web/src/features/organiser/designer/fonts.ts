export const FONTS = [
  ['Playfair Display', 'serif'], ['Cormorant Garamond', 'serif'], ['Cinzel', 'serif'], ['Lora', 'serif'],
  ['Abril Fatface', 'serif'], ['Montserrat', 'sans-serif'], ['Poppins', 'sans-serif'], ['Inter', 'sans-serif'],
  ['Oswald', 'sans-serif'], ['Bebas Neue', 'sans-serif'], ['Great Vibes', 'cursive'], ['Parisienne', 'cursive'],
  ['Allura', 'cursive'], ['Alex Brush', 'cursive'], ['Dancing Script', 'cursive'], ['Sacramento', 'cursive'],
  ['Satisfy', 'cursive'], ['Pacifico', 'cursive'], ['Lobster', 'cursive'],
].map(([name, kind]) => ({ label: name, value: `'${name}', ${kind}` }))
export const font = (name: string) => FONTS.find((f) => f.label === name)?.value ?? `'${name}', serif`
