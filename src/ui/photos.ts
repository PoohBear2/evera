/**
 * Evera's pictures: 28 real photographs, all taken before AI pictures existed, given one quiet film tone by
 * store/make_photos.py. `focus` is how far down the part worth seeing sits, for cards that crop tightly.
 * `deep` is the photograph's own shadow, used behind words.
 *
 * All are from Unsplash, whose licence allows use inside a paid app without credit. The photographers, with thanks
 * (unsplash.com/photos/<id>):
 *   Mak Flex uhn3LcwsmMw, Michelle bYsTQKjMsys, Zoë McCrum twLC379XTMs, Te Pania V7T5cXsVR4Y
 *   Lucas Santos qnMzwD6GqHE, stenedit _ES_OOcogFI, Denise Karis t5RJ6mF7oTE, Annie Spratt 60MPOHqcrWU
 *   Rachael Marker 64sdtL1OqZU, Pat Whelen eGYiZVkXqDo, Quilia pwAaRGD_EJo, Kamila Maciejewska tbCsGMAo4pQ
 *   Livio Fretz dM-pQL6Dytw, Alessio Soggetti cfKC0UOZHJo, Uzair Kashif RX3EZEGOzp4, damien dufour 3z4H1FYod84
 *   Annie Spratt Rm1SOkFo4dM, Alexander Possingham RIQ96s3Uzso, Zach Reiner 2vKgG0pSKkM, Ioann-Mark Kuznietsov P6uqpNyXcI4
 *   Richard de Ruijter kHdCQQ7uYh4, Renato Trentin TWvnc-oToE4, Jan Tinneberg f3PRhiYEfkM, Noorulabdeen Ahmad TEmj-jIovk4
 *   Caleb George vz4C-noFOOI, Annie Spratt FhqxiLkE_B4, Nick Rickert NiPTXfxkumc, Vince Gx _rGYTnAK6ks
 */
export type Photo = { src: number; focus: number; deep: string };

export const PHOTOS = {
  'love-1': { src: require('@/assets/photos/love-1.jpg'), focus: 45, deep: '#271B21' },
  'love-2': { src: require('@/assets/photos/love-2.jpg'), focus: 75, deep: '#261C20' },
  'love-3': { src: require('@/assets/photos/love-3.jpg'), focus: 22, deep: '#261C20' },
  'love-4': { src: require('@/assets/photos/love-4.jpg'), focus: 66, deep: '#271B23' },
  'wealth-1': { src: require('@/assets/photos/wealth-1.jpg'), focus: 50, deep: '#2C1A1B' },
  'wealth-2': { src: require('@/assets/photos/wealth-2.jpg'), focus: 50, deep: '#2A1B1D' },
  'wealth-3': { src: require('@/assets/photos/wealth-3.jpg'), focus: 40, deep: '#261C1E' },
  'wealth-4': { src: require('@/assets/photos/wealth-4.jpg'), focus: 40, deep: '#231D20' },
  'career-1': { src: require('@/assets/photos/career-1.jpg'), focus: 60, deep: '#2A1A22' },
  'career-2': { src: require('@/assets/photos/career-2.jpg'), focus: 88, deep: '#2A1B20' },
  'career-3': { src: require('@/assets/photos/career-3.jpg'), focus: 72, deep: '#271B25' },
  'career-4': { src: require('@/assets/photos/career-4.jpg'), focus: 78, deep: '#2B1B1C' },
  'confidence-1': { src: require('@/assets/photos/confidence-1.jpg'), focus: 55, deep: '#271B22' },
  'confidence-2': { src: require('@/assets/photos/confidence-2.jpg'), focus: 42, deep: '#241C24' },
  'confidence-3': { src: require('@/assets/photos/confidence-3.jpg'), focus: 32, deep: '#1E1E24' },
  'confidence-4': { src: require('@/assets/photos/confidence-4.jpg'), focus: 96, deep: '#251C23' },
  'home-1': { src: require('@/assets/photos/home-1.jpg'), focus: 50, deep: '#251C22' },
  'home-2': { src: require('@/assets/photos/home-2.jpg'), focus: 75, deep: '#281B1E' },
  'home-3': { src: require('@/assets/photos/home-3.jpg'), focus: 35, deep: '#2A1C16' },
  'home-4': { src: require('@/assets/photos/home-4.jpg'), focus: 40, deep: '#271B22' },
  'peace-1': { src: require('@/assets/photos/peace-1.jpg'), focus: 62, deep: '#261B25' },
  'peace-2': { src: require('@/assets/photos/peace-2.jpg'), focus: 70, deep: '#231C23' },
  'peace-3': { src: require('@/assets/photos/peace-3.jpg'), focus: 50, deep: '#201D26' },
  'peace-4': { src: require('@/assets/photos/peace-4.jpg'), focus: 60, deep: '#201D29' },
  'open-1': { src: require('@/assets/photos/open-1.jpg'), focus: 68, deep: '#281B20' },
  'open-2': { src: require('@/assets/photos/open-2.jpg'), focus: 58, deep: '#271C20' },
  'open-3': { src: require('@/assets/photos/open-3.jpg'), focus: 45, deep: '#211C2A' },
  'open-4': { src: require('@/assets/photos/open-4.jpg'), focus: 55, deep: '#261C22' },
} satisfies Record<string, Photo>;

export type PhotoName = keyof typeof PHOTOS;
