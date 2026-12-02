import { bossFigures } from '../bossArt';
import { crucibleFigures } from './crucible';
import { carving } from './figure';
import { galleryFigures } from './gallery';
import { sanctumFigures } from './sanctum';

const auxiliaries = {
  'star-mirror':carving('starlight',
    'M6 41q-3-10 15-20L36 4l12 13q15-1 17 7 2 9-14 19L37 57l-11-9Q8 50 6 41Zm3-2q0 6 13 5l-4-13q-7 4-9 8Zm41-18 5 10q7-4 7-7-1-4-12-3Z',
    'm21 27 15-20 15 20-14 26Z','m26 27 10-14 10 15-9 17Z',
    'm29 27 8-12 2 4-8 12Zm30-8 2-6 2 5 5 1-5 2-1 5-2-5-4-1Z'),
  'element-core':carving('rime',
    'm10 36 4-10 7-2 2-10 12-9 14 6 5 9 7 5 3 13-10 11-6 6-13 4-16-7-2-8Z',
    'm14 32 10-8 11-6 16 4 7 7-11 5-5 15-12 2-9-9Zm12-15 9-9 12 6-12 4Z',
    'm15 33 9-4 10-6 15 2 6 4-6 2-12-4-12 8-9 5Zm7 12 14 5 16-9 3 3-18 11-12-5Z',
    'm35 18 4-8 4 8-5 5Zm-3 19 7-8 3 7-6 9Z','m17 36 7 5m21-7 6-3'),
};

export const enemyCarvings=new Map(Object.entries({
  ...galleryFigures,...crucibleFigures,...sanctumFigures,...auxiliaries,...bossFigures,
}));
