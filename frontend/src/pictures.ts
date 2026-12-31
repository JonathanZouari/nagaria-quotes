/* Pictures of the catalog models, drawn from the site's own 3D by scripts/pictures.mjs. Not photographs of finished work. */
const FILES = import.meta.glob<string>('./pictures/*.webp', { eager: true, query: '?url', import: 'default' });
export const LOOKS = { open: ['פתוח', 'דלתות פתוחות ובגדים לדוגמה'], closed: ['סגור', 'דלתות סגורות'], night: ['בלילה', 'פתוח בחדר חשוך, עם תאורה בין המדפים'] } as const;
export type Look = keyof typeof LOOKS;
/** Nothing for a model that was added without running the script: the caller draws it another way. */
export const pictureOf = (id: string, look: Look) => FILES[`./pictures/${id}-${look}.webp`];
export const img = (src: string, alt: string) => `<img class="pic" src="${src}" alt="${alt}" width="960" height="720" loading="lazy" decoding="async">`;
