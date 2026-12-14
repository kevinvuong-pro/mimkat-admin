import {
  Geist,
  Inter,
  Nunito,
  Outfit,
  Roboto,
  DM_Sans,
  Manrope,
  Poppins,
  Gabriela,
  Geist_Mono,
  Great_Vibes,
  Plus_Jakarta_Sans,
} from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const jakarta = Plus_Jakarta_Sans({
  preload: false,
  subsets: ['latin'],
  variable: '--font-jakarta',
});

const roboto = Roboto({
  preload: false,
  subsets: ['latin'],
  variable: '--font-roboto',
  weight: ['400', '500', '700'],
});

const geist = Geist({
  preload: false,
  subsets: ['latin'],
  variable: '--font-geist',
});

const poppins = Poppins({
  preload: false,
  subsets: ['latin'],
  variable: '--font-poppins',
  weight: ['400', '500', '600'],
});

const outfit = Outfit({
  preload: false,
  subsets: ['latin'],
  variable: '--font-outfit',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
});

const dmSans = DM_Sans({
  preload: false,
  subsets: ['latin'],
  variable: '--font-dm-sans',
});

const nunito = Nunito({
  preload: false,
  subsets: ['latin'],
  variable: '--font-nunito',
});

const gabriela = Gabriela({
  weight: '400',
  preload: false,
  subsets: ['latin'],
  variable: '--font-gabriela',
});

const manrope = Manrope({
  preload: false,
  subsets: ['latin'],
  variable: '--font-manrope',
});

const greatVibes = Great_Vibes({
  weight: '400',
  preload: false,
  subsets: ['latin'],
  variable: '--font-great-vibes',
});

const fontRegistry = {
  geist: {
    font: geist,
    label: 'Geist',
  },
  inter: {
    font: inter,
    label: 'Inter',
  },
  nunito: {
    font: nunito,
    label: 'Nunito',
  },
  outfit: {
    font: outfit,
    label: 'Outfit',
  },
  roboto: {
    font: roboto,
    label: 'Roboto',
  },
  dmSans: {
    font: dmSans,
    label: 'DM Sans',
  },
  manrope: {
    font: manrope,
    label: 'Manrope',
  },
  poppins: {
    font: poppins,
    label: 'Poppins',
  },
  gabriela: {
    font: gabriela,
    label: 'Gabriela',
  },
  geistMono: {
    font: geistMono,
    label: 'Geist Mono',
  },
  greatVibes: {
    font: greatVibes,
    label: 'Great Vibes',
  },
  jakarta: {
    font: jakarta,
    label: 'Plus Jakarta Sans',
  },
} as const;

type FontKey = keyof typeof fontRegistry;

export const fontVars = (Object.values(fontRegistry) as Array<(typeof fontRegistry)[FontKey]>)
  .map((f) => f.font.variable)
  .join(' ');
