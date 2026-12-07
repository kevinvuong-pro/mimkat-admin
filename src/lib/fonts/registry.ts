import {
  Geist,
  Inter,
  Outfit,
  Nunito,
  Roboto,
  DM_Sans,
  Poppins,
  Manrope,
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
  subsets: ['latin'],
  variable: '--font-jakarta',
});

const roboto = Roboto({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-roboto',
});

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-poppins',
});

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
});

const nunito = Nunito({
  subsets: ['latin'],
  variable: '--font-nunito',
});

const gabriela = Gabriela({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-gabriela',
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
});

const greatVibes = Great_Vibes({
  subsets: ['latin'],
  weight: '400',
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
  roboto: {
    font: roboto,
    label: 'Roboto',
  },
  poppins: {
    font: poppins,
    label: 'Poppins',
  },
  outfit: {
    font: outfit,
    label: 'Outfit',
  },
  manrope: {
    font: manrope,
    label: 'Manrope',
  },
  dmSans: {
    font: dmSans,
    label: 'DM Sans',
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
