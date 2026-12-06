// The commentary bank. The rule: roast the shape, the rolling and the national
// sense of self, never the people. {n} is the country, {a} another country,
// {s} the slope, {m} its must-roll slope, {d} metres covered, {t} a time,
// {c} the course, {r} roundness as a %.

export type Lines = string[];

/** Country-specific burns, used when one of them fails. Shape first, national ego second. */
export const COUNTRY: Record<string, { fail?: Lines; win?: Lines }> = {
  ru: {
    fail: [
      'Russia: the biggest country on Earth, eleven time zones, zero momentum.',
      'Russia has stopped. Seventeen million square kilometres and not one of them is round.',
      'Russia covers an eighth of the planet\'s land and it can\'t cover {d} metres of hill.',
    ],
    win: ['Russia wins. It\'s the biggest country in the world, it was always going to take the whole hill.'],
  },
  cl: {
    fail: [
      'Chile is 4,300 km long and 180 km wide. That\'s not a country, that\'s a ruler. Rulers don\'t roll.',
      'Chile has the aerodynamics of a baguette and the rolling ability of one too.',
      'Chile: a country so thin it went down the hill sideways and then just gave up.',
    ],
    win: ['CHILE WINS?! A stick has won a rolling race. Physics has left the building.'],
  },
  jp: {
    fail: [
      'Japan builds the fastest trains on the planet and then rolls like this. Embarrassing.',
      'Japan is long, thin and curved, like a banana that\'s never seen a hill.',
      'Japan has stopped. Very polite. Very tidy. Absolutely useless.',
    ],
    win: ['Japan wins! The bullet train finally found its way to the hill.'],
  },
  gb: {
    fail: [
      'The UK has stopped. It\'s queuing. There is nobody in front of it.',
      'Britain left this race the way it left the EU: slowly, with no plan.',
      'The UK is shaped like an old man in a hat, and it rolls like one.',
      'Britain has stopped to complain about the weather on the hill.',
    ],
    win: ['Britain wins! First thing it\'s won since 1966. Somebody put the kettle on.'],
  },
  fr: {
    fail: [
      'The French literally call their country L\'Hexagone. Hexagons need 30 degrees. Do the maths, France.',
      'France has gone on strike. Halfway down a hill. Fair enough, honestly.',
      'France has stopped for a two-hour lunch.',
    ],
    win: [
      'France wins. Brilliant. Now we\'ll never hear the end of it.',
      'France wins! L\'Hexagone is the closest thing to a wheel in Europe and it knows it.',
    ],
  },
  de: {
    fail: [
      'Germany arrived with a plan, a timetable and an engineering degree, and it\'s parked.',
      'Germany has stopped. Somewhere, an engineer is writing a very angry report.',
    ],
    win: ['Germany wins. Efficient, punctual, slightly smug. Exactly as scheduled.'],
  },
  it: {
    fail: [
      'Italy is a boot. Boots are for walking. Should\'ve walked, Italy.',
      'Italy kicked Sicily off the team and still couldn\'t make it down.',
      'Italy has stopped to complain about how everyone else makes pasta.',
    ],
  },
  us: {
    fail: [
      'The USA is basically a rectangle with Florida hanging off it. Freedom does not roll.',
      'The United States has stopped. It\'s calling it a strategic pause.',
      'America has stopped. It\'s blaming the hill, and it\'s suing the hill.',
    ],
    win: ['USA! USA! It won a race against the rest of the world, which is how it describes the World Series.'],
  },
  ca: {
    fail: [
      'Canada has stopped, and it has apologised to the hill.',
      'Canada is the second-biggest country on Earth and most of it is jagged islands. Sorry, Canada.',
    ],
  },
  au: {
    fail: [
      'Australia has stopped. Even the hill is trying to kill it.',
      'Australia thought down the hill meant upside down. It\'s confused.',
    ],
    win: ['Australia wins! It\'s been practising being upside down its whole life.'],
  },
  br: {
    fail: [
      'Brazil has stopped. That\'s the worst Brazilian collapse since the 7-1.',
      'Brazil has the flair, the samba, the football, and one horribly flat coastline.',
    ],
    win: ['Brazil wins! Jogo bonito. Even its rolling has samba in it.'],
  },
  ar: {
    fail: [
      'Argentina is shaped like a carrot. Carrots do not roll. They get dropped.',
      'Argentina has stopped. Somebody check if it\'s waiting for Messi to do it instead.',
      'Argentina is all point and no wheel.',
    ],
  },
  mx: {
    fail: [
      'Mexico is shaped like a horn and it has rolled like a horn: not at all.',
      'Mexico has stopped for a siesta. In fairness, it\'s a long way down.',
    ],
  },
  cn: {
    fail: [
      'China makes everything on Earth except a round shape.',
      'China is shaped like a rooster. Roosters run. They don\'t roll.',
    ],
    win: ['China wins. It made the hill, it made the finish line, it made the trophy.'],
  },
  in: {
    fail: [
      'India is a diamond with a pointy bottom. It\'s rocking back and forth like it\'s waiting for a third-umpire review.',
      'India has stopped. 1.4 billion people and none of them gave it a push.',
    ],
  },
  sa: {
    fail: [
      'Saudi Arabia has more money than anyone on this hill and it still couldn\'t buy a single round corner.',
      'Saudi Arabia is a big wedge, and wedges are for holding doors open. Which is what it\'s doing now.',
    ],
  },
  tr: {
    fail: [
      'Turkey is a rectangle named after a bird. Neither of those things roll.',
      'Turkey: 1,600 km long, 600 km tall. That\'s a brick. You\'ve entered a brick.',
    ],
  },
  kr: {
    fail: [
      'South Korea makes the best phones in the world, but its own shape doesn\'t even round the corners.',
      'South Korea has stopped. Still more rollable than its neighbour, to be fair.',
    ],
  },
  za: {
    fail: ['South Africa has stopped. Lesotho is in the middle of it and it\'s carrying it like dead weight.'],
  },
  id: {
    fail: ['Indonesia has 17,000 islands and it brought the one that can\'t roll.'],
  },
  no: {
    fail: [
      'Norway is ninety per cent fjord. It\'s not a country, it\'s a comb.',
      'Norway has more oil money than sense and less roll than a fridge.',
    ],
  },
  se: {
    fail: [
      'Sweden came flat-packed and nobody assembled it.',
      'Sweden is a long thin country that\'s now a long thin obstacle.',
    ],
  },
  fi: {
    fail: ['Finland has stopped. It\'s gone for a sauna and it won\'t be back.'],
  },
  nl: {
    fail: [
      'The Netherlands has never seen a hill before. It\'s in shock.',
      'The highest point in the Netherlands is 322 metres. This hill is the scariest thing that\'s ever happened to it.',
    ],
  },
  be: {
    fail: ['Belgium has stopped. Nobody noticed. Classic Belgium.'],
  },
  ch: {
    fail: ['Switzerland has stopped. It\'s neutral. It refuses to take part.', 'Switzerland has stopped and it is keeping very quiet about why.'],
  },
  es: {
    fail: ['Spain has stopped. It\'s 3 pm. It\'s siesta. Leave it alone.'],
    win: ['Spain wins! Tiki-taka, roll-roll-roll.'],
  },
  pt: {
    fail: ['Portugal is a domino, and it has fallen over like one.', 'Portugal has stopped. Somebody fetch Ronaldo to do a knee slide down there.'],
  },
  gr: {
    fail: ['Greece has stopped. Bits of it have been falling off into the sea for three thousand years, so we\'re used to it.'],
  },
  eg: {
    fail: [
      'Egypt is basically a square. It\'s been sitting still for 4,500 years like the pyramids, and it\'s not moving now.',
      'Egypt has stopped. Square peg, round hill.',
    ],
  },
  ly: { fail: ['Libya is a box. A big sandy box. Boxes don\'t roll.'] },
  vn: { fail: ['Vietnam is shaped like an S. S is for stuck.'] },
  hr: { fail: ['Croatia is shaped like a croissant, and it rolled like one.', 'Croatia is a boomerang. It was always going to come back up the hill.'] },
  nz: { fail: ['New Zealand: outnumbered by sheep, and now outrolled by them as well.'] },
  is: { fail: ['Iceland: plenty of ice, absolutely no roll.'] },
  cu: { fail: ['Cuba is shaped like a cigar, and it\'s just lying there smoking.'] },
  gm: { fail: ['The Gambia is a river with a country wrapped round it. It was never going to roll.'] },
  pa: { fail: ['Panama has a canal right through the middle of it. That\'s a hole in your wheel.'] },
  mw: { fail: ['Malawi is a long thin strip with a lake in it. It\'s a pencil case, not a wheel.'] },
  so: { fail: ['Somalia is shaped like the number 7, and it ran out of numbers after that.'] },
  il: { fail: ['Israel is long, thin and pointy. The hill was never going to work.'] },
  ma: { fail: ['Morocco has stopped. Too busy looking at the view.'] },
  kz: { fail: ['Kazakhstan has stopped. The ninth-biggest country on Earth and it\'s rolling like a tin of beans with a dent in it.'] },
  mn: { fail: ['Mongolia has stopped. Genghis Khan conquered half the world on horseback and his country can\'t even get down a hill.'] },
  ie: { fail: ['Ireland has stopped. It\'s raining on its own parade.'] },
  dk: { fail: ['Denmark has stopped. It\'s made of Lego and someone stood on it.'] },
  pl: { win: ['Poland wins! Flat country, smooth edges, nothing to see here.'] },
  ga: { win: ['GABON WINS! The best-rolling country on the planet, and you couldn\'t find it on a map.'] },
  fm: { win: ['Micronesia wins! Tiny, round and absolutely flying.'] },
  sl: { win: ['Sierra Leone wins! Almost a perfect circle. Sierra Leone was built for this.'] },
};

/** Generic burns for a country that's stopped on a flat edge. */
export const STUCK: Lines = [
  '{n} has parked on a flat edge and is now emotionally unavailable.',
  '{n} has the rolling ability of a fridge.',
  '{n} looked down the hill and said "nah".',
  'Somebody check on {n}. It hasn\'t moved since the anthem.',
  '{n} has stopped. Not dead. Just ignoring us.',
  '{n} rolled like it was being paid by the hour.',
  'That\'s not a country, that\'s a doorstop. {n} is done.',
  '{n} is now a permanent feature of this hill. Somebody plant a flag in it.',
  '{n} has stopped at {d} metres. My nan rolls further getting out of bed.',
  '{n} needs a {m}° slope just to think about moving. This hill is {s}°. Sit down, {n}.',
  '{n} has the roundness of a house brick: {r}%.',
  '{n} has stopped. All borders, no ambition.',
  '{n} has run out of corners it\'s willing to go over.',
  '{n}, ladies and gentlemen: proof that a coastline is not a personality.',
  '{n} has become a speed bump for nobody.',
  'Breaking news: {n} has found the one flat bit of the hill and moved in.',
  '{n} has stopped. Its geography teacher is crying.',
  '{n} has stopped, and I\'ve seen glaciers with more urgency.',
  '{n} is out. If you put it on wheels it would still find a way to park.',
  '{n} has given up at {d} metres. Respect the honesty, if not the effort.',
];

/** A long, thin country failing. */
export const LONG: Lines = [
  '{n} is shaped like a ruler and it rolls like one too.',
  '{n} is long and thin. Brilliant for a canoe. Useless on a hill.',
  '{n} has the build of a breadstick and the result of one.',
];

/** Fell flat (free 3D mode). */
export const TOPPLE: Lines = [
  '{n} has fallen flat on its face. Hard to watch. Easy to laugh at.',
  '{n} just lay down in the middle of the race like a toddler in a supermarket.',
  'And {n} goes down like a footballer in the box. Absolutely no contact.',
  '{n} has fallen over. Somebody call it a taxi.',
  'TIMBER! {n} is down.',
  '{n} has collapsed. Somebody call VAR, because nobody touched it.',
];

/** Fell into the gap. */
export const FALL: Lines = [
  '{n} is gone. Into the void. Somebody phone its embassy.',
  '{n} has left the course, and possibly the planet.',
  '{n} didn\'t have the speed for the gap. It\'s down there with the lost socks now.',
  'Bye, {n}! Straight into the hole like a golf ball with no talent.',
  '{n} tried the jump and the jump said no.',
  '{n} has been swallowed by the gap. Thoughts and prayers.',
];

/** Last place for a long time. */
export const LAST: Lines = [
  '{n} is so far back it\'s technically in a different time zone.',
  '{n} is last, and it\'s not even close.',
  'Is {n} racing or sightseeing?',
  '{n} is rolling at the speed of a council planning application.',
  'If {n} goes any slower it\'ll be going back in time.',
  'Somebody tell {n} the race has started.',
  '{n} is bringing up the rear, which is where it seems most comfortable.',
];

/** The shared lane: one country hits another. {n} hits {a}. */
export const CRASH: Lines = [
  '{n} has rear-ended {a}! Exchange insurance details!',
  '{n} straight into the back of {a}. Diplomatic incident!',
  'OH! {n} goes through {a} like it isn\'t there!',
  '{n} and {a} are tangled up. This is worse than a border dispute.',
  '{n} just bodied {a}. No apology.',
  '{n} into {a}! That\'s going to need a summit.',
  'A collision between {n} and {a}! The UN will be hearing about this.',
];

/** The shared lane: marshals drag a stuck country off. */
export const MARSHAL: Lines = [
  'The marshals are dragging {n} off the track. Undignified.',
  '{n} has been towed. Like an illegally parked car, which is what it is.',
  'Get it off! {n} is being removed from the track.',
  '{n} gets the hook. Off you go.',
];

export const START: Lines = [
  'And they\'re off! {k} countries, one {c}, {s} degrees of pain.',
  'Here we go! {k} nations, one hill, no dignity.',
  'Lights out! {k} countries roll into history, or at least a few metres.',
  'They\'re away! Let\'s find out who paid attention in geometry.',
  'And we\'re rolling! {k} countries, and not a single wheel among them.',
];

export const EARLY_LEAD: Lines = [
  '{n} takes the early lead!',
  '{n} is out in front, and smug about it.',
  'Early doors and {n} is flying.',
  '{n} leads. Round shapes, people. That\'s all it takes.',
];

export const LEAD_CHANGE: Lines = [
  '{n} takes the lead!',
  '{n} goes past {a}! What a move!',
  'And {n} is in front now! {a} has been mugged.',
  '{n} storms into the lead!',
  '{a} loses it, and {n} takes over at the front!',
  '{n} is the new leader. {a} is crying into its flag.',
];

export const CLEAR_GAP: Lines = [
  '{n} clears the gap! Evel Knievel stuff!',
  'Look at {n} FLY!',
  '{n} over the gap like it\'s nothing!',
];

export const WIN: Lines = [
  '{n} wins it! {t} seconds!',
  '{n} takes the crown in {t} seconds!',
  'It\'s {n}! The roundest of them all!',
  '{n} wins! Put it on the stamps!',
  '{n} crosses the line first! Round is the new strong.',
];

export const PHOTO: Lines = [
  'It\'s a photo finish! {n} beats {a} by {t} seconds!',
  'Too close to call! No, {n} has it, by {t}!',
  '{n} by a nose over {a}! Or a peninsula, anyway.',
];

export const NOBODY: Lines = [
  'Nobody made it down. Not one country. This is the worst summit in history.',
  'Zero finishers. A whole hill of failures. Beautiful.',
  'Not a single country made it. Somebody check the hill isn\'t upside down.',
];

/** End of race, the worst performer. */
export const SPOON: Lines = [
  'And the wooden spoon goes to {n}, at {d} metres. Get it a frame.',
  'Worst of the day: {n}, {d} metres. Its national anthem should be a sad trombone.',
  'Dead last: {n}. Somebody revoke its passport.',
  '{n} finishes bottom. I\'ve seen more movement from a parked car.',
  'Special mention for {n}: {d} metres, and I\'m being generous.',
];

/** The player backed a loser. */
export const PICK_FAIL: Lines = [
  'Your pick, {n}, has stopped. Bold choice. Wrong, but bold.',
  'You backed {n}. You\'ve been mugged off.',
  '{n} was your pick? Did you even look at the shape?',
  'Your money was on {n}. Your money is gone.',
];

export const PICK_WIN: Lines = [
  'You called it! {n}, the winner. Absolute genius.',
  'Your pick won! Quit while you\'re ahead.',
  'You backed {n} and {n} delivered. Have a biscuit.',
];

export const KNOCKOUT_OUT: Lines = [
  '{n} is eliminated. Pack your bags.',
  '{n} is out! Thanks for coming, don\'t come back.',
  'Goodbye, {n}. You will not be missed.',
  '{n} has been voted off the hill.',
];
