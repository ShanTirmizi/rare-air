// What's really found at each height on Earth, noted as you climb past it.
// Heights are the commonly cited ones; every line should still be true next year.
export interface Note { m: number; text: string }
export const NOTES: Note[] = [
  { m: 100, text: 'Big Ben would come up to about here' },
  { m: 330, text: 'Eye to eye with the top of the Eiffel Tower' },
  { m: 828, text: 'The Burj Khalifa stops here. Nothing built goes higher' },
  { m: 979, text: 'Angel Falls, the tallest waterfall, drops this far' },
  { m: 1609, text: 'Denver, the Mile High City' },
  { m: 2240, text: 'Mexico City sits up here with 22 million people' },
  { m: 2430, text: 'Level with Machu Picchu' },
  { m: 2640, text: 'Bogotá goes to work at this height' },
  { m: 2850, text: 'Quito, the highest official capital' },
  { m: 3260, text: 'The Hörnli hut, last beds on the Matterhorn' },
  { m: 3650, text: 'Lhasa, on the roof of the world' },
  { m: 3812, text: 'Lake Titicaca. Yes, there are boats up here' },
  { m: 4150, text: 'El Alto, Bolivia: a million people live at this height' },
  { m: 5100, text: 'La Rinconada, Peru, the highest town on Earth' },
  { m: 5364, text: 'Everest Base Camp, south side' },
  { m: 5500, text: 'Half the air is now below you' },
  { m: 6100, text: 'Jumping spiders live this high on Everest' },
  { m: 6400, text: 'Bar-headed geese have been tracked crossing up here' },
  { m: 6961, text: 'The top of the Americas' },
  { m: 8000, text: 'The real death zone starts here' },
  { m: 8849, text: 'Everest. There is nowhere higher to stand' },
];
