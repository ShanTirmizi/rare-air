// Landmarks, and more prompts over the places we already had.
//
//  A. 'landmark', a new kind of answer: famous buildings, ruins, bridges, castles, museums,
//     stadiums, parks and natural wonders, with the prompts that ask for them.
//  B. New prompts whose answers are cities, regions, islands and volcanoes, plus the towns,
//     counties, boroughs and islands they needed that weren't in the other place files.
//
// Where a source is named above a prompt, its list was read there in December 2026. The rest say how
// they were made. Facts that move are pinned to a year or season in the text. Borderline answers are in `lenient`, so nobody is told
// they are wrong for a fair answer. `share` is an estimate, not a survey: of 100 typical UK
// players, how many would give each answer. `c` was set so the prompt lands in the tier it was judged
// to belong in; on familiarity alone nearly all of these would count as easy. Checked by scratch/check-more-places.ts.
//
// W = https://en.wikipedia.org/wiki/ . Coordinates are Wikipedia's, rounded to about a kilometre.
import type { Place, PlaceKind, PlacePrompt } from './places-types.ts';

export type MorePlacePrompt = PlacePrompt & { share: Record<string, number> };

/** Not in PlaceKind yet, hence the cast. */
const LANDMARK = 'landmark' as PlaceKind;

/** The name as it appears in a key: 'St Paul's Cathedral' → 'st-pauls-cathedral'. */
const slug = (s: string): string => s
  .replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/–/g, '-')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const list = (s: string | undefined, by: string): string[] => (s ?? '').split(by).map(x => x.trim()).filter(Boolean);

// ───────────────────────── Landmarks ─────────────────────────
// Under each `# country|main tag` line, one landmark a line:
//   name | lat,lon | how well known, 0…1 | tags | other names
// A tag says which prompts it answers. '~tag' means it fits only on some readings (lenient), and
// '-tag' takes away a tag it would otherwise be given by IMPLIES.
const LANDMARK_TABLE = `
# gb|london
Big Ben|51.5,-0.12|1|unescouk ~statue|Elizabeth Tower;Clock Tower;Queen Elizabeth Tower
Houses of Parliament|51.5,-0.12|0.8|unescouk ~castle|Palace of Westminster;Parliament;House of Commons;House of Lords;Westminster Palace;British Parliament
Buckingham Palace|51.5,-0.14|0.95|castle|Buck House;Buck Palace;The Queen's Palace;The King's Palace
Tower of London|51.51,-0.08|0.9|castle unescouk|The Tower;White Tower;London Tower
Tower Bridge|51.51,-0.08|0.92|bridge thames
London Eye|51.5,-0.12|0.93||Millennium Wheel;Coca-Cola London Eye;the big wheel
The Shard|51.5,-0.09|0.8|sky|Shard;Shard London Bridge;London Bridge Tower
St Paul's Cathedral|51.51,-0.1|0.8|cathedral church|St Pauls;Saint Pauls;St Paul's
Westminster Abbey|51.5,-0.13|0.78|church unescouk ~cathedral|the Abbey
Trafalgar Square|51.51,-0.13|0.7|monopoly square
Nelson's Column|51.51,-0.13|0.6|statue|Nelson's Statue;Lord Nelson's Column;Nelson Column
Piccadilly Circus|51.51,-0.13|0.55|square ~monopoly|Picadilly Circus
Leicester Square|51.51,-0.13|0.4|monopoly square
Covent Garden|51.51,-0.12|0.45|square
Hyde Park|51.51,-0.16|0.55|royalpark
Regent's Park|51.53,-0.16|0.35|royalpark|Regents Park
St James's Park|51.5,-0.14|0.3|royalpark|St James Park London;St James Park
Green Park|51.5,-0.14|0.25|royalpark
Kensington Gardens|51.51,-0.18|0.2|royalpark
Greenwich Park|51.48,0|0.25|royalpark unescouk
Richmond Park|51.44,-0.28|0.3|royalpark
Bushy Park|51.41,-0.34|0.12|royalpark
Hampstead Heath|51.56,-0.16|0.3||Parliament Hill
British Museum|51.52,-0.13|0.6|museum
Natural History Museum|51.5,-0.18|0.62|museum|NHM;Natural History
Science Museum|51.5,-0.17|0.45|museum
Victoria and Albert Museum|51.5,-0.17|0.45|museum|V&A;V and A;VandA;Victoria & Albert
Tate Modern|51.51,-0.1|0.45|museum|Tate;Bankside Power Station;Tate Gallery
Tate Britain|51.49,-0.13|0.3|museum
National Gallery|51.51,-0.13|0.45|museum|National Gallery London
National Portrait Gallery|51.51,-0.13|0.25|museum
Imperial War Museum|51.5,-0.11|0.3|museum|War Museum;IWM;Imperial War Museum London
London Transport Museum|51.51,-0.12|0.2|museum|Transport Museum
London Museum|51.52,-0.1|0.15|museum|Museum of London
Sir John Soane's Museum|51.52,-0.12|0.08|museum|John Soane Museum;Soane Museum
Wallace Collection|51.52,-0.15|0.1|museum
Design Museum|51.5,-0.2|0.12|museum
Horniman Museum|51.44,-0.06|0.1|museum|Horniman
Young V&A|51.53,-0.06|0.1|museum|Museum of Childhood;V&A Museum of Childhood;Bethnal Green Museum of Childhood
National Maritime Museum|51.48,-0.01|0.15|museum unescouk|Maritime Museum
Royal Academy|51.51,-0.14|0.15|museum|Royal Academy;RA
Saatchi Gallery|51.49,-0.16|0.12|museum
Serpentine Galleries|51.5,-0.18|0.1|museum|Serpentine Gallery
Courtauld Gallery|51.51,-0.12|0.1|museum|The Courtauld;Courtauld Institute
Hayward Gallery|51.51,-0.12|0.08|museum
Whitechapel Gallery|51.52,-0.07|0.08|museum
Wellcome Collection|51.53,-0.13|0.08|museum
Sherlock Holmes Museum|51.52,-0.16|0.2|museum|221B Baker Street;Baker Street 221B
Churchill War Rooms|51.5,-0.13|0.15|museum|Cabinet War Rooms;War Rooms
RAF Museum|51.6,-0.24|0.12|museum|RAF Museum Hendon;Royal Air Force Museum;RAF Museum London
National Army Museum|51.49,-0.16|0.08|museum
Dulwich Picture Gallery|51.45,-0.09|0.08|museum
Guildhall Art Gallery|51.52,-0.09|0.05|museum
Freud Museum|51.55,-0.18|0.05|museum
Charles Dickens Museum|51.52,-0.12|0.06|museum|Dickens Museum;Dickens House
Postal Museum|51.52,-0.11|0.05|museum|Mail Rail
Madame Tussauds|51.52,-0.16|0.5|~museum|Madam Tussauds;Madame Tussaud's;Waxworks;Tussauds
London Dungeon|51.5,-0.12|0.3||The Dungeons;London Dungeons
Cutty Sark|51.48,-0.01|0.35|unescouk ~museum
HMS Belfast|51.51,-0.08|0.3|~museum
Royal Observatory|51.48,-0.01|0.3|unescouk ~museum|Greenwich Observatory;Prime Meridian;Greenwich Meridian;Royal Observatory Greenwich;Meridian Line
Old Royal Naval College|51.48,-0.01|0.12|unescouk|Painted Hall;Royal Naval College;Greenwich Hospital
Shakespeare's Globe|51.51,-0.1|0.42||Globe Theatre;The Globe;Shakespeare Globe
Royal Albert Hall|51.5,-0.18|0.5||Albert Hall;RAH
Royal Opera House|51.51,-0.12|0.25||Covent Garden Opera House
Southbank Centre|51.51,-0.12|0.15|~museum|Royal Festival Hall;South Bank;Festival Hall;Southbank
National Theatre|51.51,-0.11|0.15||Royal National Theatre
London Palladium|51.51,-0.14|0.2||The Palladium;Palladium
Barbican|51.52,-0.1|0.18|~museum|Barbican Centre;Barbican Estate
The Gherkin|51.51,-0.08|0.55|sky|Gherkin;30 St Mary Axe;Gerkin;Swiss Re Building
Walkie Talkie|51.51,-0.08|0.3|sky|20 Fenchurch Street;Sky Garden;Walkie Talkie Building
Cheesegrater|51.51,-0.08|0.2|sky|Leadenhall Building;122 Leadenhall Street;Cheese Grater
Canary Wharf|51.51,-0.02|0.4|~sky
One Canada Square|51.51,-0.02|0.18|sky|Canary Wharf Tower
BT Tower|51.52,-0.14|0.28|~sky|Post Office Tower;Telecom Tower;British Telecom Tower
Centre Point|51.52,-0.13|0.08|sky
22 Bishopsgate|51.51,-0.08|0.08|sky|Twentytwo
Lloyd's Building|51.51,-0.08|0.12|~sky|Lloyds of London;Lloyds Building
Tower 42|51.52,-0.08|0.08|sky|NatWest Tower;Natwest Tower
Heron Tower|51.52,-0.08|0.06|sky|Salesforce Tower London;110 Bishopsgate
The Scalpel|51.51,-0.08|0.05|sky|Scalpel;52 Lime Street
One Blackfriars|51.51,-0.1|0.04|sky|The Vase;The Boomerang
St George Wharf Tower|51.48,-0.13|0.04|sky|Vauxhall Tower
Strata SE1|51.49,-0.1|0.04|sky|The Razor;Strata Tower
Battersea Power Station|51.48,-0.14|0.42||Battersea
The O2|51.5,0|0.45||O2 Arena;Millennium Dome;The Dome;The O2 Arena;the 02
London City Hall|51.5,-0.08|0.12||City Hall
Wembley Stadium|51.56,-0.28|0.65|ften|Wembley
Emirates Stadium|51.55,-0.11|0.4|ften|The Emirates;Emirates;Arsenal Stadium;Ashburton Grove
Tottenham Hotspur Stadium|51.6,-0.07|0.38|ften|Spurs Stadium;Tottenham Stadium;New White Hart Lane;White Hart Lane
Stamford Bridge|51.48,-0.19|0.42|ften|Chelsea Stadium
London Stadium|51.54,-0.02|0.3|ften|Olympic Stadium London;West Ham Stadium;London Olympic Stadium
Craven Cottage|51.48,-0.22|0.25|ften|Fulham Stadium
Selhurst Park|51.4,-0.09|0.22|ften|Crystal Palace Stadium
Loftus Road|51.51,-0.23|0.15|ften|MATRADE Loftus Road;QPR Stadium
The Den|51.49,-0.05|0.15|ften|Millwall Stadium;New Den
The Valley|51.49,0.04|0.12|ften|Charlton Stadium
Brentford Community Stadium|51.49,-0.29|0.12|ften|Gtech Community Stadium;Brentford Stadium;Gtech
Griffin Park|51.49,-0.3|0.08|~ften
Upton Park|51.53,0.04|0.14|~ften|Boleyn Ground
Highbury|51.56,-0.1|0.18|~ften
Brisbane Road|51.56,-0.01|0.06|ften|Matchroom Stadium;Gaughan Group Stadium;Leyton Orient Stadium
Plough Lane|51.43,-0.19|0.07|ften|Cherry Red Records Stadium;Wimbledon Stadium
Queen Elizabeth Olympic Park|51.55,-0.02|0.25||Olympic Park;London Olympic Park;Stratford Olympic Park
ArcelorMittal Orbit|51.54,-0.01|0.1||The Orbit;Orbit Tower;Orbit
Lord's|51.53,-0.17|0.35||Lords Cricket Ground;Lord's Cricket Ground;Lords
The Oval|51.48,-0.12|0.25||Kia Oval;Oval;Oval Cricket Ground
Twickenham Stadium|51.46,-0.34|0.35||Twickenham;Allianz Stadium Twickenham;Allianz Stadium London
Wimbledon|51.43,-0.21|0.4||Centre Court;All England Club;All England Lawn Tennis Club;Wimbledon Centre Court
Crystal Palace Park|51.42,-0.07|0.15|~castle|Crystal Palace;Crystal Palace Dinosaurs
Alexandra Palace|51.59,-0.13|0.22|~castle|Ally Pally
Kew Gardens|51.48,-0.29|0.4|unescouk|Royal Botanic Gardens Kew;Kew;Palm House
Hampton Court Palace|51.4,-0.34|0.45|castle|Hampton Court;Hampton Court Maze
Kensington Palace|51.51,-0.19|0.4|castle
St James's Palace|51.5,-0.14|0.25|castle|St James Palace
Kew Palace|51.48,-0.29|0.1|castle unescouk
Eltham Palace|51.45,0.05|0.08|castle
Lambeth Palace|51.5,-0.12|0.12|castle
Fulham Palace|51.47,-0.22|0.05|castle
Clarence House|51.5,-0.14|0.12|~castle
Banqueting House|51.5,-0.13|0.07|~castle|Whitehall Palace;Palace of Whitehall
Jewel Tower|51.5,-0.13|0.04|~castle
Somerset House|51.51,-0.12|0.18|~castle ~museum
Apsley House|51.5,-0.15|0.06|~museum|Number One London;Wellington Museum
10 Downing Street|51.5,-0.13|0.55||Downing Street;Number 10;No 10;Number Ten;Ten Downing Street
The Cenotaph|51.5,-0.13|0.25|statue|Cenotaph;Whitehall Cenotaph
Horse Guards Parade|51.5,-0.13|0.2|square|Horse Guards
Marble Arch|51.51,-0.16|0.35|statue
Wellington Arch|51.5,-0.15|0.12|statue|Constitution Arch;Hyde Park Corner
Admiralty Arch|51.51,-0.13|0.08
Albert Memorial|51.5,-0.18|0.18|statue
Eros|51.51,-0.13|0.2|statue|Statue of Eros;Shaftesbury Memorial;Anteros
Cleopatra's Needle|51.51,-0.12|0.2|statue
Monument to the Great Fire of London|51.51,-0.09|0.2|statue|The Monument;Monument;Fire of London Monument;Great Fire Monument
Marx's Tomb|51.57,-0.15|0.15||Highgate Cemetery;Karl Marx's Tomb;Karl Marx Grave
Princess Diana Memorial Fountain|51.5,-0.17|0.1||Diana Memorial Fountain;Princess Diana Fountain
Westminster Cathedral|51.5,-0.14|0.2|cathedral church
Southwark Cathedral|51.51,-0.09|0.15|cathedral church
St Martin-in-the-Fields|51.51,-0.13|0.12|church|St Martins in the Field
Brompton Oratory|51.5,-0.17|0.07|church|London Oratory
Temple Church|51.51,-0.11|0.06|church
Neasden Temple|51.55,-0.26|0.12|temple|BAPS Shri Swaminarayan Mandir;Swaminarayan Temple;Neasden Hindu Temple
London Central Mosque|51.53,-0.17|0.12|mosque|Regent's Park Mosque;Regents Park Mosque
East London Mosque|51.52,-0.07|0.08|mosque
Bank of England|51.51,-0.09|0.2|~museum|Bank of England Museum;Threadneedle Street;Old Lady of Threadneedle Street
Royal Exchange|51.51,-0.09|0.05
Guildhall|51.52,-0.09|0.07||London Guildhall
Mansion House|51.51,-0.09|0.06
Old Bailey|51.52,-0.1|0.2||Central Criminal Court
Royal Courts of Justice|51.51,-0.11|0.08||Law Courts;High Court
MI6 Building|51.49,-0.12|0.12||SIS Building;MI6;Vauxhall Cross;MI6 Headquarters
Scotland Yard|51.5,-0.12|0.12||New Scotland Yard
British Library|51.53,-0.13|0.15|~museum
Senate House|51.52,-0.13|0.04|~sky
Harrods|51.5,-0.16|0.38
Selfridges|51.51,-0.15|0.2||Selfridge's
Liberty|51.51,-0.14|0.12||Liberty London;Liberty's
Hamleys|51.51,-0.14|0.18||Hamleys Toy Shop
Fortnum & Mason|51.51,-0.14|0.15||Fortnum and Mason;Fortnums
The Ritz|51.51,-0.14|0.2||Ritz Hotel;The Ritz Hotel London;Ritz London
The Savoy|51.51,-0.12|0.12||Savoy Hotel;Savoy
Abbey Road|51.53,-0.18|0.25||Abbey Road Studios;Abbey Road Crossing;Abbey Road Zebra Crossing
Camden Market|51.54,-0.15|0.28||Camden Lock;Camden Town;Camden Lock Market
Borough Market|51.51,-0.09|0.25
Portobello Road|51.52,-0.21|0.2||Portobello Road Market;Portobello Market;Notting Hill
Brick Lane|51.52,-0.07|0.12||Brick Lane Market
Carnaby Street|51.51,-0.14|0.18
Chinatown|51.51,-0.13|0.15||China Town
Savile Row|51.51,-0.14|0.08||Saville Row
Harley Street|51.52,-0.15|0.06
London Zoo|51.54,-0.16|0.35||Regents Park Zoo;ZSL London Zoo
Sea Life London|51.5,-0.12|0.15||London Aquarium;Sea Life Centre London;London Sea Life
County Hall|51.5,-0.12|0.05
Thames Barrier|51.5,0.04|0.2
Emirates Air Line|51.5,0.01|0.15||London Cable Car;Emirates Cable Car;IFS Cloud Cable Car;Greenwich Cable Car
Coal Drops Yard|51.54,-0.13|0.03
Smithfield Market|51.52,-0.1|0.06||Smithfield
Leadenhall Market|51.51,-0.08|0.08
London Wall|51.51,-0.08|0.05|roman ruin|Roman London Wall
London Mithraeum|51.51,-0.09|0.02|roman ruin temple|Temple of Mithras
Kenwood House|51.57,-0.17|0.06|~museum|Kenwood
Ham House|51.44,-0.31|0.03
Syon House|51.48,-0.31|0.03||Syon Park
Chiswick House|51.48,-0.26|0.03
Osterley Park|51.49,-0.35|0.03||Osterley House
Strawberry Hill House|51.44,-0.33|0.02|~castle|Strawberry Hill
Trellick Tower|51.52,-0.21|0.05|sky
The Mall|51.5,-0.14|0.15
Whitehall|51.5,-0.13|0.12|monopoly
Soho|51.52,-0.13|0.1|~square|Soho Square
Speakers' Corner|51.51,-0.16|0.1||Speakers Corner
Little Venice|51.52,-0.18|0.06
Gunnersbury Park|51.5,-0.29|0.02
Battersea Park|51.48,-0.16|0.06
Holland Park|51.5,-0.2|0.08||Kyoto Garden
Victoria Park|51.54,-0.04|0.05
Bloomsbury Square|51.52,-0.12|0.02|square
Parliament Square|51.5,-0.13|0.12|square
Sloane Square|51.49,-0.16|0.05|square
Russell Square|51.52,-0.13|0.06|square
Grosvenor Square|51.51,-0.15|0.04|square
Berkeley Square|51.51,-0.15|0.06|square
Westminster Bridge|51.5,-0.12|0.3|bridge thames
London Bridge|51.51,-0.09|0.6|bridge thames ~terminus
Millennium Bridge|51.51,-0.1|0.3|bridge thames|Wobbly Bridge;Millenium Footbridge;London Millennium Footbridge
Lambeth Bridge|51.49,-0.12|0.12|bridge thames
Waterloo Bridge|51.51,-0.12|0.25|bridge thames
Blackfriars Bridge|51.51,-0.1|0.2|bridge thames
Southwark Bridge|51.51,-0.09|0.15|bridge thames
Vauxhall Bridge|51.49,-0.13|0.15|bridge thames
Chelsea Bridge|51.48,-0.15|0.12|bridge thames
Albert Bridge|51.48,-0.17|0.12|bridge thames
Battersea Bridge|51.48,-0.17|0.12|bridge thames
Wandsworth Bridge|51.47,-0.19|0.07|bridge thames
Putney Bridge|51.47,-0.21|0.12|bridge thames
Hammersmith Bridge|51.49,-0.23|0.18|bridge thames
Chiswick Bridge|51.47,-0.27|0.05|bridge thames
Kew Bridge|51.49,-0.29|0.08|bridge thames
Twickenham Bridge|51.46,-0.31|0.04|bridge thames
Richmond Bridge|51.46,-0.31|0.08|bridge thames
Kingston Bridge|51.41,-0.31|0.06|bridge thames
Hampton Court Bridge|51.4,-0.34|0.05|bridge thames
Golden Jubilee Bridges|51.51,-0.12|0.06|bridge thames|Hungerford Bridge;Jubilee Bridge;Charing Cross Bridge;Golden Jubilee Bridge
Barnes Bridge|51.47,-0.25|0.03|bridge thames|Barnes Railway Bridge
Teddington Lock Footbridge|51.43,-0.32|0.02|bridge thames|Teddington Footbridge;Teddington Lock;Teddington Lock Footbridges
Richmond Lock|51.46,-0.32|0.02|bridge thames|Richmond Lock and Footbridge;Richmond Lock and Weir
Grosvenor Bridge|51.48,-0.15|0.02|bridge thames|Victoria Railway Bridge
Battersea Railway Bridge|51.47,-0.18|0.02|bridge thames|Cremorne Bridge
Fulham Railway Bridge|51.47,-0.21|0.02|bridge thames|Putney Railway Bridge
Kew Railway Bridge|51.48,-0.28|0.02|bridge thames
Richmond Railway Bridge|51.46,-0.31|0.02|bridge thames
Kingston Railway Bridge|51.41,-0.31|0.02|bridge thames
Cannon Street Railway Bridge|51.51,-0.09|0.03|bridge thames|Cannon Street Bridge
Blackfriars Railway Bridge|51.51,-0.1|0.03|bridge thames
King's Cross Station|51.53,-0.12|0.3|monopoly terminus|Kings Cross;Platform 9 3/4;Platform Nine and Three Quarters;Platform nine and three quarters
St Pancras International|51.53,-0.13|0.25|terminus|St Pancras;St Pancras Station;Saint Pancras
Euston Station|51.53,-0.13|0.2|terminus|Euston
Paddington Station|51.52,-0.18|0.2|terminus|Paddington;London Paddington
Victoria Station|51.5,-0.14|0.2|terminus|Victoria;London Victoria
Waterloo Station|51.5,-0.11|0.22|terminus|Waterloo;London Waterloo
Liverpool Street Station|51.52,-0.08|0.15|monopoly terminus|Liverpool Street;London Liverpool Street
Marylebone Station|51.52,-0.16|0.12|monopoly terminus|Marylebone;London Marylebone
Charing Cross Station|51.51,-0.12|0.12|terminus|Charing Cross;London Charing Cross
London Bridge Station|51.5,-0.09|0.1|terminus
Old Kent Road|51.48,-0.07|0.15|monopoly
Pall Mall|51.51,-0.13|0.1|monopoly
The Strand|51.51,-0.12|0.12|monopoly|Strand
Fleet Street|51.51,-0.11|0.12|monopoly
Piccadilly|51.51,-0.14|0.15|monopoly|Picadilly
Regent Street|51.51,-0.14|0.2|monopoly
Oxford Street|51.52,-0.14|0.35|monopoly
Bond Street|51.51,-0.14|0.15|monopoly|New Bond Street;Old Bond Street
Park Lane|51.51,-0.16|0.15|monopoly
Mayfair|51.51,-0.15|0.2|monopoly
Primrose Hill|51.54,-0.16|0.12|~royalpark
Oxo Tower|51.51,-0.11|0.1||OXO Tower Wharf
Wembley Arena|51.56,-0.28|0.12||OVO Arena Wembley
ExCeL London|51.51,0.03|0.08||Excel;Excel Centre;ExCeL
Olympia London|51.5,-0.21|0.08||Olympia
The Old Vic|51.5,-0.11|0.06||Old Vic
Lyceum Theatre|51.51,-0.12|0.05
Tower Hill|51.51,-0.08|0.06
Electric Cinema|51.52,-0.2|0.02
Maritime Greenwich|51.48,0|0.12|unescouk|Greenwich
# gb|england
Fenchurch Street Station|51.51,-0.08|0.08|monopoly terminus london|Fenchurch Street;London Fenchurch Street
Cannon Street Station|51.51,-0.09|0.06|terminus london|Cannon Street;London Cannon Street
Blackfriars Station|51.51,-0.1|0.06|terminus london|Blackfriars;London Blackfriars
Moorgate Station|51.52,-0.09|0.05|terminus london|Moorgate
Whitechapel Road|51.52,-0.06|0.08|monopoly london|Whitechapel
The Angel, Islington|51.53,-0.11|0.08|monopoly london|Angel;Angel Islington;The Angel
Euston Road|51.53,-0.13|0.06|monopoly london
Pentonville Road|51.53,-0.12|0.05|monopoly london
Northumberland Avenue|51.51,-0.12|0.04|monopoly london
Bow Street|51.51,-0.12|0.05|monopoly london
Marlborough Street|51.51,-0.14|0.04|monopoly london|Great Marlborough Street
Vine Street|51.51,-0.14|0.04|monopoly london
Coventry Street|51.51,-0.13|0.04|monopoly london
Heathrow Airport|51.48,-0.46|0.12|london|Heathrow
Stonehenge|51.18,-1.83|0.95|ruin unescouk ~statue|Stone Henge
Windsor Castle|51.48,-0.6|0.75|castle|Windsor
Angel of the North|54.91,-1.59|0.6|statue|Angel Gateshead
Hadrian's Wall|55.02,-2.28|0.6|roman ruin unescouk|Hadrians Wall;Roman Wall;Frontiers of the Roman Empire
White Cliffs of Dover|51.11,1.28|0.6|natural|White Cliffs;Cliffs of Dover;Dover Cliffs
Blackpool Tower|53.82,-3.06|0.6|~sky
Blackpool Pleasure Beach|53.79,-3.06|0.35|themeuk|Pleasure Beach;Pleasure Beach Resort;Blackpool Pleasure Beach Resort
Alton Towers|52.99,-1.89|0.5|themeuk
Thorpe Park|51.4,-0.51|0.4|themeuk
Chessington World of Adventures|51.35,-0.32|0.35|themeuk ~london|Chessington;Chessington World of Adventure
Legoland Windsor|51.46,-0.65|0.4|themeuk|Legoland;Lego Land
Drayton Manor|52.61,-1.71|0.2|themeuk|Drayton Manor Park
Flamingo Land|54.21,-0.81|0.15|themeuk|Flamingoland
Lightwater Valley|54.18,-1.57|0.1|themeuk
Paultons Park|50.95,-1.55|0.12|themeuk|Peppa Pig World
Gulliver's World|53.41,-2.62|0.08|themeuk|Gullivers;Gulliver's Land;Gulliver's Kingdom;Gulliver's Valley
Adventure Island|51.53,0.72|0.08|themeuk|Peter Pan's Playground
Dreamland|51.39,1.38|0.08|themeuk|Dreamland Margate
Fantasy Island|53.19,0.35|0.06|themeuk
Camelot Theme Park|53.64,-2.7|0.06|~themeuk|Camelot
Pleasurewood Hills|52.51,1.74|0.05|themeuk
Wicksteed Park|52.38,-0.7|0.05|themeuk
Crealy|50.71,-3.42|0.05|themeuk|Crealy Adventure Park;Crealy Theme Park
Flambards|50.09,-5.26|0.04|~themeuk
Southport Pleasureland|53.65,-3.02|0.05|themeuk|Pleasureland
Diggerland|50.88,-3.38|0.06|themeuk
Lake District National Park|54.5,-3.17|0.55|natural npuk unescouk|Lake District;The Lakes;Lakes
Peak District National Park|53.38,-1.87|0.5|natural npuk|Peak District;The Peaks
Dartmoor National Park|50.57,-4|0.35|natural npuk|Dartmoor
Exmoor National Park|51.1,-3.6|0.28|natural npuk|Exmoor
New Forest National Park|50.86,-1.62|0.35|natural npuk|New Forest
South Downs National Park|50.91,-0.37|0.3|natural npuk|South Downs
North York Moors National Park|54.38,-0.75|0.3|natural npuk|North York Moors;Yorkshire Moors;North Yorkshire Moors;York Moors
Yorkshire Dales National Park|54.27,-2.08|0.32|natural npuk|Yorkshire Dales;The Dales
Northumberland National Park|55.32,-2.22|0.18|natural npuk|Northumberland
The Broads|52.72,1.64|0.3|natural npuk|Norfolk Broads;Broads National Park;Norfolk and Suffolk Broads
Jurassic Coast|50.71,-2.99|0.38|natural unescouk|Dorset Coast;Dorset and East Devon Coast
Durdle Door|50.62,-2.28|0.35|natural unescouk
Lulworth Cove|50.62,-2.25|0.18|natural unescouk
Chesil Beach|50.6,-2.52|0.18|natural unescouk
Old Harry Rocks|50.64,-1.92|0.12|natural unescouk|Old Harry
Beachy Head|50.74,0.25|0.25|natural
Seven Sisters Cliffs|50.76,0.16|0.2|natural|Seven Sisters
Cheddar Gorge|51.28,-2.77|0.38|natural|Cheddar Caves;Cheddar Gorge and Caves
Wookey Hole|51.23,-2.67|0.15|natural|Wookey Hole Caves
Malham Cove|54.07,-2.16|0.12|natural
Gaping Gill|54.15,-2.38|0.05|natural
Brimham Rocks|54.08,-1.69|0.06|natural
Land's End|50.07,-5.72|0.35|natural|Lands End
Lizard Point|49.96,-5.21|0.12|natural|The Lizard
Kynance Cove|49.97,-5.23|0.06|natural
The Needles|50.66,-1.59|0.2|natural|Needles
Sherwood Forest|53.2,-1.07|0.25|natural|Major Oak
Glastonbury Tor|51.14,-2.7|0.2|natural
Valley of Rocks|51.23,-3.85|0.03|natural|Valley of Rocks;Valley of the Rocks
Blue John Cavern|53.35,-1.8|0.04|natural|Blue John
Winnats Pass|53.34,-1.8|0.03|natural|Winnats Pass
Forest of Dean|51.79,-2.54|0.12|natural|Forest of Dean
Roman Baths|51.38,-2.36|0.4|roman ruin unescouk ~museum|Roman Baths Bath;Bath Roman Baths;Bath Spa;Baths of Bath
Royal Crescent|51.39,-2.37|0.12|unescouk|Bath Royal Crescent
Bath Abbey|51.38,-2.36|0.1|church unescouk
Pulteney Bridge|51.38,-2.36|0.08|bridge unescouk
Avebury|51.43,-1.85|0.2|ruin unescouk|Avebury Stone Circle;Avebury Ring;Silbury Hill
Blenheim Palace|51.84,-1.36|0.35|castle unescouk|Blenheim
Chatsworth House|53.23,-1.61|0.3|~castle|Chatsworth
Castle Howard|54.12,-0.91|0.15|castle
Highclere Castle|51.33,-1.36|0.18|castle|Downton Abbey
Warwick Castle|52.28,-1.58|0.35|castle
Leeds Castle|51.25,0.63|0.28|castle
Dover Castle|51.13,1.32|0.28|castle ~roman
Bamburgh Castle|55.61,-1.71|0.22|castle|Bamborough Castle
Alnwick Castle|55.42,-1.71|0.22|castle
Lindisfarne Castle|55.67,-1.78|0.1|castle
Dunstanburgh Castle|55.49,-1.59|0.06|castle
Durham Castle|54.77,-1.58|0.1|castle unescouk
Newcastle Castle|54.97,-1.61|0.05|castle|The Castle Keep;Castle Keep
Nottingham Castle|52.95,-1.15|0.18|castle
Lincoln Castle|53.24,-0.54|0.1|castle
Arundel Castle|50.86,-0.55|0.18|castle
Bodiam Castle|51,0.54|0.12|castle
Hever Castle|51.19,0.11|0.12|castle
Corfe Castle|50.64,-2.06|0.14|castle ~ancient
Tintagel Castle|50.67,-4.76|0.14|castle ~ancient|Tintagel
Kenilworth Castle|52.35,-1.59|0.12|castle ~ancient
Tattershall Castle|53.1,-0.19|0.04|castle
Rochester Castle|51.39,0.5|0.08|castle
Colchester Castle|51.89,0.9|0.07|castle ~roman
Norwich Castle|52.63,1.3|0.07|castle
Lancaster Castle|54.05,-2.81|0.06|castle
Carlisle Castle|54.9,-2.94|0.08|castle
Clitheroe Castle|53.87,-2.39|0.03|castle
Skipton Castle|53.96,-2.02|0.05|castle
Richmond Castle|54.4,-1.74|0.05|castle
Bolton Castle|54.32,-1.95|0.03|castle
Scarborough Castle|54.29,-0.39|0.06|castle
Pontefract Castle|53.7,-1.3|0.04|castle
Raby Castle|54.59,-1.8|0.03|castle
Tynemouth Castle|55.02,-1.42|0.04|castle|Tynemouth Priory
Muncaster Castle|54.35,-3.38|0.03|castle ~unescouk
Belvoir Castle|52.89,-0.78|0.06|castle
Rockingham Castle|52.51,-0.72|0.03|castle
Framlingham Castle|52.22,1.35|0.05|castle|Castle on the Hill
Orford Castle|52.09,1.53|0.02|castle
Castle Rising|52.79,0.47|0.02|castle|Castle Rising Castle
Berkeley Castle|51.69,-2.46|0.05|castle
Sudeley Castle|51.95,-1.96|0.05|castle
Ludlow Castle|52.37,-2.72|0.05|castle
Goodrich Castle|51.88,-2.61|0.03|castle
Tamworth Castle|52.63,-1.7|0.04|castle
Dudley Castle|52.51,-2.08|0.05|castle
Tonbridge Castle|51.2,0.27|0.02|castle
Deal Castle|51.22,1.4|0.04|castle
Walmer Castle|51.2,1.4|0.03|castle
Herstmonceux Castle|50.87,0.34|0.03|castle
Lewes Castle|50.87,0.01|0.03|castle
Pevensey Castle|50.82,0.33|0.03|castle ~roman
Portchester Castle|50.84,-1.11|0.04|castle ~roman
Southsea Castle|50.78,-1.09|0.03|castle
Carisbrooke Castle|50.69,-1.31|0.05|castle
Hurst Castle|50.71,-1.55|0.02|castle
Lulworth Castle|50.64,-2.21|0.03|castle
Portland Castle|50.57,-2.45|0.02|castle
Dunster Castle|51.18,-3.44|0.04|castle
Farleigh Hungerford Castle|51.32,-2.29|0.01|castle
Old Sarum|51.09,-1.8|0.05|castle ruin
Powderham Castle|50.64,-3.46|0.02|castle
Castle Drogo|50.7,-3.81|0.03|castle
Pendennis Castle|50.15,-5.05|0.04|castle
St Mawes Castle|50.15,-5.02|0.02|castle
Launceston Castle|50.64,-4.36|0.02|castle
Totnes Castle|50.43,-3.69|0.01|castle
Oxford Castle|51.75,-1.26|0.04|castle|Oxford Castle and Prison
Donnington Castle|51.42,-1.34|0.01|castle
Farnham Castle|51.22,-0.8|0.02|castle
Guildford Castle|51.23,-0.57|0.02|castle
Peckforton Castle|53.12,-2.7|0.02|castle
Beeston Castle|53.13,-2.69|0.02|castle
Chester Castle|53.19,-2.89|0.03|castle
Conisbrough Castle|53.48,-1.23|0.02|castle
Barnard Castle|54.55,-1.92|0.12|castle
Osborne House|50.75,-1.27|0.12|castle
Sandringham House|52.83,0.51|0.25|castle|Sandringham
Royal Pavilion|50.82,-0.14|0.35|castle ~museum|Brighton Pavilion;Royal Pavilion Brighton;Brighton Royal Pavilion
Bishop's Palace, Wells|51.21,-2.64|0.02|castle|Bishops Palace
Burghley House|52.64,-0.45|0.06|~castle
Longleat|51.19,-2.27|0.2|~castle ~themeuk|Longleat House;Longleat Safari Park
Hampton Court Castle|52.17,-2.7|0.01|castle
Brighton Pier|50.81,-0.14|0.25|~themeuk|Brighton Palace Pier;Palace Pier
Canterbury Cathedral|51.28,1.08|0.45|cathedral church unescouk
York Minster|53.96,-1.08|0.45|cathedral church|York Cathedral
Durham Cathedral|54.77,-1.58|0.35|cathedral church unescouk
Salisbury Cathedral|51.06,-1.8|0.38|cathedral church
Lincoln Cathedral|53.23,-0.54|0.3|cathedral church
Winchester Cathedral|51.06,-1.31|0.3|cathedral church
Wells Cathedral|51.21,-2.64|0.18|cathedral church
Ely Cathedral|52.4,0.26|0.18|cathedral church
Exeter Cathedral|50.72,-3.53|0.16|cathedral church
Gloucester Cathedral|51.87,-2.25|0.16|cathedral church
Worcester Cathedral|52.19,-2.22|0.12|cathedral church
Hereford Cathedral|52.05,-2.72|0.12|cathedral church
Lichfield Cathedral|52.69,-1.83|0.12|cathedral church
Norwich Cathedral|52.63,1.3|0.14|cathedral church
Peterborough Cathedral|52.57,-0.24|0.12|cathedral church
Chester Cathedral|53.19,-2.89|0.12|cathedral church
Chichester Cathedral|50.84,-0.78|0.1|cathedral church
Rochester Cathedral|51.39,0.5|0.08|cathedral church
St Albans Cathedral|51.75,-0.34|0.12|cathedral church|St Albans Abbey
Coventry Cathedral|52.41,-1.51|0.2|cathedral church
Manchester Cathedral|53.49,-2.24|0.14|cathedral church
Birmingham Cathedral|52.48,-1.9|0.1|cathedral church|St Philip's Cathedral
St Chad's Cathedral|52.49,-1.9|0.04|cathedral church
Bristol Cathedral|51.45,-2.6|0.12|cathedral church
Carlisle Cathedral|54.89,-2.94|0.08|cathedral church
Ripon Cathedral|54.13,-1.52|0.07|cathedral church
Truro Cathedral|50.26,-5.05|0.08|cathedral church
Guildford Cathedral|51.24,-0.59|0.08|cathedral church
Portsmouth Cathedral|50.79,-1.1|0.06|cathedral church
Sheffield Cathedral|53.38,-1.47|0.07|cathedral church
Newcastle Cathedral|54.97,-1.61|0.06|cathedral church|St Nicholas Cathedral
Wakefield Cathedral|53.68,-1.5|0.05|cathedral church
Bradford Cathedral|53.8,-1.75|0.05|cathedral church
Blackburn Cathedral|53.75,-2.48|0.05|cathedral church
Derby Cathedral|52.92,-1.48|0.05|cathedral church
Leicester Cathedral|52.63,-1.14|0.12|cathedral church
Chelmsford Cathedral|51.74,0.47|0.05|cathedral church
Southwell Minster|53.08,-0.95|0.05|cathedral church
Bury St Edmunds Cathedral|52.24,0.72|0.05|cathedral church|St Edmundsbury Cathedral
Christ Church Cathedral, Oxford|51.75,-1.25|0.1|cathedral church|Christ Church Cathedral;Oxford Cathedral
Arundel Cathedral|50.86,-0.56|0.05|cathedral church
Brentwood Cathedral|51.62,0.31|0.02|cathedral church
Clifton Cathedral|51.46,-2.62|0.03|cathedral church
Leeds Cathedral|53.8,-1.55|0.05|cathedral church
Salford Cathedral|53.48,-2.26|0.03|cathedral church
Lancaster Cathedral|54.05,-2.79|0.02|cathedral church
Middlesbrough Cathedral|54.52,-1.21|0.02|cathedral church
Northampton Cathedral|52.25,-0.9|0.02|cathedral church
Nottingham Cathedral|52.95,-1.16|0.03|cathedral church
Plymouth Cathedral|50.37,-4.15|0.03|cathedral church
Shrewsbury Cathedral|52.71,-2.75|0.02|cathedral church
Beverley Minster|53.84,-0.42|0.05|church ~cathedral
Whitby Abbey|54.49,-0.61|0.16|church ruin ~ancient -ancient
Fountains Abbey|54.11,-1.58|0.14|church ruin unescouk ~ancient -ancient|Studley Royal
Rievaulx Abbey|54.26,-1.12|0.05|church ruin ~ancient -ancient|Rievaulx Abbey
Glastonbury Abbey|51.15,-2.72|0.1|church ruin ~ancient -ancient
Tewkesbury Abbey|51.99,-2.16|0.05|church
King's College Chapel|52.2,0.12|0.15|church|Kings College Cambridge;King's College Chapel Cambridge
Battle Abbey|50.91,0.49|0.05|church ruin ~ancient -ancient
Lindisfarne Priory|55.67,-1.8|0.08|church ruin ~ancient -ancient
Clifton Suspension Bridge|51.45,-2.63|0.32|bridge|Bristol Suspension Bridge;Clifton Bridge
Humber Bridge|53.71,-0.45|0.3|bridge
Tyne Bridge|54.97,-1.61|0.32|bridge
Gateshead Millennium Bridge|54.97,-1.6|0.2|bridge|Blinking Eye Bridge;Millennium Bridge Gateshead
Severn Bridge|51.61,-2.64|0.25|bridge ~wales|Old Severn Bridge
Prince of Wales Bridge|51.57,-2.7|0.15|bridge ~wales|Second Severn Crossing;New Severn Bridge
Ironbridge|52.63,-2.49|0.22|bridge unescouk ~museum|The Iron Bridge;Iron Bridge;Ironbridge Gorge
Queen Elizabeth II Bridge|51.46,0.26|0.18|bridge ~thames|Dartford Crossing;Dartford Bridge;QE2 Bridge
Mersey Gateway Bridge|53.35,-2.71|0.05|bridge|Mersey Gateway
Silver Jubilee Bridge|53.35,-2.74|0.04|bridge|Runcorn Bridge;Runcorn-Widnes Bridge
Bridge of Sighs, Cambridge|52.21,0.12|0.06|bridge
Mathematical Bridge|52.2,0.12|0.05|bridge
Magdalen Bridge|51.75,-1.25|0.04|bridge
Hertford Bridge|51.75,-1.25|0.05|bridge|Bridge of Sighs Oxford
Tees Transporter Bridge|54.58,-1.23|0.08|bridge|Middlesbrough Transporter Bridge;Transporter Bridge
Royal Border Bridge|55.77,-2.01|0.02|bridge|Royal Border Bridge
Tamar Bridge|50.41,-4.2|0.07|bridge
Royal Albert Bridge|50.41,-4.2|0.06|bridge|Saltash Bridge;Brunel's Bridge
Ribblehead Viaduct|54.21,-2.37|0.12|bridge
High Level Bridge|54.97,-1.61|0.03|bridge
Swing Bridge|54.97,-1.61|0.02|bridge|Swing Bridge
Wearmouth Bridge|54.91,-1.38|0.02|bridge
Orwell Bridge|52.03,1.16|0.03|bridge
Another Place|53.49,-3.05|0.12|statue ~liverpool|Crosby Beach;Iron Men;Antony Gormley Statues
Old Trafford|53.46,-2.29|0.6|ften|Theatre of Dreams;Manchester United Stadium
Etihad Stadium|53.48,-2.2|0.42|ften|The Etihad;Etihad;City of Manchester Stadium;Manchester City Stadium
St James' Park|54.98,-1.62|0.4|ften|St James Park Newcastle;Newcastle Stadium
Villa Park|52.51,-1.88|0.32|ften|Aston Villa Stadium
Elland Road|53.78,-1.57|0.28|ften|Leeds Stadium
Stadium of Light|54.91,-1.39|0.25|ften|Sunderland Stadium
Hillsborough|53.41,-1.5|0.25|ften|Hillsborough;Hillsborough Stadium
Bramall Lane|53.37,-1.47|0.2|ften|Sheffield United Stadium
City Ground|52.94,-1.13|0.18|ften|Nottingham Forest Stadium
Molineux|52.59,-2.13|0.22|ften|Molineux Stadium;Wolves Stadium
King Power Stadium|52.62,-1.14|0.22|ften|Leicester City Stadium;Walkers Stadium;The King Power
St Mary's Stadium|50.91,-1.39|0.2|ften|St Marys;Southampton Stadium
American Express Stadium|50.86,-0.08|0.2|ften|Amex Stadium;The Amex;Falmer Stadium;Amex
Vitality Stadium|50.74,-1.84|0.16|ften|Dean Court;Bournemouth Stadium
Portman Road|52.05,1.15|0.15|ften|Ipswich Stadium
Carrow Road|52.62,1.31|0.16|ften|Norwich Stadium
Riverside Stadium|54.58,-1.22|0.13|ften|The Riverside;Middlesbrough Stadium
Pride Park|52.91,-1.45|0.15|ften|Pride Park Stadium;Derby Stadium;iPro Stadium
Turf Moor|53.79,-2.23|0.15|ften|Burnley Stadium
Ewood Park|53.73,-2.49|0.13|ften
The Hawthorns|52.51,-1.96|0.13|ften|Hawthorns;West Brom Stadium
St Andrew's|52.48,-1.87|0.12|ften|St Andrews Stadium;St Andrews;Knighthead Park;St Andrew's @ Knighthead Park
Coventry Building Society Arena|52.45,-1.5|0.1|ften|Ricoh Arena;CBS Arena;Coventry Stadium
MKM Stadium|53.75,-0.37|0.08|ften|KC Stadium;KCOM Stadium;Hull City Stadium
Ashton Gate|51.44,-2.62|0.08|ften|Ashton Gate Stadium
bet365 Stadium|52.99,-2.18|0.1|ften|Britannia Stadium;Stoke City Stadium
Fratton Park|50.8,-1.06|0.12|ften
Vicarage Road|51.65,-0.4|0.12|ften|Watford Stadium
Deepdale|53.77,-2.69|0.08|ften
Toughsheet Community Stadium|53.58,-2.54|0.1|ften|Reebok Stadium;Macron Stadium;University of Bolton Stadium;Bolton Stadium
Brick Community Stadium|53.55,-2.65|0.08|ften|DW Stadium;JJB Stadium;Wigan Stadium
Valley Parade|53.8,-1.76|0.07|ften|University of Bradford Stadium;Bradford City Stadium
Madejski Stadium|51.42,-0.98|0.09|ften|Select Car Leasing Stadium;Reading Stadium
Accu Stadium|53.65,-1.77|0.06|ften|John Smith's Stadium;Kirklees Stadium;McAlpine Stadium;Galpharm Stadium
Oakwell|53.55,-1.47|0.06|ften
Stadium MK|52.01,-0.73|0.07|ften|MK Dons Stadium;Stadium:MK
Meadow Lane|52.94,-1.14|0.07|ften|Notts County Stadium
Home Park|50.39,-4.15|0.06|ften|Plymouth Stadium
Brunton Park|54.9,-2.91|0.04|ften
Bloomfield Road|53.8,-3.05|0.07|ften|Blackpool Stadium
County Ground, Swindon|51.56,-1.77|0.04|ften|County Ground;The County Ground
Keepmoat Stadium|53.51,-1.11|0.05|ften|Eco-Power Stadium;Doncaster Stadium;Club Doncaster Sports Village
Vale Park|53.05,-2.19|0.04|ften
Prenton Park|53.37,-3.03|0.05|ften
London Road Stadium|52.56,-0.24|0.05|ften|Weston Homes Stadium;London Road
Boundary Park|53.56,-2.13|0.05|ften
Kassam Stadium|51.72,-1.21|0.05|ften|Oxford United Stadium
Memorial Stadium, Bristol|51.49,-2.58|0.03|ften|Memorial Stadium;Bristol Rovers Stadium
Roots Hall|51.55,0.7|0.04|ften
New York Stadium|53.43,-1.36|0.04|ften|AESSEAL New York Stadium;Rotherham Stadium
Leigh Sports Village|53.49,-2.53|0.03|ften
Gateshead International Stadium|54.96,-1.58|0.03|ften
Gigg Lane|53.58,-2.29|0.05|ften
Priestfield Stadium|51.38,0.56|0.05|ften|Priestfield
Bescot Stadium|52.57,-1.99|0.04|ften|Poundland Bescot Stadium;Pallet-Track Bescot Stadium;Banks's Stadium
Edgeley Park|53.4,-2.17|0.04|ften
Sincil Bank|53.22,-0.54|0.05|ften|LNER Stadium;Lincoln City Stadium
The Shay|53.72,-1.86|0.03|ften
SMH Group Stadium|53.25,-1.43|0.03|ften|Technique Stadium;Proact Stadium;B2net Stadium;Chesterfield Stadium
Kenilworth Road|51.88,-0.43|0.12|ften|Luton Stadium
Gresty Road|53.09,-2.44|0.03|ften|Alexandra Stadium;Mornflake Stadium
Colchester Community Stadium|51.92,0.9|0.03|ften|JobServe Community Stadium
New Meadow|52.69,-2.75|0.03|ften|Gay Meadow;Croud Meadow;Montgomery Waters Meadow
Huish Park|50.95,-2.67|0.03|ften
Adams Park|51.63,-0.8|0.04|ften|Wycombe Stadium
Spotland|53.62,-2.18|0.03|ften|Crown Oil Arena;Spotland Stadium
Field Mill|53.14,-1.2|0.03|ften|One Call Stadium
Glanford Park|53.59,-0.7|0.02|ften
Blundell Park|53.57,-0.05|0.05|ften|Grimsby Stadium
Twerton Park|51.38,-2.4|0.01|ften
St James Park, Exeter|50.73,-3.52|0.04|ften|St James Park Exeter;St James Park
York Community Stadium|53.98,-1.05|0.02|ften|LNER Community Stadium
Sixfields|52.24,-0.93|0.03|ften|Sixfields Stadium
Abbey Stadium|52.21,0.15|0.03|ften|Cledara Abbey Stadium;Cambridge United Stadium
Victoria Park, Hartlepool|54.69,-1.21|0.02|ften|Victoria Park;Suit Direct Stadium
Broadhall Way|51.89,-0.19|0.02|ften|Lamex Stadium;Stevenage Stadium
Recreation Ground, Aldershot|51.25,-0.75|0.01|ften|The Rec Aldershot
Pirelli Stadium|52.82,-1.63|0.03|ften|Burton Stadium
Academy Stadium|53.48,-2.19|0.03|ften|Joie Stadium
Whaddon Road|51.91,-2.06|0.03|ften|Completely-Suzuki Stadium;Cheltenham Town Stadium
Holker Street|54.12,-3.23|0.02|ften
Plainmoor|50.48,-3.52|0.03|ften
Moss Rose|53.24,-2.13|0.03|ften|Leasing.com Stadium
Globe Arena|54.06,-2.87|0.02|ften|Mazuma Mobile Stadium
Haig Avenue|53.64,-2.98|0.02|ften
Kingfield Stadium|51.31,-0.56|0.02|ften|Laithwaite Community Stadium;Kingfield
Broadfield Stadium|51.1,-0.19|0.02|ften|The People's Pension Stadium
Damson Park|52.44,-1.76|0.01|ften|ARMCO Arena
Crown Ground|53.77,-2.37|0.04|ften|Wham Stadium;Accrington Stanley Stadium
The Hive|51.6,-0.29|0.02|ften|The Hive Stadium;Barnet Stadium
Underhill Stadium|51.65,-0.19|0.02|~ften|Underhill
Kingsmeadow|51.41,-0.28|0.03|ften
Highbury Stadium, Fleetwood|53.92,-3.02|0.02|ften|Fleetwood Stadium
Deva Stadium|53.19,-2.92|0.02|ften
Gander Green Lane|51.37,-0.2|0.02|ften
Moor Lane|53.51,-2.28|0.02|ften|Peninsula Stadium
Wetherby Road|53.99,-1.51|0.01|ften|Exercise Stadium
The New Lawn|51.7,-2.24|0.02|ften|Bolt New Lawn;New Lawn
Hayes Lane|51.39,0.02|0.01|ften|Bromley Stadium
Victoria Road, Dagenham|51.55,0.16|0.01|ften|Victoria Road
Maine Road|53.45,-2.24|0.12|~ften
Roker Park|54.92,-1.38|0.07|~ften
Baseball Ground|52.9,-1.47|0.05|~ften|The Baseball Ground
Filbert Street|52.62,-1.14|0.07|~ften
Highfield Road|52.41,-1.49|0.05|~ften
The Dell|50.91,-1.41|0.07|~ften
Ayresome Park|54.56,-1.25|0.03|~ften
Burnden Park|53.57,-2.42|0.02|~ften
Boothferry Park|53.74,-0.39|0.02|~ften
Silverstone|52.07,-1.02|0.3||Silverstone Circuit;Silverstone Race Track
Brands Hatch|51.36,0.26|0.12
Edgbaston|52.46,-1.9|0.12||Edgbaston Cricket Ground
Headingley|53.82,-1.58|0.12||Headingley Stadium;Headingley Cricket Ground
Trent Bridge|52.94,-1.13|0.12|~bridge|Trent Bridge Cricket Ground
The Crucible|53.38,-1.47|0.1||Crucible Theatre
Shakespeare's Birthplace|52.19,-1.71|0.18|~museum|Shakespeare's House;Shakespeare Birthplace
Anne Hathaway's Cottage|52.19,-1.73|0.1
Eden Project|50.36,-4.74|0.4||Eden
Spinnaker Tower|50.8,-1.11|0.2||The Spinnaker
HMS Victory|50.8,-1.11|0.15|~museum|Portsmouth Historic Dockyard
Mary Rose|50.8,-1.11|0.1|museum|Mary Rose Museum
SS Great Britain|51.45,-2.61|0.12|~museum
Cerne Abbas Giant|50.81,-2.47|0.14|~ancient ~ruin|The Rude Man
Uffington White Horse|51.58,-1.57|0.08|~ancient ~ruin|White Horse;Uffington Horse
Sutton Hoo|52.09,1.34|0.1|ruin
Fishbourne Roman Palace|50.84,-0.81|0.04|roman ruin ~castle|Fishbourne
Vindolanda|54.99,-2.36|0.06|roman ruin unescouk
Housesteads Roman Fort|55.01,-2.33|0.04|roman ruin unescouk|Housesteads
Chedworth Roman Villa|51.82,-1.92|0.02|roman ruin
Wroxeter Roman City|52.67,-2.64|0.02|roman ruin|Wroxeter;Viroconium
Chester Roman Amphitheatre|53.19,-2.89|0.04|roman ruin|Chester Amphitheatre
Verulamium|51.75,-0.35|0.03|roman ruin
Jorvik Viking Centre|53.96,-1.08|0.15|museum|Jorvik
National Railway Museum|53.96,-1.1|0.15|museum|York Railway Museum
Ashmolean Museum|51.76,-1.26|0.1|museum|Ashmolean
Pitt Rivers Museum|51.76,-1.25|0.06|museum
Fitzwilliam Museum|52.2,0.12|0.06|museum
Baltic|54.97,-1.6|0.07|museum|Baltic Centre for Contemporary Art;The Baltic
Beamish|54.88,-1.66|0.12|museum|Beamish Museum
National Space Centre|52.65,-1.13|0.05|museum|Space Centre Leicester
National Football Museum|53.49,-2.24|0.08|museum
Imperial War Museum North|53.47,-2.3|0.06|museum|IWM North
Imperial War Museum Duxford|52.09,0.13|0.08|museum|Duxford;IWM Duxford
National Motor Museum|50.82,-1.45|0.06|museum|Beaulieu
Tank Museum|50.7,-2.24|0.05|museum|Bovington Tank Museum
Black Country Living Museum|52.52,-2.08|0.07|museum
Science and Industry Museum|53.48,-2.26|0.06|museum|Museum of Science and Industry;MOSI
Bletchley Park|52,-0.74|0.18|museum
Radcliffe Camera|51.75,-1.25|0.1
Bodleian Library|51.75,-1.25|0.12||Bodleian;The Bodleian
Christ Church|51.75,-1.26|0.08||Christ Church College
The Shambles|53.96,-1.08|0.15||Shambles
York City Walls|53.96,-1.08|0.08|~ancient ~ruin ~roman|York Walls
Clifford's Tower|53.96,-1.08|0.06|castle|York Castle
Boston Stump|52.98,-0.03|0.04|church|Boston Stump
Jodrell Bank|53.24,-2.31|0.1|unescouk|Jodrell Bank Observatory;Lovell Telescope
Derwent Valley Mills|53.03,-1.49|0.03|unescouk|Cromford Mill
Saltaire|53.84,-1.79|0.05|unescouk|Salts Mill
Cornwall and West Devon Mining Landscape|50.14,-5.38|0.03|unescouk|Cornish Mining Landscape;Cornish Tin Mines;Botallack
Minack Theatre|50.04,-5.65|0.1||Minack
Bullring|52.48,-1.89|0.18||Bull Ring;The Bull;Bullring Shopping Centre;Selfridges Building Birmingham
Library of Birmingham|52.48,-1.91|0.08||Birmingham Library
Cadbury World|52.43,-1.93|0.18|~themeuk
Beetham Tower|53.48,-2.25|0.07|sky|Hilton Tower Manchester
Deansgate Square|53.47,-2.25|0.04|sky|Deansgate Square South Tower
Grey's Monument|54.97,-1.61|0.05|statue
Royal Shakespeare Theatre|52.19,-1.7|0.08||RSC;Royal Shakespeare Company
Heaton Park|53.53,-2.26|0.03||Heaton Park
Royal Birkdale|53.62,-3.03|0.12|openg|Birkdale
Royal Liverpool|53.38,-3.19|0.1|openg|Hoylake;Royal Liverpool Golf Club;Royal Liverpool Hoylake
Royal Lytham & St Annes|53.75,-3.02|0.1|openg|Royal Lytham;Lytham St Annes;Royal Lytham and St Annes;Lytham
Royal St George's|51.27,1.37|0.08|openg|Sandwich;St George's;Royal St Georges Sandwich
Royal Cinque Ports|51.24,1.4|0.02|openg|Deal;Royal Cinque Ports Golf Club
Prince's|51.29,1.37|0.02|openg|Prince's Golf Club;Princes Sandwich
Aintree Racecourse|53.48,-2.94|0.6|race ~liverpool|Aintree;The Grand National;Grand National
Ascot Racecourse|51.42,-0.68|0.55|race|Ascot;Royal Ascot
Bath Racecourse|51.42,-2.42|0.05|race|Bath
Beverley Racecourse|53.84,-0.46|0.05|race|Beverley
Brighton Racecourse|50.83,-0.11|0.05|race|Brighton
Carlisle Racecourse|54.86,-2.93|0.05|race|Carlisle
Cartmel Racecourse|54.2,-2.96|0.05|race|Cartmel
Catterick Racecourse|54.39,-1.65|0.05|race|Catterick
Chelmsford City Racecourse|51.84,0.51|0.05|race|Chelmsford City
Cheltenham Racecourse|51.92,-2.06|0.5|race|Cheltenham;Prestbury Park
Chester Racecourse|53.19,-2.9|0.15|race|Chester
Doncaster Racecourse|53.52,-1.1|0.2|race|Doncaster
Epsom Downs Racecourse|51.31,-0.26|0.4|race|Epsom;Epsom Downs;The Derby;Epsom Racecourse
Exeter Racecourse|50.64,-3.56|0.05|race|Exeter
Fakenham Racecourse|52.82,0.85|0.05|race|Fakenham
Fontwell Park Racecourse|50.85,-0.66|0.05|race|Fontwell Park;Fontwell
Goodwood Racecourse|50.9,-0.74|0.25|race|Goodwood
Great Yarmouth Racecourse|52.63,1.73|0.05|race|Yarmouth;Great Yarmouth;Yarmouth Racecourse
Haydock Park Racecourse|53.48,-2.62|0.15|race|Haydock Park;Haydock
Hereford Racecourse|52.07,-2.73|0.05|race|Hereford
Hexham Racecourse|54.95,-2.14|0.05|race|Hexham
Huntingdon Racecourse|52.33,-0.23|0.05|race|Huntingdon
Kempton Park Racecourse|51.42,-0.4|0.18|race|Kempton Park;Kempton
Leicester Racecourse|52.6,-1.1|0.05|race|Leicester
Lingfield Park Racecourse|51.17,-0.01|0.1|race|Lingfield Park;Lingfield
Ludlow Racecourse|52.39,-2.75|0.05|race|Ludlow
Market Rasen Racecourse|53.38,-0.31|0.05|race|Market Rasen
Newbury Racecourse|51.39,-1.3|0.18|race|Newbury
Newcastle Racecourse|55.03,-1.61|0.05|race|Newcastle;Gosforth Park
Newmarket Racecourse|52.23,0.38|0.35|race|Newmarket;Rowley Mile;July Course
Newton Abbot Racecourse|50.54,-3.6|0.05|race|Newton Abbot
Nottingham Racecourse|52.95,-1.11|0.05|race|Nottingham
Plumpton Racecourse|50.92,-0.06|0.05|race|Plumpton
Pontefract Racecourse|53.7,-1.33|0.05|race|Pontefract
Redcar Racecourse|54.61,-1.06|0.05|race|Redcar
Ripon Racecourse|54.12,-1.5|0.05|race|Ripon
Salisbury Racecourse|51.05,-1.86|0.05|race|Salisbury
Sandown Park Racecourse|51.38,-0.36|0.18|race|Sandown Park;Sandown
Sedgefield Racecourse|54.65,-1.47|0.05|race|Sedgefield
Southwell Racecourse|53.07,-0.91|0.05|race|Southwell
Stratford Racecourse|52.18,-1.72|0.05|race|Stratford;Stratford-upon-Avon;Stratford on Avon
Taunton Racecourse|50.99,-3.08|0.05|race|Taunton
Thirsk Racecourse|54.23,-1.36|0.05|race|Thirsk
Uttoxeter Racecourse|52.89,-1.85|0.12|race|Uttoxeter
Warwick Racecourse|52.28,-1.6|0.05|race|Warwick
Wetherby Racecourse|53.93,-1.36|0.05|race|Wetherby
Wincanton Racecourse|51.06,-2.42|0.05|race|Wincanton
Windsor Racecourse|51.49,-0.63|0.12|race|Windsor
Wolverhampton Racecourse|52.6,-2.15|0.05|race|Wolverhampton
Worcester Racecourse|52.2,-2.23|0.05|race|Worcester
York Racecourse|53.94,-1.1|0.22|race|York;Knavesmire
Scafell Pike|54.45,-3.21|0.25|natural unescouk
Windermere|54.36,-2.94|0.2|natural unescouk|Lake Windermere
High Force|54.65,-2.19|0.05|natural
City of Bath|51.38,-2.36|0.2|unescouk|Bath
# gb|liverpool
Liverpool Cathedral|53.4,-2.97|0.28|cathedral church|Liverpool Anglican Cathedral;Anglican Cathedral
Liverpool Metropolitan Cathedral|53.4,-2.97|0.2|cathedral church|Metropolitan Cathedral;Paddy's Wigwam;Liverpool Catholic Cathedral;Metropolitan Cathedral of Christ the King
Royal Liver Building|53.41,-3|0.3|~unescouk ~sky|Liver Building;Liver Birds;The Liver Building
Royal Albert Dock|53.4,-2.99|0.28|~unescouk|Albert Dock;Albert Docks
Cavern Club|53.41,-2.99|0.28||The Cavern
The Beatles Story|53.4,-2.99|0.15|museum|Beatles Museum;Beatles Story
Beatles Statue|53.4,-3|0.1|statue
Three Graces|53.41,-3|0.12|~unescouk|Pier Head;Port of Liverpool Building;Cunard Building;Liverpool Waterfront
Mersey Ferry|53.42,-3.02|0.12||Ferry Across the Mersey;Mersey Ferries
Radio City Tower|53.41,-2.98|0.1|~sky|St Johns Beacon;Radio City
Penny Lane|53.39,-2.92|0.15
Strawberry Field|53.38,-2.88|0.12||Strawberry Fields
St George's Hall|53.41,-2.98|0.1
Walker Art Gallery|53.41,-2.98|0.07|museum|Walker Gallery
World Museum|53.41,-2.98|0.06|museum|World Museum Liverpool;Liverpool World Museum
Museum of Liverpool|53.4,-3|0.08|museum|Liverpool Museum
Tate Liverpool|53.4,-2.99|0.12|museum
International Slavery Museum|53.4,-2.99|0.05|museum|Slavery Museum
Merseyside Maritime Museum|53.4,-2.99|0.05|museum|Maritime Museum Liverpool
Liverpool ONE|53.4,-2.98|0.06||Liverpool 1
Superlambanana|53.41,-2.99|0.05|statue|Super Lamb Banana
Speke Hall|53.34,-2.87|0.05
Sefton Park|53.38,-2.93|0.05||Sefton Park Palm House
Philharmonic Hall|53.4,-2.97|0.04||Liverpool Philharmonic Hall;Liverpool Philharmonic
Liverpool Empire|53.41,-2.98|0.04||Liverpool Empire Theatre
Liverpool Lime Street|53.41,-2.98|0.07||Lime Street;Lime Street Station
Everton Lock-Up|53.42,-2.97|0.02||Prince Rupert's Tower
M&S Bank Arena|53.4,-2.99|0.06||Echo Arena;Liverpool Arena;ACC Liverpool
Anfield|53.43,-2.96|0.5|ften|Liverpool Stadium;Anfield Stadium;The Kop;Anfield Road
Goodison Park|53.44,-2.97|0.3|ften|Goodison
Hill Dickinson Stadium|53.43,-3|0.15|ften|Everton Stadium;Bramley-Moore Dock;Bramley Moore Dock Stadium;New Everton Stadium
# gb|edinburgh
Edinburgh Castle|55.95,-3.2|0.85|castle unescouk
Arthur's Seat|55.94,-3.16|0.45|natural|Arthurs Seat
Royal Mile|55.95,-3.19|0.4|unescouk|The Royal Mile
Holyrood Palace|55.95,-3.17|0.38|castle unescouk|Palace of Holyroodhouse;Holyrood;Holyroodhouse;Holyrood House
Scott Monument|55.95,-3.19|0.22|statue unescouk|Sir Walter Scott Monument;Walter Scott Monument
Scottish Parliament Building|55.95,-3.17|0.2||Scottish Parliament;Scottish Parliament House
Greyfriars Bobby|55.95,-3.19|0.22|statue ~unescouk
Greyfriars Kirkyard|55.95,-3.19|0.08|~unescouk|Greyfriars Kirk;Greyfriars
Calton Hill|55.96,-3.18|0.15|unescouk
Nelson Monument|55.95,-3.18|0.04|statue ~unescouk
National Monument of Scotland|55.95,-3.18|0.05|statue ~unescouk|National Monument;Edinburgh's Folly;Edinburgh's Disgrace
Dugald Stewart Monument|55.96,-3.18|0.02|statue
Princes Street|55.95,-3.2|0.22|unescouk
Princes Street Gardens|55.95,-3.2|0.12|unescouk
National Museum of Scotland|55.95,-3.19|0.15|museum|Museum of Scotland;Royal Scottish Museum
Scottish National Gallery|55.95,-3.2|0.08|museum ~unescouk|National Gallery of Scotland;National Galleries of Scotland
Royal Yacht Britannia|55.98,-3.18|0.22|~museum|HMY Britannia;The Royal Yacht Britannia;Britannia
Edinburgh Zoo|55.94,-3.27|0.18
Murrayfield Stadium|55.94,-3.24|0.25|~ftsc|Murrayfield
St Giles' Cathedral|55.95,-3.19|0.18|cathedral church unescouk|St Giles
Mary King's Close|55.95,-3.19|0.1||The Real Mary King's Close
Camera Obscura|55.95,-3.2|0.08|~museum|Camera Obscura and World of Illusions
Grassmarket|55.95,-3.2|0.08|~unescouk
Victoria Street|55.95,-3.19|0.05|~unescouk
Dean Village|55.95,-3.22|0.06|~unescouk
Royal Botanic Garden Edinburgh|55.97,-3.21|0.06||Edinburgh Botanic Gardens
The Balmoral|55.95,-3.19|0.06|~unescouk|Balmoral Hotel
Edinburgh Waverley|55.95,-3.19|0.08|~unescouk|Waverley Station
Usher Hall|55.95,-3.2|0.03
Surgeons' Hall|55.95,-3.19|0.03|museum|Surgeons Hall Museum
Dynamic Earth|55.95,-3.17|0.05|~museum|Our Dynamic Earth
St James Quarter|55.95,-3.19|0.05
Leith|55.98,-3.17|0.06||Leith
Portobello Beach|55.95,-3.11|0.04||Portobello
Edinburgh Dungeon|55.95,-3.19|0.05
Museum of Childhood|55.95,-3.19|0.03|museum
Craigmillar Castle|55.93,-3.14|0.04|castle
Lauriston Castle|55.97,-3.28|0.02|castle
Easter Road|55.96,-3.17|0.12|ftsc
Tynecastle Park|55.94,-3.23|0.14|ftsc|Tynecastle;Tynecastle Stadium
St Mary's Cathedral, Edinburgh|55.95,-3.22|0.03|cathedral church
Old and New Towns of Edinburgh|55.95,-3.19|0.08|unescouk|Edinburgh Old Town;Edinburgh New Town;Edinburgh;Old Town Edinburgh
# gb|scotland
Forth Bridge|56,-3.39|0.4|bridge unescouk ~edinburgh|Forth Rail Bridge;Firth of Forth Bridge
Forth Road Bridge|56,-3.4|0.2|bridge ~edinburgh
Queensferry Crossing|56,-3.41|0.1|bridge ~edinburgh
Rosslyn Chapel|55.86,-3.16|0.14|church ~edinburgh
Hampden Park|55.83,-4.25|0.3|ftsc|Hampden
Celtic Park|55.85,-4.21|0.35|ftsc|Parkhead;Celtic Stadium;Paradise
Ibrox Stadium|55.85,-4.31|0.35|ftsc|Ibrox;Rangers Stadium
Pittodrie Stadium|57.16,-2.09|0.14|ftsc|Pittodrie;Aberdeen Stadium
Tannadice Park|56.47,-2.97|0.1|ftsc|Tannadice;CalForth Construction Arena
Dens Park|56.47,-2.97|0.08|ftsc|Dundee Stadium;Scot Foam Stadium
Rugby Park|55.6,-4.51|0.07|ftsc|Kilmarnock Stadium;BBSP Stadium
Fir Park|55.78,-3.98|0.06|ftsc
McDiarmid Park|56.41,-3.48|0.05|ftsc
St Mirren Park|55.85,-4.44|0.04|ftsc|SMiSA Stadium;Love Street;St Mirren Stadium
East End Park|56.08,-3.44|0.03|ftsc|KDM Group Stadium
Almondvale Stadium|55.89,-3.52|0.03|ftsc|Livingston Stadium;Tony Macaroni Arena;Home of the Set Fare Arena
Falkirk Stadium|56.01,-3.75|0.04|ftsc
Victoria Park, Dingwall|57.6,-4.42|0.03|ftsc|Global Energy Stadium;Victoria Park;Dingwall
Caledonian Stadium|57.49,-4.22|0.03|ftsc|Tulloch Caledonian Stadium;Inverness Stadium
Firhill Stadium|55.88,-4.27|0.04|ftsc|Firhill;Wyre Stadium at Firhill
Stark's Park|56.1,-3.17|0.03|ftsc
Cappielow|55.94,-4.73|0.03|ftsc|Cappielow Park
Somerset Park|55.47,-4.62|0.03|ftsc
Palmerston Park|55.07,-3.62|0.03|ftsc
New Douglas Park|55.78,-4.06|0.02|ftsc
Gayfield Park|56.55,-2.59|0.03|ftsc
Forthbank Stadium|56.12,-3.91|0.02|ftsc
Balmoral Castle|57.04,-3.23|0.5|castle|Balmoral
Stirling Castle|56.12,-3.95|0.4|castle
Eilean Donan Castle|57.27,-5.52|0.25|castle|Eilean Donan
Urquhart Castle|57.32,-4.44|0.18|castle ~ancient|Loch Ness Castle
Glamis Castle|56.62,-3|0.15|castle
Inverness Castle|57.48,-4.23|0.1|castle
Inveraray Castle|56.24,-5.07|0.1|castle
Culzean Castle|55.35,-4.79|0.12|castle
Dunrobin Castle|57.98,-3.95|0.08|castle
Dunnottar Castle|56.95,-2.2|0.12|castle ~ancient
Cawdor Castle|57.52,-3.93|0.1|castle
Blair Castle|56.77,-3.86|0.08|castle
Braemar Castle|57.01,-3.39|0.05|castle
Crathes Castle|57.06,-2.44|0.05|castle
Craigievar Castle|57.17,-2.72|0.04|castle
Fyvie Castle|57.44,-2.39|0.02|castle
Castle Fraser|57.2,-2.46|0.02|castle
Drum Castle|57.1,-2.34|0.02|castle
Doune Castle|56.19,-4.05|0.08|castle|Castle Leoch
Linlithgow Palace|55.98,-3.6|0.07|castle
Falkland Palace|56.25,-3.21|0.04|castle
Scone Palace|56.42,-3.44|0.06|castle
Tantallon Castle|56.06,-2.65|0.04|castle
Dirleton Castle|56.05,-2.78|0.02|castle
Bothwell Castle|55.81,-4.1|0.02|castle
Caerlaverock Castle|54.98,-3.52|0.04|castle
Threave Castle|54.94,-3.97|0.02|castle
Drumlanrig Castle|55.27,-3.81|0.02|castle
Floors Castle|55.6,-2.46|0.03|castle
Castle of Mey|58.65,-3.22|0.05|castle
Dunvegan Castle|57.45,-6.59|0.06|castle
Armadale Castle|57.07,-5.9|0.02|castle
Duart Castle|56.46,-5.65|0.03|castle
Brodick Castle|55.59,-5.15|0.03|castle
Castle Stalker|56.57,-5.39|0.05|castle|Castle Aaargh
Kilchurn Castle|56.4,-5.03|0.04|castle
Dunstaffnage Castle|56.45,-5.44|0.01|castle
Dumbarton Castle|55.94,-4.56|0.05|castle
Brodie Castle|57.6,-3.71|0.02|castle
Lochleven Castle|56.2,-3.39|0.02|castle
St Andrews Castle|56.34,-2.79|0.05|castle
Rothesay Castle|55.84,-5.06|0.02|castle
Ardvreck Castle|58.17,-4.99|0.01|castle
Slains Castle|57.42,-1.83|0.02|castle
Traquair House|55.61,-3.06|0.02|~castle
Mount Stuart|55.79,-5.02|0.02|~castle|Mount Stuart House
Hopetoun House|56,-3.46|0.02|~castle
Skibo Castle|57.87,-4.13|0.03|castle
Dalhousie Castle|55.86,-3.08|0.01|castle
Edzell Castle|56.81,-2.68|0.01|castle
Huntly Castle|57.45,-2.78|0.01|castle
Spynie Palace|57.68,-3.29|0.01|castle
Glenfinnan Viaduct|56.88,-5.43|0.28|bridge|Harry Potter Bridge;Harry Potter Viaduct;Glenfinnan
Skye Bridge|57.28,-5.74|0.1|bridge
Tay Bridge|56.44,-2.99|0.12|bridge|Tay Rail Bridge
Tay Road Bridge|56.45,-2.95|0.05|bridge
Kessock Bridge|57.5,-4.23|0.02|bridge
Erskine Bridge|55.91,-4.47|0.03|bridge
Clyde Arc|55.86,-4.28|0.04|bridge|Squinty Bridge
Falkirk Wheel|56,-3.84|0.25
The Kelpies|56.02,-3.76|0.25|statue|Kelpies;Falkirk Kelpies
Wallace Monument|56.14,-3.92|0.28|statue|William Wallace Monument;National Wallace Monument
Glenfinnan Monument|56.87,-5.44|0.05|statue
Duke of Wellington Statue|55.86,-4.25|0.08|statue|Duke of Wellington Statue Glasgow;Traffic Cone Statue
Glasgow Cathedral|55.86,-4.23|0.12|cathedral church|St Mungo's Cathedral
St Magnus Cathedral|58.98,-2.96|0.05|cathedral church
St Machar's Cathedral|57.17,-2.1|0.03|cathedral church
Inverness Cathedral|57.47,-4.23|0.03|cathedral church
St Andrews Cathedral|56.34,-2.79|0.08|church ruin ~ancient ~cathedral -ancient
Dunblane Cathedral|56.19,-3.97|0.04|cathedral church
Dunkeld Cathedral|56.56,-3.59|0.03|cathedral church
Dornoch Cathedral|57.88,-4.03|0.03|cathedral church
Elgin Cathedral|57.65,-3.31|0.03|church ruin ~ancient ~cathedral -ancient
Brechin Cathedral|56.73,-2.66|0.02|cathedral church
Iona Abbey|56.33,-6.39|0.07|church
Melrose Abbey|55.6,-2.72|0.05|church ruin ~ancient -ancient
Dunfermline Abbey|56.07,-3.46|0.05|church
Jedburgh Abbey|55.48,-2.55|0.03|church ruin ~ancient -ancient
Kelvingrove Art Gallery and Museum|55.87,-4.29|0.15|museum|Kelvingrove;Kelvingrove Museum
Riverside Museum|55.87,-4.31|0.06|museum|Glasgow Transport Museum
Burrell Collection|55.83,-4.31|0.06|museum
V&A Dundee|56.46,-2.97|0.1|museum|V and A Dundee
Gallery of Modern Art|55.86,-4.25|0.04|museum|GOMA
RRS Discovery|56.46,-2.97|0.06|~museum|Discovery;Discovery Point
George Square|55.86,-4.25|0.08|square
Glasgow School of Art|55.87,-4.26|0.05
OVO Hydro|55.86,-4.28|0.06||The Hydro;SSE Hydro;SEC Armadillo;The Armadillo
Glasgow Necropolis|55.86,-4.23|0.04||Necropolis
Glasgow Green|55.85,-4.24|0.03
Cairngorms National Park|57.08,-3.67|0.35|natural npuk|Cairngorms;The Cairngorms
Loch Lomond and The Trossachs National Park|56.25,-4.62|0.3|natural npuk|Loch Lomond;The Trossachs;Trossachs;Loch Lomond National Park
Fingal's Cave|56.43,-6.34|0.15|natural
Old Man of Storr|57.51,-6.18|0.2|natural|The Storr
Old Man of Hoy|58.89,-3.43|0.15|natural
Quiraing|57.64,-6.27|0.06|natural
Fairy Pools|57.23,-6.3|0.12|natural|Glen Brittle
Glencoe|56.67,-4.99|0.25|natural|Glen Coe
Great Glen|57.3,-4.45|0.08|natural
Loch Ness|57.3,-4.45|0.35|natural
Corrieshalloch Gorge|57.76,-5.02|0.02|natural
Smoo Cave|58.56,-4.72|0.03|natural
Dunnet Head|58.66,-3.38|0.03|natural
John o' Groats|58.64,-3.07|0.2||John O'Groats
Duncansby Stacks|58.64,-3.03|0.03|natural|Duncansby Head
Flow Country|58.4,-3.7|0.04|natural unescouk|The Flow Country
Skara Brae|59.05,-3.34|0.16|ruin unescouk|Heart of Neolithic Orkney
Ring of Brodgar|59,-3.23|0.08|ruin unescouk
Standing Stones of Stenness|58.99,-3.21|0.03|ruin unescouk|Stones of Stenness
Maeshowe|59,-3.19|0.03|ruin unescouk
Callanish Stones|58.2,-6.75|0.06|ruin|Calanais Stones;Callanish
Jarlshof|59.87,-1.29|0.02|ruin
Broch of Mousa|60,-1.18|0.02|ruin|Mousa Broch
Clava Cairns|57.47,-4.07|0.02|ruin
Antonine Wall|55.97,-4.07|0.1|roman ruin unescouk
New Lanark|55.66,-3.78|0.07|unescouk
Culloden Battlefield|57.48,-4.09|0.1||Culloden
Glenfiddich Distillery|57.45,-3.13|0.04||Glenfiddich
St Kilda|57.81,-8.59|0.05|natural unescouk|St Kilda
Neptune's Staircase|56.85,-5.09|0.03||Neptune's Staircase
Jacobite Steam Train|56.88,-5.43|0.05||The Jacobite;Hogwarts Express
Gleneagles|56.29,-3.75|0.06||Gleneagles Hotel
St Andrews Links|56.34,-2.8|0.16|openg|Old Course;St Andrews;St Andrews Old Course;The Old Course
Carnoustie|56.5,-2.72|0.12|openg|Carnoustie Golf Links
Royal Troon|55.53,-4.65|0.12|openg|Troon;Royal Troon Golf Club
Muirfield|56.04,-2.82|0.1|openg
Turnberry|55.32,-4.83|0.12|openg|Trump Turnberry;Ailsa Course
Prestwick|55.5,-4.62|0.05|openg|Prestwick Golf Club
Musselburgh Links|55.95,-3.04|0.03|openg|Musselburgh;Musselburgh Old Course;The Old Golf Course
Ayr Racecourse|55.47,-4.61|0.1|race|Ayr
Hamilton Park Racecourse|55.79,-4.05|0.05|race|Hamilton Park;Hamilton
Kelso Racecourse|55.61,-2.43|0.05|race|Kelso
Musselburgh Racecourse|55.95,-3.04|0.05|race|Musselburgh Races
Perth Racecourse|56.43,-3.45|0.05|race|Perth
Ben Nevis|56.8,-5|0.45|natural
Isle of Skye|57.3,-6.35|0.2|natural|Skye
Excelsior Stadium|55.86,-3.96|0.02|ftsc|Airdrie Stadium;New Broomfield
Broadwood Stadium|55.94,-4.04|0.02|ftsc
Station Park|56.65,-2.88|0.02|ftsc
Links Park|56.71,-2.46|0.02|ftsc
Central Park, Cowdenbeath|56.11,-3.35|0.01|ftsc
Stair Park|54.9,-5.01|0.01|ftsc
Glebe Park|56.73,-2.66|0.01|ftsc
Ochilview Park|56.03,-3.81|0.01|ftsc
Balmoor Stadium|57.51,-1.8|0.01|ftsc|Balmoor
Recreation Park|56.12,-3.78|0.01|ftsc
Bayview Stadium|56.19,-3|0.01|ftsc
Borough Briggs|57.65,-3.32|0.01|ftsc
# gb|nireland
Royal Portrush|55.2,-6.63|0.12|openg|Portrush;Dunluce Links
Giant's Causeway|55.24,-6.51|0.7|natural unescouk|Giants Causeway;The Causeway
Carrick-a-Rede Rope Bridge|55.24,-6.33|0.16|bridge ~unescouk|Carrick a Rede;Carrick-a-Rede
Titanic Belfast|54.61,-5.91|0.25|museum|Titanic Museum;Titanic Quarter
Dark Hedges|55.13,-6.38|0.12|natural|The Dark Hedges
Stormont|54.6,-5.83|0.15|~castle|Parliament Buildings;Stormont Castle;Stormont Estate
Dunluce Castle|55.21,-6.58|0.1|castle ~ancient
Carrickfergus Castle|54.71,-5.81|0.08|castle
Belfast Castle|54.64,-5.94|0.07|castle
Hillsborough Castle|54.46,-6.09|0.08|castle
Enniskillen Castle|54.35,-7.64|0.03|castle
Castle Ward|54.37,-5.58|0.03|~castle
Belfast City Hall|54.6,-5.93|0.1
Samson and Goliath|54.61,-5.9|0.08||Harland and Wolff Cranes;Harland & Wolff Cranes
Derry City Walls|55,-7.32|0.08||Derry Walls;Walls of Derry;Londonderry Walls
Peace Bridge|55,-7.32|0.06|bridge|Derry Peace Bridge
Belfast Peace Walls|54.6,-5.96|0.08||Peace Walls;Peace Wall;Peace Lines
Windsor Park|54.58,-5.96|0.07
Crumlin Road Gaol|54.61,-5.94|0.05|~museum|Crumlin Road Jail
Ulster Museum|54.58,-5.93|0.06|museum
Ulster Folk Museum|54.65,-5.8|0.03|museum|Ulster Folk and Transport Museum
Mussenden Temple|55.17,-6.81|0.05|~temple|Downhill
Marble Arch Caves|54.26,-7.81|0.04|natural
Mourne Wall|54.14,-6|0.02
Navan Fort|54.35,-6.7|0.02|ruin
Gracehill|54.85,-6.33|0.02|unescouk|Moravian Church Settlements;Gracehill Moravian Church Settlement
Bushmills Distillery|55.2,-6.52|0.06||Old Bushmills Distillery;Bushmills
St Patrick's Cathedral, Armagh|54.35,-6.66|0.05|cathedral church|Armagh Cathedral
St Anne's Cathedral|54.6,-5.93|0.05|cathedral church|Belfast Cathedral
Mount Stewart|54.55,-5.61|0.03
Free Derry Corner|55,-7.33|0.04
# gb|wales
Cardiff Castle|51.48,-3.18|0.4|castle
Caernarfon Castle|53.14,-4.28|0.42|castle unescouk|Carnarvon Castle;Caernarvon Castle
Conwy Castle|53.28,-3.83|0.3|castle unescouk|Conway Castle
Harlech Castle|52.86,-4.11|0.22|castle unescouk
Beaumaris Castle|53.26,-4.09|0.16|castle unescouk
Caerphilly Castle|51.58,-3.22|0.2|castle
Pembroke Castle|51.68,-4.92|0.16|castle
Castell Coch|51.54,-3.25|0.1|castle
Raglan Castle|51.77,-2.85|0.07|castle
Chepstow Castle|51.64,-2.68|0.08|castle
Carreg Cennen Castle|51.85,-3.94|0.05|castle|Carreg Cennen
Criccieth Castle|52.92,-4.23|0.06|castle
Dolbadarn Castle|53.12,-4.11|0.03|castle
Dolwyddelan Castle|53.05,-3.91|0.02|castle
Rhuddlan Castle|53.29,-3.46|0.03|castle
Flint Castle|53.25,-3.13|0.03|castle
Denbigh Castle|53.18,-3.42|0.02|castle
Chirk Castle|52.94,-3.09|0.05|castle
Powis Castle|52.65,-3.16|0.06|castle
Penrhyn Castle|53.23,-4.09|0.06|castle ~unescouk
Gwrych Castle|53.28,-3.61|0.1|castle|I'm a Celebrity Castle
Kidwelly Castle|51.74,-4.31|0.04|castle
Laugharne Castle|51.77,-4.46|0.03|castle
Llansteffan Castle|51.77,-4.39|0.01|castle
Manorbier Castle|51.65,-4.8|0.03|castle
Carew Castle|51.7,-4.83|0.03|castle
Cilgerran Castle|52.06,-4.63|0.02|castle
Tenby Castle|51.67,-4.69|0.02|castle
Swansea Castle|51.62,-3.94|0.03|castle
Oystermouth Castle|51.58,-4|0.03|castle|Mumbles Castle
Aberystwyth Castle|52.41,-4.09|0.03|castle
Castell Dinas Bran|52.98,-3.16|0.02|castle|Dinas Bran
Montgomery Castle|52.56,-3.15|0.01|castle
Coity Castle|51.52,-3.55|0.01|castle
Ogmore Castle|51.48,-3.61|0.01|castle
St Donat's Castle|51.4,-3.53|0.03|castle|Atlantic College
Fonmon Castle|51.4,-3.37|0.01|castle
Newport Castle|51.59,-3|0.01|castle
Picton Castle|51.78,-4.88|0.01|castle
Haverfordwest Castle|51.8,-4.97|0.01|castle
Cardigan Castle|52.08,-4.66|0.02|castle
Carmarthen Castle|51.85,-4.31|0.02|castle
Dinefwr Castle|51.88,-4.02|0.01|castle
Bodelwyddan Castle|53.26,-3.5|0.02|castle
Hawarden Castle|53.18,-3.02|0.02|castle
Hay Castle|52.07,-3.13|0.02|castle
Ruthin Castle|53.11,-3.31|0.02|castle
Cyfarthfa Castle|51.76,-3.39|0.02|castle
White Castle|51.85,-2.9|0.02|castle
St Fagans Castle|51.49,-3.27|0.08|museum ~castle|St Fagans;St Fagans Museum;Museum of Welsh Life;National History Museum Wales
Principality Stadium|51.48,-3.18|0.4||Millennium Stadium;Cardiff Arms Park;Millenium Stadium
Cardiff City Stadium|51.47,-3.2|0.12|~ften
Swansea.com Stadium|51.64,-3.94|0.08|~ften|Liberty Stadium;Swansea Stadium
Racecourse Ground|53.05,-3|0.12|~ften|The Racecourse;Wrexham Stadium;STok Racecourse;STōK Cae Ras
Rodney Parade|51.59,-2.99|0.02|~ften
Parc y Scarlets|51.68,-4.13|0.03
Snowdonia National Park|52.9,-3.85|0.45|natural npuk|Snowdonia;Eryri;Eryri National Park
Brecon Beacons National Park|51.83,-3.5|0.42|natural npuk|Brecon Beacons;Bannau Brycheiniog;Bannau Brycheiniog National Park
Pembrokeshire Coast National Park|51.83,-5.08|0.28|natural npuk|Pembrokeshire Coast;Pembrokeshire
Gower Peninsula|51.6,-4.1|0.14|natural|The Gower;Gower;Three Cliffs Bay
Rhossili Bay|51.57,-4.29|0.1|natural|Rhossili;Worm's Head
Pen y Fan|51.88,-3.44|0.15|natural
Snowdon|53.07,-4.08|0.4|natural ~npuk|Yr Wyddfa;Mount Snowdon
Snowdon Mountain Railway|53.1,-4.1|0.1
Zip World|53.17,-4.07|0.1|~themeuk|Zip World Velocity
Portmeirion|52.91,-4.1|0.28||The Village
Pontcysyllte Aqueduct|52.97,-3.09|0.2|bridge unescouk|Pontcysyllte
Menai Suspension Bridge|53.22,-4.16|0.14|bridge|Menai Bridge
Britannia Bridge|53.22,-4.19|0.06|bridge
Newport Transporter Bridge|51.57,-2.99|0.07|bridge
Barmouth Bridge|52.71,-4.04|0.02|bridge|Barmouth Bridge
Tintern Abbey|51.7,-2.68|0.16|church ruin ~ancient -ancient
St Davids Cathedral|51.88,-5.27|0.14|cathedral church|St David's Cathedral
Llandaff Cathedral|51.5,-3.22|0.08|cathedral church
Bangor Cathedral|53.23,-4.13|0.03|cathedral church
Brecon Cathedral|51.95,-3.39|0.02|cathedral church
Newport Cathedral|51.58,-3|0.02|cathedral church
St Asaph Cathedral|53.26,-3.44|0.03|cathedral church
Wales Millennium Centre|51.47,-3.16|0.12||Millennium Centre
Senedd|51.46,-3.16|0.1||Welsh Parliament;Welsh Assembly Building;Senedd Building
Cardiff Bay|51.46,-3.16|0.14||Pierhead Building
National Museum Cardiff|51.49,-3.18|0.06|museum|National Museum Wales;National Museum of Wales
Big Pit|51.77,-3.1|0.12|museum unescouk|Big Pit National Coal Museum;Blaenavon;Blaenavon Industrial Landscape;Big Pit Mining Museum
National Slate Museum|53.12,-4.12|0.05|museum unescouk|Slate Museum;Slate Landscape of Northwest Wales;Welsh Slate Landscape
Ffestiniog Railway|52.92,-4.13|0.05|unescouk
Llandudno Pier|53.33,-3.83|0.06
Great Orme|53.33,-3.86|0.1|natural
South Stack Lighthouse|53.31,-4.7|0.05
Barry Island|51.39,-3.27|0.1|~themeuk|Barry Island Pleasure Park
Oakwood Theme Park|51.78,-4.81|0.06|~themeuk|Oakwood
Llanfairpwllgwyngyll|53.22,-4.2|0.12||Llanfair PG;Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch
Celtic Manor|51.6,-2.93|0.04||Celtic Manor Resort
Caerleon|51.61,-2.96|0.05|roman ruin|Caerleon Amphitheatre;Isca Augusta
Dan yr Ogof|51.83,-3.69|0.03|natural|National Showcaves Centre for Wales
Sgwd yr Eira|51.78,-3.55|0.03|natural|Waterfall Country
Devil's Bridge|52.38,-3.85|0.03|bridge
Penderyn Distillery|51.76,-3.52|0.02
Hay-on-Wye|52.08,-3.12|0.03||Hay-on-Wye
Guardian of the Valleys|51.72,-3.13|0.01|statue|Guardian of the Valleys
Bangor-on-Dee Racecourse|53,-2.93|0.05|race|Bangor-on-Dee
Chepstow Racecourse|51.66,-2.69|0.12|race|Chepstow
Ffos Las Racecourse|51.73,-4.24|0.05|race|Ffos Las
# fr|paris
Eiffel Tower|48.86,2.29|1|~sky ~statue|Tour Eiffel;La Tour Eiffel;Eifel Tower;Eiffle Tower
The Louvre|48.86,2.34|0.88|museum ~castle|Louvre;Louvre Museum;Louvre Pyramid;Louvre Palace;Musee du Louvre;Glass Pyramid
Notre-Dame|48.85,2.35|0.82|church|Notre Dame Cathedral;Notre Dame de Paris;Notre Dame
Arc de Triomphe|48.87,2.3|0.85|statue|Triumphal Arch;Arc de Triumph;Arch de Triomphe
Champs-Élysées|48.87,2.31|0.6||Champs Elysees;Avenue des Champs Elysees;The Champs Elysee
Sacré-Cœur|48.89,2.34|0.6|church|Sacre Coeur;Basilica of the Sacred Heart;Sacre Coeur Basilica
Moulin Rouge|48.88,2.33|0.55
Montmartre|48.89,2.34|0.35|~square|Place du Tertre
Musée d'Orsay|48.86,2.33|0.35|museum|Orsay;Orsay Museum
Pompidou Centre|48.86,2.35|0.35|museum|Centre Pompidou;The Pompidou;Beaubourg
Paris Catacombs|48.83,2.33|0.3|~museum|Catacombs of Paris;Catacombs;The Catacombs
Panthéon, Paris|48.85,2.35|0.15|~church|Pantheon;Pantheon Paris
Les Invalides|48.85,2.31|0.2|~museum ~church|Napoleon's Tomb;Hotel des Invalides;Invalides
Palais Garnier|48.87,2.33|0.2|~castle|Paris Opera House;Opera Garnier;Paris Opera
Opéra Bastille|48.85,2.37|0.08||Bastille Opera
Place de la Bastille|48.85,2.37|0.2|square ~castle|Bastille;The Bastille;July Column
Place de la Concorde|48.87,2.32|0.2|square|Concorde;Luxor Obelisk Paris;Concorde Square
Place Vendôme|48.87,2.33|0.08|square|Vendome Column
Place des Vosges|48.86,2.37|0.06|square
Place de la République|48.87,2.36|0.05|square
Pont Neuf|48.86,2.34|0.15|bridge
Pont Alexandre III|48.86,2.31|0.12|bridge|Alexandre III Bridge
Pont des Arts|48.86,2.34|0.12|bridge|Love Lock Bridge;Lovelock Bridge
Sainte-Chapelle|48.86,2.35|0.12|church
Saint-Sulpice|48.85,2.33|0.05|church
La Madeleine|48.87,2.32|0.08|church|Madeleine;Madeleine Church
Luxembourg Gardens|48.85,2.34|0.18||Jardin du Luxembourg;Jardins du Luxembourg
Luxembourg Palace|48.85,2.34|0.05|castle|French Senate
Tuileries Garden|48.86,2.33|0.15||The Tuileries;Tuileries;Jardin des Tuileries;Tuileries Gardens
Élysée Palace|48.87,2.32|0.12|castle|Elysee Palace
Palais Royal|48.86,2.34|0.05|castle
Conciergerie|48.86,2.35|0.05|~castle
Père Lachaise Cemetery|48.86,2.4|0.2||Pere Lachaise;Jim Morrison's Grave
Montparnasse Tower|48.84,2.32|0.12|sky|Tour Montparnasse
La Défense|48.89,2.24|0.12||Grande Arche;La Grande Arche;Grande Arche de la Defense
Trocadéro|48.86,2.29|0.12|~square|Trocadero;Palais de Chaillot
Champ de Mars|48.86,2.3|0.08
Grand Palais|48.87,2.31|0.12|museum ~castle
Petit Palais|48.87,2.31|0.06|museum ~castle
Musée Rodin|48.86,2.32|0.1|museum|Rodin Museum
Musée Picasso|48.86,2.36|0.08|museum|Picasso Museum Paris
Musée de l'Orangerie|48.86,2.32|0.1|museum|Orangerie
Musée du Quai Branly|48.86,2.3|0.04|museum|Quai Branly
Fondation Louis Vuitton|48.88,2.26|0.06|museum|Louis Vuitton Foundation
Musée Marmottan Monet|48.86,2.27|0.03|museum|Marmottan
Musée Carnavalet|48.86,2.36|0.03|museum|Carnavalet Museum
Musée de Cluny|48.85,2.34|0.03|museum|Cluny Museum
Cité des Sciences|48.9,2.39|0.03|museum|La Villette;Parc de la Villette
Galeries Lafayette|48.87,2.33|0.12
Le Bon Marché|48.85,2.32|0.03
Hôtel de Ville, Paris|48.86,2.35|0.08||Hotel de Ville;Paris City Hall
Shakespeare and Company|48.85,2.35|0.08
Gare du Nord|48.88,2.36|0.18
Gare de Lyon|48.84,2.37|0.06
Les Halles|48.86,2.34|0.05
Parc des Princes|48.84,2.25|0.25|fteur|PSG Stadium
Roland Garros|48.85,2.25|0.22||Roland-Garros;Stade Roland Garros;French Open
Parc des Buttes-Chaumont|48.88,2.38|0.03||Buttes Chaumont
Bois de Boulogne|48.86,2.25|0.05
Latin Quarter|48.85,2.34|0.08
The Marais|48.86,2.36|0.06||Le Marais
The Sorbonne|48.85,2.34|0.08||Sorbonne
Crazy Horse|48.87,2.3|0.03||Crazy Horse Paris
Café de Flore|48.85,2.33|0.03
Flame of Liberty|48.86,2.3|0.05|statue|Diana Memorial Paris;Pont de l'Alma
Statue of Liberty, Paris|48.85,2.28|0.05|statue|Paris Statue of Liberty
Jardin des Plantes|48.84,2.36|0.03
Pigalle|48.88,2.34|0.04
Arènes de Lutèce|48.84,2.35|0.02|roman ruin
# fr|france
Stade de France|48.92,2.36|0.25|fteur ~paris
Palace of Versailles|48.8,2.12|0.62|castle ~paris ~museum|Versailles;Chateau de Versailles;Hall of Mirrors
Disneyland Paris|48.87,2.78|0.45|theme ~paris|Euro Disney;Eurodisney;Disneyland
Mont-Saint-Michel|48.64,-1.51|0.4|church ~castle|Mont St Michel;Mont Saint Michel
Pont du Gard|43.95,4.54|0.25|bridge roman ruin
Millau Viaduct|44.08,3.02|0.22|bridge|Millau Bridge
Carcassonne|43.21,2.36|0.2|castle|Cite de Carcassonne;Carcassonne Castle
Palais des Papes|43.95,4.81|0.14|castle|Popes' Palace;Papal Palace;Palace of the Popes
Pont d'Avignon|43.95,4.8|0.18|bridge|Pont Saint-Benezet;Avignon Bridge
Chartres Cathedral|48.45,1.49|0.14|church
Reims Cathedral|49.25,4.03|0.12|church
Strasbourg Cathedral|48.58,7.75|0.1|church
Rouen Cathedral|49.44,1.09|0.08|church
Amiens Cathedral|49.9,2.3|0.05|church
Château de Chambord|47.62,1.52|0.14|castle|Chambord
Château de Chenonceau|47.32,1.07|0.12|castle|Chenonceau
Château de Fontainebleau|48.4,2.7|0.08|castle ~museum|Fontainebleau;Palace of Fontainebleau
Château d'If|43.28,5.33|0.06|castle
Bayeux Tapestry|49.27,-0.7|0.18|museum|Bayeux Tapestry Museum
Omaha Beach|49.37,-0.87|0.18||D-Day Beaches;Normandy Beaches;Normandy Landings Beaches
Thiepval Memorial|50.05,2.69|0.12|statue
Vimy Ridge Memorial|50.38,2.77|0.07|statue|Vimy Ridge
Lascaux Caves|45.05,1.17|0.12|natural ruin|Lascaux
Verdon Gorge|43.74,6.36|0.06|natural|Gorges du Verdon
Dune of Pilat|44.59,-1.21|0.06|natural|Dune du Pilat;Pyla Sand Dune
Étretat Cliffs|49.71,0.21|0.05|natural|Etretat
Puy du Fou|46.89,-0.93|0.06|theme
Parc Astérix|49.13,2.57|0.08|theme|Asterix Park
Futuroscope|46.67,0.37|0.04|theme
Nîmes Arena|43.84,4.36|0.06|roman ruin|Arena of Nimes;Nimes Amphitheatre
Maison Carrée|43.84,4.36|0.03|roman ruin temple
Arles Amphitheatre|43.68,4.63|0.05|roman ruin
Carnac Stones|47.6,-3.06|0.08|ruin|Carnac
Stade Vélodrome|43.27,5.4|0.14|fteur|Velodrome;Marseille Stadium
Parc Olympique Lyonnais|45.77,4.98|0.04|fteur|Groupama Stadium;Lyon Stadium
Allianz Riviera|43.71,7.19|0.03|fteur|Nice Stadium
Promenade des Anglais|43.69,7.25|0.1
Lourdes|43.1,-0.06|0.14|church ~temple|Lourdes Grotto
Notre-Dame de la Garde|43.28,5.37|0.05|church
Le Mans|47.93,0.23|0.12||Circuit de la Sarthe
# it|rome
Colosseum|41.89,12.49|0.98|roman ruin wonder7n ~statue|The Coliseum;Colloseum;Flavian Amphitheatre;Coliseum
Trevi Fountain|41.9,12.48|0.8||Trevi;Fontana di Trevi
Pantheon|41.9,12.48|0.55|church roman temple ~ancient ~ruin|The Pantheon
Spanish Steps|41.91,12.48|0.55|~square
Roman Forum|41.89,12.49|0.38|roman ruin|The Forum;Forum
Palatine Hill|41.89,12.49|0.12|roman ruin ~castle|Palatine
Circus Maximus|41.89,12.49|0.18|roman ruin
Castel Sant'Angelo|41.9,12.47|0.2|castle ~roman ~ancient|Castel St Angelo;Hadrian's Mausoleum;Mausoleum of Hadrian
Piazza Navona|41.9,12.47|0.18|square
Fountain of the Four Rivers|41.9,12.47|0.04||Four Rivers Fountain
Villa Borghese|41.91,12.49|0.14||Borghese Gardens;Villa Borghese Gardens
Galleria Borghese|41.91,12.49|0.12|museum|Borghese Gallery
Victor Emmanuel II Monument|41.89,12.48|0.14|statue|Altar of the Fatherland;Altare della Patria;Vittoriano;Wedding Cake
Piazza Venezia|41.9,12.48|0.06|square
Piazza del Popolo|41.91,12.48|0.07|square
Campo de' Fiori|41.9,12.47|0.05|square
Capitoline Hill|41.89,12.48|0.07||Campidoglio
Capitoline Museums|41.89,12.48|0.05|museum
Mouth of Truth|41.89,12.48|0.08||Bocca della Verita
Baths of Caracalla|41.88,12.49|0.08|roman ruin
Baths of Diocletian|41.9,12.5|0.03|roman ruin
Appian Way|41.84,12.53|0.1|roman ruin|Via Appia
Roman Catacombs|41.86,12.51|0.1|roman ruin|Catacombs of Rome;Catacombs;Catacombs of San Callisto
Trajan's Column|41.9,12.48|0.08|roman ruin statue
Trajan's Market|41.9,12.49|0.04|roman ruin
Arch of Constantine|41.89,12.49|0.08|roman ruin
Arch of Titus|41.89,12.49|0.04|roman ruin
Domus Aurea|41.89,12.5|0.03|roman ruin ~castle|Nero's Golden House
Largo di Torre Argentina|41.9,12.48|0.04|roman ruin
Ponte Sant'Angelo|41.9,12.47|0.04|bridge
St John Lateran|41.89,12.51|0.04|church|San Giovanni in Laterano
Santa Maria Maggiore|41.9,12.5|0.05|church
Basilica of St Paul Outside the Walls|41.86,12.48|0.03|church
Quirinal Palace|41.9,12.49|0.03|castle
Trastevere|41.89,12.47|0.07
Stadio Olimpico|41.93,12.45|0.18|fteur|Olympic Stadium Rome;Olympic Stadium;Rome Stadium
Cinecittà|41.85,12.58|0.03
Pyramid of Cestius|41.88,12.48|0.03|roman ruin
Aurelian Walls|41.87,12.5|0.03|roman ruin
Piazza Barberini|41.9,12.49|0.02|square
Keats-Shelley House|41.91,12.48|0.02|museum
MAXXI|41.93,12.47|0.02|museum
# va|rome
Vatican Museums|41.91,12.45|0.3|museum ~italy -italy|Vatican Museum
Sistine Chapel|41.9,12.45|0.55|church ~italy -italy|The Sistine Chapel
St Peter's Basilica|41.9,12.45|0.5|church ~italy -italy|St Peter's;St Peters Cathedral;Vatican
St Peter's Square|41.9,12.46|0.3|square ~italy -italy
# it|italy
Ostia Antica|41.76,12.29|0.06|roman ruin ~rome
Leaning Tower of Pisa|43.72,10.4|0.95|~statue|Tower of Pisa;Leaning Tower;Pisa Tower
Pompeii|40.75,14.49|0.75|roman ruin|Pompei;Pompeii Ruins
Herculaneum|40.81,14.35|0.18|roman ruin
Mount Vesuvius|40.82,14.43|0.4|natural|Vesuvius
Mount Etna|37.76,14.99|0.3|natural|Etna
Milan Cathedral|45.46,9.19|0.35|church|Duomo di Milano;Il Duomo Milan;Milan Duomo
Florence Cathedral|43.77,11.26|0.4|church|The Duomo;Duomo;Il Duomo;Duomo di Firenze;Santa Maria del Fiore;Brunelleschi's Dome
Ponte Vecchio|43.77,11.25|0.35|bridge
Uffizi Gallery|43.77,11.26|0.35|museum|Uffizi;The Uffizi
Galleria dell'Accademia|43.78,11.26|0.12|museum|Accademia Gallery
Michelangelo's David|43.78,11.26|0.25|statue|Statue of David;David
Palazzo Vecchio|43.77,11.26|0.06|castle ~museum
Pitti Palace|43.77,11.25|0.07|castle museum|Palazzo Pitti
Boboli Gardens|43.76,11.25|0.05
Piazza della Signoria|43.77,11.26|0.05|square
Giotto's Campanile|43.77,11.26|0.03
La Scala|45.47,9.19|0.25||Teatro alla Scala
Galleria Vittorio Emanuele II|45.47,9.19|0.1
Sforza Castle|45.47,9.18|0.05|castle|Castello Sforzesco
The Last Supper|45.47,9.17|0.14|church|Santa Maria delle Grazie
San Siro|45.48,9.12|0.35|fteur|Giuseppe Meazza;Stadio Giuseppe Meazza
Juventus Stadium|45.11,7.64|0.12|fteur|Allianz Stadium
Stadio Diego Armando Maradona|40.83,14.19|0.14|fteur|San Paolo;Napoli Stadium;Stadio San Paolo
Stadio Artemio Franchi|43.78,11.28|0.03|fteur
Monza Circuit|45.62,9.29|0.14||Monza;Autodromo Nazionale Monza
Imola Circuit|44.34,11.71|0.05||Imola
Verona Arena|45.44,10.99|0.16|roman ruin|Arena di Verona
Juliet's Balcony|45.44,11|0.16|~museum|Juliet's House;Casa di Giulietta
Siena Cathedral|43.32,11.33|0.06|church
Piazza del Campo|43.32,11.33|0.07|square
Basilica of St Francis of Assisi|43.07,12.61|0.06|church|Assisi
Amalfi Coast|40.65,14.6|0.2|natural
Blue Grotto|40.56,14.21|0.08|natural
The Dolomites|46.43,11.85|0.2|natural|Dolomites
Cinque Terre|44.12,9.72|0.2|natural
Valley of the Temples|37.29,13.59|0.08|ruin temple|Agrigento Temples;Valle dei Templi
Paestum|40.42,15.01|0.03|ruin temple
Trulli of Alberobello|40.78,17.23|0.05||Trulli;Alberobello
Sassi di Matera|40.67,16.61|0.05
Reggia di Caserta|41.07,14.33|0.04|castle|Royal Palace of Caserta
Mole Antonelliana|45.07,7.69|0.04
Turin Cathedral|45.07,7.69|0.06|church|Turin Cathedral;Turin Shroud
Hadrian's Villa|41.95,12.77|0.05|roman ruin ~castle
Villa d'Este|41.96,12.8|0.04|~castle
Greek Theatre of Taormina|37.85,15.29|0.05|ruin ~roman|Taormina Theatre
Monreale Cathedral|38.08,13.29|0.02|church
Palermo Cathedral|38.11,13.36|0.02|church
Teatro Massimo|38.12,13.36|0.03
Teatro San Carlo|40.84,14.25|0.03
Gardaland|45.45,10.71|0.03|theme
# it|venice
Rialto Bridge|45.44,12.34|0.4|bridge|The Rialto;Rialto
Bridge of Sighs|45.43,12.34|0.38|bridge
St Mark's Square|45.43,12.34|0.42|square|Piazza San Marco;St Marks
St Mark's Basilica|45.43,12.34|0.3|church|Basilica San Marco;St Mark's Cathedral
Doge's Palace|45.43,12.34|0.28|castle ~museum|Doges Palace;Palazzo Ducale
Grand Canal|45.43,12.33|0.3||Canal Grande
St Mark's Campanile|45.43,12.34|0.1||Campanile di San Marco;Campanile
La Fenice|45.43,12.33|0.07||Teatro La Fenice
Santa Maria della Salute|45.43,12.33|0.05|church
Peggy Guggenheim Collection|45.43,12.33|0.06|museum
Accademia Bridge|45.43,12.33|0.05|bridge|Ponte dell'Accademia
Gallerie dell'Accademia|45.43,12.33|0.04|museum
Ca' d'Oro|45.44,12.33|0.02|castle
Harry's Bar|45.43,12.34|0.04
Venetian Arsenal|45.44,12.35|0.03||The Arsenale;Arsenale
Venice Lido|45.4,12.36|0.08||The Lido;Lido
San Giorgio Maggiore|45.43,12.34|0.03|church
Torre dell'Orologio|45.43,12.34|0.03||St Mark's Clocktower
# es|barcelona
Sagrada Família|41.4,2.17|0.88|church|La Sagrada Familia;Sagrada Familia;Gaudi's Cathedral;Segrada Familia
Camp Nou|41.38,2.12|0.6|fteur|Nou Camp;Spotify Camp Nou;Barcelona Stadium
La Rambla|41.38,2.17|0.5||Las Ramblas;Ramblas;The Ramblas
Park Güell|41.41,2.15|0.45||Parc Guell;Guell Park
Casa Batlló|41.39,2.16|0.22|~museum|Casa Batllo
Casa Milà|41.4,2.16|0.18||La Pedrera
Gothic Quarter|41.38,2.18|0.18||Barri Gotic;Gothic Quarter Barcelona
Barcelona Cathedral|41.38,2.18|0.1|church
La Boqueria|41.38,2.17|0.12||Boqueria Market;Boqueria
Montjuïc|41.36,2.16|0.14||Montjuic;Montjuic Castle;Montjuic Hill
Magic Fountain of Montjuïc|41.37,2.15|0.08||Magic Fountain;Font Magica
Barceloneta Beach|41.38,2.19|0.12||Barceloneta;Barcelona Beach;La Barceloneta
Columbus Monument|41.38,2.18|0.08|statue|Columbus Statue;Christopher Columbus Statue
Olympic Stadium, Barcelona|41.36,2.16|0.07|fteur|Estadi Olimpic Lluis Companys;Barcelona Olympic Stadium;Montjuic Stadium;Lluis Companys Olympic Stadium
Arc de Triomf|41.39,2.18|0.06||Arc de Triomphe
Parc de la Ciutadella|41.39,2.19|0.05||Ciutadella Park
Picasso Museum|41.39,2.18|0.08|museum|Museu Picasso;Picasso Museum Barcelona
Joan Miró Foundation|41.37,2.16|0.04|museum|Fundacio Joan Miro
Museu Nacional d'Art de Catalunya|41.37,2.15|0.04|museum|MNAC;National Art Museum of Catalonia
Torre Glòries|41.4,2.19|0.05|sky|Torre Agbar;Agbar Tower
Tibidabo|41.42,2.12|0.08|theme|Tibidabo Amusement Park
Palau de la Música Catalana|41.39,2.18|0.05||Palace of Catalan Music
Gran Teatre del Liceu|41.38,2.17|0.03||Liceu
Plaça de Catalunya|41.39,2.17|0.07|square|Placa Catalunya;Plaza Catalunya
Plaça Reial|41.38,2.17|0.02|square
Casa Vicens|41.4,2.15|0.02
Palau Güell|41.38,2.17|0.02|~castle|Guell Palace
Camp Nou Museum|41.38,2.12|0.02|museum|Barca Museum
Barcelona Zoo|41.39,2.19|0.03
W Barcelona|41.37,2.19|0.02|~sky|W Hotel Barcelona
Passeig de Gràcia|41.39,2.16|0.04
Santa Maria del Mar|41.38,2.18|0.03|church
# es|spain
Circuit de Barcelona-Catalunya|41.57,2.26|0.06|~barcelona|Montmelo;Circuit de Catalunya
Montserrat Monastery|41.59,1.84|0.07|church ~barcelona|Montserrat;Santa Maria de Montserrat
Alhambra|37.18,-3.59|0.5|castle|The Alhambra;Alhambra Palace
Santiago Bernabéu Stadium|40.45,-3.69|0.42|fteur|Bernabeu;Santiago Bernabeu;Estadio Santiago Bernabeu;Real Madrid Stadium;Bernabeu Stadium
Metropolitano Stadium|40.44,-3.6|0.1|fteur|Wanda Metropolitano;Atletico Madrid Stadium;Riyadh Air Metropolitano
Mestalla Stadium|39.47,-0.36|0.08|fteur|Mestalla
San Mamés|43.26,-2.95|0.05|fteur|San Mames Stadium
Ramón Sánchez Pizjuán Stadium|37.38,-5.97|0.04|fteur|Sanchez Pizjuan;Seville Stadium
Benito Villamarín|37.36,-5.98|0.02|fteur|Estadio Benito Villamarin
Guggenheim Museum Bilbao|43.27,-2.93|0.35|museum|Guggenheim;Guggenheim Bilbao;Bilbao Guggenheim;The Guggenheim
Prado Museum|40.41,-3.69|0.35|museum|Prado;The Prado;Museo del Prado
Reina Sofía Museum|40.41,-3.69|0.12|museum|Reina Sofia
Thyssen-Bornemisza Museum|40.42,-3.69|0.05|museum|Thyssen Museum
Royal Palace of Madrid|40.42,-3.71|0.18|castle|Palacio Real;Madrid Royal Palace
Plaza Mayor|40.42,-3.71|0.12|square|Plaza Mayor Madrid
Puerta del Sol|40.42,-3.7|0.08|square
Retiro Park|40.41,-3.68|0.1||El Retiro;Buen Retiro Park
Temple of Debod|40.42,-3.72|0.04|ruin temple
Las Ventas|40.43,-3.66|0.04
El Escorial|40.59,-4.15|0.07|castle|Escorial
Santiago de Compostela Cathedral|42.88,-8.54|0.2|church|Santiago Cathedral;Cathedral of Santiago de Compostela
Seville Cathedral|37.39,-5.99|0.18|church
La Giralda|37.39,-5.99|0.08||Giralda;Giralda Tower
Alcázar of Seville|37.38,-5.99|0.18|castle|Real Alcazar;Royal Alcazar;Seville Alcazar;The Alcazar;Alcazar
Plaza de España|37.38,-5.99|0.12|square
Metropol Parasol|37.39,-5.99|0.05||Las Setas;Setas de Sevilla
Mosque–Cathedral of Córdoba|37.88,-4.78|0.18|church mosque|Mezquita;Mosque of Cordoba;Cordoba Mosque;The Mezquita;Great Mosque of Cordoba
Aqueduct of Segovia|40.95,-4.12|0.1|roman ruin ~bridge|Segovia Aqueduct;Roman Aqueduct Segovia
Alcázar of Segovia|40.95,-4.13|0.04|castle|Segovia Castle
Puente Nuevo|36.74,-5.17|0.1|bridge|Ronda Bridge;Puente Nuevo Ronda
City of Arts and Sciences|39.45,-0.35|0.1|~museum|Ciudad de las Artes y las Ciencias
Burgos Cathedral|42.34,-3.7|0.03|church
Palma Cathedral|39.57,2.65|0.08|church|La Seu;Palma de Mallorca Cathedral
Toledo Cathedral|39.86,-4.02|0.03|church
Alcazaba of Málaga|36.72,-4.42|0.05|castle|Alcazaba;Malaga Castle
Roman Theatre of Mérida|38.92,-6.34|0.02|roman ruin|Merida Roman Theatre
Altamira Cave|43.38,-4.12|0.05|natural ruin|Cave of Altamira
Caminito del Rey|36.92,-4.77|0.06
PortAventura World|41.09,1.16|0.14|theme|Port Aventura;PortAventura
Siam Park|28.07,-16.73|0.12|theme
Teide National Park|28.26,-16.62|0.14|natural|Mount Teide;Teide
Timanfaya National Park|28.99,-13.79|0.06|natural|Fire Mountains
Caves of Drach|39.54,3.33|0.04|natural|Dragon Caves;Cuevas del Drach
Loro Parque|28.41,-16.56|0.06|~theme
Dalí Theatre and Museum|42.27,2.96|0.05|museum|Dali Museum;Salvador Dali Museum;Dali Theatre-Museum
# pt|
Belém Tower|38.69,-9.22|0.25|~castle|Torre de Belem;Tower of Belem
Jerónimos Monastery|38.7,-9.21|0.1|church
Pena Palace|38.79,-9.39|0.12|castle|Palacio da Pena;Sintra Palace
Castelo de São Jorge|38.71,-9.13|0.07|castle|St George's Castle Lisbon;Sao Jorge Castle
25 de Abril Bridge|38.69,-9.18|0.12|bridge
Vasco da Gama Bridge|38.76,-9.04|0.07|bridge
Dom Luís I Bridge|41.14,-8.61|0.08|bridge|Porto Bridge;Luis I Bridge;Ponte Luis I
Estádio da Luz|38.75,-9.18|0.18|fteur|Stadium of Light Lisbon;Benfica Stadium
Estádio José Alvalade|38.76,-9.16|0.04|fteur|Sporting Lisbon Stadium
Estádio do Dragão|41.16,-8.58|0.07|fteur|Dragon Stadium;Porto Stadium
Sanctuary of Fátima|39.63,-8.67|0.07|church ~temple|Fatima
# gr|athens
The Acropolis|37.97,23.73|0.85|ruin ~temple ~statue|Acropolis;Acropolis of Athens
The Parthenon|37.97,23.73|0.75|ruin temple ~statue|Parthenon
Temple of Olympian Zeus|37.97,23.73|0.12|ruin temple|Temple of Zeus Athens;Olympieion
Erechtheion|37.97,23.73|0.06|ruin temple
Temple of Athena Nike|37.97,23.72|0.05|ruin temple
Temple of Hephaestus|37.98,23.72|0.05|ruin temple
Ancient Agora|37.98,23.72|0.1|ruin|The Agora;Agora
Roman Agora|37.97,23.73|0.02|roman ruin
Hadrian's Library|37.98,23.73|0.02|roman ruin
Arch of Hadrian|37.97,23.73|0.03|roman ruin|Hadrian's Arch
Theatre of Dionysus|37.97,23.73|0.06|ruin
Odeon of Herodes Atticus|37.97,23.72|0.05|roman ruin|Herodion
Acropolis Museum|37.97,23.73|0.12|museum
National Archaeological Museum|37.99,23.73|0.06|museum
Panathenaic Stadium|37.97,23.74|0.08||Kallimarmaro
Olympic Stadium, Athens|38.04,23.79|0.08|fteur|Athens Olympic Stadium;OAKA
Syntagma Square|37.98,23.73|0.06|square
Plaka|37.97,23.73|0.07
Monastiraki|37.98,23.72|0.05|~square
Mount Lycabettus|37.98,23.74|0.04||Lycabettus Hill
Philopappos Monument|37.97,23.72|0.01|statue|Filopappou Hill
Tower of the Winds|37.97,23.73|0.02|roman ruin
Kerameikos|37.98,23.72|0.02|ruin
Hellenic Parliament|37.98,23.74|0.03|~castle|Greek Parliament
# gr|greece
Temple of Poseidon, Sounion|37.65,24.03|0.05|ruin temple ~athens|Temple of Poseidon;Cape Sounion
Knossos|35.3,25.16|0.28|castle ruin|Palace of Knossos;Minoan Palace
Delphi|38.48,22.5|0.3|ruin ~temple|Temple of Apollo Delphi;Oracle of Delphi
Olympia|37.64,21.63|0.25|ruin ~temple|Ancient Olympia
Meteora|39.71,21.63|0.18|church|Meteora Monasteries
Mycenae|37.73,22.76|0.1|ruin|Lion Gate
Epidaurus|37.6,23.07|0.08|ruin|Epidaurus Theatre
Ancient Corinth|37.91,22.88|0.06|ruin ~temple ~roman|Corinth;Temple of Apollo Corinth
Corinth Canal|37.93,22.98|0.14
Delos|37.39,25.27|0.05|ruin
Mystras|37.07,22.38|0.02|ruin
Lindos Acropolis|36.08,28.08|0.07|ruin|Acropolis of Lindos;Lindos
Palace of the Grand Master|36.45,28.22|0.03|castle|Grand Masters Palace
White Tower of Thessaloniki|40.63,22.95|0.05
Rio–Antirrio Bridge|38.32,21.77|0.04|bridge
Samaria Gorge|35.27,23.96|0.08|natural
Navagio Beach|37.86,20.62|0.08|natural|Shipwreck Beach
Spinalonga|35.3,25.74|0.05|~castle
Philippi|41.01,24.29|0.03|ruin
Akrotiri|36.35,25.4|0.04|ruin
Statue of Zeus at Olympia|37.64,21.63|0.3|statue wonder7a ~ancient|Statue of Zeus
Colossus of Rhodes|36.45,28.23|0.35|statue wonder7a ~ancient|The Colossus
Karaiskakis Stadium|37.95,23.66|0.03|fteur
Toumba Stadium|40.61,22.97|0.02|fteur
# de|berlin
Brandenburg Gate|52.52,13.38|0.75|statue
Berlin Wall|52.5,13.44|0.75||East Side Gallery;The Wall;Berlin Wall Memorial
Reichstag|52.52,13.38|0.5||Reichstag Building;Bundestag;German Parliament
Checkpoint Charlie|52.51,13.39|0.4|~museum
Fernsehturm|52.52,13.41|0.25|~sky|Berlin TV Tower;TV Tower
Holocaust Memorial|52.51,13.38|0.25|statue|Memorial to the Murdered Jews of Europe
Alexanderplatz|52.52,13.41|0.15|square
Potsdamer Platz|52.51,13.38|0.12|square
Berlin Cathedral|52.52,13.4|0.12|church|Berliner Dom
Museum Island|52.52,13.4|0.12|museum
Pergamon Museum|52.52,13.4|0.08|museum
Neues Museum|52.52,13.4|0.03|museum
Jewish Museum Berlin|52.5,13.39|0.06|museum|Jewish Museum
Kaiser Wilhelm Memorial Church|52.51,13.34|0.07|church ~ancient ~ruin|Broken Tooth;Gedachtniskirche
Berlin Victory Column|52.51,13.35|0.08|statue|Victory Column;Siegessaule
Olympiastadion|52.51,13.24|0.22|fteur|Berlin Olympic Stadium;Olympic Stadium Berlin;Olympiastadion Berlin
Charlottenburg Palace|52.52,13.3|0.07|castle|Schloss Charlottenburg
Tiergarten|52.51,13.36|0.07
Unter den Linden|52.52,13.38|0.06
Kurfürstendamm|52.5,13.31|0.04||Ku'damm
KaDeWe|52.5,13.34|0.04
Gendarmenmarkt|52.51,13.39|0.02|square
Berghain|52.51,13.44|0.06
Berlin Zoo|52.51,13.34|0.06||Berlin Zoological Garden
Humboldt Forum|52.52,13.4|0.02|castle museum|Berlin Palace
Topography of Terror|52.51,13.38|0.03|museum
Tempelhof|52.47,13.4|0.04||Tempelhof Airport;Tempelhofer Feld
Stasi Museum|52.51,13.49|0.03|museum
Oberbaum Bridge|52.5,13.45|0.03|bridge|Oberbaumbrucke
DDR Museum|52.52,13.4|0.03|museum
Soviet War Memorial|52.49,13.47|0.03|statue
# de|germany
Sanssouci|52.4,13.04|0.05|castle ~berlin|Sanssouci Palace
Neuschwanstein Castle|47.56,10.75|0.5|castle|Neuschwanstein;Disney Castle;Schloss Neuschwanstein
Cologne Cathedral|50.94,6.96|0.45|church|Kolner Dom;Cologne Dom
Allianz Arena|48.22,11.62|0.35|fteur|Bayern Munich Stadium
Westfalenstadion|51.49,7.45|0.2|fteur|Signal Iduna Park;Dortmund Stadium
Olympiastadion, Munich|48.17,11.55|0.08|fteur|Munich Olympic Stadium;Olympic Stadium Munich;Munich Olympic Park
Volksparkstadion|53.59,9.9|0.03|fteur|Hamburg Stadium
Veltins-Arena|51.55,7.07|0.03|fteur|Veltins Arena;Schalke Stadium
Waldstadion|50.07,8.65|0.03|fteur|Commerzbank Arena;Deutsche Bank Park;Frankfurt Stadium
RheinEnergieStadion|50.93,6.88|0.02|fteur|Cologne Stadium
MHPArena|48.79,9.23|0.02|fteur|Stuttgart Stadium;Mercedes-Benz Arena
Red Bull Arena|51.35,12.35|0.02|fteur|Leipzig Stadium
BayArena|51.04,7|0.02|fteur
Hohenschwangau Castle|47.56,10.74|0.04|castle
Heidelberg Castle|49.41,8.72|0.1|castle
Hohenzollern Castle|48.32,8.97|0.05|castle|Burg Hohenzollern
Eltz Castle|50.21,7.34|0.05|castle|Burg Eltz
Wartburg|50.97,10.31|0.03|castle|Wartburg Castle
Nymphenburg Palace|48.16,11.5|0.04|castle
Colditz Castle|51.13,12.81|0.14|castle|Colditz
Frauenkirche|51.05,13.74|0.08|church|Dresden Frauenkirche
Munich Frauenkirche|48.14,11.57|0.04|church
Zwinger|51.05,13.73|0.03|castle museum|Zwinger Palace
Semperoper|51.05,13.74|0.03||Dresden Opera House
Marienplatz|48.14,11.58|0.07|square|Glockenspiel;New Town Hall Munich
Hofbräuhaus|48.14,11.58|0.08||Hofbrauhaus
Oktoberfest Grounds|48.13,11.55|0.06||Theresienwiese
BMW Welt|48.18,11.56|0.03|~museum|BMW Museum
Dachau|48.27,11.47|0.12|~museum|Dachau Concentration Camp
Elbphilharmonie|53.54,9.98|0.06
Miniatur Wunderland|53.54,9.99|0.05
Reeperbahn|53.55,9.96|0.08
Aachen Cathedral|50.77,6.08|0.04|church
Ulm Minster|48.4,9.99|0.04|church
Speyer Cathedral|49.32,8.44|0.02|church
Porta Nigra|49.76,6.64|0.04|roman ruin
Black Forest|48.25,8.05|0.25|natural
Lorelei|50.14,7.73|0.05|natural|Loreley
Nürburgring|50.34,6.95|0.14||Nurburg Ring
Hockenheimring|49.33,8.57|0.05||Hockenheim
Europa-Park|48.27,7.72|0.1|theme|Europa Park
Phantasialand|50.8,6.88|0.04|theme
Eagle's Nest|47.61,13.04|0.1||Kehlsteinhaus
Völklingen Ironworks|49.24,6.85|0.01
Bastei|50.96,14.07|0.03|bridge natural|Bastei Bridge
# us|nyc
Statue of Liberty|40.69,-74.04|0.97|statue|Liberty Statue;Lady Liberty
Empire State Building|40.75,-73.99|0.92|sky|Empire State
Times Square|40.76,-73.99|0.75|square
Central Park|40.78,-73.97|0.7
Brooklyn Bridge|40.71,-74|0.6|bridge
One World Trade Center|40.71,-74.01|0.35|sky|Freedom Tower;World Trade Center;One World Observatory
9/11 Memorial|40.71,-74.01|0.35|museum statue|Ground Zero;September 11 Memorial;911 Memorial;Twin Towers Memorial
Rockefeller Center|40.76,-73.98|0.4|sky ~square|Rockefeller;Rockerfeller Centre;Top of the Rock;30 Rock;Rockefeller Centre
Chrysler Building|40.75,-73.98|0.45|sky
Grand Central Terminal|40.75,-73.98|0.35||Grand Central Station;Grand Central
Flatiron Building|40.74,-73.99|0.25|~sky|Flat Iron Building
Madison Square Garden|40.75,-73.99|0.35||MSG
Yankee Stadium|40.83,-73.93|0.2
Metropolitan Museum of Art|40.78,-73.96|0.3|museum|The Met;Met Museum
Museum of Modern Art|40.76,-73.98|0.2|museum|MoMA;MOMA
Solomon R. Guggenheim Museum|40.78,-73.96|0.22|museum|Guggenheim Museum;Guggenheim;New York Guggenheim
American Museum of Natural History|40.78,-73.97|0.15|museum|Natural History Museum New York;Museum of Natural History
Whitney Museum of American Art|40.74,-74.01|0.05|museum|Whitney Museum
Intrepid Museum|40.76,-74|0.06|museum|USS Intrepid
Ellis Island|40.7,-74.04|0.2|museum
Wall Street|40.71,-74.01|0.25
Charging Bull|40.71,-74.01|0.15|statue|Wall Street Bull
New York Stock Exchange|40.71,-74.01|0.12||NYSE
High Line|40.75,-74|0.14
Broadway|40.76,-73.98|0.3
Fifth Avenue|40.77,-73.97|0.15||5th Avenue
Coney Island|40.58,-73.98|0.18|~theme
St Patrick's Cathedral|40.76,-73.98|0.12|church|St Patrick's Cathedral New York
Headquarters of the United Nations|40.75,-73.97|0.12|sky|UN Headquarters;United Nations Building;UN Building
New York Public Library|40.75,-73.98|0.12
Carnegie Hall|40.77,-73.98|0.1
Radio City Music Hall|40.76,-73.98|0.12
Lincoln Center|40.77,-73.98|0.06||Metropolitan Opera House
Edge|40.75,-74|0.05|sky|30 Hudson Yards;Edge New York
The Vessel|40.75,-74|0.06||Vessel;Hudson Yards
One Vanderbilt|40.75,-73.98|0.05|sky|Summit One Vanderbilt
432 Park Avenue|40.76,-73.97|0.04|sky
Central Park Tower|40.77,-73.98|0.03|sky
Woolworth Building|40.71,-74.01|0.05|sky
Trump Tower|40.76,-73.97|0.12|sky
Plaza Hotel|40.76,-73.97|0.1||The Plaza
Macy's|40.75,-73.99|0.1||Macys
Washington Square Park|40.73,-74|0.05|square|Washington Square Arch
Union Square|40.74,-73.99|0.03|square
Manhattan Bridge|40.71,-73.99|0.08|bridge
Queensboro Bridge|40.76,-73.95|0.05|bridge|59th Street Bridge
Williamsburg Bridge|40.71,-73.97|0.05|bridge
George Washington Bridge|40.85,-73.95|0.08|bridge
Verrazzano-Narrows Bridge|40.61,-74.05|0.05|bridge|Verrazano Bridge
Chelsea Market|40.74,-74.01|0.03
Little Island|40.74,-74.01|0.04
Strawberry Fields|40.78,-73.97|0.05||Imagine Mosaic
Bethesda Fountain|40.77,-73.97|0.03||Bethesda Terrace
Katz's Delicatessen|40.72,-73.99|0.05||Katz's Deli
Stonewall Inn|40.73,-74|0.05
Barclays Center|40.68,-73.98|0.04
Citi Field|40.76,-73.85|0.03
Flushing Meadows|40.75,-73.85|0.08||Arthur Ashe Stadium;US Open Tennis;Unisphere
Bronx Zoo|40.85,-73.88|0.05
Brooklyn Museum|40.67,-73.96|0.03|museum
The Cloisters|40.86,-73.93|0.02|museum
Chinatown, New York|40.72,-74|0.04
# us|usa
Twin Towers|40.71,-74.01|0.2|~nyc ~sky
MetLife Stadium|40.81,-74.07|0.1|~nyc
The Pentagon|38.87,-77.06|0.3|~dc|Pentagon
Arlington National Cemetery|38.88,-77.07|0.2|~dc|Arlington Cemetery;Arlington;JFK's Grave
Iwo Jima Memorial|38.89,-77.07|0.08|statue ~dc|Marine Corps War Memorial
Mount Rushmore|43.88,-103.46|0.8|statue|Mount Rushmore National Memorial;Presidents Heads
Hollywood Sign|34.13,-118.32|0.65||Hollywood
Hollywood Walk of Fame|34.1,-118.33|0.3||Walk of Fame;Hollywood Boulevard;Grauman's Chinese Theatre
Hoover Dam|36.02,-114.74|0.4
Space Needle|47.62,-122.35|0.3|~sky|Seattle Space Needle
Gateway Arch National Park|38.62,-90.19|0.28|npus statue|Gateway Arch;St Louis Arch;The Arch
Willis Tower|41.88,-87.64|0.25|sky|Sears Tower
Cloud Gate|41.88,-87.62|0.2|statue|The Bean;Chicago Bean
Las Vegas Strip|36.12,-115.17|0.35||The Strip;Vegas Strip
Bellagio|36.11,-115.18|0.14||Bellagio Fountains;Fountains of Bellagio
Caesars Palace|36.12,-115.17|0.12|~castle
Sphere|36.12,-115.16|0.14||Las Vegas Sphere;The Sphere;MSG Sphere
Walt Disney World|28.36,-81.53|0.4|theme|Disney World;Walt Disney World Florida;Magic Kingdom;Epcot;Disneyworld
Disneyland|33.81,-117.92|0.45|theme|Disneyland California;Disneyland Park
Universal Studios|28.47,-81.47|0.3|theme|Universal Studios Florida;Universal Orlando;Universal Studios Hollywood
SeaWorld|28.41,-81.46|0.15|theme|Sea World;SeaWorld Orlando
Busch Gardens|28.04,-82.42|0.1|theme|Busch Gardens Tampa Bay
Six Flags|34.43,-118.6|0.1|theme|Six Flags Magic Mountain;Magic Mountain
Cedar Point|41.48,-82.68|0.05|theme
Dollywood|35.81,-83.53|0.08|theme
Knott's Berry Farm|33.84,-118|0.04|theme
Kennedy Space Center|28.52,-80.65|0.2|~museum|Cape Canaveral;NASA;Kennedy Space Centre
Space Center Houston|29.55,-95.1|0.05|museum|Johnson Space Center;NASA Houston
Graceland|35.05,-90.02|0.3|museum ~castle|Elvis's House;Elvis Presley's House
Independence Hall|39.95,-75.15|0.08
Liberty Bell|39.95,-75.15|0.14
Philadelphia Museum of Art|39.97,-75.18|0.08|museum|Rocky Steps
Rocky Statue|39.97,-75.18|0.06|statue
Fenway Park|42.35,-71.1|0.08
The Alamo|29.43,-98.49|0.18|church|Alamo;The Alamo Mission
Sixth Floor Museum|32.78,-96.81|0.05|museum ~square|Dealey Plaza;Grassy Knoll;Texas School Book Depository
Pearl Harbor|21.37,-157.98|0.2||Pearl Harbour;USS Arizona Memorial
Area 51|37.23,-115.81|0.12
Bourbon Street|29.96,-90.06|0.1
Winchester Mystery House|37.32,-121.95|0.03||Winchester Mystery House
Getty Center|34.08,-118.47|0.06|museum|Getty Museum
Griffith Observatory|34.12,-118.3|0.08
Santa Monica Pier|34.01,-118.5|0.12|~theme
Venice Beach|33.99,-118.46|0.08
Crazy Horse Memorial|43.84,-103.62|0.04|statue|Crazy Horse
Hearst Castle|35.69,-121.17|0.04|castle
Biltmore Estate|35.54,-82.55|0.03|~castle|Biltmore House
Seven Mile Bridge|24.7,-81.18|0.04|bridge|Seven Mile Bridge
Mackinac Bridge|45.82,-84.73|0.03|bridge
Coronado Bridge|32.69,-117.16|0.03|bridge
Royal Gorge Bridge|38.46,-105.33|0.02|bridge
Route 66|35.23,-114|0.2||US Route 66
Chaco Culture National Historical Park|36.06,-107.96|0.02|ruin|Chaco Canyon
Cahokia|38.65,-90.06|0.02|ruin
Serpent Mound|39.03,-83.43|0.01|ruin
Salem Witch Museum|42.52,-70.89|0.03|museum
Rock and Roll Hall of Fame|41.51,-81.7|0.06|museum
SoFi Stadium|33.95,-118.34|0.05||SoFi Stadium
AT&T Stadium|32.75,-97.09|0.04
Rose Bowl|34.16,-118.17|0.05
Dodger Stadium|34.07,-118.24|0.04
Lambeau Field|44.5,-88.06|0.03
Wrigley Field|41.95,-87.66|0.03
Indianapolis Motor Speedway|39.8,-86.23|0.05||Indianapolis 500
Augusta National|33.5,-82.02|0.08||Augusta National Golf Club
John Hancock Center|41.9,-87.62|0.06|sky|875 North Michigan Avenue
Navy Pier|41.89,-87.6|0.03
Art Institute of Chicago|41.88,-87.62|0.03|museum
Stratosphere|36.15,-115.16|0.04|~sky|The Strat;Stratosphere Tower
Monument Valley|36.98,-110.1|0.25|natural
Antelope Canyon|36.86,-111.37|0.14|natural
Horseshoe Bend|36.88,-111.51|0.08|natural
Devils Tower|44.59,-104.72|0.12|natural|Devil's Tower
Niagara Falls|43.08,-79.07|0.4|natural|Niagara
Old Faithful|44.46,-110.83|0.15|natural
Grand Prismatic Spring|44.52,-110.84|0.05|natural
Half Dome|37.75,-119.53|0.08|natural
El Capitan|37.74,-119.64|0.1|natural
Mount St. Helens|46.19,-122.19|0.1|natural|Mount Saint Helens
Meteor Crater|35.03,-111.02|0.05|natural|Barringer Crater
Bonneville Salt Flats|40.8,-113.8|0.05|natural
The Wave|37,-112.01|0.03|natural
Big Sur|36.3,-121.87|0.08|natural
Lake Tahoe|39,-120|0.05|natural
Garden of the Gods|38.87,-104.89|0.03|natural
Mauna Loa|19.48,-155.6|0.05|natural
Diamond Head|21.26,-157.81|0.03|natural
Na Pali Coast|22.18,-159.64|0.03|natural
General Sherman Tree|36.58,-118.75|0.04|natural|General Sherman
Acadia National Park|44.35,-68.22|0.1|natural npus
National Park of American Samoa|-14.26,-170.68|0.02|natural npus|American Samoa
Arches National Park|38.73,-109.54|0.12|natural npus|Arches;Delicate Arch
Badlands National Park|43.75,-102.5|0.12|natural npus|Badlands;The Badlands
Big Bend National Park|29.25,-103.25|0.06|natural npus|Big Bend
Biscayne National Park|25.47,-80.19|0.03|natural npus|Biscayne
Black Canyon of the Gunnison National Park|38.58,-107.73|0.02|natural npus|Black Canyon;Black Canyon of the Gunnison
Bryce Canyon National Park|37.64,-112.17|0.18|natural npus|Bryce Canyon;Bryce
Canyonlands National Park|38.17,-109.76|0.07|natural npus|Canyonlands
Capitol Reef National Park|38.2,-111.17|0.03|natural npus|Capitol Reef
Carlsbad Caverns National Park|32.18,-104.44|0.05|natural npus|Carlsbad Caverns;Carlsbad
Channel Islands National Park|34.01,-119.42|0.03|natural npus|Channel Islands
Chiricahua National Park|32.01,-109.36|0.01|natural npus|Chiricahua;Chiricahua National Monument
Congaree National Park|33.78,-80.78|0.02|natural npus|Congaree
Crater Lake National Park|42.91,-122.15|0.07|natural npus|Crater Lake
Cuyahoga Valley National Park|41.24,-81.55|0.02|natural npus|Cuyahoga Valley;Cuyahoga
Death Valley National Park|36.45,-116.85|0.3|natural npus|Death Valley
Denali National Park|63.43,-150.32|0.12|natural npus|Denali;Mount McKinley National Park;Mount McKinley
Dry Tortugas National Park|24.63,-82.87|0.02|natural npus|Dry Tortugas
Everglades National Park|25.31,-80.69|0.4|natural npus|Everglades;The Everglades
Gates of the Arctic National Park|67.78,-153.3|0.02|natural npus|Gates of the Arctic
Glacier National Park|48.76,-113.8|0.12|natural npus|Glacier
Glacier Bay National Park|58.5,-137|0.05|natural npus|Glacier Bay
Grand Canyon National Park|36.3,-112.75|0.85|natural npus|Grand Canyon
Grand Teton National Park|43.83,-110.7|0.12|natural npus|Grand Teton;Grand Tetons
Great Basin National Park|39.01,-114.22|0.03|natural npus|Great Basin
Great Sand Dunes National Park|37.73,-105.51|0.03|natural npus|Great Sand Dunes
Great Smoky Mountains National Park|35.61,-83.42|0.16|natural npus|Great Smoky Mountains;Smoky Mountains;The Smokies;Smokey Mountains
Guadalupe Mountains National Park|31.92,-104.87|0.02|natural npus|Guadalupe Mountains
Haleakalā National Park|20.72,-156.17|0.04|natural npus|Haleakala
Hawaiʻi Volcanoes National Park|19.38,-155.2|0.1|natural npus|Hawaii Volcanoes;Volcanoes National Park Hawaii;Kilauea
Hot Springs National Park|34.51,-93.05|0.02|npus ~natural|Hot Springs
Indiana Dunes National Park|41.65,-87.11|0.02|natural npus|Indiana Dunes
Isle Royale National Park|48.01,-88.85|0.02|natural npus|Isle Royale
Joshua Tree National Park|34.1,-116.27|0.2|natural npus|Joshua Tree
Katmai National Park|58.5,-155|0.03|natural npus|Katmai
Kenai Fjords National Park|59.92,-149.99|0.03|natural npus|Kenai Fjords
Kings Canyon National Park|36.79,-118.67|0.03|natural npus|Kings Canyon
Kobuk Valley National Park|67.55,-159.28|0.01|natural npus|Kobuk Valley
Lake Clark National Park|60.97,-153.42|0.02|natural npus|Lake Clark
Lassen Volcanic National Park|40.5,-121.43|0.03|natural npus|Lassen;Lassen Volcanic
Mammoth Cave National Park|37.19,-86.1|0.04|natural npus|Mammoth Cave;Mammoth Caves
Mesa Verde National Park|37.18,-108.49|0.05|npus ruin|Mesa Verde
Mount Rainier National Park|46.85,-121.75|0.08|natural npus|Mount Rainier
New River Gorge National Park|37.96,-81.08|0.02|natural npus|New River Gorge
North Cascades National Park|48.83,-121.35|0.03|natural npus|North Cascades
Olympic National Park|47.97,-123.5|0.08|natural npus|Olympic
Petrified Forest National Park|35.09,-109.81|0.05|natural npus|Petrified Forest
Pinnacles National Park|36.49,-121.17|0.02|natural npus|Pinnacles
Redwood National Park|41.3,-124|0.16|natural npus|Redwood;Redwoods;Redwood Forest;Redwood National and State Parks
Rocky Mountain National Park|40.35,-105.74|0.18|natural npus|Rocky Mountain;Rocky Mountains National Park;Rocky Mountains;The Rockies
Saguaro National Park|32.18,-110.74|0.04|natural npus|Saguaro
Sequoia National Park|36.56,-118.77|0.14|natural npus|Sequoia
Shenandoah National Park|38.53,-78.35|0.1|natural npus|Shenandoah
Theodore Roosevelt National Park|46.97,-103.45|0.03|natural npus|Theodore Roosevelt
Virgin Islands National Park|18.33,-64.73|0.02|natural npus|Virgin Islands
Voyageurs National Park|48.5,-92.88|0.02|natural npus|Voyageurs
White Sands National Park|32.78,-106.17|0.04|natural npus|White Sands
Wind Cave National Park|43.56,-103.48|0.02|natural npus|Wind Cave
Wrangell–St. Elias National Park|61.44,-142.95|0.03|natural npus|Wrangell St Elias;Wrangell-St Elias
Yellowstone National Park|44.6,-110.5|0.8|natural npus|Yellowstone;Jellystone
Yosemite National Park|37.85,-119.52|0.7|natural npus|Yosemite
Zion National Park|37.3,-113|0.2|natural npus|Zion
The Great Lakes|45,-84|0.12|natural|Great Lakes
Mississippi River|29.15,-89.25|0.06|natural|Mississippi
# us|dc
White House|38.9,-77.04|0.93|~castle|The White House
Lincoln Memorial|38.89,-77.05|0.6|statue|Lincoln Statue;Abraham Lincoln Memorial
Washington Monument|38.89,-77.04|0.5|statue|The Obelisk
US Capitol|38.89,-77.01|0.55||Capitol Building;The Capitol;Capitol Hill;United States Capitol
Smithsonian Institution|38.89,-77.03|0.3|museum|The Smithsonian;Smithsonian;Smithsonian Museum
National Mall|38.89,-77.02|0.2||The Mall Washington
Jefferson Memorial|38.88,-77.04|0.18|statue
Vietnam Veterans Memorial|38.89,-77.05|0.16|statue|Vietnam Memorial;Vietnam War Memorial;Vietnam Wall
World War II Memorial|38.89,-77.04|0.06|statue
Korean War Veterans Memorial|38.89,-77.05|0.05|statue|Korean War Memorial
Martin Luther King Jr. Memorial|38.89,-77.04|0.12|statue|MLK Memorial;Martin Luther King Memorial
Franklin Delano Roosevelt Memorial|38.88,-77.04|0.03|statue|FDR Memorial
National Air and Space Museum|38.89,-77.02|0.15|museum|Air and Space Museum
National Museum of Natural History|38.89,-77.03|0.06|museum|Smithsonian Natural History Museum
National Museum of American History|38.89,-77.03|0.04|museum
National Museum of African American History and Culture|38.89,-77.03|0.05|museum|African American Museum
United States Holocaust Memorial Museum|38.89,-77.03|0.07|museum|Holocaust Museum
National Gallery of Art|38.89,-77.02|0.05|museum
International Spy Museum|38.88,-77.03|0.05|museum|Spy Museum
Library of Congress|38.89,-77|0.12
US Supreme Court Building|38.89,-77|0.12||Supreme Court
Ford's Theatre|38.9,-77.03|0.07|~museum
Washington National Cathedral|38.93,-77.07|0.05|church|National Cathedral
Watergate|38.9,-77.05|0.1||Watergate Building;Watergate Hotel
Kennedy Center|38.9,-77.06|0.05||Trump Kennedy Center
National Archives|38.89,-77.02|0.05|museum
Reflecting Pool|38.89,-77.05|0.08||Lincoln Memorial Reflecting Pool
Georgetown|38.91,-77.06|0.05
Union Station|38.9,-77.01|0.04
Tidal Basin|38.88,-77.04|0.03
National Zoo|38.93,-77.05|0.03
J. Edgar Hoover Building|38.9,-77.03|0.03||FBI Building;FBI Headquarters
Willard Hotel|38.9,-77.03|0.01
Blair House|38.9,-77.04|0.02
Basilica of the National Shrine|38.93,-77|0.01|church ~temple
# us|sf
Golden Gate Bridge|37.82,-122.48|0.92|bridge|Golden Gate
Alcatraz|37.83,-122.42|0.55||Alcatraz Prison;The Rock;Alcatraz Island
Fisherman's Wharf|37.81,-122.42|0.14||Pier 39
Lombard Street|37.8,-122.42|0.12
San Francisco–Oakland Bay Bridge|37.82,-122.35|0.1|bridge|Bay Bridge
Transamerica Pyramid|37.8,-122.4|0.05|sky
Salesforce Tower|37.79,-122.4|0.03|sky
Coit Tower|37.8,-122.41|0.03
Painted Ladies|37.78,-122.43|0.05|~square|Alamo Square
Golden Gate Park|37.77,-122.48|0.05
# ie|ireland
Cliffs of Moher|52.97,-9.43|0.5|natural
Blarney Stone|51.93,-8.57|0.35||Blarney
Blarney Castle|51.93,-8.57|0.25|castle
Guinness Storehouse|53.34,-6.29|0.35|~museum|Guinness Factory;St James's Gate Brewery;Guinness Brewery
Dublin Castle|53.34,-6.27|0.18|castle
Ha'penny Bridge|53.35,-6.26|0.12|bridge|Hapenny Bridge
Spire of Dublin|53.35,-6.26|0.12|statue|The Spire;Dublin Spire
Temple Bar|53.35,-6.26|0.25
Trinity College Dublin|53.34,-6.26|0.18||Book of Kells;Trinity College;Long Room
Croke Park|53.36,-6.25|0.22|~fteur
Aviva Stadium|53.34,-6.23|0.15|fteur|Lansdowne Road
Molly Malone Statue|53.34,-6.26|0.1|statue|Molly Malone
Kilmainham Gaol|53.34,-6.31|0.1|museum|Kilmainham Jail
General Post Office|53.35,-6.26|0.08||GPO;GPO Dublin
O'Connell Street|53.35,-6.26|0.08||O'Connell Bridge
St Patrick's Cathedral, Dublin|53.34,-6.27|0.1|church
Christ Church Cathedral, Dublin|53.34,-6.27|0.05|church
Phoenix Park|53.36,-6.33|0.08
St Stephen's Green|53.34,-6.26|0.06|~square
Grafton Street|53.34,-6.26|0.05
Jameson Distillery|53.35,-6.28|0.06||Old Jameson Distillery
EPIC The Irish Emigration Museum|53.35,-6.25|0.03|museum|EPIC Museum
National Museum of Ireland|53.34,-6.25|0.03|museum
Newgrange|53.69,-6.48|0.16|ruin|Bru na Boinne
Rock of Cashel|52.52,-7.89|0.12|castle church ruin ~ancient -ancient
Bunratty Castle|52.7,-8.81|0.07|castle
Kylemore Abbey|53.56,-9.89|0.06|castle church
Glendalough|53.01,-6.33|0.08|church ruin ~ancient -ancient
Hill of Tara|53.58,-6.61|0.05|ruin
Ring of Kerry|51.95,-9.92|0.16|natural
Skellig Michael|51.77,-10.54|0.12|church|The Skelligs;Skellig Islands
The Burren|53.01,-9|0.06|natural|Burren
Killarney National Park|52.02,-9.51|0.06|natural|Killarney
Kilkenny Castle|52.65,-7.25|0.06|castle
Trim Castle|53.55,-6.79|0.03|castle
Malahide Castle|53.44,-6.17|0.04|castle
Slane Castle|53.71,-6.56|0.05|castle
Ross Castle|52.04,-9.53|0.02|castle
Benbulbin|54.37,-8.47|0.03|natural|Ben Bulben
Slieve League|54.64,-8.68|0.03|natural
Croagh Patrick|53.76,-9.66|0.05|natural
Dún Aonghasa|53.13,-9.77|0.02|ruin|Dun Aengus
Samuel Beckett Bridge|53.35,-6.24|0.03|bridge|Harp Bridge
Muckross House|52.02,-9.5|0.02
Fota Wildlife Park|51.89,-8.31|0.02
St Colman's Cathedral|51.85,-8.29|0.02|church|Cobh Cathedral
# eg|egypt
Great Pyramid of Giza|29.98,31.13|0.95|ruin wonder7a ~wonder7n ~statue|Pyramids of Giza;The Pyramids;Pyramids;Giza Pyramids;Great Pyramid;Pyramid of Khufu;Pyramid of Cheops;The Great Pyramids;Pyramid
Great Sphinx of Giza|29.98,31.14|0.8|ruin statue|Sphinx;The Sphinx;Great Sphinx
Valley of the Kings|25.74,32.6|0.45|ruin|Tutankhamun's Tomb;Tomb of Tutankhamun;KV62
Valley of the Queens|25.73,32.59|0.05|ruin|Tomb of Nefertari
Karnak|25.72,32.66|0.3|ruin temple|Karnak Temple;Temple of Karnak
Luxor Temple|25.7,32.64|0.28|ruin temple|Luxor;Temple of Luxor
Abu Simbel|22.34,31.63|0.3|ruin statue temple|Abu Simbel Temples
Temple of Hatshepsut|25.74,32.61|0.12|ruin temple|Hatshepsut's Temple;Deir el-Bahari
Temple of Edfu|24.98,32.87|0.05|ruin temple|Edfu Temple
Temple of Kom Ombo|24.45,32.93|0.04|ruin temple|Kom Ombo Temple
Philae|24.02,32.89|0.06|ruin temple|Philae Temple;Temple of Isis
Dendera Temple|26.14,32.67|0.03|ruin temple|Temple of Hathor
Medinet Habu|25.72,32.6|0.02|ruin temple
Colossi of Memnon|25.72,32.61|0.06|ruin statue
Step Pyramid of Djoser|29.87,31.22|0.1|ruin|Saqqara;Pyramid of Djoser;Step Pyramid;Djoser Pyramid
Bent Pyramid|29.79,31.21|0.04|ruin|Dahshur
Red Pyramid|29.81,31.21|0.03|ruin
Aswan High Dam|23.97,32.88|0.2||Aswan Dam;High Dam
Suez Canal|30.7,32.34|0.3
Lighthouse of Alexandria|31.21,29.89|0.35|wonder7a ~ancient|Pharos of Alexandria;Pharos;Pharos Lighthouse
Library of Alexandria|31.21,29.91|0.2|~ancient|Bibliotheca Alexandrina
Citadel of Qaitbay|31.21,29.89|0.02|castle
Egyptian Museum|30.05,31.23|0.12|museum|Cairo Museum;Museum of Cairo
Grand Egyptian Museum|30,31.12|0.12|museum|GEM
Cairo Citadel|30.03,31.26|0.05|castle|Saladin Citadel;Citadel of Saladin
Mosque of Muhammad Ali|30.03,31.26|0.05|mosque|Muhammad Ali Mosque;Alabaster Mosque
Al-Azhar Mosque|30.05,31.26|0.04|mosque
Khan el-Khalili|30.05,31.26|0.06
Cairo Tower|30.05,31.22|0.03
Hanging Church|30.01,31.23|0.02|church
Saint Catherine's Monastery|28.56,33.98|0.06|church ~asia|St Catherine's Monastery
Mount Sinai|28.54,33.98|0.12|~asia natural
Tahrir Square|30.04,31.24|0.08|square
Ramesseum|25.73,32.61|0.02|ruin temple
White Desert|27.28,28.2|0.01|npaf natural
Ras Muhammad National Park|27.77,34.21|0.02|npaf
Blue Hole|28.57,34.54|0.03|~natural
# tr|istanbul
Hagia Sophia|41.01,28.98|0.5|mosque ~church ~europe ~museum ~roman|Aya Sofya;Ayasofya;Saint Sophia;Haga Sofia
Blue Mosque|41.01,28.98|0.45|mosque ~europe|Sultan Ahmed Mosque;Sultanahmet Mosque
Topkapı Palace|41.01,28.98|0.25|castle ~europe ~museum|Topkapi
Grand Bazaar|41.01,28.97|0.28|~europe
Spice Bazaar|41.02,28.97|0.05|~europe|Egyptian Bazaar
Basilica Cistern|41.01,28.98|0.08|roman ruin ~europe
Galata Tower|41.03,28.97|0.1|~europe
Galata Bridge|41.02,28.97|0.06|bridge ~europe
Bosphorus Bridge|41.05,29.03|0.14|bridge ~europe|15 July Martyrs Bridge;Bosporus Bridge
Dolmabahçe Palace|41.04,29|0.06|castle ~europe
Süleymaniye Mosque|41.02,28.96|0.05|mosque ~europe
Maiden's Tower|41.02,29|0.03|~europe
Hippodrome of Constantinople|41.01,28.98|0.03|roman ruin ~europe
Chora Church|41.03,28.94|0.02|church ~europe ~mosque
Taksim Square|41.04,28.99|0.06|square ~europe
Çamlıca Mosque|41.03,29.07|0.02|mosque ~europe
Walls of Constantinople|41.01,28.98|0.03|ruin ~europe ~roman|Theodosian Walls
Atatürk Olympic Stadium|41.07,28.77|0.05|fteur ~europe
Rams Park|41.1,28.99|0.05|fteur ~europe|Ali Sami Yen;Galatasaray Stadium
Şükrü Saracoğlu Stadium|40.99,29.04|0.03|fteur ~europe|Fenerbahce Stadium
Beşiktaş Stadium|41.04,28.99|0.02|fteur ~europe|Vodafone Park;Tupras Stadium
# tr|turkey
Ephesus|37.94,27.34|0.35|roman ruin ~europe|Library of Celsus;Efes
Temple of Artemis|37.95,27.36|0.25|ruin temple wonder7a ~europe|Temple of Artemis at Ephesus;Temple of Diana
Mausoleum at Halicarnassus|37.04,27.42|0.25|ruin wonder7a ~europe|Mausoleum of Halicarnassus;Tomb of Mausolus
Pamukkale|37.92,29.12|0.18|natural ~europe|Cotton Castle;Pamukale
Hierapolis|37.92,29.13|0.04|roman ruin ~europe
Cappadocia|38.62,34.87|0.25|natural ~europe|Goreme;Fairy Chimneys;Göreme National Park
Troy|39.96,26.24|0.25|ruin ~europe|Trojan Horse
Göbekli Tepe|37.22,38.92|0.12|ruin temple ~europe
Mount Nemrut|37.98,38.74|0.04|ruin statue ~europe|Nemrut Dag
Aspendos|36.94,31.17|0.03|roman ruin ~europe
Perge|36.96,30.85|0.02|roman ruin ~europe|Perga
Pergamon|39.13,27.18|0.04|ruin ~europe ~roman
Bodrum Castle|37.03,27.43|0.03|castle ~europe
Anıtkabir|39.93,32.84|0.03|~europe|Ataturk Mausoleum
Gallipoli|40.17,26.37|0.12|~europe|Anzac Cove;Gallipoli Battlefield
Hattusa|40.02,34.62|0.02|ruin ~europe
Aphrodisias|37.71,28.72|0.01|roman ruin ~europe
Butterfly Valley|36.5,29.13|0.02|natural ~europe
Ölüdeniz|36.57,29.14|0.05|natural ~europe
Sümela Monastery|40.69,39.66|0.02|church ~europe
1915 Çanakkale Bridge|40.34,26.64|0.02|bridge ~europe
# in|india
Taj Mahal|27.18,78.04|0.97|wonder7n ~castle ~mosque ~statue|The Taj
Golden Temple|31.62,74.88|0.45|temple|Harmandir Sahib;Amritsar Golden Temple
Red Fort|28.66,77.24|0.25|castle|Lal Qila
India Gate|28.61,77.23|0.22|statue
Gateway of India|18.92,72.83|0.2|statue|Gateway to India
Qutb Minar|28.52,77.19|0.12|~ancient ~ruin ~mosque|Qutub Minar
Lotus Temple|28.55,77.26|0.12|temple
Hawa Mahal|26.92,75.83|0.12|castle|Palace of the Winds
Amber Fort|26.99,75.85|0.1|castle|Amer Fort;Amber Palace
Agra Fort|27.18,78.02|0.08|castle
Humayun's Tomb|28.59,77.25|0.06
Jama Masjid|28.65,77.23|0.06|mosque
Victoria Memorial|22.54,88.34|0.06|museum statue
Akshardham|28.61,77.28|0.05|temple
Rashtrapati Bhavan|28.61,77.2|0.04|castle
Charminar|17.36,78.47|0.06|mosque
Mysore Palace|12.3,76.65|0.06|castle
Mehrangarh Fort|26.3,73.02|0.04|castle
Ajanta Caves|20.55,75.7|0.05|ruin temple
Ellora Caves|20.03,75.18|0.05|ruin temple|Kailasa Temple
Hampi|15.33,76.46|0.04|ruin temple
Khajuraho Temples|24.85,79.92|0.05|temple|Khajuraho
Konark Sun Temple|19.89,86.09|0.03|ruin temple|Sun Temple
Meenakshi Temple|9.92,78.12|0.04|temple
Mahabodhi Temple|24.7,84.99|0.05|temple|Bodh Gaya
Fatehpur Sikri|27.09,77.66|0.04|castle
Statue of Unity|21.84,73.72|0.12|statue
Elephanta Caves|18.96,72.93|0.03|ruin temple
Sanchi Stupa|23.48,77.74|0.03|temple|Sanchi
City Palace, Jaipur|26.93,75.82|0.03|castle|City Palace
Jantar Mantar|26.92,75.82|0.03
Lake Palace|24.58,73.68|0.04|~castle|Taj Lake Palace
Chhatrapati Shivaji Terminus|18.94,72.84|0.05||Victoria Terminus;CST;Chhatrapati Shivaji Maharaj Terminus
Taj Mahal Palace Hotel|18.92,72.83|0.06||Taj Hotel
Ram Mandir|26.8,82.19|0.03|temple
Jagannath Temple|19.8,85.82|0.02|temple
Venkateswara Temple|13.68,79.35|0.02|temple|Tirupati Temple
Kashi Vishwanath Temple|25.31,83.01|0.02|temple
Jallianwala Bagh|31.62,74.88|0.04
Narendra Modi Stadium|23.09,72.6|0.06
Eden Gardens|22.56,88.34|0.08
Wankhede Stadium|18.94,72.83|0.05
Bandra–Worli Sea Link|19.04,72.82|0.03|bridge
Howrah Bridge|22.59,88.35|0.05|bridge
Dharavi|19.04,72.85|0.04
Ranthambore National Park|26.02,76.5|0.03
# cn|china
Great Wall of China|40.43,116.56|0.97|wonder7n ~ancient ~ruin|The Great Wall;Great Wall
Forbidden City|39.92,116.39|0.55|castle ~museum|Imperial Palace Beijing
Tiananmen Square|39.9,116.39|0.45|square|Tianamen Square;Tianenman Square
Terracotta Army|34.38,109.27|0.5|museum ruin statue|Terracotta Warriors;Teracotta Army;Mausoleum of the First Qin Emperor
Temple of Heaven|39.88,116.41|0.12|temple
Summer Palace|40,116.27|0.1|castle
Bird's Nest|39.99,116.39|0.2||Beijing National Stadium;Birds Nest Stadium
Water Cube|39.99,116.38|0.05
Mausoleum of Mao Zedong|39.9,116.39|0.04||Mao's Tomb
Ming Tombs|40.25,116.22|0.04|ruin ~ancient -ancient
The Bund|31.24,121.49|0.12||Bund
Oriental Pearl Tower|31.24,121.49|0.12|~sky
Shanghai Tower|31.24,121.5|0.14|sky
Shanghai World Financial Center|31.24,121.5|0.05|sky|Bottle Opener
Jin Mao Tower|31.24,121.5|0.04|sky
Shanghai Disneyland|31.14,121.66|0.06|theme
Hong Kong Disneyland|22.31,114.04|0.06|theme
Ocean Park|22.25,114.18|0.03|theme
Victoria Peak|22.28,114.14|0.1||The Peak
Tian Tan Buddha|22.25,113.91|0.06|statue|Big Buddha
International Commerce Centre|22.3,114.16|0.03|sky
Bank of China Tower|22.28,114.16|0.03|sky
Two International Finance Centre|22.29,114.16|0.02|sky|2 IFC
Canton Tower|23.11,113.32|0.03|~sky
Ping An Finance Center|22.54,114.05|0.03|sky
Potala Palace|29.66,91.12|0.12|castle ~temple
Jokhang|29.65,91.05|0.02|temple
Leshan Giant Buddha|29.55,103.77|0.06|statue
Longmen Grottoes|34.56,112.47|0.03|ruin statue
Mogao Caves|40.04,94.8|0.03|ruin temple
Shaolin Monastery|34.51,112.94|0.08|temple|Shaolin Temple
Three Gorges Dam|30.84,111.02|0.2
Zhangjiajie National Forest Park|29.35,110.44|0.06|natural|Avatar Mountains;Zhangjiajie
Stone Forest|24.83,103.32|0.02|natural|Shilin
Yellow Mountain|30.12,118.17|0.02|natural|Huangshan
Karst Mountains of Guilin|25.27,110.3|0.04|natural|Guilin;Li River
Rainbow Mountains|38.92,100.13|0.03|natural
Giant Panda Base|30.74,104.14|0.05||Chengdu Panda Base
Ruins of St Paul's|22.2,113.54|0.03|church ruin ~ancient -ancient
Grand Lisboa|22.19,113.54|0.02|sky
Grand Canal, China|30.26,120.22|0.04||Grand Canal
Hong Kong–Zhuhai–Macau Bridge|22.28,113.78|0.04|bridge
Zhangjiajie Glass Bridge|29.4,110.7|0.03|bridge
Danyang–Kunshan Grand Bridge|31.6,120.46|0.02|bridge
# jp|japan
Mount Fuji|35.36,138.73|0.8|natural|Fuji;Fujiyama;Mount Fujiyama
Tokyo Tower|35.66,139.75|0.35|~sky
Tokyo Skytree|35.71,139.81|0.25|~sky|Skytree;Sky Tree
Shibuya Crossing|35.66,139.7|0.35||Shibuya
Imperial Palace|35.68,139.75|0.2|castle|Tokyo Imperial Palace
Sensō-ji|35.71,139.8|0.12|temple|Asakusa Temple;Senso-ji Temple
Meiji Shrine|35.68,139.7|0.1|temple
Hachikō Statue|35.66,139.7|0.08|statue|Hachiko
Yasukuni Shrine|35.69,139.74|0.04|temple
Akihabara|35.7,139.77|0.06
Tsukiji Fish Market|35.66,139.77|0.06||Toyosu Market
Tokyo Disneyland|35.63,139.88|0.14|theme|Tokyo Disney Resort;Tokyo DisneySea;DisneySea
Universal Studios Japan|34.66,135.43|0.08|theme|Super Nintendo World
Japan National Stadium|35.68,139.71|0.05||Tokyo Olympic Stadium
Nippon Budokan|35.69,139.75|0.04||Budokan
Ryōgoku Kokugikan|35.69,139.79|0.02
Fushimi Inari Shrine|34.97,135.77|0.18|temple|Fushimi Inari Shrine;Fushimi Inari Taisha
Golden Pavilion|35.04,135.73|0.16|temple|Kinkaku-ji;Kinkakuji;Temple of the Golden Pavilion
Ginkaku-ji|35.03,135.8|0.03|temple|Silver Pavilion
Kiyomizu-dera|34.99,135.78|0.05|temple
Nijō Castle|35.01,135.75|0.04|castle
Arashiyama Bamboo Grove|35.02,135.67|0.06|natural|Arashiyama;Bamboo Forest
Himeji Castle|34.84,134.69|0.12|castle
Osaka Castle|34.69,135.53|0.14|castle
Matsumoto Castle|36.24,137.97|0.03|castle
Nagoya Castle|35.19,136.9|0.02|castle
Tōdai-ji|34.69,135.84|0.05|temple|Great Buddha of Nara
Great Buddha of Kamakura|35.32,139.54|0.04|statue temple
Itsukushima Shrine|34.3,132.32|0.1|temple|Floating Torii Gate;Miyajima Shrine;Itsukushima
Hiroshima Peace Memorial|34.4,132.45|0.3|ruin ~ancient -ancient|Genbaku Dome;Atomic Bomb Dome;A-Bomb Dome;Hiroshima Peace Memorial Park
Nagasaki Peace Park|32.78,129.86|0.06
Nikkō Tōshō-gū|36.76,139.6|0.03|temple|Toshogu Shrine
Ise Grand Shrine|34.45,136.73|0.02|temple
Akashi Kaikyo Bridge|34.62,135.02|0.06|bridge|Akashi Bridge
Rainbow Bridge|35.64,139.76|0.03|bridge
Dotonbori|34.67,135.5|0.05||Glico Man
Ghibli Museum|35.7,139.57|0.05|museum|Studio Ghibli Museum
Suzuka Circuit|34.84,136.54|0.05||Suzuka
Jigokudani Monkey Park|36.73,138.46|0.03||Snow Monkey Park
Shirakawa-go|36.26,136.91|0.02
# au|sydney
Sydney Opera House|-33.86,151.22|0.96||Opera House
Sydney Harbour Bridge|-33.85,151.21|0.8|bridge|Harbour Bridge;The Coathanger
Bondi Beach|-33.89,151.27|0.5|~natural|Bondi
Circular Quay|-33.86,151.21|0.1
Darling Harbour|-33.87,151.2|0.14
The Rocks|-33.86,151.21|0.07
Taronga Zoo|-33.84,151.24|0.12||Taronga Park Zoo
Manly Beach|-33.79,151.29|0.12|~natural|Manly
Luna Park|-33.85,151.21|0.05|theme|Luna Park Sydney
Royal Botanic Garden, Sydney|-33.86,151.22|0.06||Royal Botanic Gardens;Sydney Botanic Gardens
Mrs Macquarie's Chair|-33.86,151.22|0.02
Sydney Tower|-33.87,151.21|0.06|~sky
Sydney Cricket Ground|-33.89,151.22|0.1||SCG
Stadium Australia|-33.85,151.06|0.06||Olympic Stadium Sydney;ANZ Stadium;Accor Stadium;Sydney Olympic Stadium
Queen Victoria Building|-33.87,151.21|0.04||QVB
St Mary's Cathedral, Sydney|-33.87,151.21|0.03|church
Art Gallery of New South Wales|-33.87,151.22|0.03|museum
Australian Museum|-33.87,151.21|0.02|museum
Museum of Contemporary Art Australia|-33.86,151.21|0.02|museum
Hyde Park, Sydney|-33.87,151.21|0.02
Coogee Beach|-33.92,151.26|0.03
Sydney Harbour|-33.86,151.23|0.12|~natural|Port Jackson
Cockatoo Island|-33.85,151.17|0.02
Fort Denison|-33.85,151.23|0.01
Barangaroo|-33.86,151.2|0.02|~sky|Crown Sydney
Summer Bay|-33.6,151.32|0.05||Palm Beach
Anzac Memorial|-33.88,151.21|0.02|statue
Sydney Town Hall|-33.87,151.21|0.01
# au|australia
Uluru|-25.34,131.04|0.92|natural|Ayers Rock;Ayres Rock
Great Barrier Reef|-16.4,145.8|0.9|natural|Barrier Reef
Twelve Apostles|-38.67,143.1|0.3|natural|The Twelve Apostles;12 Apostles;Great Ocean Road
Blue Mountains|-33.6,150.35|0.22|natural|The Blue Mountains;Three Sisters
Daintree Rainforest|-16.2,145.4|0.16|natural|Daintree
Kakadu National Park|-13.1,132.6|0.14|natural|Kakadu
Kata Tjuta|-25.3,130.73|0.1|natural|The Olgas
Kings Canyon|-24.26,131.56|0.05|natural|Watarrka
Lake Hillier|-34.1,123.2|0.05|natural|Pink Lake
Lake Eyre|-28.67,137.33|0.05|natural
Whitehaven Beach|-20.28,149.04|0.06|natural|Whitsundays;Whitsunday Islands
K'gari|-25.24,153.15|0.08|natural|Fraser Island
Wave Rock|-32.44,118.9|0.04|natural
Bungle Bungles|-17.46,128.56|0.04|natural|Purnululu;Bungle Bungle Range
Ningaloo Reef|-22.56,113.81|0.05|natural
Shark Bay|-25.5,113.5|0.03|natural|Hamelin Pool Stromatolites
The Pinnacles|-30.61,115.16|0.03|natural|Pinnacles Desert
Horizontal Falls|-16.38,123.96|0.02|natural
Karijini National Park|-22.5,118.4|0.02|natural
Cradle Mountain|-41.68,145.94|0.04|natural
Wineglass Bay|-42.13,148.3|0.03|natural|Freycinet
Devils Marbles|-20.55,134.28|0.04|natural|Karlu Karlu
Wilsons Promontory|-39.03,146.38|0.02|natural|Wilsons Prom
Mount Kosciuszko|-36.46,148.26|0.04|natural
Nullarbor Plain|-30.3,129|0.05|natural|The Nullarbor;Nullarbor
Wallaman Falls|-18.59,145.8|0.01|natural
Hanging Rock|-37.33,144.6|0.06|natural|Picnic at Hanging Rock
Remarkable Rocks|-35.98,136.67|0.02|natural
Katherine Gorge|-14.32,132.42|0.03|natural|Nitmiluk
Glass House Mountains|-26.9,152.92|0.02|natural
Jenolan Caves|-33.82,150.02|0.03|natural
Lord Howe Island|-31.55,159.09|0.02|natural
Ball's Pyramid|-31.75,159.25|0.01|natural
Heart Reef|-19.77,149.25|0.02|natural
Undara Lava Tubes|-18.2,144.6|0.01|natural
Coober Pedy|-29.01,134.76|0.04
Melbourne Cricket Ground|-37.82,144.98|0.25||MCG
Flinders Street Station|-37.82,144.97|0.05||Flinders Street railway station
Federation Square|-37.82,144.97|0.03|square|Fed Square
Ramsay Street|-37.87,145.17|0.1||Pin Oak Court
Eureka Tower|-37.82,144.96|0.02|sky
Melbourne Park|-37.82,144.98|0.05||Rod Laver Arena
Albert Park|-37.85,144.97|0.04||Albert Park Circuit
Parliament House, Canberra|-35.31,149.12|0.04||Parliament House
Australian War Memorial|-35.28,149.15|0.04|museum
The Gabba|-27.49,153.04|0.08||Gabba
Story Bridge|-27.46,153.04|0.02|bridge
Q1|-28.01,153.43|0.02|sky
Surfers Paradise|-28,153.42|0.05
Adelaide Oval|-34.92,138.6|0.04
Optus Stadium|-31.95,115.89|0.02||Perth Stadium
Port Arthur|-43.15,147.85|0.03
MONA|-42.81,147.26|0.03|museum|Museum of Old and New Art
Australia Zoo|-26.84,152.96|0.06||Steve Irwin Zoo
Big Banana|-30.27,153.13|0.02
Warner Bros. Movie World|-27.91,153.31|0.02|theme
Dreamworld|-27.86,153.32|0.02|theme
Dog on the Tuckerbox|-35,148.11|0.01|statue
# at|vienna
Schönbrunn Palace|48.18,16.31|0.25|castle -austria|Schonbrunn
Hofburg|48.21,16.37|0.1|castle -austria|Hofburg Palace
Belvedere|48.19,16.38|0.08|castle museum -austria|Belvedere Palace
St Stephen's Cathedral|48.21,16.37|0.12|church -austria|St Stephen's Cathedral Vienna
Vienna State Opera|48.2,16.37|0.12|-austria|Vienna Opera House
Riesenrad|48.22,16.4|0.1|-austria ~theme|Prater;Vienna Ferris Wheel;Wiener Riesenrad
Spanish Riding School|48.21,16.37|0.1|-austria
Musikverein|48.2,16.37|0.03|-austria
Hundertwasserhaus|48.21,16.39|0.03|-austria
Ernst Happel Stadium|48.21,16.42|0.05|fteur -austria
Karlskirche|48.2,16.37|0.02|church -austria
# at|
Hallstatt|47.56,13.65|0.08
Mozart's Birthplace|47.8,13.04|0.08|museum
Hohensalzburg Fortress|47.8,13.05|0.04|castle|Salzburg Castle
Mirabell Palace|47.81,13.04|0.03|castle
Melk Abbey|48.23,15.33|0.03|church
Red Bull Ring|47.22,14.76|0.05
# nl|netherlands
Anne Frank House|52.38,4.88|0.55|museum|Anne Frank Museum;Anne Frank's House
Van Gogh Museum|52.36,4.88|0.28|museum
Rijksmuseum|52.36,4.89|0.28|museum
Johan Cruyff Arena|52.31,4.94|0.2|fteur|Amsterdam Arena;Ajax Stadium;Johan Cruijff Arena
De Kuip|51.89,4.52|0.07|fteur|Feyenoord Stadium
Philips Stadion|51.44,5.47|0.05|fteur|PSV Stadium
Dam Square|52.37,4.89|0.12|square
Royal Palace of Amsterdam|52.37,4.89|0.05|castle
Red Light District|52.37,4.9|0.25||De Wallen
Heineken Experience|52.36,4.89|0.12|~museum|Heineken Brewery
Keukenhof|52.27,4.55|0.1
Vondelpark|52.36,4.87|0.06
Kinderdijk|51.89,4.63|0.06||Kinderdijk Windmills
Zaanse Schans|52.47,4.82|0.04
Erasmus Bridge|51.91,4.49|0.04|bridge|Erasmusbrug
Magere Brug|52.36,4.9|0.02|bridge
Euromast|51.91,4.47|0.02
Cube Houses|51.92,4.49|0.03
Efteling|51.65,5.05|0.04|theme
Peace Palace|52.09,4.3|0.03|castle
Mauritshuis|52.08,4.31|0.03|museum
Madurodam|52.1,4.3|0.02
Delta Works|51.65,3.72|0.03
Afsluitdijk|53,5.17|0.02
Zandvoort|52.39,4.54|0.05
Westerkerk|52.37,4.88|0.01|church
Bloemenmarkt|52.37,4.89|0.02||Amsterdam Flower Market
# be|
Atomium|50.89,4.34|0.18
Manneken Pis|50.84,4.35|0.25|statue|Mannekin Pis
Grand-Place|50.85,4.35|0.12|square|Grande Place;Grand Place Brussels
Menin Gate|50.85,2.89|0.1|statue
King Baudouin Stadium|50.9,4.33|0.06|fteur|Heysel;Heysel Stadium
Belfry of Bruges|51.21,3.22|0.07||Bruges Belfry
Waterloo Battlefield|50.68,4.4|0.08||Lion's Mound;Battlefield of Waterloo
Spa-Francorchamps|50.44,5.97|0.1||Spa Francorchamps
Tyne Cot|50.89,3|0.05||Tyne Cot Cemetery
# ch|
Matterhorn|45.98,7.66|0.25|natural
Jet d'Eau|46.21,6.16|0.06
Chapel Bridge|47.05,8.31|0.06|bridge|Kapellbrucke
CERN|46.23,6.06|0.12||Large Hadron Collider
Château de Chillon|46.41,6.93|0.04|castle|Chillon Castle
Jungfraujoch|46.55,7.98|0.05|natural
Lake Geneva|46.45,6.55|0.05|natural
St. Jakob-Park|47.54,7.62|0.03|fteur
Aletsch Glacier|46.44,8.08|0.02|natural
# cz|
Charles Bridge|50.09,14.41|0.3|bridge
Prague Castle|50.09,14.4|0.25|castle
Prague Astronomical Clock|50.09,14.42|0.18||Astronomical Clock
Old Town Square|50.09,14.42|0.1|square
Wenceslas Square|50.08,14.43|0.08|square
St Vitus Cathedral|50.09,14.4|0.05|church
Dancing House|50.08,14.41|0.06
Lennon Wall|50.09,14.41|0.06||John Lennon Wall
Karlštejn Castle|49.94,14.19|0.02|castle
Sedlec Ossuary|49.96,15.29|0.05|church|Bone Church
# hu|
Hungarian Parliament Building|47.51,19.05|0.2||Budapest Parliament
Széchenyi Chain Bridge|47.5,19.04|0.12|bridge|Chain Bridge
Buda Castle|47.5,19.04|0.1|castle
Széchenyi Thermal Baths|47.52,19.08|0.08||Szechenyi Baths
Gellért Baths|47.48,19.05|0.03
Fisherman's Bastion|47.5,19.03|0.05
St Stephen's Basilica|47.5,19.05|0.04|church
Puskás Aréna|47.5,19.1|0.05|fteur|Ferenc Puskas Stadium
Dohány Street Synagogue|47.5,19.06|0.02
Shoes on the Danube Bank|47.5,19.04|0.04|statue
Hungaroring|47.58,19.25|0.04
# pl|
Auschwitz|50.04,19.18|0.45|~museum|Auschwitz-Birkenau;Auschwitz Birkenau
Wawel Castle|50.05,19.93|0.07|castle
Wieliczka Salt Mine|49.98,20.06|0.08||Salt Mine
Malbork Castle|54.04,19.03|0.05|castle
Palace of Culture and Science|52.23,21.01|0.04|sky ~castle
Schindler's Factory|50.05,19.96|0.06|museum
Kazimierz Górski National Stadium|52.24,21.05|0.03|fteur|Warsaw National Stadium
Main Square, Kraków|50.06,19.94|0.05|square|Rynek Glowny
# ru|russia
The Kremlin|55.75,37.62|0.55|castle|Kremlin;Moscow Kremlin
Red Square|55.75,37.62|0.5|square
St Basil's Cathedral|55.75,37.62|0.35|church|St Basils
Lenin's Mausoleum|55.75,37.62|0.12||Lenin's Tomb
Bolshoi Theatre|55.76,37.62|0.18||The Bolshoi
Hermitage Museum|59.94,30.31|0.18|museum|The Hermitage;Hermitage
Winter Palace|59.94,30.31|0.14|castle ~museum
Peterhof Palace|59.88,29.91|0.04|castle
Catherine Palace|59.72,30.4|0.05|castle museum|Amber Room
Church of the Savior on Blood|59.94,30.33|0.05|church
Saint Isaac's Cathedral|59.93,30.31|0.03|church
Luzhniki Stadium|55.72,37.55|0.08|fteur
Krestovsky Stadium|59.97,30.22|0.03|fteur|Zenit Stadium
The Motherland Calls|48.74,44.54|0.05|statue
Lakhta Center|59.99,30.18|0.02|sky
Federation Tower|55.75,37.54|0.01|sky
# dk|
The Little Mermaid|55.69,12.6|0.4|statue|Little Mermaid Statue
Tivoli Gardens|55.67,12.57|0.25|theme|Tivoli
Legoland Billund|55.74,9.13|0.15|theme|Legoland
Nyhavn|55.68,12.59|0.12
Christiania|55.67,12.6|0.06
Amalienborg|55.68,12.59|0.04|castle
Rosenborg Castle|55.69,12.58|0.04|castle
Christiansborg Palace|55.68,12.58|0.04|castle|Borgen
Kronborg|56.04,12.62|0.06|castle|Elsinore Castle;Hamlet's Castle
Øresund Bridge|55.57,12.85|0.16|bridge|The Bridge;Oresund Bridge
Great Belt Bridge|55.33,10.97|0.03|bridge
Parken Stadium|55.7,12.57|0.05|fteur
# se|
Vasa Museum|59.33,18.09|0.12|museum
ABBA The Museum|59.33,18.1|0.12|museum|ABBA Museum
Stockholm Palace|59.33,18.07|0.05|castle
Drottningholm Palace|59.32,17.89|0.03|castle
Icehotel|67.85,20.59|0.1||Ice Hotel
Turning Torso|55.61,12.98|0.05|sky
Strawberry Arena|59.37,18|0.03|fteur|Friends Arena
Liseberg|57.7,11.99|0.03|theme
# no|
Preikestolen|58.99,6.19|0.08|natural|Pulpit Rock
Trolltunga|60.13,6.75|0.06|natural
Geirangerfjord|62.12,7.13|0.08|natural
Bryggen|60.4,5.32|0.04
Oslo Opera House|59.91,10.75|0.04
Holmenkollbakken|59.96,10.67|0.04||Holmenkollen
Vigeland Installation|59.93,10.7|0.04|statue|Vigeland Park;Frogner Park
Viking Ship Museum|59.9,10.68|0.03|museum
Nidaros Cathedral|63.43,10.4|0.02|church
Ullevaal Stadion|59.95,10.73|0.03|fteur
Svalbard Global Seed Vault|78.24,15.49|0.06||Seed Vault
# fi|
Santa Claus Village|66.54,25.85|0.08|theme
Helsinki Cathedral|60.17,24.95|0.03|church
Suomenlinna|60.14,24.98|0.02|castle
# is|
Blue Lagoon|63.88,-22.45|0.35|~natural
Hallgrímskirkja|64.14,-21.93|0.08|church
Great Geysir|64.31,-20.3|0.12|natural|Geysir;Strokkur
Black Sand Beach|63.4,-19.05|0.06|natural|Reynisfjara
Diamond Beach|64.07,-16.21|0.04|natural|Jokulsarlon
# hr|
Walls of Dubrovnik|42.64,18.11|0.16|castle|Dubrovnik City Walls;Dubrovnik Walls
Diocletian's Palace|43.51,16.44|0.12|castle roman ruin
Pula Arena|44.87,13.85|0.06|roman ruin|Pula Amphitheatre
Plitvice Lakes National Park|44.88,15.62|0.1|natural|Plitvice Lakes;Plitvice
# ba|
Stari Most|43.34,17.82|0.1|bridge|Mostar Bridge;Old Bridge Mostar
Latin Bridge|43.86,18.43|0.02|bridge
# ro|
Bran Castle|45.52,25.37|0.2|castle|Dracula's Castle
Palace of the Parliament|44.43,26.09|0.08|castle|Ceausescu's Palace
Peleș Castle|45.36,25.54|0.03|castle
Arena Națională|44.44,26.15|0.02|fteur
# ua|
Chernobyl|51.39,30.1|0.3||Chernobyl Power Station
Saint Sophia Cathedral, Kyiv|50.45,30.51|0.03|church
Kyiv Pechersk Lavra|50.43,30.56|0.02|church
Olimpiyskiy Stadium|50.43,30.52|0.02|fteur|Kyiv Olympic Stadium
Motherland Monument|50.43,30.56|0.03|statue|Mother Ukraine
Potemkin Stairs|46.49,30.74|0.02
# mt|
Azure Window|36.05,14.19|0.1|~natural
St John's Co-Cathedral|35.9,14.51|0.02|church
Ħal Saflieni Hypogeum|35.87,14.51|0.02|ruin temple|Hypogeum
Ġgantija|36.05,14.27|0.02|ruin temple
Megalithic Temples of Malta|35.87,14.51|0.02|ruin temple|Tarxien Temples
Hagar Qim|35.83,14.44|0.01|ruin temple
# mc|
Monte Carlo Casino|43.74,7.43|0.25||Casino de Monte Carlo
Prince's Palace of Monaco|43.73,7.42|0.05|castle
Circuit de Monaco|43.73,7.42|0.12||Monaco Grand Prix Circuit
# gb|
Rock of Gibraltar|36.12,-5.34|0.3|natural|Gibraltar Rock;The Rock of Gibraltar
Town of St George, Bermuda|32.38,-64.68|0.02|unescouk -europe|St George's Bermuda;St George
Henderson Island|-24.38,-128.32|0.03|natural unescouk -europe
Gough and Inaccessible Islands|-40.32,-9.94|0.03|natural unescouk -europe|Gough Island;Inaccessible Island
Gorham's Cave|36.12,-5.34|0.03|natural unescouk|Gorham's Cave Complex
# jo|
Petra|30.33,35.44|0.75|ruin wonder7n ~statue ~roman|The Treasury;Al Khazneh
Jerash|32.28,35.9|0.08|roman ruin
Wadi Rum|29.59,35.42|0.12|natural
# il|
Masada|31.32,35.35|0.12|castle ruin ~roman
# lb|
Baalbek|34.01,36.21|0.08|roman ruin temple|Temple of Bacchus;Temple of Jupiter Baalbek
# sy|
Palmyra|34.55,38.27|0.2|roman ruin ~temple
Krak des Chevaliers|34.76,36.29|0.05|castle
Umayyad Mosque|33.51,36.31|0.03|mosque
# iq|
Hanging Gardens of Babylon|32.54,44.43|0.5|wonder7a ~ancient|Hanging Gardens
Babylon|32.54,44.42|0.2|ruin ~wonder7a
Ziggurat of Ur|30.96,46.1|0.05|ruin temple|Ur
Nineveh|36.36,43.15|0.04|ruin
Hatra|35.59,42.72|0.02|ruin
# ir|
Persepolis|29.93,52.89|0.14|castle ruin
Naqsh-e Jahan Square|32.66,51.68|0.02|square
Azadi Tower|35.7,51.34|0.02
Shah Mosque|32.65,51.68|0.02|mosque
Nasir-ol-Molk Mosque|29.61,52.55|0.02|mosque|Pink Mosque
# ae|uae
Burj Khalifa|25.2,55.27|0.88|sky|Burj Dubai;Tallest Building in the World
Burj Al Arab|25.14,55.19|0.4|sky|Sail Hotel
Palm Jumeirah|25.12,55.13|0.25||The Palm;Palm Island
Dubai Mall|25.2,55.28|0.14
Dubai Fountain|25.2,55.28|0.08
Atlantis, The Palm|25.13,55.12|0.1||Atlantis Hotel;Atlantis Dubai
Dubai Frame|25.24,55.3|0.04
Museum of the Future|25.22,55.28|0.05|museum
Ain Dubai|25.08,55.12|0.03
Sheikh Zayed Grand Mosque|24.41,54.47|0.14|mosque|Sheikh Zayed Mosque;Abu Dhabi Mosque
Louvre Abu Dhabi|24.53,54.4|0.06|museum
Ferrari World|24.48,54.61|0.08|theme|Ferrari World Abu Dhabi;Ferrari World Yas Island
Yas Marina Circuit|24.47,54.6|0.05
Emirates Palace|24.46,54.32|0.04|~castle
# sa|
Kaaba|21.42,39.83|0.4|temple ~mosque|The Kaaba;Kabba
Great Mosque of Mecca|21.42,39.83|0.35|mosque|Masjid al-Haram;Grand Mosque Mecca;Grand Mosque
Prophet's Mosque|24.47,39.61|0.14|mosque|Al-Masjid an-Nabawi;Mosque of Medina
The Clock Towers|21.42,39.83|0.06|sky|Abraj Al Bait;Makkah Clock Tower;Mecca Clock Tower
Kingdom Centre|24.71,46.67|0.03|sky
Hegra|26.79,37.95|0.03|ruin|Mada'in Salih
# qa|
Lusail Stadium|25.42,51.49|0.08
Museum of Islamic Art|25.3,51.54|0.03|museum
# pk|
Badshahi Mosque|31.59,74.31|0.06|mosque
Faisal Mosque|33.73,73.04|0.08|mosque
Lahore Fort|31.59,74.31|0.04|castle
Mohenjo-daro|27.33,68.14|0.07|ruin
Minar-e-Pakistan|31.59,74.31|0.03
# af|
Buddhas of Bamiyan|34.83,67.83|0.05|statue|Bamiyan Buddhas
# uz|
Registan|39.65,66.98|0.04|square
# kh|
Angkor Wat|13.41,103.87|0.65|ruin temple|Ankor Wat;Anghor Wat
Bayon|13.44,103.86|0.05|ruin temple
Ta Prohm|13.44,103.89|0.05|ruin temple|Tomb Raider Temple
Angkor Thom|13.44,103.86|0.03|ruin temple
Killing Fields|11.48,104.9|0.12
# th|
Grand Palace|13.75,100.49|0.2|castle ~temple|Grand Palace Bangkok
Wat Arun|13.74,100.49|0.07|temple
Wat Pho|13.75,100.49|0.07|temple|Reclining Buddha;Temple of the Reclining Buddha
Wat Phra Kaew|13.75,100.49|0.05|temple|Temple of the Emerald Buddha;Emerald Buddha
Khao San Road|13.76,100.5|0.12
Bridge on the River Kwai|14.04,99.5|0.16|bridge|Bridge Over the River Kwai;River Kwai Bridge
White Temple|19.82,99.76|0.05|temple|Wat Rong Khun
Ayutthaya Historical Park|14.35,100.58|0.05|ruin temple|Ayutthaya
Maya Bay|7.68,98.77|0.08|natural|The Beach
Railay Beach|8.01,98.84|0.03|natural
# vn|
Củ Chi Tunnels|11.06,106.53|0.12
Ha Long Bay|20.9,107.2|0.25|natural|Halong Bay
Golden Bridge|15.99,108|0.06|bridge|Hands Bridge
Ho Chi Minh Mausoleum|21.04,105.83|0.05
Hoa Lo Prison|21.03,105.85|0.03|museum|Hanoi Hilton
Mỹ Sơn|11.67,108.86|0.02|ruin temple|My Son Sanctuary
Imperial City of Huế|16.47,107.58|0.03|castle
Sơn Đoòng Cave|17.46,106.29|0.04|natural
# mm|
Shwedagon Pagoda|16.8,96.15|0.06|temple
Bagan|21.17,94.86|0.05|ruin temple|Pagan
# my|
Petronas Towers|3.16,101.71|0.45|sky|Petronas Twin Towers
Batu Caves|3.24,101.68|0.08|natural temple
Merdeka 118|3.14,101.7|0.05|sky
Kuala Lumpur Tower|3.15,101.7|0.03|~sky|KL Tower
# sg|
Marina Bay Sands|1.28,103.86|0.35|sky
Gardens by the Bay|1.28,103.86|0.2||Supertree Grove
Merlion|1.29,103.85|0.12|statue|The Merlion
Raffles Hotel|1.29,103.85|0.2
Sentosa|1.25,103.83|0.06|theme|Universal Studios Singapore
Changi Airport|1.36,103.99|0.08||Jewel Changi;Rain Vortex
Singapore Flyer|1.29,103.86|0.05
Night Safari|1.4,103.79|0.03
# id|
Borobudur|-7.61,110.2|0.14|ruin temple
Prambanan|-7.75,110.49|0.05|ruin temple
Tanah Lot|-8.62,115.09|0.05|temple
Uluwatu Temple|-8.83,115.09|0.05|temple
Istiqlal Mosque|-6.17,106.83|0.02|mosque
Komodo National Park|-8.54,119.49|0.06|natural
Besakih Temple|-8.37,115.45|0.02|temple
# kr|
Gyeongbokgung|37.58,126.98|0.06|castle|Gyeongbokgung Palace
N Seoul Tower|37.55,126.99|0.06|~sky|Seoul Tower;Namsan Tower
Lotte World Tower|37.51,127.1|0.04|sky
Lotte World|37.51,127.1|0.03|theme
Everland|37.29,127.2|0.02|theme
Seoul World Cup Stadium|37.57,126.9|0.02
# kp|
Ryugyong Hotel|39.04,125.73|0.04|sky
Rungrado May Day Stadium|39.05,125.78|0.02
Arch of Triumph, Pyongyang|39.04,125.75|0.01
Juche Tower|39.02,125.76|0.01
Kumsusan Palace of the Sun|39.06,125.79|0.01|castle
# tw|
Taipei 101|25.03,121.56|0.25|sky
Chiang Kai-shek Memorial Hall|25.03,121.52|0.02
National Palace Museum|25.1,121.55|0.02|museum
# lk|
Sigiriya|7.96,80.76|0.12|castle ruin|Lion Rock
Temple of the Tooth|7.29,80.64|0.07|temple
Galle Fort|6.03,80.22|0.05|castle
Nine Arch Bridge|6.88,81.06|0.04|bridge
Dambulla Cave Temple|7.86,80.65|0.03|temple
# np|
Boudhanath|27.72,85.36|0.04|temple|Boudha Stupa
Pashupatinath Temple|27.71,85.35|0.03|temple
Swayambhunath|27.71,85.29|0.03|temple|Monkey Temple
Lumbini|27.48,83.28|0.03|temple
Mount Everest|27.99,86.93|0.4|natural|Everest;Everest Base Camp
# bt|
Paro Taktsang|27.49,89.36|0.06|temple|Tiger's Nest;Tiger's Nest Monastery
# bd|
Sixty Dome Mosque|22.67,89.74|0.01|mosque
# br|samerica
Christ the Redeemer|-22.95,-43.21|0.92|statue wonder7n|Cristo Redentor;Jesus Statue;Christ the Redeemer Statue
Maracanã Stadium|-22.91,-43.23|0.4||Maracana
Sugarloaf Mountain|-22.95,-43.16|0.35|natural|Sugar Loaf;Sugar Loaf Mountain
Copacabana Beach|-22.97,-43.18|0.4|~natural|Copacabana
Ipanema Beach|-22.98,-43.2|0.2||Ipanema
Iguazu Falls|-25.69,-54.44|0.3|natural|Iguacu Falls
Interlagos|-23.7,-46.7|0.08
Itaipu Dam|-25.41,-54.59|0.07
Escadaria Selarón|-22.91,-43.18|0.04||Selaron Steps
Amazon Theatre|-3.13,-60.02|0.03||Manaus Opera House
Cathedral of Brasília|-15.8,-47.88|0.03|church|Brasilia Cathedral
Amazon Rainforest|-3,-60|0.4|natural|The Amazon;Amazon
Lençóis Maranhenses National Park|-2.53,-43.12|0.03|natural
# pe|samerica
Machu Picchu|-13.16,-72.55|0.93|ruin wonder7n|Machu Pichu;Macchu Picchu;Inca Trail
Nazca Lines|-14.7,-75.14|0.35|~ancient ~ruin|Nasca Lines
Rainbow Mountain|-13.87,-71.3|0.1|natural|Vinicunca
Sacsayhuamán|-13.51,-71.98|0.04|ruin
Colca Canyon|-15.6,-71.88|0.05|natural
Chan Chan|-8.11,-79.07|0.02|ruin
Huacachina|-14.09,-75.76|0.02|natural
# cl|samerica
Easter Island Statues|-27.13,-109.28|0.5|ruin statue|Moai;Moai Statues;Easter Island Heads;Easter Island
Torres del Paine National Park|-51,-73|0.12|natural|Torres del Paine
Marble Caves|-46.65,-72.63|0.02|natural|Marble Cathedral
# ar|samerica
La Bombonera|-34.64,-58.36|0.18||Boca Juniors Stadium;Bombonera
El Monumental|-34.55,-58.45|0.08||River Plate Stadium;Estadio Monumental
Perito Moreno Glacier|-50.5,-73.13|0.12|natural
La Recoleta Cemetery|-34.59,-58.39|0.06||Evita's Grave;Recoleta Cemetery
Obelisco de Buenos Aires|-34.6,-58.38|0.05||Obelisk of Buenos Aires
Teatro Colón|-34.6,-58.38|0.04
La Boca|-34.64,-58.36|0.05||Caminito
Casa Rosada|-34.61,-58.37|0.05|castle
Cueva de las Manos|-47.16,-70.66|0.03|natural ruin|Cave of the Hands
# bo|samerica
Salar de Uyuni|-20.13,-67.49|0.22|natural|Uyuni Salt Flats;Bolivian Salt Flats;Salt Flats
Tiwanaku|-16.55,-68.67|0.04|ruin temple
North Yungas Road|-16.29,-67.83|0.08||Death Road
# co|samerica
Las Lajas Shrine|0.81,-77.59|0.03|church ~temple
Salt Cathedral of Zipaquirá|5.02,-74.01|0.03|church|Salt Cathedral
Lost City|11.04,-73.93|0.04|ruin|Ciudad Perdida
Castillo San Felipe de Barajas|10.42,-75.54|0.02|castle
Monserrate|4.61,-74.06|0.02|church
# ec|samerica
Galápagos National Park|-0.5,-90.5|0.25|natural|Galapagos Islands;Galapagos
Mitad del Mundo|-0,-78.46|0.05
# ve|samerica
Angel Falls|5.97,-62.54|0.25|natural
Mount Roraima|5.14,-60.76|0.05|natural
# gy|samerica
Kaieteur Falls|5.17,-59.48|0.03|natural
# uy|samerica
Estadio Centenario|-34.89,-56.15|0.03
# mx|
Chichen Itza|20.68,-88.57|0.45|ruin temple wonder7n|El Castillo;Chichén Itzá
Teotihuacan|19.69,-98.84|0.16|ruin temple|Pyramid of the Sun;Pyramid of the Moon
Tulum|20.21,-87.43|0.12|ruin
Palenque|17.48,-92.05|0.05|ruin temple
Uxmal|20.36,-89.77|0.03|ruin
Cobá|20.49,-87.73|0.02|ruin
Templo Mayor|19.43,-99.13|0.03|ruin temple
Zócalo|19.43,-99.13|0.05|square
Frida Kahlo Museum|19.36,-99.16|0.08|museum|Casa Azul
Angel of Independence|19.43,-99.17|0.03|statue
Palacio de Bellas Artes|19.44,-99.14|0.03|museum ~castle
Copper Canyon|27.52,-107.77|0.03|natural
# gt|
Tikal|17.22,-89.62|0.08|ruin temple
# bz|
Great Blue Hole|17.32,-87.53|0.12|natural
# pa|
Bridge of the Americas|8.94,-79.56|0.02|bridge
# ca|canada
CN Tower|43.64,-79.39|0.55|~sky|Canadian National Tower
Niagara Falls, Canada|43.08,-79.08|0.35|natural|Horseshoe Falls;Niagara Falls
Banff National Park|51.5,-116|0.25|natural|Banff
Jasper National Park|52.8,-117.9|0.08|natural|Jasper
Lake Louise|51.41,-116.23|0.08|natural
Moraine Lake|51.32,-116.19|0.05|natural
Château Frontenac|46.81,-71.2|0.07|~castle|Chateau Frontenac
Parliament Hill|45.42,-75.7|0.06
Capilano Suspension Bridge|49.34,-123.12|0.06|bridge
Stanley Park|49.3,-123.14|0.06
Confederation Bridge|46.22,-63.75|0.03|bridge
Notre-Dame Basilica|45.5,-73.56|0.03|church
Olympic Stadium, Montreal|45.56,-73.55|0.04
Casa Loma|43.68,-79.41|0.03|castle
Rogers Centre|43.64,-79.39|0.03||SkyDome
West Edmonton Mall|53.52,-113.62|0.03
Calgary Tower|51.04,-114.06|0.02|~sky
Bay of Fundy|45.82,-64.57|0.03|natural|Hopewell Rocks
# nz|
Milford Sound|-44.65,167.91|0.16|natural|Milford Sound / Piopiotahi
Sky Tower|-36.85,174.76|0.08|~sky|Auckland Sky Tower
Waitomo Glowworm Caves|-38.26,175.1|0.04|natural|Waitomo Caves
Mount Cook|-43.59,170.14|0.05|natural|Aoraki
# za|africa
Table Mountain|-33.96,18.41|0.45|natural ~npaf
Robben Island|-33.8,18.37|0.3|museum
Kruger National Park|-24,31.5|0.4|natural npaf|Kruger
Table Mountain National Park|-33.97,18.43|0.08|natural npaf|Cape of Good Hope;Cape Point
Garden Route National Park|-34,23.25|0.04|natural npaf|Garden Route;Tsitsikamma
Addo Elephant National Park|-33.45,25.75|0.05|npaf|Addo
Pilanesberg National Park|-25.26,27.1|0.02|~npaf
FNB Stadium|-26.23,27.98|0.08||Soccer City
Sun City|-25.34,27.09|0.06
Blyde River Canyon|-24.59,30.8|0.04|natural
Voortrekker Monument|-25.78,28.18|0.02|statue
Mandela House|-26.24,27.91|0.03|museum|Nelson Mandela's House
Boulders Beach|-34.2,18.45|0.04
Cradle of Humankind|-25.93,27.77|0.03|natural|Sterkfontein Caves
# ke|africa
Maasai Mara|-1.49,35.14|0.3|natural ~npaf|Masai Mara;Masai Mara National Reserve;Maasai Mara National Reserve
Amboseli National Park|-2.64,37.25|0.05|npaf|Amboseli
Tsavo East National Park|-2.78,38.77|0.06|npaf|Tsavo;Tsavo East
Tsavo West National Park|-3.38,38|0.03|npaf|Tsavo West
Lake Nakuru National Park|-0.37,36.08|0.03|npaf|Lake Nakuru
Nairobi National Park|-1.37,36.86|0.04|npaf|Nairobi
Mount Kenya National Park|-0.12,37.34|0.03|natural npaf|Mount Kenya
Hell's Gate National Park|-0.92,36.31|0.02|npaf|Hell's Gate
# tz|africa
Mount Kilimanjaro|-3.08,37.35|0.4|natural ~npaf|Kilimanjaro
Serengeti National Park|-2.4,34.6|0.45|natural npaf|Serengeti
Ngorongoro Crater|-3.21,35.46|0.14|natural ~npaf|Ngorongoro;Ngorongoro Conservation Area
Kilimanjaro National Park|-3.07,37.37|0.12|natural npaf
Lake Manyara National Park|-3.5,36|0.02|npaf|Lake Manyara
Tarangire National Park|-3.83,36|0.02|npaf|Tarangire
Ruaha National Park|-7.5,35|0.02|npaf|Ruaha
Nyerere National Park|-9,37.4|0.02|npaf|Selous;Selous Game Reserve;Nyerere
Gombe Stream National Park|-4.67,29.63|0.05|npaf|Gombe;Gombe Stream
Stone Town of Zanzibar|-6.16,39.19|0.05||Stone Town
Olduvai Gorge|-2.99,35.35|0.03|natural ~ancient ~ruin
# zm|africa
Victoria Falls|-17.92,25.86|0.55|natural ~npaf|Mosi-oa-Tunya
South Luangwa National Park|-13,31.5|0.03|npaf|South Luangwa
Kafue National Park|-15.77,25.92|0.02|npaf|Kafue
Mosi-oa-Tunya National Park|-17.87,25.83|0.02|natural npaf
Lower Zambezi National Park|-15.6,29.57|0.02|npaf|Lower Zambezi
# zw|africa
Great Zimbabwe|-20.27,30.93|0.1|castle ruin|Great Zimbabwe Ruins
Hwange National Park|-18.73,26.95|0.05|npaf|Hwange
Mana Pools National Park|-15.75,29.33|0.02|npaf|Mana Pools
Matobo National Park|-20.55,28.51|0.02|natural npaf|Matopos
Victoria Falls Bridge|-17.93,25.86|0.05|bridge
Victoria Falls National Park|-17.92,25.67|0.02|npaf
Gonarezhou National Park|-21.67,31.67|0.01|npaf
# bw|africa
Okavango Delta|-19.4,22.9|0.14|natural ~npaf|Okavango
Chobe National Park|-18.65,24.4|0.06|npaf|Chobe
Moremi Game Reserve|-19.17,23.17|0.02|~npaf|Moremi
Makgadikgadi Pans National Park|-20.8,25.33|0.02|npaf
# na|africa
Etosha National Park|-18.95,15.9|0.06|npaf|Etosha
Sossusvlei|-24.74,15.29|0.05|natural ~npaf|Dune 45;Deadvlei
Namib-Naukluft National Park|-24.55,15.33|0.02|npaf|Namib-Naukluft
Fish River Canyon|-27.59,17.6|0.03|natural ~npaf
Skeleton Coast|-21.61,14.54|0.06|natural ~npaf|Skeleton Coast National Park
# ug|africa
Bwindi Impenetrable National Park|-1.02,29.68|0.06|npaf|Bwindi;Bwindi Impenetrable Forest
Queen Elizabeth National Park|-0.14,30.04|0.04|npaf
Murchison Falls National Park|2.19,31.78|0.03|npaf|Murchison Falls
Kibale National Park|0.5,30.4|0.02|npaf|Kibale
Mgahinga Gorilla National Park|-1.37,29.64|0.01|npaf
Kidepo Valley National Park|3.9,33.85|0.01|npaf
# rw|africa
Volcanoes National Park|-1.47,29.49|0.05|npaf|Volcanoes National Park Rwanda
Akagera National Park|-1.63,30.78|0.02|npaf|Akagera
Nyungwe Forest National Park|-2.49,29.29|0.01|npaf|Nyungwe
Kigali Genocide Memorial|-1.93,30.06|0.04|museum
# cd|africa
Virunga National Park|-0.92,29.17|0.07|npaf|Virunga
Garamba National Park|4,29.25|0.01|npaf
Salonga National Park|-2,21|0.01|npaf
Kahuzi-Biega National Park|-2.5,28.75|0.01|npaf
# ga|africa
Loango National Park|-2.17,9.57|0.01|npaf
Lopé National Park|-0.5,11.5|0.01|npaf
# mz|africa
Gorongosa National Park|-18.77,34.5|0.03|npaf|Gorongosa
Limpopo National Park|-23.87,32.13|0.02|npaf
# mw|africa
Lake Malawi National Park|-14.03,34.88|0.01|npaf
Liwonde National Park|-14.83,35.33|0.01|npaf
# mg|africa
Avenue of the Baobabs|-20.25,44.42|0.05|natural
Tsingy de Bemaraha National Park|-18.67,44.75|0.03|natural npaf|Tsingy de Bemaraha
Isalo National Park|-22.56,45.4|0.01|npaf
Andasibe-Mantadia National Park|-18.94,48.41|0.01|npaf
Ranomafana National Park|-21.22,47.43|0.01|npaf
# ma|africa
Jemaa el-Fnaa|31.63,-7.99|0.16|square|Marrakech Souk;Marrakesh Souks;Djemaa el Fna
Hassan II Mosque|33.61,-7.63|0.12|mosque
Kutubiyya Mosque|31.62,-7.99|0.06|mosque|Koutoubia Mosque
Jardin Majorelle|31.64,-8|0.08||Majorelle Garden
Volubilis|34.07,-5.55|0.04|roman ruin
Aït Benhaddou|31.05,-7.13|0.05|castle
Bahia Palace|31.62,-7.98|0.05|castle
Toubkal National Park|31.08,-7.83|0.02|natural npaf
# tn|africa
Carthage|36.85,10.32|0.2|roman ruin|Ancient Carthage
Amphitheatre of El Jem|35.3,10.71|0.08|roman ruin|El Djem;El Jem
Great Mosque of Kairouan|35.68,10.1|0.03|mosque
Dougga|36.42,9.22|0.01|roman ruin
# ly|africa
Leptis Magna|32.64,14.29|0.06|roman ruin
Sabratha|32.79,12.48|0.02|roman ruin
Cyrene|32.82,21.86|0.02|ruin ~roman
# dz|africa
Timgad|35.48,6.47|0.02|roman ruin
Djamaa el Djazaïr|36.74,3.14|0.02|mosque
# et|africa
Lalibela Churches|12.03,39.04|0.08|church|Lalibela;Church of Saint George Lalibela
Aksum Obelisks|14.13,38.72|0.03|ruin|Obelisk of Axum
Simien Mountains National Park|13.18,38.07|0.03|natural npaf|Simien Mountains
Grand Ethiopian Renaissance Dam|11.22,35.09|0.03
Danakil Depression|14.24,40.3|0.03|natural
# sd|africa
Pyramids of Meroë|16.93,33.73|0.04|ruin|Meroe;Sudan Pyramids
# ml|africa
Great Mosque of Djenné|13.91,-4.56|0.05|mosque|Mud Mosque
Djinguereber Mosque|16.77,-3.01|0.02|mosque
# sn|africa
African Renaissance Monument|14.72,-17.5|0.02|statue
Niokolo-Koba National Park|13.07,-12.72|0.01|npaf
House of Slaves|14.67,-17.4|0.03|museum
# gh|africa
Cape Coast Castle|5.1,-1.24|0.03|castle
Kakum National Park|5.35,-1.38|0.01|npaf
Elmina Castle|5.08,-1.35|0.02|castle
# ci|africa
Basilica of Our Lady of Peace|6.81,-5.3|0.03|church|Yamoussoukro Basilica
# ng|africa
Zuma Rock|9.13,7.23|0.02|natural
Yankari National Park|9.75,10.51|0.01|~npaf
# sl|africa
Tacugama Chimpanzee Sanctuary|8.43,-13.21|0.01
`;

/** A tag that brings another with it: anything in London is in England. */
const IMPLIES: Record<string, string> = { london: 'england', liverpool: 'england', england: 'uk', scotland: 'uk', wales: 'uk', nireland: 'uk', edinburgh: 'scotland', paris: 'france', rome: 'italy', venice: 'italy', barcelona: 'spain', athens: 'greece', berlin: 'germany', nyc: 'usa', dc: 'usa', sf: 'usa', istanbul: 'turkey', sydney: 'australia', egypt: 'africa', ruin: 'ancient' };
const EUROPE = new Set('gb fr it es pt gr de ie at nl be ch cz hu pl ru dk se no fi is hr ba ro ua mt mc gi va'.split(' '));
const ASIA = new Set('tr in cn jp ae sa qa pk af uz kh th vn mm my sg id kr kp tw lk np bt bd jo il lb sy iq ir'.split(' '));

const landmarks: Place[] = [];
const tagsOf = new Map<string, { yes: Set<string>; maybe: Set<string> }>();
{
  let countries: string[] = [], main = '';
  for (const line of LANDMARK_TABLE.trim().split('\n')) {
    if (line.startsWith('# ')) { const [cc, tag] = line.slice(2).split('|'); countries = cc.split(','); main = tag; continue; }
    const [name, at, fam, tags, aliases] = line.split('|');
    const [lat, lon] = at.split(',').map(Number);
    const key = `landmark:${slug(name)}`;
    const words = list(tags, ' ');
    const yes = new Set([main, ...words.filter(t => !/^[~-]/.test(t))]);
    yes.delete('');
    if (countries.some(c => EUROPE.has(c))) yes.add('europe');
    if (countries.some(c => ASIA.has(c))) yes.add('asia');
    for (const t of yes) if (IMPLIES[t]) yes.add(IMPLIES[t]); // a Set visits what is added on the way
    for (const t of words) if (t.startsWith('-')) yes.delete(t.slice(1));
    tagsOf.set(key, { yes, maybe: new Set(words.filter(t => t.startsWith('~')).map(t => t.slice(1))) });
    landmarks.push({ key, kind: LANDMARK, name, aliases: list(aliases, ';'), countries, lat, lon, fam: Number(fam) });
  }
}

/** Every landmark with all of these tags. 'italy -rome': in Italy, and not in Rome. */
function tagged(spec: string): { valid: string[]; lenient: string[] } {
  const want = list(spec, ' ').filter(t => !t.startsWith('-')), not = list(spec, ' ').filter(t => t.startsWith('-')).map(t => t.slice(1));
  const valid: string[] = [], lenient: string[] = [];
  for (const [key, { yes, maybe }] of tagsOf) {
    if (not.some(t => yes.has(t))) continue;
    if (want.every(t => yes.has(t))) valid.push(key);
    else if (want.every(t => yes.has(t) || maybe.has(t))) lenient.push(key);
  }
  return { valid, lenient };
}

// ───────────────────────── Towns, counties, boroughs and islands we didn't have ─────────────────────────
// Under each `# kind|country|key prefix` line: name | lat,lon | how well known | other names
const PLACE_TABLE = `
# city|gb|gb-
Skegness|53.14,0.34|0.4|Skeggy;Skeg
Cromer|52.93,1.3|0.18
Whitstable|51.36,1.03|0.2
Broadstairs|51.36,1.44|0.15
Ramsgate|51.34,1.42|0.16
Deal|51.22,1.4|0.08
Hythe|51.07,1.08|0.05
Herne Bay|51.37,1.13|0.08
Bexhill-on-Sea|50.84,0.47|0.12|Bexhill
Seaford|50.77,0.1|0.07
Newhaven|50.8,0.06|0.08
Shoreham-by-Sea|50.83,-0.27|0.07|Shoreham
Selsey|50.74,-0.79|0.05
Lyme Regis|50.73,-2.94|0.18
Sidmouth|50.68,-3.24|0.1
Exmouth|50.62,-3.41|0.12
Dawlish|50.58,-3.47|0.08
Teignmouth|50.55,-3.49|0.07
Paignton|50.44,-3.56|0.15
Brixham|50.39,-3.52|0.1
Dartmouth|50.35,-3.58|0.1
Salcombe|50.24,-3.77|0.1
Ilfracombe|51.21,-4.12|0.1
Woolacombe|51.17,-4.21|0.08
Looe|50.35,-4.45|0.09
Falmouth|50.15,-5.07|0.14
St Ives|50.21,-5.48|0.25
Padstow|50.54,-4.94|0.18
Bude|50.82,-4.54|0.1
Perranporth|50.34,-5.15|0.05
Polperro|50.33,-4.52|0.04
Minehead|51.2,-3.48|0.12
Burnham-on-Sea|51.24,-3|0.05
Clevedon|51.44,-2.85|0.05
Lytham St Annes|53.75,-3.03|0.12|St Annes;Lytham;St Annes-on-Sea
Fleetwood|53.92,-3.01|0.07
Bridlington|54.08,-0.19|0.2|Brid
Filey|54.21,-0.29|0.1
Saltburn-by-the-Sea|54.58,-0.97|0.07|Saltburn
Redcar|54.62,-1.07|0.12
Whitley Bay|55.05,-1.44|0.12
South Shields|54.99,-1.43|0.12
Mablethorpe|53.34,0.26|0.12
Cleethorpes|53.55,-0.02|0.18
Hunstanton|52.93,0.48|0.1
Sheringham|52.94,1.21|0.08
Southwold|52.33,1.68|0.12
Aldeburgh|52.15,1.6|0.06
Felixstowe|51.96,1.35|0.12
Frinton-on-Sea|51.83,1.25|0.06|Frinton
Walton-on-the-Naze|51.85,1.27|0.05
Swanage|50.61,-1.96|0.12
Berwick-upon-Tweed|55.77,-2|0.12|Berwick
Hornsea|53.91,-0.17|0.04
Withernsea|53.73,0.04|0.03
Cowes|50.76,-1.3|0.1
Ryde|50.73,-1.16|0.06
Sandown|50.66,-1.15|0.05
Shanklin|50.63,-1.18|0.05
Ventnor|50.6,-1.21|0.04
New Brighton|53.43,-3.05|0.05
Robin Hood's Bay|54.43,-0.53|0.07
Seahouses|55.58,-1.66|0.05
Windsor|51.48,-0.61|0.25
Henley-on-Thames|51.54,-0.9|0.16|Henley
Marlow|51.57,-0.78|0.07
Abingdon-on-Thames|51.67,-1.28|0.07|Abingdon
Wallingford|51.6,-1.12|0.03
Lechlade|51.7,-1.69|0.02|Lechlade-on-Thames
Cricklade|51.64,-1.86|0.02
Gravesend|51.44,0.37|0.1
Tilbury|51.46,0.36|0.07
Dartford|51.44,0.22|0.1
Walton-on-Thames|51.39,-0.41|0.05
Weybridge|51.36,-0.45|0.05
Chertsey|51.39,-0.51|0.04
Egham|51.43,-0.55|0.03
Kingston upon Thames|51.41,-0.3|0.12|Kingston-upon-Thames
Richmond|51.46,-0.3|0.14|Richmond upon Thames
King's Lynn|52.75,0.4|0.1|Kings Lynn
Bury St Edmunds|52.25,0.71|0.12
Rochester|51.38,0.5|0.1
Southwell|53.08,-0.95|0.03
Oban|56.41,-5.47|0.14
Aviemore|57.19,-3.82|0.12
Pitlochry|56.7,-3.73|0.08
Elgin|57.65,-3.32|0.06
Wick|58.45,-3.09|0.06
Thurso|58.6,-3.52|0.06
Ullapool|57.9,-5.17|0.06
Lerwick|60.16,-1.15|0.08
Kirkwall|58.98,-2.96|0.06
Stornoway|58.21,-6.39|0.08
Peterhead|57.51,-1.78|0.06
Fraserburgh|57.69,-2|0.05
Arbroath|56.56,-2.59|0.08
Montrose|56.71,-2.47|0.04
John o' Groats|58.64,-3.07|0.14|John O'Groats
Portree|57.41,-6.19|0.06
Tobermory|56.62,-6.07|0.08|Balamory
Nairn|57.59,-3.87|0.04
Dunblane|56.19,-3.96|0.06
Glenrothes|56.2,-3.18|0.05
Alloa|56.12,-3.79|0.04
Forfar|56.64,-2.89|0.04
Dunoon|55.95,-4.93|0.04
Helensburgh|56.02,-4.73|0.03
Grangemouth|56.02,-3.72|0.05
Crieff|56.38,-3.84|0.03
Callander|56.24,-4.21|0.03
Inverurie|57.28,-2.37|0.03
Stonehaven|56.96,-2.21|0.04
# city|fr|fr-
Chamonix|45.92,6.87|0.25|Chamonix-Mont-Blanc
Albertville|45.68,6.39|0.12
# city|ch|ch-
St Moritz|46.5,9.84|0.25|Sankt Moritz
# city|us|us-
Lake Placid|44.29,-73.99|0.1
Squaw Valley|39.2,-120.23|0.07|Olympic Valley;Palisades Tahoe
# city|de|de-
Garmisch-Partenkirchen|47.5,11.08|0.1|Garmisch
# city|it|it-
Cortina d'Ampezzo|46.54,12.14|0.18|Cortina
# city|kr|kr-
Pyeongchang|37.37,128.4|0.2|PyeongChang
# city|ie|ie-
Millstreet|52.06,-9.06|0.04
# city|se|se-
Kiruna|67.85,20.3|0.08
# city|no|no-
Narvik|68.42,17.56|0.09
Hammerfest|70.66,23.68|0.05
Alta|69.97,23.27|0.03
Longyearbyen|78.22,15.65|0.06
# city|us|us-
Utqiagvik|71.29,-156.79|0.04|Barrow;Point Barrow
# island|gr|gr-
Kea|37.62,24.34|0.03|Tzia
Kythnos|37.39,24.43|0.03
Serifos|37.15,24.5|0.04
Sikinos|36.68,25.12|0.02
Anafi|36.37,25.8|0.02
Kimolos|36.81,24.56|0.02
Donousa|37.11,25.81|0.01
Irakleia|36.83,25.45|0.01|Iraklia
Koufonisia|36.93,25.6|0.03|Koufonissi
Schoinoussa|36.87,25.52|0.01|Schinoussa
Therasia|36.43,25.33|0.02|Thirasia
Kasos|35.4,26.93|0.02|Kassos
Nisyros|36.58,27.17|0.02
Tilos|36.43,27.37|0.02
Halki|36.23,27.57|0.03|Chalki
Astypalaia|36.55,26.35|0.02
Lipsi|37.3,26.75|0.02|Leipsoi
Kastellorizo|36.15,29.59|0.04|Megisti;Castellorizo
Agathonisi|37.46,26.97|0.01
Pserimos|36.93,27.13|0.01
Antipaxos|39.15,20.23|0.03|Antipaxi
Meganisi|38.67,20.78|0.02
# island|pt|pt-
Corvo|39.7,-31.11|0.02|Corvo Island
# island|gb|gb-
Colonsay|56.07,-6.22|0.05
Lismore|56.52,-5.5|0.03
Ulva|56.48,-6.21|0.03
Gigha|55.68,-5.75|0.04
Muck|56.83,-6.25|0.05
Canna|57.06,-6.55|0.04
Kerrera|56.4,-5.54|0.02
Benbecula|57.45,-7.32|0.06
Berneray|57.72,-7.19|0.02
Eriskay|57.07,-7.29|0.04
Vatersay|56.93,-7.53|0.02
Scalpay|57.87,-6.68|0.02
Taransay|57.9,-7.02|0.05|Castaway Island
Mingulay|56.81,-7.64|0.02
Mainland, Orkney|59,-3.1|0.04|Orkney Mainland;Mainland
Stronsay|59.12,-2.6|0.02
Sanday|59.25,-2.57|0.02
Westray|59.3,-3|0.03
Papa Westray|59.35,-2.9|0.03
Rousay|59.17,-3.03|0.02
South Ronaldsay|58.78,-2.96|0.03
North Ronaldsay|59.37,-2.42|0.03
Shapinsay|59.05,-2.88|0.02
Burray|58.85,-2.92|0.01
Flotta|58.83,-3.12|0.01
Eday|59.18,-2.78|0.01
Egilsay|59.15,-2.92|0.01
Wyre|59.12,-2.97|0.01
Graemsay|58.93,-3.28|0.01
Mainland, Shetland|60.3,-1.3|0.04|Shetland Mainland;Mainland
Yell|60.62,-1.1|0.04
Fetlar|60.6,-0.87|0.02
Foula|60.13,-2.07|0.03
Bressay|60.15,-1.08|0.02
Whalsay|60.33,-0.98|0.02
Papa Stour|60.33,-1.7|0.01
Mousa|60,-1.17|0.02
Muckle Flugga|60.85,-0.89|0.03
Out Skerries|60.42,-0.77|0.01
# island|gb|fk-
Falkland Islands|-51.73,-59.22|0.6|The Falklands;Falklands;Malvinas;Las Malvinas
East Falkland|-52,-59|0.05
West Falkland|-51.8,-60.13|0.04
# island|gb|gs-
South Georgia|-54.4,-36.7|0.15
# island|gb|io-
Diego Garcia|-7.31,72.41|0.14|Chagos Islands;Chagos Archipelago
# island|gb|vg-
British Virgin Islands|18.45,-64.54|0.3|BVI
Virgin Gorda|18.47,-64.4|0.05
# island|gb|ky-
Cayman Brac|19.72,-79.8|0.03
Little Cayman|19.68,-80.05|0.03
# island|gb|tc-
Grand Turk|21.47,-71.14|0.05|Grand Turk Island
Providenciales|21.78,-72.26|0.05|Provo
# island|gb|pn-
Henderson Island|-24.38,-128.32|0.04
# island|gb|sh-
Gough Island|-40.32,-9.94|0.02
# region|gb|gb-
Aberdeenshire|57.17,-2.67|0.3|Aberdeen
Angus|56.67,-2.92|0.15|Forfarshire
Argyll|56.25,-5.25|0.2|Argyllshire
Ayrshire|55.5,-4.5|0.25
Banffshire|57.5,-3.08|0.05|Banff
Berwickshire|55.75,-2.5|0.08
Buteshire|55.75,-5.25|0.04|Bute;County of Bute
Caithness|58.42,-3.5|0.1
Clackmannanshire|56.17,-3.75|0.1|Clackmannan
Dumfriesshire|55.17,-3.5|0.1|Dumfries
Dunbartonshire|55.96,-4.53|0.08|Dumbartonshire
East Lothian|55.92,-2.75|0.12|Haddingtonshire
Fife|56.25,-3.2|0.3|Kingdom of Fife
Inverness-shire|57.2,-4.7|0.14|Inverness
Kincardineshire|56.92,-2.5|0.04|The Mearns
Kinross-shire|56.25,-3.42|0.05|Kinross
Kirkcudbrightshire|55,-4|0.04
Lanarkshire|55.58,-3.83|0.2|Lanark
Midlothian|55.89,-3.07|0.14|Edinburghshire
Moray|57.42,-3.25|0.12|Morayshire;Elginshire
Nairnshire|57.5,-3.83|0.03|Nairn
Orkney|59,-3|0.14|Orkney Islands
Peeblesshire|55.65,-3.25|0.04|Tweeddale
Perthshire|56.5,-4|0.22
Renfrewshire|55.83,-4.54|0.1
Ross and Cromarty|57.67,-5|0.07|Ross-shire;Cromartyshire
Roxburghshire|55.5,-2.5|0.04|Teviotdale
Selkirkshire|55.5,-3|0.03
Shetland|60.33,-1.33|0.14|Zetland;Shetland Islands
Stirlingshire|56.25,-4.25|0.1
Sutherland|58.25,-4.5|0.1
West Lothian|55.92,-3.5|0.1|Linlithgowshire
Wigtownshire|54.83,-4.75|0.03
Highland|57.5,-5|0.2|Highlands;The Highlands;Highland Council
Argyll and Bute|56.1,-5.5|0.1
Scottish Borders|55.36,-2.49|0.14|Borders;The Borders
Dumfries and Galloway|55.1,-3.9|0.14
North Ayrshire|55.67,-4.78|0.05
South Ayrshire|55.28,-4.7|0.05
East Ayrshire|55.5,-4.3|0.05
North Lanarkshire|55.83,-3.92|0.06
South Lanarkshire|55.6,-3.78|0.06
East Dunbartonshire|55.93,-4.22|0.03
West Dunbartonshire|55.99,-4.51|0.03
East Renfrewshire|55.8,-4.29|0.03
Inverclyde|55.9,-4.75|0.03
Falkirk|55.98,-3.8|0.05
Stirling|56.5,-4|0.05
Na h-Eileanan Siar|57.76,-7.02|0.05|Western Isles;Comhairle nan Eilean Siar;Outer Hebrides;Eilean Siar
Perth and Kinross|56.4,-3.43|0.08
City of Edinburgh|55.95,-3.19|0.1|Edinburgh
Glasgow City|55.86,-4.25|0.1|Glasgow
Aberdeen City|57.15,-2.11|0.05|City of Aberdeen
Dundee City|56.46,-2.97|0.05|Dundee
Strathclyde|55.73,-5.03|0.08
Tayside|56.7,-3.73|0.06
Grampian|57.23,-2.99|0.05
Lothian|55.91,-3.08|0.08|Lothians
Anglesey|53.28,-4.33|0.3|Isle of Anglesey;Ynys Mon
Brecknockshire|52,-3.42|0.06|Breconshire;Brecon
Caernarfonshire|53.05,-4.1|0.1|Carnarvonshire;Caernarvonshire
Cardiganshire|52.25,-4|0.08
Carmarthenshire|51.86,-4.31|0.2
Denbighshire|53.09,-3.35|0.16
Flintshire|53.22,-3.14|0.16|Flint
Glamorgan|51.67,-3.67|0.3|Glamorganshire
Merionethshire|52.83,-3.83|0.06|Merioneth;Meirionnydd
Monmouthshire|51.71,-2.92|0.2
Montgomeryshire|52.58,-3.5|0.06
Pembrokeshire|51.84,-4.84|0.35
Radnorshire|52.25,-3.25|0.04
Gwynedd|52.83,-3.92|0.25
Conwy|53.14,-3.77|0.12|Conwy County Borough;Conway
Wrexham|53.05,-3|0.12|Wrexham County Borough
Powys|52.3,-3.42|0.3
Ceredigion|52.25,-4|0.14
Swansea|51.62,-3.95|0.12|City and County of Swansea
Neath Port Talbot|51.65,-3.75|0.08
Bridgend|51.55,-3.59|0.08|Bridgend County Borough
Vale of Glamorgan|51.45,-3.42|0.1
Rhondda Cynon Taf|51.65,-3.43|0.1|RCT;Rhondda;Rhondda Cynon Taff
Merthyr Tydfil|51.75,-3.38|0.08|Merthyr
Caerphilly|51.66,-3.18|0.08
Blaenau Gwent|51.77,-3.2|0.06
Torfaen|51.72,-3.05|0.05
Newport|51.59,-3|0.08
Cardiff|51.48,-3.18|0.12
Clwyd|53.09,-3.27|0.12
Dyfed|51.94,-4.51|0.12
Gwent|51.79,-3.02|0.14
Mid Glamorgan|51.82,-3.37|0.05
South Glamorgan|51.5,-3.33|0.05
West Glamorgan|51.82,-3.83|0.05
# region|gb|gb-lb-
Barking and Dagenham|51.55,0.12|0.15|Barking;Dagenham
Barnet|51.63,-0.15|0.25
Bexley|51.45,0.13|0.15|Bexleyheath
Brent|51.57,-0.27|0.22
Bromley|51.33,0.08|0.25
Camden|51.53,-0.17|0.5
Croydon|51.33,-0.08|0.35
Ealing|51.5,-0.33|0.28
Enfield|51.65,-0.06|0.25
Greenwich|51.45,0.05|0.4|Royal Borough of Greenwich
Hackney|51.55,-0.06|0.45
Hammersmith and Fulham|51.5,-0.25|0.3|Hammersmith;Fulham
Haringey|51.6,-0.11|0.22|Harringay
Harrow|51.57,-0.33|0.2
Havering|51.55,0.22|0.12
Hillingdon|51.5,-0.45|0.16
Hounslow|51.47,-0.36|0.2
Islington|51.53,-0.13|0.4
Kensington and Chelsea|51.5,-0.19|0.45|Kensington;Chelsea;RBKC;Royal Borough of Kensington and Chelsea
Kingston upon Thames|51.39,-0.28|0.2|Kingston
Lambeth|51.46,-0.12|0.35
Lewisham|51.42,-0.03|0.3
Merton|51.38,-0.17|0.12
Newham|51.52,0.03|0.25
Redbridge|51.57,0.08|0.12
Richmond upon Thames|51.42,-0.33|0.25|Richmond;Richmond-upon-Thames
Southwark|51.47,-0.08|0.35
Sutton|51.36,-0.19|0.18
Tower Hamlets|51.52,-0.05|0.45
Waltham Forest|51.57,-0.03|0.2
Wandsworth|51.46,-0.19|0.35
Westminster|51.51,-0.16|0.45|City of Westminster
# city|pt|pt-
Guimarães|41.45,-8.29|0.05
`;

const places: Place[] = [];
{
  let kind: PlaceKind = 'city', country = '', prefix = '';
  for (const line of PLACE_TABLE.trim().split('\n')) {
    if (line.startsWith('# ')) { const [k, c, p] = line.slice(2).split('|'); kind = k as PlaceKind; country = c; prefix = p; continue; }
    const [name, at, fam, aliases] = line.split('|');
    const [lat, lon] = at.split(',').map(Number);
    places.push({ key: `${kind}:${prefix}${slug(name)}`, kind, name, aliases: list(aliases, ';'), countries: [country], lat, lon, fam: Number(fam) });
  }
}

export const MORE_PLACES: Place[] = [...landmarks, ...places];

// ───────────────────────── Prompts ─────────────────────────
/** 'gb-london fr-paris' → ['city:gb-london', 'city:fr-paris'] */
const keys = (kind: string, s: string): string[] => list(s, ' ').map(k => `${kind}:${k}`);
/** 'big-ben 27, london-eye 12' → { 'landmark:big-ben': 27, … } */
const shares = (kind: string, s: string): Record<string, number> => Object.fromEntries(list(s, ',').map(x => { const [k, n] = x.split(' '); return [`${kind}:${k}`, Number(n)]; }));

type Theme = PlacePrompt['theme'];
const landmark = (id: string, theme: Theme, text: string, tags: string, c: number, note: string, share: string): MorePlacePrompt =>
  ({ id, theme, kind: LANDMARK, text, ...tagged(tags), c, note, share: shares('landmark', share) });
const place = (id: string, theme: Theme, kind: PlaceKind, text: string, valid: string, lenient: string, c: number, note: string, share: string): MorePlacePrompt =>
  ({ id, theme, kind, text, valid: keys(kind, valid), lenient: keys(kind, lenient), c, note, share: shares(kind, share) });

export const MORE_PLACE_PROMPTS: MorePlacePrompt[] = [
  // ───────────── A. Landmarks ─────────────
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-london", 'cities', "Name a landmark in London", 'london', 0,
    "The Shard was the tallest building in the European Union until Brexit, and it is still the tallest in the UK.",
    "big-ben 27, buckingham-palace 13, london-eye 12, tower-bridge 10, tower-of-london 6, the-shard 5, houses-of-parliament 4, st-pauls-cathedral 4, trafalgar-square 3, nelsons-column 2, westminster-abbey 1, hyde-park 1, british-museum 1, wembley-stadium 1, piccadilly-circus 1, the-gherkin 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-paris", 'cities', "Name a landmark in Paris", 'paris', 0,
    "The Eiffel Tower was meant to stand for 20 years, and was saved because it made such a good radio mast.",
    "eiffel-tower 50, the-louvre 12, arc-de-triomphe 12, notre-dame 9, moulin-rouge 3, sacre-c-ur 3, champs-elysees 3, pompidou-centre 1, montmartre 1, musee-dorsay 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-rome", 'cities', "Name a landmark in Rome or the Vatican City", 'rome', 0,
    "The coins thrown into the Trevi Fountain, more than a million euros' worth in a year, go to charity.",
    "colosseum 53, trevi-fountain 13, sistine-chapel 6, pantheon 6, spanish-steps 5, st-peters-basilica 5, roman-forum 3, vatican-museums 2, st-peters-square 1, circus-maximus 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-italy", 'cities', "Name a landmark in Italy", 'italy', 0,
    "Work on the Leaning Tower of Pisa began in 1173, and by 1178 it was already sinking on one side.",
    "leaning-tower-of-pisa 38, colosseum 33, trevi-fountain 5, pompeii 4, sistine-chapel 2, rialto-bridge 1, mount-vesuvius 1, spanish-steps 1, pantheon 1, ponte-vecchio 1, milan-cathedral 1, st-marks-square 1, san-siro 1, florence-cathedral 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-italy-not-rome", 'cities', "Name a landmark in Italy that isn't in Rome", 'italy -rome', 0.03,
    "Pompeii lay buried for almost 1,700 years, and up to a third of it still hasn't been dug up.",
    "leaning-tower-of-pisa 57, pompeii 10, rialto-bridge 4, mount-vesuvius 3, st-marks-square 3, milan-cathedral 3, ponte-vecchio 3, san-siro 2, mount-etna 2, florence-cathedral 2, uffizi-gallery 1, bridge-of-sighs 1, grand-canal 1, doges-palace 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-venice", 'cities', "Name a landmark in Venice", 'venice', 0.42,
    "The Bridge of Sighs led from the Doge's Palace to the prison, and the sighs were said to be the prisoners'.",
    "st-marks-square 27, rialto-bridge 25, bridge-of-sighs 16, grand-canal 11, doges-palace 6, st-marks-basilica 6, harrys-bar 1, st-marks-campanile 1, venice-lido 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-france-not-paris", 'cities', "Name a landmark in France that isn't in Paris", 'france -paris', 0.48,
    "The Millau Viaduct's tallest mast stands 343 metres above the ground, higher than the Eiffel Tower.",
    "palace-of-versailles 30, disneyland-paris 16, mont-saint-michel 14, pont-du-gard 5, millau-viaduct 5, carcassonne 3, pont-davignon 3, bayeux-tapestry 3, stade-velodrome 2, lourdes 2, omaha-beach 2, stade-de-france 1, reims-cathedral 1, chartres-cathedral 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-spain", 'cities', "Name a landmark in Spain", 'spain', 0.02,
    "The Sagrada Família was begun in 1882, and in 2025 it became the tallest church in the world.",
    "sagrada-familia 48, camp-nou 11, alhambra 9, santiago-bernabeu-stadium 6, park-guell 4, la-rambla 4, guggenheim-museum-bilbao 3, prado-museum 2, casa-batllo 1, royal-palace-of-madrid 1, seville-cathedral 1, plaza-de-espana 1, santiago-de-compostela-cathedral 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-barcelona", 'cities', "Name a landmark in Barcelona", 'barcelona', 0.02,
    "Gaudí's Park Güell was planned as a housing estate, but only two houses were ever built there.",
    "sagrada-familia 57, camp-nou 14, la-rambla 8, park-guell 6, casa-batllo 3, casa-mila 2, gothic-quarter 1, olympic-stadium-barcelona 1, la-boqueria 1, montjuic 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-greece", 'cities', "Name a landmark in Greece", 'greece', 0.02,
    "The Parthenon was a temple, a church and then a mosque, until gunpowder stored inside it blew up in 1687.",
    "the-acropolis 46, the-parthenon 26, olympia 4, delphi 4, knossos 3, meteora 2, corinth-canal 2, colossus-of-rhodes 2, temple-of-olympian-zeus 1, lindos-acropolis 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-athens", 'cities', "Name a landmark in Athens", 'athens', 0.08,
    "The marble Panathenaic Stadium hosted the first modern Olympics in 1896, on the site of a stadium more than 2,000 years old.",
    "the-acropolis 46, the-parthenon 34, temple-of-olympian-zeus 3, panathenaic-stadium 2, olympic-stadium-athens 2, acropolis-museum 2, plaka 1, syntagma-square 1, ancient-agora 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-germany", 'cities', "Name a landmark in Germany", 'germany', 0.03,
    "Cologne Cathedral took more than 600 years to finish, and was briefly the tallest building in the world.",
    "brandenburg-gate 32, berlin-wall 18, neuschwanstein-castle 12, reichstag 9, cologne-cathedral 7, allianz-arena 4, checkpoint-charlie 4, black-forest 1, holocaust-memorial 1, fernsehturm 1, olympiastadion 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-berlin", 'cities', "Name a landmark in Berlin", 'berlin', 0.03,
    "Napoleon took the statue off the top of the Brandenburg Gate to Paris, and it came back eight years later.",
    "brandenburg-gate 38, berlin-wall 26, reichstag 12, checkpoint-charlie 9, fernsehturm 3, holocaust-memorial 3, olympiastadion 2, alexanderplatz 1, berlin-cathedral 1, museum-island 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-new-york", 'cities', "Name a landmark in New York City", 'nyc', 0,
    "The Statue of Liberty was a shiny copper brown when it arrived from France, and within about 20 years it had turned green all over.",
    "statue-of-liberty 47, empire-state-building 26, times-square 5, central-park 4, brooklyn-bridge 3, chrysler-building 2, rockefeller-center 2, one-world-trade-center 2, madison-square-garden 1, grand-central-terminal 1, wall-street 1, 9-11-memorial 1, broadway 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-washington", 'cities', "Name a landmark in Washington, DC", 'dc', 0.05,
    "There is a small colour change partway up the Washington Monument, because work stopped for more than 20 years.",
    "white-house 53, lincoln-memorial 14, us-capitol 9, washington-monument 9, the-pentagon 4, smithsonian-institution 2, vietnam-veterans-memorial 1, national-mall 1, jefferson-memorial 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-usa", 'cities', "Name a landmark in the United States", 'usa', 0,
    "The Hollywood Sign was put up in 1923 to sell houses, and it first read 'Hollywoodland'.",
    "statue-of-liberty 36, golden-gate-bridge 12, grand-canyon-national-park 8, white-house 8, empire-state-building 8, mount-rushmore 8, hollywood-sign 3, times-square 2, hoover-dam 1, alcatraz 1, niagara-falls 1, central-park 1, yellowstone-national-park 1, space-needle 1, lincoln-memorial 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-egypt", 'cities', "Name a landmark in Egypt", 'egypt', 0.01,
    "The Great Pyramid was the tallest building in the world for more than 3,800 years, until Lincoln Cathedral's spire.",
    "great-pyramid-of-giza 50, great-sphinx-of-giza 22, valley-of-the-kings 7, abu-simbel 4, karnak 3, luxor-temple 3, suez-canal 2, aswan-high-dam 1, egyptian-museum 1, step-pyramid-of-djoser 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-istanbul", 'cities', "Name a landmark in Istanbul", 'istanbul', 0.42,
    "Istanbul's Grand Bazaar has around 4,000 shops and more than 60 covered streets.",
    "hagia-sophia 36, blue-mosque 27, grand-bazaar 11, topkapi-palace 7, bosphorus-bridge 5, galata-tower 3, rams-park 1, taksim-square 1, ataturk-olympic-stadium 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-turkey", 'cities', "Name a landmark in Turkey", 'turkey', 0.44,
    "Göbekli Tepe's carved pillars were put up more than 11,000 years ago, long before Stonehenge.",
    "hagia-sophia 29, blue-mosque 21, ephesus 11, cappadocia 6, troy 5, pamukkale 5, grand-bazaar 4, topkapi-palace 3, bosphorus-bridge 2, gallipoli 2, gobekli-tepe 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-india", 'cities', "Name a landmark in India", 'india', 0.02,
    "At 182 metres, India's Statue of Unity is the tallest statue in the world, about twice the height of the Statue of Liberty with its base.",
    "taj-mahal 74, golden-temple 6, red-fort 3, gateway-of-india 3, india-gate 2, lotus-temple 1, eden-gardens 1, hawa-mahal 1, amber-fort 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-china", 'cities', "Name a landmark in China", 'china', 0.01,
    "The Terracotta Army was found in 1974 by farmers digging a well.",
    "great-wall-of-china 67, forbidden-city 8, terracotta-army 7, tiananmen-square 7, birds-nest 2, three-gorges-dam 1, shanghai-tower 1, oriental-pearl-tower 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-japan", 'cities', "Name a landmark in Japan", 'japan', 0.1,
    "Kyoto's Golden Pavilion is a 1955 copy: a young monk burned the old one down in 1950.",
    "mount-fuji 42, tokyo-tower 13, shibuya-crossing 9, tokyo-skytree 8, hiroshima-peace-memorial 5, imperial-palace 4, fushimi-inari-shrine 3, golden-pavilion 2, osaka-castle 2, itsukushima-shrine 1, tokyo-disneyland 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-scotland", 'cities', "Name a landmark in Scotland", 'scotland', 0.0,
    "Painting the Forth Bridge was a byword for a job without end, but the coat finished in 2011 should last at least 20 years.",
    "edinburgh-castle 37, ben-nevis 10, loch-ness 9, arthurs-seat 7, forth-bridge 5, balmoral-castle 5, stirling-castle 3, glenfinnan-viaduct 3, royal-mile 2, wallace-monument 2, the-kelpies 2, holyrood-palace 1, celtic-park 1, hampden-park 1, scott-monument 1, eilean-donan-castle 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-edinburgh", 'cities', "Name a landmark in Edinburgh", 'edinburgh', 0.02,
    "Edinburgh has fired a gun at one o'clock since 1861, so that ships in the Firth of Forth could set their clocks.",
    "edinburgh-castle 52, arthurs-seat 16, royal-mile 9, holyrood-palace 5, scott-monument 3, greyfriars-bobby 2, princes-street 2, murrayfield-stadium 2, forth-bridge 1, edinburgh-zoo 1, scottish-parliament-building 1, calton-hill 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-wales", 'cities', "Name a landmark in Wales", 'wales', 0.03,
    "Wales is often said to have more castles for its size than any other country in Europe.",
    "snowdon 28, cardiff-castle 16, principality-stadium 12, caernarfon-castle 10, conwy-castle 5, portmeirion 5, brecon-beacons-national-park 4, pen-y-fan 2, pontcysyllte-aqueduct 2, harlech-castle 1, menai-suspension-bridge 1, cardiff-bay 1, snowdonia-national-park 1, caerphilly-castle 1, wales-millennium-centre 1, tintern-abbey 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-northern-ireland", 'cities', "Name a landmark in Northern Ireland", 'nireland', 0.4,
    "The Giant's Causeway is made of about 40,000 stone columns, most of them with six sides.",
    "giants-causeway 60, titanic-belfast 12, stormont 4, carrick-a-rede-rope-bridge 4, dark-hedges 3, belfast-city-hall 2, samson-and-goliath 2, belfast-peace-walls 2, belfast-castle 1, windsor-park 1, royal-portrush 1, derry-city-walls 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-ireland", 'cities', "Name a landmark in the Republic of Ireland", 'ireland', 0.42,
    "Dublin's Guinness Storehouse is built round an atrium shaped like a giant pint glass.",
    "cliffs-of-moher 24, blarney-stone 17, guinness-storehouse 11, temple-bar 8, dublin-castle 6, croke-park 6, aviva-stadium 4, spire-of-dublin 4, blarney-castle 4, hapenny-bridge 2, trinity-college-dublin 2, ring-of-kerry 2, newgrange 1, skellig-michael 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-liverpool", 'cities', "Name a landmark in Liverpool", 'liverpool', 0.03,
    "A legend says that if the Liver Birds ever fly away, the city will cease to exist.",
    "anfield 21, royal-liver-building 20, royal-albert-dock 16, cavern-club 13, liverpool-cathedral 6, goodison-park 5, liverpool-metropolitan-cathedral 3, penny-lane 3, hill-dickinson-stadium 1, mersey-ferry 1, the-beatles-story 1, radio-city-tower 1, three-graces 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-australia", 'cities', "Name a landmark in Australia", 'australia', 0,
    "Uluru is taller than the Eiffel Tower, and most of the rock is thought to be underground.",
    "sydney-opera-house 45, uluru 24, sydney-harbour-bridge 11, great-barrier-reef 5, bondi-beach 3, twelve-apostles 1, melbourne-cricket-ground 1, ramsay-street 1, blue-mountains 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-sydney", 'cities', "Name a landmark in Sydney", 'sydney', 0.02,
    "The Sydney Opera House opened ten years late and at about 14 times its first budget.",
    "sydney-opera-house 56, sydney-harbour-bridge 27, bondi-beach 7, darling-harbour 1, stadium-australia 1, taronga-zoo 1, sydney-cricket-ground 1, manly-beach 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-south-america", 'cities', "Name a landmark in South America", 'samerica', 0.03,
    "Rio's Christ the Redeemer is hit by lightning several times a year, and has lost a fingertip to it.",
    "christ-the-redeemer 44, machu-picchu 27, easter-island-statues 3, iguazu-falls 3, maracana-stadium 3, angel-falls 3, sugarloaf-mountain 3, copacabana-beach 2, nazca-lines 2, amazon-rainforest 2, la-bombonera 1, salar-de-uyuni 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-africa", 'cities', "Name a landmark in Africa", 'africa', 0.02,
    "Sudan has more pyramids than Egypt, though they are smaller and steeper.",
    "great-pyramid-of-giza 41, great-sphinx-of-giza 11, table-mountain 11, victoria-falls 9, mount-kilimanjaro 9, serengeti-national-park 2, valley-of-the-kings 2, kruger-national-park 2, robben-island 1, suez-canal 1, maasai-mara 1, abu-simbel 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-netherlands", 'cities', "Name a landmark in the Netherlands", 'netherlands', 0.4,
    "Anne Frank's father Otto, the only one of the eight in hiding to survive, helped to open the house as a museum in 1960.",
    "anne-frank-house 40, rijksmuseum 13, van-gogh-museum 11, red-light-district 9, johan-cruyff-arena 6, dam-square 5, keukenhof 2, heineken-experience 2, kinderdijk 1, de-kuip 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-russia", 'cities', "Name a landmark in Russia", 'russia', 0.05,
    "Red Square's name has nothing to do with communism: it is usually said to come from an old Russian word that also meant 'beautiful'.",
    "the-kremlin 41, red-square 25, st-basils-cathedral 15, hermitage-museum 4, winter-palace 3, bolshoi-theatre 2, lenins-mausoleum 2, luzhniki-stadium 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-uae", 'cities', "Name a landmark in the United Arab Emirates", 'uae', 0.05,
    "At 828 metres, the Burj Khalifa is more than two and a half times as tall as the Shard.",
    "burj-khalifa 63, burj-al-arab 11, palm-jumeirah 8, sheikh-zayed-grand-mosque 4, dubai-mall 3, atlantis-the-palm 2, ferrari-world 1, dubai-frame 1, louvre-abu-dhabi 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-ruin", 'cities', "Name an ancient ruin", 'ancient', 0.03,
    "Stonehenge's biggest stones came from about 15 miles away, but nobody is sure where its Altar Stone was brought from.",
    "colosseum 14, pompeii 13, stonehenge 13, machu-picchu 11, the-acropolis 9, great-pyramid-of-giza 8, the-parthenon 6, hadrians-wall 4, petra 3, angkor-wat 3, chichen-itza 2, troy 1, knossos 1, ephesus 1, roman-forum 1, delphi 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-roman-ruin", 'cities', "Name a Roman ruin or building that still stands", 'roman', 0.67,
    "The Pantheon's roof has been the largest unreinforced concrete dome in the world for nearly 1,900 years.",
    "colosseum 41, hadrians-wall 14, roman-baths 10, pompeii 9, pantheon 7, pont-du-gard 3, roman-forum 3, circus-maximus 1, verona-arena 1, ephesus 1, appian-way 1, aqueduct-of-segovia 1, antonine-wall 1, trajans-column 1, fishbourne-roman-palace 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-bridge", 'cities', "Name a famous bridge", 'bridge', 0,
    "The Golden Gate Bridge was the longest suspension bridge in the world until 1964. The Humber Bridge held the record from 1981 to 1998.",
    "golden-gate-bridge 25, tower-bridge 23, london-bridge 15, sydney-harbour-bridge 7, brooklyn-bridge 5, forth-bridge 4, humber-bridge 3, tyne-bridge 2, clifton-suspension-bridge 2, severn-bridge 2, bridge-of-sighs 1, rialto-bridge 1, millennium-bridge 1, bridge-on-the-river-kwai 1, charles-bridge 1"),
  // W + List_of_crossings_of_the_River_Thames
  landmark("mp-thames-bridge", 'cities', "Name a bridge over the Thames in London", 'thames', 0.01,
    "Women did much of the work on today's Waterloo Bridge during the Second World War, and it became known as the Ladies' Bridge.",
    "tower-bridge 33, london-bridge 26, westminster-bridge 8, waterloo-bridge 7, millennium-bridge 6, blackfriars-bridge 3, hammersmith-bridge 2, vauxhall-bridge 2, lambeth-bridge 1, southwark-bridge 1, battersea-bridge 1, putney-bridge 1, chelsea-bridge 1, albert-bridge 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-skyscraper", 'cities', "Name a famous skyscraper", 'sky', 0.01,
    "The Empire State Building went up in about 410 days, and was the world's tallest building for nearly 40 years.",
    "the-shard 26, burj-khalifa 23, empire-state-building 22, the-gherkin 5, chrysler-building 3, one-world-trade-center 3, petronas-towers 3, taipei-101 1, willis-tower 1, twin-towers 1, canary-wharf 1, trump-tower 1, walkie-talkie 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-castle-uk", 'cities', "Name a castle or palace in the UK", 'castle uk', 0,
    "Windsor Castle is the oldest and largest castle in the world that people still live in.",
    "windsor-castle 21, buckingham-palace 20, edinburgh-castle 10, warwick-castle 5, leeds-castle 4, tower-of-london 4, blenheim-palace 3, balmoral-castle 3, hampton-court-palace 3, cardiff-castle 3, kensington-palace 2, bamburgh-castle 2, dover-castle 2, alnwick-castle 2, stirling-castle 2, nottingham-castle 1, caernarfon-castle 1, conwy-castle 1, arundel-castle 1, hever-castle 1, holyrood-palace 1, corfe-castle 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-castle-scotland", 'cities', "Name a castle or palace in Scotland", 'castle scotland', 0.02,
    "Eilean Donan was a ruin for almost 200 years, until a rebuild that finished in 1932.",
    "edinburgh-castle 46, balmoral-castle 17, stirling-castle 12, holyrood-palace 4, eilean-donan-castle 4, glamis-castle 2, urquhart-castle 2, inverness-castle 2, culzean-castle 1, dunnottar-castle 1, inveraray-castle 1, blair-castle 1, cawdor-castle 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-castle-wales", 'cities', "Name a castle in Wales", 'castle wales', 0.4,
    "At Harlech Castle, supplies came up from the sea by a stairway of 108 steps. The sea has since drawn back.",
    "cardiff-castle 34, caernarfon-castle 21, conwy-castle 11, harlech-castle 6, caerphilly-castle 5, pembroke-castle 4, beaumaris-castle 3, gwrych-castle 2, castell-coch 1, powis-castle 1, chepstow-castle 1, criccieth-castle 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-castle-world", 'cities', "Name a famous castle or palace outside the UK", 'castle -uk', 0.05,
    "Neuschwanstein was still unfinished when Ludwig II died in 1886, and it opened to paying visitors within weeks.",
    "palace-of-versailles 32, neuschwanstein-castle 15, forbidden-city 6, the-kremlin 5, alhambra 5, prague-castle 4, winter-palace 3, dublin-castle 3, bran-castle 3, doges-palace 2, blarney-castle 2, schonbrunn-palace 2, colditz-castle 2, elysee-palace 1, topkapi-palace 1"),
  // W + List_of_cathedrals_in_the_United_Kingdom
  landmark("mp-cathedral-uk", 'cities', "Name a cathedral in the UK", 'cathedral uk', 0,
    "Salisbury Cathedral has the tallest spire in Britain and one of the oldest working clocks in the world.",
    "st-pauls-cathedral 32, canterbury-cathedral 12, york-minster 8, durham-cathedral 7, salisbury-cathedral 7, lincoln-cathedral 5, liverpool-cathedral 5, winchester-cathedral 4, westminster-cathedral 3, coventry-cathedral 2, ely-cathedral 2, exeter-cathedral 1, norwich-cathedral 1, wells-cathedral 1, gloucester-cathedral 1, worcester-cathedral 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-church-world", 'cities', "Name a famous church or cathedral outside the UK", 'church -uk', 0.02,
    "When Notre-Dame in Paris burned in 2019, its bees survived: about 180,000 of them live in hives on a lower roof.",
    "notre-dame 36, sagrada-familia 22, st-peters-basilica 8, sistine-chapel 6, st-basils-cathedral 4, sacre-c-ur 3, cologne-cathedral 3, florence-cathedral 2, milan-cathedral 2, st-marks-basilica 1, hagia-sophia 1, reims-cathedral 1, seville-cathedral 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-museum-london", 'cities', "Name a museum or gallery in London", 'museum london', 0,
    "The Natural History Museum's diplodocus, Dippy, is a plaster cast, made from bones that are in Pittsburgh.",
    "natural-history-museum 28, british-museum 23, science-museum 12, tate-modern 7, victoria-and-albert-museum 7, national-gallery 5, imperial-war-museum 3, tate-britain 2, madame-tussauds 1, national-portrait-gallery 1, london-transport-museum 1, royal-academy 1, london-museum 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-museum-world", 'cities', "Name a famous museum or gallery outside the UK", 'museum -uk', 0.03,
    "The Louvre was a royal palace, and before that a fortress. Part of its medieval moat can be seen in the basement.",
    "the-louvre 48, rijksmuseum 6, van-gogh-museum 5, metropolitan-museum-of-art 5, smithsonian-institution 4, prado-museum 4, museum-of-modern-art 4, uffizi-gallery 3, anne-frank-house 3, hermitage-museum 2, musee-dorsay 2, guggenheim-museum-bilbao 1, pompidou-centre 1, vatican-museums 1"),
  // W + List_of_football_stadiums_in_England
  landmark("mp-football-england", 'cities', "Name a football stadium in England", 'ften', 0,
    "In 1923 a policeman on a grey horse called Billy helped to clear the pitch for Wembley's first FA Cup final.",
    "old-trafford 26, wembley-stadium 19, anfield 18, stamford-bridge 6, emirates-stadium 5, st-james-park 4, etihad-stadium 4, villa-park 3, elland-road 2, tottenham-hotspur-stadium 2, goodison-park 2, stadium-of-light 1, hillsborough 1, molineux 1, craven-cottage 1"),
  // W + List_of_football_stadiums_in_Scotland
  landmark("mp-football-scotland", 'cities', "Name a football ground in Scotland", 'ftsc', 0.37,
    "Tannadice and Dens Park, home to Dundee's two clubs, are only about 200 yards apart.",
    "celtic-park 28, ibrox-stadium 27, hampden-park 26, tynecastle-park 4, pittodrie-stadium 4, easter-road 4, tannadice-park 1, rugby-park 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-football-europe", 'cities', "Name a football stadium in Europe outside the UK", 'fteur', 0.03,
    "Milan's San Siro is named after a district, and its official name honours the player Giuseppe Meazza.",
    "camp-nou 32, santiago-bernabeu-stadium 26, san-siro 13, allianz-arena 9, westfalenstadion 3, stade-de-france 3, parc-des-princes 2, johan-cruyff-arena 2, estadio-da-luz 1, stadio-olimpico 1, olympiastadion 1, aviva-stadium 1, metropolitano-stadium 1"),
  // W + List_of_national_parks_of_the_United_States
  landmark("mp-np-usa", 'physical', "Name a national park in the USA", 'npus', 0.0,
    "Much of Yellowstone sits inside the crater of a giant volcano, about 42 miles long and 26 miles wide.",
    "yellowstone-national-park 38, yosemite-national-park 25, grand-canyon-national-park 17, everglades-national-park 3, zion-national-park 2, joshua-tree-national-park 2, death-valley-national-park 2, rocky-mountain-national-park 1, sequoia-national-park 1, bryce-canyon-national-park 1, glacier-national-park 1, redwood-national-park 1, arches-national-park 1"),
  // W + National_parks_of_the_United_Kingdom
  landmark("mp-np-uk", 'physical', "Name a national park in the UK", 'npuk', 0,
    "The Peak District became the UK's first national park in 1951, nearly 20 years after walkers trespassed on Kinder Scout.",
    "peak-district-national-park 24, lake-district-national-park 23, snowdonia-national-park 11, dartmoor-national-park 9, new-forest-national-park 6, brecon-beacons-national-park 5, yorkshire-dales-national-park 5, cairngorms-national-park 4, south-downs-national-park 3, exmoor-national-park 2, north-york-moors-national-park 2, pembrokeshire-coast-national-park 1, loch-lomond-and-the-trossachs-national-park 1, the-broads 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-np-africa", 'physical', "Name a national park in Africa", 'npaf', 0.26,
    "Kruger is about the size of Wales, and it was set up as a game reserve in 1898.",
    "serengeti-national-park 38, kruger-national-park 37, maasai-mara 8, virunga-national-park 2, tsavo-east-national-park 2, kilimanjaro-national-park 2, etosha-national-park 1, chobe-national-park 1, table-mountain-national-park 1, ngorongoro-crater 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-natural-australia", 'physical', "Name a natural wonder in Australia", 'natural australia', 0.0,
    "There were only ever nine Twelve Apostles, and two of them have since collapsed into the sea.",
    "uluru 47, great-barrier-reef 36, twelve-apostles 4, blue-mountains 2, kakadu-national-park 1, daintree-rainforest 1, kata-tjuta 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-natural-usa", 'physical', "Name a natural wonder in the USA", 'natural usa', 0.0,
    "The Grand Canyon is about 277 miles long, and it takes about four and a half hours to drive from one rim to the other.",
    "grand-canyon-national-park 57, niagara-falls 11, yellowstone-national-park 6, yosemite-national-park 4, death-valley-national-park 3, old-faithful 3, monument-valley 2, everglades-national-park 1, the-great-lakes 1, mount-st-helens 1, mississippi-river 1, antelope-canyon 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-natural-uk", 'physical', "Name a natural wonder in the UK", 'natural uk', 0.05,
    "The White Cliffs of Dover are made from the shells of tiny sea creatures that lived in the time of the dinosaurs.",
    "giants-causeway 20, white-cliffs-of-dover 10, lake-district-national-park 9, cheddar-gorge 8, ben-nevis 7, snowdon 7, jurassic-coast 5, durdle-door 5, peak-district-national-park 4, loch-ness 4, malham-cove 2, the-needles 1, arthurs-seat 1, fingals-cave 1, snowdonia-national-park 1, windermere 1, lands-end 1, seven-sisters-cliffs 1, scafell-pike 1"),
  // W + Seven_Wonders_of_the_Ancient_World
  landmark("mp-wonders-ancient", 'cities', "Name a Wonder of the Ancient World, one of the original seven", 'wonder7a', 0.55,
    "Only the Great Pyramid still stands, though it is the oldest of the seven by about 2,000 years.",
    "great-pyramid-of-giza 37, hanging-gardens-of-babylon 27, colossus-of-rhodes 12, lighthouse-of-alexandria 9, temple-of-artemis 3, statue-of-zeus-at-olympia 3, mausoleum-at-halicarnassus 2"),
  // W + New_7_Wonders_of_the_World
  landmark("mp-wonders-new", 'cities', "Name a winner in the 2007 vote for the New Seven Wonders of the World", 'wonder7n', 0.8,
    "More than 100 million votes were counted, by phone and online, and little stopped people from voting more than once.",
    "great-wall-of-china 24, taj-mahal 21, christ-the-redeemer 13, colosseum 11, machu-picchu 11, great-pyramid-of-giza 6, petra 5, chichen-itza 4"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-theme-park-uk", 'cities', "Name a theme park in the UK", 'themeuk', 0,
    "Alton Towers isn't allowed to build higher than the treetops, so its Nemesis ride was sunk into a pit.",
    "alton-towers 47, thorpe-park 17, legoland-windsor 8, chessington-world-of-adventures 8, blackpool-pleasure-beach 7, drayton-manor 3, flamingo-land 3, paultons-park 1, lightwater-valley 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-theme-park-world", 'cities', "Name a theme park outside the UK", 'theme', 0,
    "Walt Disney World in Florida covers about 40 square miles, which makes it far bigger than Manhattan.",
    "walt-disney-world 25, disneyland-paris 25, disneyland 22, universal-studios 7, portaventura-world 5, seaworld 2, busch-gardens 1, six-flags 1, tivoli-gardens 1, legoland-billund 1, europa-park 1"),
  // W + List_of_World_Heritage_Sites_in_the_United_Kingdom
  landmark("mp-unesco-uk", 'cities', "Name a place in the UK on the UNESCO World Heritage list", 'unescouk', 0.79,
    "Liverpool lost its place on the list in 2021, only the third site ever to be removed.",
    "stonehenge 32, giants-causeway 9, hadrians-wall 7, city-of-bath 7, tower-of-london 6, jurassic-coast 5, lake-district-national-park 5, edinburgh-castle 3, westminster-abbey 2, kew-gardens 2, durham-cathedral 2, canterbury-cathedral 2, blenheim-palace 2, ironbridge 1, roman-baths 1, big-ben 1, houses-of-parliament 1, maritime-greenwich 1, st-kilda 1, saltaire 1, forth-bridge 1"),
  // W + List_of_British_racecourses
  landmark("mp-racecourse", 'cities', "Name a British racecourse", 'race', 0.01,
    "Chester's racecourse is the oldest still in use in Britain: races have been run there since the 1530s.",
    "aintree-racecourse 27, ascot-racecourse 22, cheltenham-racecourse 16, epsom-downs-racecourse 9, newmarket-racecourse 5, york-racecourse 3, doncaster-racecourse 3, goodwood-racecourse 2, kempton-park-racecourse 2, newbury-racecourse 1, sandown-park-racecourse 1, chepstow-racecourse 1, uttoxeter-racecourse 1, haydock-park-racecourse 1, ayr-racecourse 1"),
  // W + The_Open_Championship
  landmark("mp-open-golf", 'cities', "Name a golf course that has hosted the Open Championship", 'openg', 0.43,
    "Prestwick, on the Ayrshire coast, held the first 12 Opens. Only eight players entered in 1860.",
    "st-andrews-links 46, carnoustie 8, royal-birkdale 7, royal-troon 7, turnberry 7, royal-liverpool 5, royal-portrush 4, muirfield 4, royal-lytham-st-annes 3, royal-st-georges 1"),
  // W + London_station_group
  landmark("mp-london-terminus", 'cities', "Name a London railway terminus", 'terminus', 0.03,
    "Waterloo has 24 platforms, more than any other station in the UK.",
    "kings-cross-station 20, euston-station 17, paddington-station 14, waterloo-station 13, victoria-station 12, st-pancras-international 7, liverpool-street-station 5, marylebone-station 3, charing-cross-station 2, london-bridge 2"),
  // W + List_of_London_Monopoly_locations
  landmark("mp-monopoly", 'cities', "Name a street, square or station on the London Monopoly board", 'monopoly', 0.0,
    "The Angel, Islington, was a building, not a street: the men picking the names are said to have stopped there for tea.",
    "mayfair 26, park-lane 17, old-kent-road 16, oxford-street 6, regent-street 4, trafalgar-square 4, kings-cross-station 4, bond-street 3, pall-mall 3, whitechapel-road 2, fleet-street 2, piccadilly 2, leicester-square 2, liverpool-street-station 1, whitehall 1, marylebone-station 1"),
  // W + The_Royal_Parks
  landmark("mp-royal-park", 'cities', "Name a Royal Park in London, one of eight", 'royalpark', 0.42,
    "The deer in Richmond Park number more than 600, and there have been herds there since the 1630s.",
    "hyde-park 50, regents-park 13, st-jamess-park 8, richmond-park 8, green-park 6, greenwich-park 3, kensington-gardens 3, bushy-park 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-temple", 'cities', "Name a famous temple or shrine", 'temple', 0.59,
    "Angkor Wat covers about 400 acres, which makes it the largest religious monument in the world.",
    "angkor-wat 28, the-parthenon 13, golden-temple 12, luxor-temple 6, karnak 5, temple-of-artemis 4, abu-simbel 3, fushimi-inari-shrine 3, pantheon 3, borobudur 2, golden-pavilion 2, chichen-itza 1, kaaba 1, meiji-shrine 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-mosque", 'cities', "Name a famous mosque", 'mosque', 0.77,
    "The Mosque–Cathedral of Córdoba has a full-sized cathedral built into the middle of it.",
    "blue-mosque 29, hagia-sophia 22, great-mosque-of-mecca 14, sheikh-zayed-grand-mosque 6, prophets-mosque 4, london-central-mosque 4, hassan-ii-mosque 3, east-london-mosque 2, taj-mahal 2, mosque-cathedral-of-cordoba 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-statue", 'cities', "Name a famous statue or monument", 'statue', 0,
    "Mount Rushmore was meant to show the presidents down to the waist, but the money ran out in 1941.",
    "statue-of-liberty 47, christ-the-redeemer 16, nelsons-column 7, michelangelos-david 7, angel-of-the-north 5, mount-rushmore 3, the-little-mermaid 2, great-sphinx-of-giza 2, lincoln-memorial 1, eros 1, manneken-pis 1, easter-island-statues 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-square", 'cities', "Name a famous square or plaza", 'square', 0.02,
    "Trafalgar Square's fourth plinth stood empty for more than 150 years, because the money for its statue ran out.",
    "trafalgar-square 33, times-square 25, red-square 8, leicester-square 7, tiananmen-square 6, st-marks-square 5, st-peters-square 2, piccadilly-circus 1, covent-garden 1, sloane-square 1, plaza-mayor 1, tahrir-square 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-england", 'cities', "Name a landmark in England that isn't in London", 'england -london', 0,
    "The Angel of the North's wings are 54 metres across, wider than a Boeing 757's.",
    "stonehenge 41, blackpool-tower 11, angel-of-the-north 8, windsor-castle 5, white-cliffs-of-dover 4, hadrians-wall 4, old-trafford 3, york-minster 2, eden-project 2, clifton-suspension-bridge 2, lake-district-national-park 2, anfield 2, royal-liver-building 1, roman-baths 1, humber-bridge 1, warwick-castle 1, canterbury-cathedral 1, alton-towers 1, durdle-door 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-canada", 'cities', "Name a landmark in Canada", 'canada', 0.41,
    "The CN Tower was the tallest free-standing structure in the world for 32 years, until the Burj Khalifa passed it.",
    "cn-tower 45, niagara-falls-canada 36, banff-national-park 5, lake-louise 2, stanley-park 1, rogers-centre 1, parliament-hill 1, chateau-frontenac 1, capilano-suspension-bridge 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-europe", 'cities', "Name a famous landmark in Europe", 'europe', 0,
    "On a sunny day the heat bends the Eiffel Tower slightly, and its top traces a circle about 15 centimetres across.",
    "eiffel-tower 43, colosseum 12, big-ben 11, leaning-tower-of-pisa 5, sagrada-familia 3, stonehenge 3, buckingham-palace 2, the-acropolis 2, brandenburg-gate 2, tower-bridge 2, london-eye 2, the-louvre 1, arc-de-triomphe 1, notre-dame 1, trevi-fountain 1, berlin-wall 1, the-kremlin 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-lm-asia", 'cities', "Name a famous landmark in Asia", 'asia', 0.0,
    "The Taj Mahal's four minarets lean slightly outwards, probably so that they would fall away from the tomb if they collapsed.",
    "great-wall-of-china 32, taj-mahal 31, burj-khalifa 8, mount-fuji 5, angkor-wat 4, mount-everest 4, petronas-towers 3, petra 2, marina-bay-sands 2, forbidden-city 1, tokyo-tower 1, terracotta-army 1, tiananmen-square 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-museum-uk", 'cities', "Name a museum or gallery in the UK that isn't in London", 'museum uk -london', 0.37,
    "York's Jorvik Viking Centre is built over the dig where archaeologists found a whole Viking street.",
    "national-railway-museum 13, jorvik-viking-centre 12, beamish 9, titanic-belfast 8, national-museum-of-scotland 6, ashmolean-museum 6, kelvingrove-art-gallery-and-museum 6, tate-liverpool 6, science-and-industry-museum 4, black-country-living-museum 4, the-beatles-story 3, bletchley-park 3, national-football-museum 2, baltic 2, mary-rose 2, imperial-war-museum-north 2, walker-art-gallery 1"),
  // Our own list, not one source: open-ended, so more could be added
  landmark("mp-natural-world", 'physical', "Name a famous natural wonder, anywhere in the world", 'natural', 0,
    "Victoria Falls throws up so much spray that it can be seen from 30 miles away, and feeds a rainforest on the opposite cliff.",
    "grand-canyon-national-park 28, mount-everest 11, great-barrier-reef 10, niagara-falls 9, victoria-falls 7, uluru 6, giants-causeway 4, amazon-rainforest 2, mount-kilimanjaro 2, mount-fuji 1, mount-vesuvius 1, iguazu-falls 1, angel-falls 1, white-cliffs-of-dover 1, table-mountain 1, yellowstone-national-park 1, mount-etna 1, cheddar-gorge 1"),

  // ───────────── B. Cities, regions, islands and volcanoes ─────────────
  // W + List_of_Olympic_Games_host_cities
  place("mp-olympics-summer", 'cities', 'city', "Name a city that has hosted the Summer Olympics",
    "gr-athens fr-paris us-st-louis gb-london se-stockholm be-antwerp nl-amsterdam us-los-angeles de-berlin fi-helsinki au-melbourne it-rome jp-tokyo mx-mexico-city de-munich ca-montreal ru-moscow kr-seoul es-barcelona us-atlanta au-sydney cn-beijing br-rio-de-janeiro",
    "",
    0.05, "Melbourne hosted in 1956, but the horse riding was held five months earlier in Stockholm because of Australia's quarantine rules.",
    "gb-london 28, fr-paris 16, cn-beijing 10, gr-athens 9, br-rio-de-janeiro 7, es-barcelona 7, jp-tokyo 7, au-sydney 5, us-los-angeles 3, us-atlanta 2, it-rome 1, ca-montreal 1"),
  // W + List_of_Olympic_Games_host_cities
  place("mp-olympics-winter", 'cities', 'city', "Name a place that has hosted the Winter Olympics",
    "fr-chamonix ch-st-moritz us-lake-placid de-garmisch-partenkirchen no-oslo it-cortina-dampezzo us-squaw-valley at-innsbruck fr-grenoble jp-sapporo ba-sarajevo ca-calgary fr-albertville no-lillehammer jp-nagano us-salt-lake-city it-turin ca-vancouver ru-sochi kr-pyeongchang cn-beijing it-milan",
    "cn-zhangjiakou it-verona kr-gangneung",
    0.75, "Beijing is the only city to have hosted both a Summer and a Winter Olympics.",
    "ca-vancouver 14, ru-sochi 14, cn-beijing 11, it-milan 10, us-salt-lake-city 9, it-turin 7, no-lillehammer 7, ca-calgary 6, it-cortina-dampezzo 4, at-innsbruck 3, ba-sarajevo 3, jp-nagano 2, fr-chamonix 2, fr-albertville 1"),
  // W + Commonwealth_Games
  place("mp-commonwealth-games", 'cities', 'city', "Name a city that has hosted the Commonwealth Games",
    "ca-hamilton gb-london au-sydney nz-auckland ca-vancouver gb-cardiff au-perth jm-kingston gb-edinburgh nz-christchurch au-brisbane ca-edmonton ca-victoria my-kuala-lumpur gb-manchester au-melbourne in-delhi gb-glasgow au-gold-coast gb-birmingham",
    "in-new-delhi",
    0.8, "The first Games, in Hamilton, Canada, in 1930, were called the British Empire Games.",
    "gb-manchester 24, gb-birmingham 22, gb-glasgow 20, au-melbourne 8, au-gold-coast 5, in-delhi 4, gb-edinburgh 4, au-sydney 2, my-kuala-lumpur 1, nz-auckland 1"),
  // W + List_of_FIFA_World_Cup_finals
  place("mp-world-cup-final", 'cities', 'city', "Name a city that has hosted a men's football World Cup final",
    "uy-montevideo it-rome fr-paris br-rio-de-janeiro ch-bern se-stockholm cl-santiago gb-london mx-mexico-city de-munich ar-buenos-aires es-madrid us-los-angeles jp-yokohama de-berlin za-johannesburg ru-moscow qa-doha us-new-york",
    "fr-saint-denis jp-tokyo us-pasadena-california us-newark us-jersey-city",
    0.82, "The 1950 decider in Rio wasn't officially a final: it was the last match of a four-team group.",
    "gb-london 30, fr-paris 11, br-rio-de-janeiro 10, de-berlin 8, ru-moscow 6, za-johannesburg 6, qa-doha 6, us-new-york 6, it-rome 4, mx-mexico-city 3, ar-buenos-aires 2, es-madrid 2, de-munich 1"),
  // W + 2026_FIFA_World_Cup
  place("mp-world-cup-2026", 'cities', 'city', "Name a host city of the 2026 men's football World Cup",
    "mx-mexico-city mx-guadalajara mx-monterrey ca-toronto ca-vancouver us-atlanta us-boston us-dallas us-houston us-kansas-city us-los-angeles us-miami us-new-york us-philadelphia us-san-francisco us-seattle",
    "us-arlington us-kansas-city-kansas us-newark us-jersey-city us-san-jose us-oakland",
    0.15, "It was the first World Cup shared by three countries, and Mexico City's Azteca became the first stadium to stage matches at three of them.",
    "us-new-york 24, us-los-angeles 13, mx-mexico-city 12, us-miami 9, ca-toronto 8, us-dallas 6, us-boston 5, ca-vancouver 4, us-atlanta 4, us-houston 3, us-seattle 3, us-san-francisco 2"),
  // W + List_of_host_cities_of_the_Eurovision_Song_Contest
  place("mp-eurovision", 'cities', 'city', "Name a city that has hosted the Eurovision Song Contest",
    "ch-lugano de-frankfurt nl-hilversum fr-cannes gb-london lu-luxembourg dk-copenhagen it-naples at-vienna es-madrid nl-amsterdam ie-dublin gb-edinburgh gb-brighton se-stockholm nl-the-hague fr-paris il-jerusalem gb-harrogate de-munich se-gothenburg no-bergen be-brussels ch-lausanne hr-zagreb it-rome se-malmo ie-millstreet no-oslo gb-birmingham ee-tallinn lv-riga tr-istanbul ua-kyiv gr-athens fi-helsinki rs-belgrade ru-moscow de-dusseldorf az-baku pt-lisbon il-tel-aviv nl-rotterdam it-turin gb-liverpool ch-basel",
    "bg-burgas",
    0.81, "Millstreet in County Cork, home to about 1,500 people, hosted the 1993 contest in an equestrian arena.",
    "gb-liverpool 25, gb-london 9, ie-dublin 7, se-stockholm 7, se-malmo 7, at-vienna 6, dk-copenhagen 5, gb-birmingham 4, it-turin 4, no-oslo 4, pt-lisbon 3, ua-kyiv 3, ch-basel 3, nl-rotterdam 3, il-tel-aviv 2, gb-brighton 1"),
  // W + European_Capital_of_Culture
  place("mp-capital-of-culture", 'cities', 'city', "Name a city that has been a European Capital of Culture",
    "gr-athens it-florence nl-amsterdam de-berlin fr-paris gb-glasgow ie-dublin es-madrid be-antwerp pt-lisbon lu-luxembourg dk-copenhagen gr-thessaloniki se-stockholm de-weimar fr-avignon no-bergen it-bologna be-brussels fi-helsinki pl-krakow cz-prague is-reykjavik es-santiago-de-compostela pt-porto nl-rotterdam be-bruges es-salamanca at-graz it-genoa fr-lille ie-cork gr-patra ro-sibiu gb-liverpool no-stavanger at-linz lt-vilnius de-essen tr-istanbul hu-pecs ee-tallinn fi-turku pt-guimaraes si-maribor sk-kosice fr-marseille lv-riga se-umea be-mons cz-plzen es-san-sebastian pl-wroc-aw dk-aarhus cy-paphos nl-leeuwarden mt-valletta it-matera bg-plovdiv ie-galway hr-rijeka lt-kaunas rs-novi-sad ro-timisoara hu-veszprem no-bod ee-tartu de-chemnitz fi-oulu",
    "pt-evora lv-liepaga fr-bourges cz-ceske-budejovice mk-skopje se-kiruna pl-lublin cy-larnaka be-leuven es-granada de-dortmund de-duisburg de-bochum de-gelsenkirchen de-oberhausen fr-aix-en-provence fr-arles",
    0.94, "Glasgow's turn in 1990 set the pattern: it was the first industrial city chosen, after Athens, Florence, Amsterdam, West Berlin and Paris.",
    "gb-liverpool 38, gb-glasgow 13, fr-paris 8, gr-athens 5, ie-dublin 4, pt-lisbon 3, it-florence 3, cz-prague 2, de-berlin 2, dk-copenhagen 2, be-brussels 2, pl-krakow 1, be-bruges 1, fr-marseille 1, ie-galway 1"),
  // W + List_of_metro_systems
  place("mp-metro-europe", 'cities', 'city', "Name a European city with a metro or underground railway",
    "at-vienna by-minsk be-brussels bg-sofia cz-prague dk-copenhagen fi-helsinki fr-lille fr-lyon fr-marseille fr-paris fr-rennes fr-toulouse de-berlin de-hamburg de-munich de-nuremberg gr-athens gr-thessaloniki hu-budapest it-brescia it-catania it-genoa it-milan it-naples it-rome it-turin nl-amsterdam nl-rotterdam no-oslo pl-warsaw pt-lisbon ro-bucharest ru-kazan ru-moscow ru-nizhny-novgorod ru-saint-petersburg ru-samara es-barcelona es-bilbao es-madrid se-stockholm ch-lausanne ua-dnipro ua-kharkiv ua-kyiv gb-glasgow gb-london es-valencia tr-istanbul",
    "ru-yekaterinburg am-yerevan az-baku ge-tbilisi gb-newcastle gb-liverpool gb-manchester pt-porto es-seville es-malaga es-palma be-charleroi be-antwerp de-frankfurt de-cologne de-stuttgart fr-rouen ru-volgograd de-dusseldorf de-dortmund de-essen de-hanover gb-edinburgh es-alicante es-granada es-zaragoza nl-the-hague ie-dublin fr-nice fr-strasbourg fr-bordeaux rs-belgrade de-bochum de-duisburg de-gelsenkirchen de-bonn de-wuppertal de-bielefeld de-ludwigshafen de-mannheim es-vigo gb-birmingham gb-nottingham gb-sheffield ch-zurich ch-geneva pl-krakow se-gothenburg gb-sunderland gb-south-shields gb-whitley-bay gb-tynemouth gb-salford gb-oldham gb-rochdale gb-bury gb-wolverhampton gb-cardiff gb-watford gr-piraeus es-badalona es-leganes es-mostoles es-barakaldo es-getxo es-sabadell es-terrassa fr-saint-denis it-perugia de-furth de-karlsruhe de-herne de-oberhausen de-offenbach ru-chelyabinsk",
    0.03, "Budapest's first line opened in 1896, the oldest on the European mainland.",
    "gb-london 38, fr-paris 24, es-madrid 5, de-berlin 5, es-barcelona 4, gb-glasgow 4, it-rome 3, ru-moscow 2, hu-budapest 2, cz-prague 2, pt-lisbon 2, it-milan 1, dk-copenhagen 1, at-vienna 1, gb-newcastle 1"),
  // W + List_of_metro_systems
  place("mp-metro-asia", 'cities', 'city', "Name an Asian city with a metro or underground railway",
    "bd-dhaka cn-beijing cn-changchun cn-changsha cn-changzhou cn-chengdu cn-chongqing cn-dalian cn-dongguan cn-foshan cn-fuzhou cn-guangzhou cn-guiyang cn-hangzhou cn-harbin cn-hefei cn-hohhot cn-hong-kong cn-jinan cn-jinhua cn-kunming cn-lanzhou cn-luoyang cn-macau cn-nanchang cn-nanjing cn-nanning cn-nantong cn-ningbo cn-qingdao cn-shanghai cn-shaoxing cn-shenyang cn-shenzhen cn-shijiazhuang cn-suzhou cn-taiyuan cn-taizhou cn-tianjin cn-urumqi cn-wenzhou cn-wuhan cn-wuhu cn-wuxi cn-xiamen cn-xian cn-xuzhou cn-zhengzhou in-agra in-ahmedabad in-bengaluru in-bhopal in-chennai in-delhi in-gurugram in-hyderabad in-indore in-jaipur in-kanpur in-kochi in-kolkata in-lucknow in-mumbai in-meerut in-nagpur in-noida in-patna in-pune id-jakarta id-palembang ir-isfahan ir-mashhad ir-shiraz ir-karaj ir-tabriz ir-tehran jp-fukuoka jp-hiroshima jp-kobe jp-kyoto jp-nagoya jp-osaka jp-sapporo jp-sendai jp-tokyo jp-yokohama kz-almaty kz-astana kp-pyongyang kr-busan kr-daegu kr-daejeon kr-gwangju kr-incheon kr-seoul my-kuala-lumpur pk-lahore ph-manila qa-doha sa-mecca sa-riyadh sg-singapore tw-kaohsiung tw-new-taipei tw-taipei tw-taichung tw-taoyuan th-bangkok ae-dubai uz-tashkent vn-hanoi vn-ho-chi-minh-city ru-novosibirsk ru-yekaterinburg tr-ankara tr-izmir tr-bursa tr-adana",
    "tr-istanbul am-yerevan az-baku ge-tbilisi jp-saitama jp-chiba il-haifa il-tel-aviv jp-kitakyushu jp-naha ru-moscow lk-colombo ae-abu-dhabi il-jerusalem tr-konya tr-antalya tr-kayseri tr-gaziantep tr-samsun tr-eskisehir jp-kawasaki jp-okayama id-bandung pk-karachi in-thane in-faridabad in-ghaziabad in-howrah kr-suwon kr-goyang kr-seongnam kr-bucheon kr-ansan ph-quezon-city ph-pasay-city th-nonthaburi id-bekasi my-shah-alam ir-qom ir-ahvaz tr-izmit cn-zhuhai cn-jiaxing in-surat ae-sharjah",
    0.79, "Tokyo's first underground line opened in 1927, the oldest in Asia.",
    "jp-tokyo 38, cn-beijing 11, cn-hong-kong 9, sg-singapore 7, cn-shanghai 7, in-delhi 5, kr-seoul 5, ae-dubai 5, th-bangkok 4, in-mumbai 1, my-kuala-lumpur 1, jp-osaka 1"),
  // W + List_of_metro_systems
  place("mp-metro-americas", 'cities', 'city', "Name a city in the Americas with a metro or subway",
    "ar-buenos-aires br-belo-horizonte br-brasilia br-fortaleza br-porto-alegre br-recife br-rio-de-janeiro br-salvador br-sao-paulo ca-montreal ca-toronto ca-vancouver cl-santiago co-medellin do-santo-domingo ec-quito mx-guadalajara mx-mexico-city mx-monterrey pa-panama-city pe-lima us-atlanta us-baltimore us-boston us-chicago us-cleveland us-honolulu us-los-angeles us-miami us-new-york us-philadelphia us-san-francisco us-washington-d-c ve-caracas ve-maracaibo ve-valencia",
    "us-oakland us-berkeley us-jersey-city us-newark us-buffalo us-pittsburgh us-seattle us-dallas us-houston us-denver us-portland us-san-diego us-st-louis cl-valparaiso ca-edmonton ca-calgary ca-ottawa us-san-jose us-minneapolis us-phoenix us-sacramento us-detroit co-bogota us-new-orleans us-rochester us-charlotte us-salt-lake-city us-las-vegas us-santa-monica ve-los-teques cl-concepcion cl-san-bernardo br-teresina br-natal br-maceio br-joao-pessoa br-duque-de-caxias ca-laval ca-longueuil ca-burnaby ca-surrey ca-mississauga us-evanston us-hialeah us-pasadena-california us-long-beach co-bello pe-callao ar-mendoza us-arlington",
    0.79, "Buenos Aires had the first underground railway in Latin America, opened in 1913.",
    "us-new-york 57, us-washington-d-c 7, us-chicago 6, ca-toronto 5, us-boston 4, us-los-angeles 3, us-san-francisco 3, mx-mexico-city 3, ca-montreal 2, br-sao-paulo 1, br-rio-de-janeiro 1, ar-buenos-aires 1"),
  // W + Danube
  place("mp-on-danube", 'cities', 'city', "Name a city or town on the River Danube",
    "at-vienna at-linz hu-budapest rs-belgrade sk-bratislava rs-novi-sad ro-galati de-regensburg ro-braila de-ingolstadt de-ulm bg-ruse ro-drobeta-turnu-severin ua-izmayil ro-tulcea ro-giurgiu ro-calarasi de-passau hu-vac",
    "hu-gyor hu-szekszard",
    0.7, "The Danube flows through or along the border of ten countries and four of their capitals, more than any other river.",
    "hu-budapest 38, at-vienna 28, rs-belgrade 8, sk-bratislava 8, at-linz 2, de-ulm 1, de-passau 1, rs-novi-sad 1"),
  // W + Rhine
  place("mp-on-rhine", 'cities', 'city', "Name a city or town on the River Rhine",
    "ch-basel fr-strasbourg de-karlsruhe de-speyer de-ludwigshafen de-mannheim de-worms de-mainz de-wiesbaden de-koblenz de-bonn de-cologne de-leverkusen de-dusseldorf de-neuss de-duisburg de-krefeld de-wesel de-konstanz ch-schaffhausen ch-chur nl-arnhem de-neuwied",
    "nl-nijmegen nl-rotterdam nl-utrecht nl-dordrecht nl-leiden nl-alphen-aan-den-rijn li-vaduz at-bregenz fr-mulhouse at-dornbirn de-friedrichshafen nl-deventer nl-zwolle de-offenburg de-lahr",
    0.88, "The Rhine reaches the sea near Rotterdam under other names, after splitting into channels such as the Waal and the Lek.",
    "de-cologne 38, de-dusseldorf 12, de-bonn 9, ch-basel 9, fr-strasbourg 7, nl-rotterdam 5, de-koblenz 3, de-mainz 3, de-mannheim 1, nl-arnhem 1, de-duisburg 1"),
  // W + Nile
  place("mp-on-nile", 'cities', 'city', "Name a city or town on the River Nile",
    "eg-cairo eg-giza eg-luxor eg-aswan sd-khartoum sd-omdurman ss-juba ug-jinja eg-kom-ombo eg-isna eg-qena eg-sohag eg-girga eg-asyut eg-mallawi eg-el-minya eg-samalut eg-beni-mazar eg-beni-suef eg-dumyat eg-rosetta eg-el-mansura eg-benha sd-atbarah sd-shendi sd-berber sd-dongola ss-bor ss-malakal sd-kosti sd-ed-dueim sd-medani sd-sennar sd-ad-damazin et-bahir-dar",
    "eg-alexandria eg-tanta eg-shibin-el-kom sd-ad-damir ss-bentiu ug-pakwach ug-masindi-port ug-kampala ug-adjumani",
    0.69, "Khartoum stands where the Blue Nile from Ethiopia meets the White Nile from the Great Lakes region.",
    "eg-cairo 55, eg-luxor 16, eg-aswan 9, sd-khartoum 6, eg-alexandria 4, eg-giza 2, ss-juba 1"),
  // W + River_Thames
  place("mp-on-thames", 'cities', 'city', "Name a town or city on the River Thames",
    "gb-london gb-oxford gb-reading gb-windsor gb-henley-on-thames gb-marlow gb-maidenhead gb-staines gb-abingdon-on-thames gb-wallingford gb-lechlade gb-cricklade gb-gravesend gb-tilbury gb-dartford gb-walton-on-thames gb-weybridge gb-chertsey gb-kingston-upon-thames gb-richmond gb-southend-on-sea gb-grays",
    "gb-slough gb-egham gb-basildon",
    0.1, "In Oxford the Thames has a second name, the Isis, and Oxford University's second rowing crew is named after it.",
    "gb-london 38, gb-oxford 14, gb-reading 9, gb-windsor 7, gb-kingston-upon-thames 6, gb-henley-on-thames 6, gb-richmond 4, gb-marlow 2, gb-maidenhead 2, gb-staines 1, gb-abingdon-on-thames 1"),
  // W + Mississippi_River
  place("mp-on-mississippi", 'cities', 'city', "Name a US city on the Mississippi River",
    "us-minneapolis us-saint-paul us-st-cloud us-brainerd us-winona us-la-crosse us-dubuque us-davenport us-rock-island us-burlington-iowa us-quincy us-alton us-st-louis us-cape-girardeau us-memphis us-greenville-mississippi us-vicksburg us-baton-rouge us-new-orleans",
    "us-metairie us-st-charles",
    0.67, "In 1812, earthquakes near New Madrid, Missouri, made the Mississippi appear to run backwards for a few hours.",
    "us-new-orleans 43, us-memphis 18, us-st-louis 13, us-minneapolis 7, us-baton-rouge 6, us-saint-paul 1, us-davenport 1"),
  // W + Mediterranean_Sea, and distance to the coast
  place("mp-mediterranean", 'cities', 'city', "Name a city or town on the Mediterranean coast",
    "al-durres al-vlore al-sarande al-lezhe cy-limassol cy-larnaka cy-famagusta cy-paphos dz-algiers dz-oran dz-annaba dz-bejaia dz-skikda dz-mostaganem dz-jijel eg-alexandria eg-port-said eg-dumyat eg-rosetta eg-el-arish eg-matruh eg-el-daba es-barcelona es-valencia es-malaga es-palma es-alicante es-badalona es-cartagena es-almeria es-marbella es-castello es-mataro es-tarragona es-melilla es-roquetas-de-mar es-torrevieja es-mijas es-velez-malaga es-gandia es-fuengirola es-benidorm es-estepona es-viladecans es-sagunto es-vilanova-i-la-geltru es-torremolinos es-motril es-calvia es-ibiza fr-marseille fr-nice fr-toulon fr-cannes fr-juan-les-pins fr-ajaccio fr-frejus fr-hyeres fr-bastia gr-athens gr-thessaloniki gr-piraeus gr-patra gr-heraklion gr-volos gr-kalamaria gr-glyfada gr-hania gr-ilioupoli gr-keratsini gr-chalkida gr-kalamata gr-kavala gr-rodos gr-alexandroupoli gr-corfu gr-mitilini gr-chios gr-pirgos hr-split hr-rijeka hr-zadar hr-pula hr-sibenik hr-dubrovnik il-tel-aviv il-haifa it-naples it-salerno it-palermo it-catania it-genoa it-bari it-pescara it-cagliari it-venice it-messina it-trieste it-taranto it-reggio-di-calabria it-livorno it-rimini it-mestre it-siracusa it-barletta it-brindisi it-ancona it-la-spezia it-torre-del-greco it-lido-di-ostia it-pozzuoli it-marsala it-pesaro it-gela it-trapani it-quartu-santelena it-castellammare-di-stabia it-massa it-crotone it-viareggio it-savona it-civitavecchia it-fano it-olbia it-molfetta it-manfredonia it-bisceglie it-trani it-montesilvano it-bagheria it-mazara-del-vallo it-sanremo it-vibo-valentia lb-beirut lb-tripoli lb-sidon lb-babda ly-tripoli ly-benghazi ly-misrata ly-tubruq ly-al-khums ly-az-zawiyah ly-zuwara ly-surt ly-darnah mc-monaco mt-valletta ps-gaza-city sy-latakia sy-tartus tn-tunis tn-sfax tn-sousse tn-gabes tn-zarzis tn-bizerte tn-nabeul tn-lariana tn-hammamet tn-monastir tn-mahdia tr-izmir tr-antalya tr-mersin tr-iskenderun tr-samandagi tr-bodrum es-ceuta",
    "es-elche es-reus es-el-ejido es-sant-cugat-del-valles es-torrent es-granollers es-san-vicent-del-raspeig es-mollet-del-valles fr-montpellier fr-perpignan fr-beziers fr-arles fr-narbonne gr-agrinio gr-nea-ionia gr-agia-paraskevi gr-petroupolis gr-katerini gr-lamia gr-polygyros il-ramla it-pisa it-lecce it-ravenna it-sassari it-andria it-cesena it-catanzaro it-giugliano-in-campania it-latina it-aprilia it-casoria it-lamezia-terme it-grosseto it-acerra it-modica it-bitonto it-vittoria ly-al-marj ly-shahhat tn-ben-gardane tr-tarsus tr-soke it-rome tr-istanbul tr-canakkale ma-tangier fr-aix-en-provence es-algeciras tr-adana tr-antakya ly-ajdabiya",
    0.02, "The Mediterranean is thought to have nearly dried up about six million years ago, then refilled when the Atlantic broke through at Gibraltar.",
    "es-barcelona 21, fr-nice 12, fr-marseille 9, it-naples 7, gr-athens 7, es-malaga 6, es-valencia 5, mc-monaco 4, fr-cannes 4, eg-alexandria 3, it-venice 3, es-palma 2, es-alicante 2, es-benidorm 2, it-genoa 1, hr-split 1, il-tel-aviv 1, tr-istanbul 1, hr-dubrovnik 1"),
  // W + Black_Sea, and distance to the coast
  place("mp-black-sea", 'cities', 'city', "Name a city or town on the Black Sea coast",
    "bg-burgas bg-varna ro-constanta ua-odesa ua-sevastopol ua-yalta ua-yevpatoriya ru-novorossiysk ru-gelendzhik ru-sochi ru-tuapse ge-poti ge-batumi ge-sukhumi tr-samsun tr-trabzon tr-ordu tr-giresun tr-rize tr-sinop tr-zonguldak",
    "tr-istanbul ua-mariupol ua-berdyansk ua-kerch ua-mykolayiv ua-kherson ru-taganrog ru-yeysk ua-illichivsk tr-bafra ua-simferopol",
    0.86, "Below about 150 metres the Black Sea has almost no oxygen, so ancient wooden shipwrecks survive there nearly intact.",
    "ua-odesa 27, ru-sochi 14, tr-istanbul 14, ua-sevastopol 10, ua-yalta 8, bg-varna 8, bg-burgas 5, ro-constanta 3, tr-trabzon 2, ge-batumi 2"),
  // W + Baltic_Sea, and distance to the coast
  place("mp-baltic", 'cities', 'city', "Name a city or town on the Baltic Sea coast",
    "se-stockholm fi-helsinki ee-tallinn lv-riga ru-saint-petersburg pl-gdansk pl-gdynia dk-copenhagen ru-kaliningrad lt-klaipeda lv-liepaga lv-ventspils ee-parnu fi-turku fi-pori fi-vaasa fi-kokkola fi-oulu fi-porvoo se-lulea se-umea se-skelleftea se-ornskoldsvik se-harnosand se-sundsvall se-gavle se-norrkoping se-nykoping se-kalmar se-karlskrona se-malmo se-visby de-stralsund de-rostock de-kiel de-flensburg de-lubeck ru-vyborg pl-koszalin se-sodertalje de-universitats-und-hansestadt-greifswald",
    "se-helsingborg dk-aarhus dk-svendborg dk-odense dk-aalborg dk-vejle dk-kolding dk-horsens se-halmstad se-gothenburg pl-szczecin dk-roskilde se-taby se-sollentuna se-haninge se-huddinge dk-hvidovre dk-randers se-lund ee-narva pl-elblag",
    0.72, "The northern Baltic is so fresh that pike and perch live in it alongside herring.",
    "se-stockholm 21, lv-riga 14, fi-helsinki 13, ee-tallinn 13, pl-gdansk 11, dk-copenhagen 8, ru-saint-petersburg 7, ru-kaliningrad 2, se-malmo 1, de-lubeck 1, de-kiel 1, de-rostock 1"),
  // W + Great_Lakes, and coordinates
  place("mp-great-lakes", 'cities', 'city', "Name a city or town on the shore of one of the Great Lakes",
    "ca-toronto ca-hamilton ca-mississauga ca-oshawa ca-kingston ca-thunder-bay ca-sarnia us-chicago us-cleveland us-milwaukee us-buffalo us-gary us-evanston us-waukegan us-racine us-sheboygan us-erie us-duluth us-superior us-marquette us-muskegon us-benton-harbor us-traverse-city us-green-bay us-toledo us-bay-city us-marinette us-rochester",
    "us-detroit ca-windsor us-niagara-falls us-sault-ste-marie ca-barrie us-saginaw ca-markham ca-sudbury us-watertown us-dearborn ca-belleville us-grand-rapids us-syracuse",
    0.73, "Lake Michigan is the only one of the five Great Lakes that lies wholly inside the United States.",
    "us-chicago 45, ca-toronto 27, us-detroit 9, us-buffalo 4, us-cleveland 4, us-milwaukee 3, ca-hamilton 1"),
  // W + List_of_capitals_in_the_United_States
  place("mp-us-capital", 'cities', 'city', "Name a US state capital",
    "us-montgomery us-juneau us-phoenix us-little-rock us-sacramento us-denver us-hartford us-dover us-tallahassee us-atlanta us-honolulu us-boise us-springfield-illinois us-indianapolis us-des-moines us-topeka us-frankfort us-baton-rouge us-augusta-maine us-annapolis us-boston us-lansing us-saint-paul us-jackson us-jefferson-city us-helena us-lincoln us-carson-city us-concord us-trenton us-santa-fe us-albany us-raleigh us-bismarck us-columbus us-oklahoma-city us-salem us-harrisburg us-providence us-columbia us-pierre us-nashville us-austin us-salt-lake-city us-montpelier us-richmond us-olympia us-charleston-west-virginia us-madison us-cheyenne",
    "us-washington-d-c",
    0.73, "Only 17 of the 50 state capitals are also their state's biggest city. New York's is Albany, Florida's Tallahassee and Illinois's Springfield.",
    "us-austin 13, us-sacramento 13, us-boston 12, us-atlanta 7, us-phoenix 6, us-denver 6, us-nashville 5, us-honolulu 5, us-salt-lake-city 4, us-albany 4, us-tallahassee 3, us-baton-rouge 2, us-montgomery 2, us-columbus 2, us-richmond 1"),
  // Capitals as given in places-regions.ts
  place("mp-ca-capital", 'cities', 'city', "Name a capital of a Canadian province or territory",
    "ca-victoria ca-edmonton ca-regina ca-winnipeg ca-toronto ca-quebec-city ca-fredericton ca-halifax ca-charlottetown ca-st-johns ca-whitehorse ca-yellowknife ca-iqaluit",
    "ca-ottawa",
    0.67, "Ottawa, the national capital, isn't one of them: Ontario is run from Toronto.",
    "ca-toronto 40, ca-ottawa 12, ca-quebec-city 11, ca-edmonton 8, ca-victoria 7, ca-winnipeg 6, ca-halifax 5, ca-regina 2, ca-yellowknife 1"),
  // Capitals as given in places-regions.ts
  place("mp-au-capital", 'cities', 'city', "Name an Australian state or territory capital",
    "au-sydney au-melbourne au-brisbane au-perth au-adelaide au-hobart au-canberra au-darwin",
    "",
    0.08, "About two thirds of Australians live in one of these eight cities.",
    "au-sydney 30, au-melbourne 24, au-perth 13, au-brisbane 12, au-adelaide 8, au-darwin 4, au-canberra 3, au-hobart 2"),
  // W + States_of_Germany
  place("mp-de-capital", 'cities', 'city', "Name a city that is the capital of a German state",
    "de-stuttgart de-munich de-berlin de-potsdam de-bremen de-hamburg de-wiesbaden de-schwerin de-hanover de-dusseldorf de-mainz de-saarbrucken de-dresden de-magdeburg de-kiel de-erfurt",
    "de-bremerhaven",
    0.94, "Frankfurt, Cologne and Leipzig aren't state capitals. Hesse is run from Wiesbaden, over the river from Mainz, a capital itself.",
    "de-munich 27, de-berlin 20, de-hamburg 15, de-stuttgart 10, de-dusseldorf 9, de-dresden 5, de-hanover 4, de-bremen 3, de-mainz 1"),
  // W + Regions_of_Italy
  place("mp-it-capital", 'cities', 'city', "Name a city that is the capital of an Italian region",
    "it-laquila it-aosta it-bari it-potenza it-catanzaro it-naples it-bologna it-trieste it-rome it-genoa it-milan it-ancona it-campobasso it-turin it-cagliari it-palermo it-trento it-florence it-perugia it-venice",
    "",
    0.94, "Trieste, capital of Friuli-Venezia Giulia, belonged to Austria for more than 500 years and became its main seaport.",
    "it-milan 20, it-rome 18, it-florence 14, it-naples 11, it-turin 10, it-venice 9, it-palermo 5, it-bologna 5, it-genoa 2, it-bari 1, it-cagliari 1"),
  // W + Autonomous_communities_of_Spain
  place("mp-es-capital", 'cities', 'city', "Name a city that is the capital of a Spanish region",
    "es-seville es-zaragoza es-oviedo es-palma es-vitoria es-santander es-valladolid es-toledo es-barcelona es-merida es-santiago-de-compostela es-logrono es-madrid es-murcia es-pamplona es-valencia es-santa-cruz-de-tenerife es-las-palmas",
    "es-ceuta es-melilla es-burgos",
    0.94, "The Canary Islands have two capitals, Santa Cruz de Tenerife and Las Palmas, which take turns to host the president every four years.",
    "es-barcelona 27, es-madrid 23, es-seville 18, es-valencia 14, es-zaragoza 3, es-palma 3, es-pamplona 1, es-santiago-de-compostela 1"),
  // W + 2026–27_Premier_League
  place("mp-premier-league", 'cities', 'city', "Name a city or town with a club in the 2026-27 Premier League",
    "gb-london gb-birmingham gb-bournemouth gb-brighton gb-coventry gb-liverpool gb-kingston-upon-hull gb-ipswich gb-leeds gb-manchester gb-newcastle gb-nottingham gb-sunderland",
    "gb-salford",
    0.05, "Six of the 20 clubs are in London, and Coventry City were back in the top flight for the first time since 2001.",
    "gb-manchester 27, gb-liverpool 23, gb-london 18, gb-newcastle 8, gb-leeds 6, gb-birmingham 4, gb-brighton 3, gb-nottingham 2, gb-bournemouth 2, gb-sunderland 2, gb-coventry 1"),
  // W + List_of_cities_in_the_United_Kingdom
  place("mp-uk-official-city", 'cities', 'city', "Name a UK place that has official city status",
    "gb-bath gb-birmingham gb-bradford gb-brighton gb-bristol gb-cambridge gb-canterbury gb-carlisle gb-chelmsford gb-chester gb-chichester gb-colchester gb-coventry gb-derby gb-doncaster gb-durham gb-ely gb-exeter gb-gloucester gb-hereford gb-kingston-upon-hull gb-lancaster gb-leeds gb-leicester gb-lichfield gb-lincoln gb-liverpool gb-london gb-manchester gb-milton-keynes gb-newcastle gb-norwich gb-nottingham gb-oxford gb-peterborough gb-plymouth gb-portsmouth gb-preston gb-ripon gb-salford gb-salisbury gb-sheffield gb-southampton gb-southend-on-sea gb-st-albans gb-stoke-on-trent gb-sunderland gb-truro gb-wakefield gb-wells gb-winchester gb-wolverhampton gb-worcester gb-york gb-aberdeen gb-dundee gb-edinburgh gb-glasgow gb-inverness gb-perth gb-stirling gb-dunfermline gb-cardiff gb-swansea gb-newport gb-bangor-wales gb-st-davids gb-st-asaph gb-wrexham gb-armagh gb-bangor gb-belfast gb-derry gb-lisburn gb-newry",
    "gb-rochester",
    0.03, "Rochester lost its city status in 1998, because its council never appointed the trustees needed to keep it, and nobody noticed for years.",
    "gb-london 16, gb-manchester 13, gb-birmingham 11, gb-liverpool 7, gb-leeds 6, gb-glasgow 5, gb-edinburgh 5, gb-bristol 5, gb-sheffield 4, gb-york 4, gb-newcastle 3, gb-cardiff 3, gb-bath 2, gb-nottingham 2, gb-oxford 2, gb-cambridge 2, gb-st-davids 2, gb-wells 1, gb-ely 1"),
  // W + List_of_cities_in_the_United_Kingdom
  place("mp-scottish-city", 'cities', 'city', "Name a Scottish place with official city status",
    "gb-aberdeen gb-dundee gb-edinburgh gb-glasgow gb-inverness gb-perth gb-stirling gb-dunfermline",
    "gb-elgin",
    0.76, "Dunfermline, once Scotland's royal capital, only became a city in 2022, and it is the eighth.",
    "gb-edinburgh 36, gb-glasgow 32, gb-aberdeen 12, gb-dundee 6, gb-inverness 5, gb-perth 3, gb-stirling 2"),
  // W + List_of_cities_in_the_United_Kingdom
  place("mp-wales-ni-city", 'cities', 'city', "Name an official city in Wales or Northern Ireland",
    "gb-cardiff gb-swansea gb-newport gb-bangor-wales gb-st-davids gb-st-asaph gb-wrexham gb-armagh gb-bangor gb-belfast gb-derry gb-lisburn gb-newry",
    "",
    0.74, "St Davids in Pembrokeshire has fewer than 2,000 people, which makes it Britain's smallest city.",
    "gb-cardiff 38, gb-belfast 21, gb-swansea 16, gb-newport 6, gb-derry 4, gb-st-davids 3, gb-wrexham 3, gb-bangor-wales 2, gb-armagh 1, gb-lisburn 1"),
  // W + List_of_Church_of_England_dioceses
  place("mp-cathedral-city", 'cities', 'city', "Name an English place with a Church of England cathedral",
    "gb-birmingham gb-blackburn gb-bradford gb-bristol gb-bury-st-edmunds gb-canterbury gb-carlisle gb-chelmsford gb-chester gb-chichester gb-coventry gb-derby gb-durham gb-ely gb-exeter gb-gloucester gb-guildford gb-hereford gb-leicester gb-lichfield gb-lincoln gb-liverpool gb-london gb-manchester gb-newcastle gb-norwich gb-oxford gb-peterborough gb-portsmouth gb-ripon gb-rochester gb-st-albans gb-salisbury gb-sheffield gb-southwell gb-truro gb-wakefield gb-wells gb-winchester gb-worcester gb-york",
    "gb-bath gb-leeds gb-nottingham gb-plymouth gb-middlesbrough gb-northampton gb-salford gb-shrewsbury gb-lancaster gb-brentwood gb-doncaster gb-kingston-upon-hull gb-stoke-on-trent gb-preston gb-sunderland gb-halifax gb-rotherham gb-grimsby gb-reading",
    0.8, "Christ Church in Oxford is both a cathedral and a college chapel, which is unique in the Church of England.",
    "gb-york 15, gb-canterbury 14, gb-london 12, gb-salisbury 9, gb-durham 8, gb-lincoln 7, gb-winchester 6, gb-liverpool 5, gb-exeter 3, gb-ely 3, gb-wells 3, gb-norwich 2, gb-gloucester 2, gb-coventry 2, gb-worcester 1, gb-chester 1, gb-truro 1"),
  // Our own list, from general knowledge
  place("mp-seaside", 'cities', 'city', "Name an English seaside town or resort",
    "gb-skegness gb-cromer gb-whitstable gb-broadstairs gb-ramsgate gb-deal gb-hythe gb-herne-bay gb-bexhill-on-sea gb-seaford gb-newhaven gb-shoreham-by-sea gb-selsey gb-lyme-regis gb-sidmouth gb-exmouth gb-dawlish gb-teignmouth gb-paignton gb-brixham gb-dartmouth gb-salcombe gb-ilfracombe gb-woolacombe gb-looe gb-falmouth gb-st-ives gb-padstow gb-bude gb-perranporth gb-polperro gb-minehead gb-burnham-on-sea gb-clevedon gb-lytham-st-annes gb-fleetwood gb-bridlington gb-filey gb-saltburn-by-the-sea gb-redcar gb-whitley-bay gb-south-shields gb-mablethorpe gb-cleethorpes gb-hunstanton gb-sheringham gb-southwold gb-aldeburgh gb-felixstowe gb-frinton-on-sea gb-walton-on-the-naze gb-swanage gb-berwick-upon-tweed gb-hornsea gb-withernsea gb-cowes gb-ryde gb-sandown gb-shanklin gb-ventnor gb-new-brighton gb-robin-hoods-bay gb-seahouses gb-blackpool gb-brighton gb-bournemouth gb-southend-on-sea gb-weston-super-mare gb-scarborough gb-whitby gb-eastbourne gb-hastings gb-margate gb-folkestone gb-worthing gb-bognor-regis gb-littlehampton gb-torquay gb-newquay gb-penzance gb-weymouth gb-great-yarmouth gb-lowestoft gb-morecambe gb-southport gb-clacton-on-sea gb-poole gb-tynemouth gb-wallasey",
    "gb-dover gb-hartlepool gb-sunderland gb-grimsby gb-portsmouth gb-southampton gb-plymouth gb-kingston-upon-hull gb-barrow-in-furness gb-liverpool gb-sittingbourne gb-gillingham gb-kings-lynn gb-middlesbrough gb-bebington gb-lancaster",
    0.01, "Scarborough claims to be Britain's first seaside resort: visitors came to its spa in the 1600s, and it had bathing machines by the 1730s.",
    "gb-brighton 17, gb-blackpool 17, gb-bournemouth 10, gb-skegness 7, gb-scarborough 7, gb-margate 5, gb-southend-on-sea 4, gb-great-yarmouth 4, gb-whitby 3, gb-weston-super-mare 3, gb-torquay 3, gb-eastbourne 2, gb-weymouth 2, gb-newquay 2, gb-southport 2, gb-cromer 1, gb-hastings 1, gb-whitstable 1, gb-st-ives 1"),
  // W + National_Basketball_Association
  place("mp-nba", 'cities', 'city', "Name a city with an NBA basketball team in the 2026-27 season",
    "us-boston us-new-york us-philadelphia ca-toronto us-chicago us-cleveland us-detroit us-indianapolis us-milwaukee us-atlanta us-charlotte us-miami us-orlando us-washington-d-c us-denver us-minneapolis us-oklahoma-city us-portland us-salt-lake-city us-san-francisco us-los-angeles us-phoenix us-sacramento us-dallas us-houston us-memphis us-new-orleans us-san-antonio",
    "us-oakland us-saint-paul",
    0.79, "The Lakers got their name in Minneapolis, in the land of 10,000 lakes, and kept it when they moved to Los Angeles in 1960.",
    "us-los-angeles 25, us-chicago 22, us-new-york 13, us-boston 11, us-miami 6, ca-toronto 4, us-san-francisco 3, us-philadelphia 2, us-dallas 2, us-cleveland 2, us-houston 1, us-denver 1, us-milwaukee 1, us-orlando 1"),
  // W + National_Football_League
  place("mp-nfl", 'cities', 'city', "Name a US city with an NFL team in the 2026 season",
    "us-buffalo us-miami us-boston us-new-york us-baltimore us-cincinnati us-cleveland us-pittsburgh us-houston us-indianapolis us-jacksonville us-nashville us-denver us-kansas-city us-las-vegas us-los-angeles us-dallas us-philadelphia us-washington-d-c us-chicago us-detroit us-green-bay us-minneapolis us-atlanta us-charlotte us-new-orleans us-tampa us-phoenix us-san-francisco us-seattle",
    "us-arlington us-glendale us-san-jose us-oakland us-tempe us-saint-paul us-kansas-city-kansas",
    0.79, "The Green Bay Packers belong to more than half a million fans, and their home city has only about 107,000 people.",
    "us-dallas 13, us-new-york 13, us-miami 9, us-kansas-city 9, us-chicago 8, us-philadelphia 7, us-green-bay 6, us-boston 5, us-san-francisco 5, us-los-angeles 5, us-seattle 4, us-denver 3, us-pittsburgh 2, us-buffalo 2, us-baltimore 2, us-las-vegas 1"),
  // By the coordinates in our data
  place("mp-arctic-circle", 'cities', 'city', "Name a town or city north of the Arctic Circle",
    "no-troms no-bod no-vads ru-murmansk ru-norilsk ru-vorkuta ru-apatity ru-severomorsk ru-monchegorsk ru-yamburg ru-kandalaksha ru-boyarka ru-kirovsk ru-dudinka ru-naryan-mar se-kiruna no-narvik no-hammerfest no-alta no-longyearbyen us-utqiagvik ru-salekhard",
    "fi-rovaniemi ru-novy-urengoy ru-inta se-lulea fi-oulu",
    0.55, "Murmansk, with more than 250,000 people, is the biggest city north of the Arctic Circle, and its port stays free of ice.",
    "no-troms 36, ru-murmansk 14, fi-rovaniemi 12, no-longyearbyen 8, no-narvik 6, ru-norilsk 3, se-kiruna 3, no-hammerfest 2, no-bod 1, no-alta 1"),
  // By the coordinates in our data
  place("mp-equator", 'cities', 'city', "Name a city or town within 110 km of the Equator",
    "br-macapa br-porto-santana br-sao-gabriel-da-cachoeira br-laranjal-do-jari br-salinopolis br-barcelos cd-kisangani cd-mbandaka cd-beni cd-butembo cd-yangambi cd-boende cd-buluko cg-owando cg-ewo co-ipiales ec-quito ec-manta ec-ibarra ec-esmeraldas ec-latacunga ec-sangolqui ec-tulcan ec-chone ec-tena ec-cayambe ec-puerto-baquerizo-moreno ga-libreville ga-port-gentil ga-lambarene ga-makokou id-pekanbaru id-padang id-samarinda id-pontianak id-palu id-bukittinggi id-gorontalo id-singkawang id-tanjungpinang id-sorong id-ternate id-bontang id-manokwari id-tidore id-padangpanjang id-sawahlunto id-luwuk ke-nakuru ke-eldoret ke-kisumu ke-kakamega ke-garissa ke-naivasha ke-kericho ke-kendu-bay ke-kisii ke-meru ke-nyeri ke-nanyuki ke-sotik ke-bungoma ke-embu so-kismaayo so-jamaame st-sao-tome ug-kampala ug-jinja ug-mbarara ug-entebbe ug-tororo ug-masaka ug-kasese ug-mityana ug-bombo ug-iganga ug-busia ug-fort-portal ug-mubende ug-kamuli ug-mpigi ug-kayunga ug-kiboga ug-ntungamo ug-kalangala ug-kibale",
    "br-belem br-castanhal br-braganca br-capanema br-viseu cd-bunia cd-basoko cd-basankusu co-pasto co-mocoa co-tuquerres co-mitu ec-ambato ec-portoviejo ec-jipijapa ec-puyo ga-moanda ga-koulamoutou id-balikpapan id-jambi id-manado id-padangsidempuan id-biak id-poso ke-nairobi ke-thika ke-kitale ke-machakos ke-maralal ki-tarawa my-johor-bahru my-kuching rw-ruhengeri rw-byumba sg-singapore so-buaale tz-musoma tz-bukoba ug-mbale ug-kabale ug-pallisa ug-kumi ug-sironko ug-kisoro ug-nakasongola",
    0.87, "Macapa in Brazil has a football stadium built on the Equator, so each team is said to defend a different hemisphere.",
    "ec-quito 34, ug-kampala 15, ke-nairobi 14, sg-singapore 12, ga-libreville 3, ke-kisumu 2, ug-entebbe 2, id-pontianak 1, st-sao-tome 1, ke-nakuru 1, cd-kisangani 1"),
  // By the spelling of the names in our data
  place("mp-end-burg", 'cities', 'city', "Name a city whose name ends in -burg, -burgh or -bourg",
    "at-salzburg ch-fribourg de-hamburg de-duisburg de-augsburg de-freiburg de-magdeburg de-wurzburg de-oldenburg de-regensburg de-wolfsburg de-flensburg de-ludwigsburg de-luneburg de-aschaffenburg de-neubrandenburg de-coburg de-offenburg fr-strasbourg fr-cherbourg gb-edinburgh lu-luxembourg na-karasburg nl-tilburg nl-middelburg ru-saint-petersburg ru-yekaterinburg ru-orenburg ru-yamburg se-gothenburg us-pittsburgh us-st-petersburg us-harrisburg us-edinburg us-fredericksburg us-spartanburg us-petersburg us-lynchburg us-blacksburg us-parkersburg us-hattiesburg us-harrisonburg us-leesburg us-orangeburg us-galesburg us-roseburg us-plattsburgh us-clarksburg us-vicksburg za-johannesburg za-pietermaritzburg za-rustenburg za-middelburg za-vryburg gb-aldeburgh gb-fraserburgh gb-helensburgh",
    "",
    0.02, "Edinburgh, Fraserburgh and Hamburg share an old Germanic word for a fortified place.",
    "gb-edinburgh 43, de-hamburg 22, us-pittsburgh 10, za-johannesburg 5, fr-strasbourg 4, at-salzburg 4, ru-saint-petersburg 3, se-gothenburg 1, de-duisburg 1, de-wolfsburg 1, de-augsburg 1"),
  // By the spelling of the names in our data
  place("mp-end-ville", 'cities', 'city', "Name a city or town whose name ends in -ville",
    "ar-bell-ville au-townsville br-joinville ca-drummondville ca-belleville ca-victoriaville ca-orangeville ca-brockville cg-brazzaville ci-agboville es-seville ga-libreville ga-franceville gb-waterlooville jm-mandeville lr-greenville lr-barclayville lr-bensonville us-nashville us-jacksonville us-louisville us-knoxville us-greenville us-lakeville us-fayetteville us-huntsville us-gainesville us-brownsville us-evansville us-clarksville us-fayetteville-arkansas us-naperville us-belleville us-asheville us-victorville us-greenville-north-carolina us-charlottesville us-jacksonville-north-carolina us-janesville us-titusville us-danville us-huntsville-texas us-zanesville us-greenville-mississippi us-bartlesville us-hopkinsville us-kingsville us-waterville fr-albertville",
    "",
    0.02, "Louisville is named after Louis XVI, who had sent troops to help the Americans fight the British.",
    "us-nashville 38, us-jacksonville 14, us-louisville 9, es-seville 9, us-knoxville 5, au-townsville 4, ga-libreville 4, cg-brazzaville 3, us-asheville 2, fr-albertville 2, us-greenville 1, us-huntsville 1"),
  // By the spelling of the names in our data
  place("mp-start-san", 'cities', 'city', "Name a city or town beginning with San, Santa, Santo or Sao",
    "ar-santa-fe ar-san-juan ar-san-luis ar-san-salvador-de-jujuy ar-san-nicolas ar-san-rafael ar-san-martin ar-santa-rosa ar-san-ramon-de-la-nueva-oran ar-san-francisco ar-san-pedro ar-san-lorenzo bo-santa-cruz bo-san-ignacio br-sao-paulo br-sao-luis br-sao-jose-dos-campos br-sao-jose-dos-pinhais br-santo-andre br-sao-jose-do-rio-preto br-santa-maria br-sao-carlos br-sao-jose-de-ribamar br-santa-cruz-do-sul br-sao-mateus br-sao-joao-del-rei br-sao-joao-da-boa-vista br-santa-ines br-santo-angelo br-santa-rosa br-sao-borja br-sao-gabriel br-sao-francisco-do-sul br-sao-gabriel-da-cachoeira br-sao-lourenco-do-sul br-santa-maria-da-vitoria br-santa-cruz br-sao-luiz-gonzaga br-santa-vitoria-do-palmar br-santa-cruz-cabralia cl-san-bernardo cl-san-antonio cl-san-fernando cl-san-felipe co-santa-marta co-san-andres co-san-jose-del-guaviare cr-san-jose cu-santa-clara cu-san-antonio-de-los-banos do-santo-domingo do-san-pedro-de-macoris do-san-cristobal do-san-francisco-de-macoris do-san-juan es-san-sebastian es-santa-cruz-de-tenerife es-san-fernando es-san-sebastian-de-los-reyes es-santa-lucia es-san-vicent-del-raspeig gt-san-luis gt-santa-cruz-del-quiche gt-san-marcos hn-san-pedro-sula hn-santa-rosa-de-copan hn-santa-barbara it-san-severo mx-san-luis-potosi mx-san-cristobal-de-las-casas mx-san-juan-del-rio mx-san-pedro-de-las-colonias mx-san-fernando ni-san-carlos ph-san-pablo py-san-lorenzo py-san-juan-bautista py-san-pedro sm-san-marino st-sao-tome st-santo-antonio sv-san-salvador sv-san-miguel sv-santa-ana sv-san-vicente sv-san-francisco-gotera tt-san-fernando us-san-francisco us-san-diego us-san-antonio us-san-jose us-san-bernardino us-san-mateo us-santa-ana us-santa-rosa us-santa-barbara us-santa-cruz us-santa-maria us-san-angelo us-santa-monica us-santa-fe us-san-marcos us-san-luis-obispo uy-san-jose-de-mayo ve-san-cristobal ve-san-fernando-de-apure ve-san-felipe ve-san-juan-de-los-morros ve-san-carlos-del-zulia ve-san-carlos ve-santa-rita ci-san-pedro",
    "br-santos cl-santiago es-santander es-santiago-de-compostela gb-sandown ye-sanaa br-santarem ch-st-moritz my-sandakan ar-tucuman ar-bariloche ar-cerrillos bz-el-cayo do-barahona do-el-seibo do-monte-cristi do-sabaneta mx-tehuantepec mx-ciudad-camargo sv-nueva-san-salvador",
    0.02, "San Francisco began as Yerba Buena, Spanish for 'good herb', and changed its name in 1847.",
    "us-san-francisco 42, us-san-diego 12, br-sao-paulo 9, us-san-antonio 5, us-santa-monica 4, cl-santiago 3, us-san-jose 3, es-san-sebastian 3, us-santa-barbara 2, sv-san-salvador 2, do-santo-domingo 2, sm-san-marino 2, us-santa-cruz 1, us-santa-fe 1"),
  // By the spelling of the names in our data
  place("mp-start-new", 'cities', 'city', "Name a city or town whose first word is 'New'",
    "in-new-delhi nz-new-plymouth tw-new-taipei us-new-york us-new-haven us-new-orleans us-new-bedford us-new-albany us-new-london us-new-braunfels us-new-iberia gb-new-brighton",
    "gb-newcastle gb-newport us-newark gb-newquay gb-newry au-newcastle gb-newhaven us-newport-news us-newport gb-newtownabbey gb-newtownards",
    0.02, "New York was New Amsterdam until 1664, when the English took it and named it after the Duke of York.",
    "us-new-york 60, us-new-orleans 18, in-new-delhi 11, us-new-haven 2, gb-newcastle 2, gb-new-brighton 1, nz-new-plymouth 1"),
  // By the spelling of the names in our data
  place("mp-end-ham", 'cities', 'city', "Name a town or city in the UK ending in -ham",
    "gb-birmingham gb-nottingham gb-oldham gb-cheltenham gb-rotherham gb-gillingham gb-wrexham gb-horsham gb-durham gb-brixham gb-sheringham gb-egham",
    "gb-shoreham-by-sea gb-lytham-st-annes",
    0.01, "The ending -ham comes from an Old English word for a homestead or village.",
    "gb-birmingham 37, gb-nottingham 22, gb-durham 8, gb-cheltenham 6, gb-rotherham 6, gb-oldham 6, gb-gillingham 4, gb-wrexham 3, gb-horsham 1"),
  // By the spelling of the names in our data
  place("mp-end-ford", 'cities', 'city', "Name a town or city in the UK ending in -ford",
    "gb-bradford gb-oxford gb-telford gb-salford gb-watford gb-chelmsford gb-bedford gb-guildford gb-stafford gb-ashford gb-hereford gb-seaford gb-wallingford gb-dartford",
    "",
    0.01, "Oxford really was a ford for oxen: the name first appears in about 912.",
    "gb-oxford 31, gb-bradford 19, gb-watford 9, gb-stafford 6, gb-guildford 6, gb-bedford 5, gb-salford 5, gb-telford 4, gb-chelmsford 4, gb-hereford 3, gb-dartford 2, gb-ashford 1"),
  // By the spelling of the names in our data
  place("mp-end-chester", 'cities', 'city', "Name a town or city in the UK ending in -chester or -cester",
    "gb-manchester gb-leicester gb-gloucester gb-colchester gb-worcester gb-chester gb-winchester gb-chichester gb-rochester",
    "",
    0.01, "The endings -chester and -cester come from castra, Latin for a camp, and usually mark a Roman site.",
    "gb-manchester 40, gb-leicester 19, gb-chester 9, gb-gloucester 7, gb-worcester 6, gb-winchester 5, gb-colchester 5, gb-chichester 3, gb-rochester 1"),
  // By the coordinates in our data
  place("mp-north-of-edinburgh", 'cities', 'city', "Name a Scottish town or city further north than Edinburgh",
    "gb-lerwick gb-callander gb-tobermory gb-aviemore gb-dunblane gb-stonehaven gb-aberdeen gb-forfar gb-fraserburgh gb-helensburgh gb-crieff gb-inverurie gb-perth gb-thurso gb-john-o-groats gb-kirkcaldy gb-inverness gb-portree gb-nairn gb-pitlochry gb-dundee gb-peterhead gb-falkirk gb-stornoway gb-alloa gb-arbroath gb-kirkwall gb-dunfermline gb-stirling gb-ullapool gb-oban gb-glenrothes gb-montrose gb-grangemouth gb-fort-william gb-st-andrews gb-wick gb-elgin",
    "gb-dunoon gb-cumbernauld",
    0.03, "Edinburgh lies further west than Bristol, although it is on Scotland's east coast.",
    "gb-aberdeen 33, gb-inverness 24, gb-dundee 14, gb-perth 5, gb-stirling 4, gb-st-andrews 3, gb-fort-william 3, gb-aviemore 1, gb-oban 1, gb-thurso 1, gb-wick 1, gb-dunfermline 1, gb-john-o-groats 1, gb-ullapool 1, gb-elgin 1"),
  // By the coordinates in our data
  place("mp-east-of-greenwich", 'cities', 'city', "Name an English town or city east of the Greenwich meridian",
    "gb-southend-on-sea gb-norwich gb-ipswich gb-cambridge gb-basildon gb-colchester gb-chelmsford gb-maidstone gb-eastbourne gb-gillingham gb-harlow gb-hastings gb-grays gb-lowestoft gb-tunbridge-wells gb-folkestone gb-great-yarmouth gb-margate gb-ashford gb-canterbury gb-sittingbourne gb-braintree gb-brentwood gb-clacton-on-sea gb-dover gb-ely gb-skegness gb-cromer gb-whitstable gb-broadstairs gb-ramsgate gb-deal gb-hythe gb-herne-bay gb-bexhill-on-sea gb-seaford gb-newhaven gb-mablethorpe gb-hunstanton gb-sheringham gb-southwold gb-aldeburgh gb-felixstowe gb-frinton-on-sea gb-walton-on-the-naze gb-withernsea gb-gravesend gb-tilbury gb-dartford gb-kings-lynn gb-bury-st-edmunds gb-rochester",
    "gb-london gb-grimsby gb-cleethorpes",
    0.76, "The meridian leaves England at Peacehaven in Sussex, where a clifftop obelisk marks the line.",
    "gb-norwich 21, gb-ipswich 11, gb-dover 9, gb-canterbury 8, gb-cambridge 7, gb-colchester 6, gb-margate 5, gb-southend-on-sea 5, gb-great-yarmouth 4, gb-lowestoft 4, gb-chelmsford 3, gb-london 3, gb-hastings 2, gb-maidstone 2, gb-eastbourne 2, gb-skegness 1, gb-kings-lynn 1, gb-clacton-on-sea 1"),
  // W + List_of_London_boroughs
  place("mp-london-borough", 'regions', 'region', "Name a London borough",
    "gb-lb-barking-and-dagenham gb-lb-barnet gb-lb-bexley gb-lb-brent gb-lb-bromley gb-lb-camden gb-lb-croydon gb-lb-ealing gb-lb-enfield gb-lb-greenwich gb-lb-hackney gb-lb-hammersmith-and-fulham gb-lb-haringey gb-lb-harrow gb-lb-havering gb-lb-hillingdon gb-lb-hounslow gb-lb-islington gb-lb-kensington-and-chelsea gb-lb-kingston-upon-thames gb-lb-lambeth gb-lb-lewisham gb-lb-merton gb-lb-newham gb-lb-redbridge gb-lb-richmond-upon-thames gb-lb-southwark gb-lb-sutton gb-lb-tower-hamlets gb-lb-waltham-forest gb-lb-wandsworth gb-lb-westminster",
    "gb-city-of-london",
    0.03, "There are 32 boroughs. The City of London isn't one: it has its own government, which is older than Parliament.",
    "gb-lb-camden 13, gb-lb-hackney 12, gb-lb-westminster 9, gb-lb-islington 8, gb-lb-croydon 6, gb-lb-lambeth 6, gb-lb-tower-hamlets 6, gb-lb-greenwich 6, gb-lb-kensington-and-chelsea 6, gb-lb-southwark 5, gb-lb-barnet 3, gb-lb-ealing 3, gb-lb-wandsworth 3, gb-lb-lewisham 2, gb-lb-brent 2, gb-lb-bromley 2, gb-lb-richmond-upon-thames 2, gb-lb-enfield 1, gb-lb-hounslow 1"),
  // Our own list, from general knowledge
  place("mp-borough-south", 'regions', 'region', "Name a London borough south of the Thames",
    "gb-lb-bexley gb-lb-bromley gb-lb-croydon gb-lb-greenwich gb-lb-kingston-upon-thames gb-lb-lambeth gb-lb-lewisham gb-lb-merton gb-lb-southwark gb-lb-sutton gb-lb-wandsworth",
    "gb-lb-richmond-upon-thames",
    0.32, "Richmond upon Thames is the only London borough with land on both banks of the river.",
    "gb-lb-lambeth 18, gb-lb-croydon 16, gb-lb-southwark 15, gb-lb-greenwich 13, gb-lb-lewisham 9, gb-lb-wandsworth 7, gb-lb-bromley 6, gb-lb-richmond-upon-thames 5, gb-lb-kingston-upon-thames 2, gb-lb-merton 1, gb-lb-sutton 1, gb-lb-bexley 1"),
  // Our own list, from general knowledge
  place("mp-borough-thames", 'regions', 'region', "Name a London borough on the River Thames",
    "gb-lb-barking-and-dagenham gb-lb-bexley gb-lb-greenwich gb-lb-hammersmith-and-fulham gb-lb-havering gb-lb-hounslow gb-lb-kensington-and-chelsea gb-lb-kingston-upon-thames gb-lb-lambeth gb-lb-lewisham gb-lb-newham gb-lb-richmond-upon-thames gb-lb-southwark gb-lb-tower-hamlets gb-lb-wandsworth gb-lb-westminster",
    "gb-city-of-london",
    0.37, "Half of London's 32 boroughs touch the river. Lewisham only just makes it, with a short stretch at Deptford.",
    "gb-lb-greenwich 17, gb-lb-richmond-upon-thames 14, gb-lb-westminster 13, gb-lb-southwark 11, gb-lb-tower-hamlets 10, gb-lb-lambeth 9, gb-lb-kingston-upon-thames 6, gb-lb-hammersmith-and-fulham 6, gb-lb-wandsworth 3, gb-lb-kensington-and-chelsea 3, gb-lb-newham 1, gb-lb-lewisham 1"),
  // W + London_boroughs
  place("mp-borough-inner", 'regions', 'region', "Name an Inner London borough",
    "gb-lb-camden gb-lb-greenwich gb-lb-hackney gb-lb-hammersmith-and-fulham gb-lb-islington gb-lb-kensington-and-chelsea gb-lb-lambeth gb-lb-lewisham gb-lb-southwark gb-lb-tower-hamlets gb-lb-wandsworth gb-lb-westminster",
    "gb-city-of-london gb-lb-newham gb-lb-haringey",
    0.57, "By law Greenwich is Inner London and Newham isn't, but official statistics count them the other way round.",
    "gb-lb-camden 20, gb-lb-westminster 17, gb-lb-islington 13, gb-lb-hackney 12, gb-lb-kensington-and-chelsea 8, gb-lb-lambeth 7, gb-lb-southwark 7, gb-lb-tower-hamlets 6, gb-lb-hammersmith-and-fulham 2, gb-lb-greenwich 2, gb-lb-wandsworth 1"),
  // W + Shires_of_Scotland
  place("mp-scottish-county", 'regions', 'region', "Name a Scottish county or council area, past or present",
    "gb-aberdeenshire gb-angus gb-argyll gb-ayrshire gb-banffshire gb-berwickshire gb-buteshire gb-caithness gb-clackmannanshire gb-dumfriesshire gb-dunbartonshire gb-east-lothian gb-fife gb-inverness-shire gb-kincardineshire gb-kinross-shire gb-kirkcudbrightshire gb-lanarkshire gb-midlothian gb-moray gb-nairnshire gb-orkney gb-peeblesshire gb-perthshire gb-renfrewshire gb-ross-and-cromarty gb-roxburghshire gb-selkirkshire gb-shetland gb-stirlingshire gb-sutherland gb-west-lothian gb-wigtownshire gb-highland gb-argyll-and-bute gb-scottish-borders gb-dumfries-and-galloway gb-north-ayrshire gb-south-ayrshire gb-east-ayrshire gb-north-lanarkshire gb-south-lanarkshire gb-east-dunbartonshire gb-west-dunbartonshire gb-east-renfrewshire gb-inverclyde gb-falkirk gb-stirling gb-na-h-eileanan-siar gb-perth-and-kinross gb-city-of-edinburgh gb-glasgow-city gb-aberdeen-city gb-dundee-city gb-strathclyde gb-tayside gb-grampian gb-lothian",
    "",
    0.26, "Moray, Angus and East, Mid and West Lothian were once officially Elginshire, Forfarshire, Haddingtonshire, Edinburghshire and Linlithgowshire.",
    "gb-fife 16, gb-aberdeenshire 14, gb-highland 11, gb-ayrshire 8, gb-lanarkshire 7, gb-perthshire 7, gb-midlothian 4, gb-angus 4, gb-argyll 4, gb-moray 3, gb-orkney 3, gb-east-lothian 3, gb-sutherland 3, gb-caithness 2, gb-dumfries-and-galloway 2, gb-shetland 2"),
  // W + Historic_counties_of_Wales
  place("mp-welsh-county", 'regions', 'region', "Name a Welsh county, past or present",
    "gb-anglesey gb-brecknockshire gb-caernarfonshire gb-cardiganshire gb-carmarthenshire gb-denbighshire gb-flintshire gb-glamorgan gb-merionethshire gb-monmouthshire gb-montgomeryshire gb-pembrokeshire gb-radnorshire gb-gwynedd gb-conwy gb-wrexham gb-powys gb-ceredigion gb-swansea gb-neath-port-talbot gb-bridgend gb-vale-of-glamorgan gb-rhondda-cynon-taf gb-merthyr-tydfil gb-caerphilly gb-blaenau-gwent gb-torfaen gb-newport gb-cardiff gb-clwyd gb-dyfed gb-gwent gb-mid-glamorgan gb-south-glamorgan gb-west-glamorgan",
    "",
    0.28, "From 1974 to 1996 Wales was split into just eight counties, with names such as Clwyd, Dyfed and Gwent.",
    "gb-pembrokeshire 24, gb-powys 14, gb-glamorgan 11, gb-anglesey 9, gb-gwynedd 8, gb-monmouthshire 6, gb-carmarthenshire 6, gb-gwent 4, gb-clwyd 3, gb-flintshire 3, gb-cardiff 3, gb-ceredigion 2, gb-denbighshire 1"),
  // W + South_West_England
  place("mp-en-south-west", 'regions', 'region', "Name a county in South West England",
    "gb-cornwall gb-devon gb-dorset gb-somerset gb-wiltshire gb-gloucestershire gb-bristol",
    "gb-avon gb-hampshire",
    0.02, "South West England reaches so far that its northern tip is as close to the Scottish border as it is to the end of Cornwall.",
    "gb-cornwall 38, gb-devon 28, gb-somerset 12, gb-dorset 10, gb-wiltshire 4, gb-gloucestershire 3"),
  // W + Northern_England
  place("mp-en-north", 'regions', 'region', "Name a county in the north of England",
    "gb-northumberland gb-tyne-and-wear gb-durham gb-cumbria gb-lancashire gb-greater-manchester gb-merseyside gb-north-yorkshire gb-south-yorkshire gb-west-yorkshire gb-east-riding-of-yorkshire gb-cheshire",
    "gb-yorkshire gb-humberside gb-cleveland gb-westmorland gb-cumberland gb-lincolnshire gb-north-riding-of-yorkshire gb-west-riding-of-yorkshire gb-derbyshire",
    0.01, "Northumberland has fewer people per square mile than any other English county.",
    "gb-yorkshire 27, gb-lancashire 20, gb-cumbria 15, gb-northumberland 11, gb-durham 7, gb-cheshire 4, gb-north-yorkshire 4, gb-merseyside 3, gb-greater-manchester 2, gb-tyne-and-wear 1, gb-west-yorkshire 1"),
  // W + Midlands
  place("mp-en-midlands", 'regions', 'region', "Name a county in the English Midlands",
    "gb-derbyshire gb-leicestershire gb-lincolnshire gb-northamptonshire gb-nottinghamshire gb-rutland gb-herefordshire gb-shropshire gb-staffordshire gb-warwickshire gb-west-midlands gb-worcestershire",
    "gb-cheshire gb-oxfordshire gb-gloucestershire gb-hereford-and-worcester gb-huntingdonshire gb-cambridgeshire gb-bedfordshire gb-buckinghamshire",
    0.45, "Rutland was the only English county without a McDonald's until one opened in Oakham in 2020.",
    "gb-leicestershire 16, gb-nottinghamshire 15, gb-derbyshire 14, gb-warwickshire 13, gb-staffordshire 13, gb-west-midlands 7, gb-worcestershire 5, gb-shropshire 4, gb-northamptonshire 4, gb-lincolnshire 2, gb-rutland 2"),
  // W + Historic_counties_of_England
  place("mp-en-abolished", 'regions', 'region', "Name an English county that has been abolished",
    "gb-middlesex gb-cumberland gb-westmorland gb-huntingdonshire gb-north-riding-of-yorkshire gb-west-riding-of-yorkshire gb-avon gb-cleveland gb-humberside gb-hereford-and-worcester",
    "gb-yorkshire gb-sussex gb-rutland gb-east-riding-of-yorkshire gb-berkshire gb-herefordshire gb-worcestershire gb-west-midlands gb-merseyside gb-greater-manchester gb-tyne-and-wear gb-south-yorkshire gb-west-yorkshire gb-greater-london gb-lancashire gb-cumbria gb-bedfordshire gb-cheshire gb-northamptonshire",
    0.68, "Avon, Cleveland and Humberside lasted only 22 years, from 1974 to 1996.",
    "gb-middlesex 29, gb-avon 14, gb-humberside 12, gb-westmorland 11, gb-cumberland 9, gb-rutland 7, gb-cleveland 6, gb-huntingdonshire 4, gb-yorkshire 2, gb-hereford-and-worcester 1"),
  // W + List_of_capitals_in_the_United_States
  place("mp-us-capital-biggest", 'regions', 'region', "Name a US state whose capital is also its biggest city",
    "us-arizona us-arkansas us-colorado us-georgia us-hawaii us-idaho us-indiana us-iowa us-massachusetts us-mississippi us-ohio us-oklahoma us-rhode-island us-tennessee us-utah us-west-virginia us-wyoming",
    "",
    0.78, "Phoenix, Arizona, has more people than any other US state capital.",
    "us-massachusetts 24, us-georgia 15, us-arizona 11, us-colorado 10, us-hawaii 8, us-utah 6, us-tennessee 6, us-ohio 3, us-oklahoma 2, us-indiana 2, us-iowa 1, us-idaho 1"),
  // W + U.S._Route_66
  place("mp-us-route-66", 'regions', 'region', "Name a US state that the original Route 66 ran through",
    "us-illinois us-missouri us-kansas us-oklahoma us-texas us-new-mexico us-arizona us-california",
    "",
    0.66, "Kansas had just 13 miles of Route 66, and the song leaves the state out.",
    "us-california 32, us-texas 16, us-arizona 16, us-illinois 10, us-new-mexico 9, us-oklahoma 6, us-kansas 4, us-missouri 3"),
  // W + Confederate_States_of_America
  place("mp-us-confederate", 'regions', 'region', "Name a US state that joined the Confederacy in the Civil War",
    "us-south-carolina us-mississippi us-florida us-alabama us-georgia us-louisiana us-texas us-virginia us-arkansas us-tennessee us-north-carolina",
    "us-kentucky us-missouri us-west-virginia",
    0.65, "West Virginia exists because western counties broke away from Virginia rather than leave the Union.",
    "us-alabama 16, us-georgia 14, us-texas 13, us-mississippi 13, us-virginia 11, us-louisiana 8, us-south-carolina 6, us-tennessee 5, us-florida 5, us-north-carolina 3, us-kentucky 1, us-arkansas 1"),
  // W + Appalachian_Trail
  place("mp-us-appalachian-trail", 'regions', 'region', "Name a US state that the Appalachian Trail passes through",
    "us-georgia us-north-carolina us-tennessee us-virginia us-west-virginia us-maryland us-pennsylvania us-new-jersey us-new-york us-connecticut us-massachusetts us-vermont us-new-hampshire us-maine",
    "",
    0.76, "The trail runs for about 2,200 miles, and roughly a quarter of it is in Virginia.",
    "us-virginia 16, us-maine 15, us-georgia 12, us-west-virginia 12, us-north-carolina 9, us-tennessee 8, us-pennsylvania 8, us-new-york 5, us-vermont 4, us-new-hampshire 3, us-massachusetts 1, us-maryland 1"),
  // W + List_of_national_parks_of_the_United_States
  place("mp-us-national-park", 'regions', 'region', "Name a US state that has a national park",
    "us-california us-alaska us-utah us-colorado us-arizona us-florida us-washington us-hawaii us-new-mexico us-south-dakota us-texas us-montana us-nevada us-wyoming us-arkansas us-indiana us-kentucky us-maine us-michigan us-minnesota us-missouri us-north-dakota us-ohio us-oregon us-south-carolina us-virginia us-west-virginia us-idaho us-north-carolina us-tennessee",
    "",
    0.05, "California has nine national parks, more than any other state, and 20 states have none.",
    "us-california 32, us-arizona 13, us-wyoming 11, us-utah 9, us-florida 7, us-colorado 6, us-montana 5, us-alaska 4, us-texas 2, us-washington 2, us-hawaii 1, us-nevada 1, us-tennessee 1"),
  // W + List_of_U.S._states_and_territories_by_area
  place("mp-us-bigger-than-uk", 'regions', 'region', "Name a US state that is bigger than the UK",
    "us-alaska us-texas us-california us-montana us-new-mexico us-arizona us-nevada us-colorado us-oregon us-wyoming",
    "us-michigan",
    0.68, "Alaska is seven times the size of the UK and has fewer people than Leeds.",
    "us-texas 45, us-alaska 19, us-california 19, us-montana 4, us-arizona 3, us-nevada 2, us-new-mexico 1, us-colorado 1"),
  // W + List_of_U.S._states_by_date_of_admission_to_the_Union
  place("mp-us-after-1850", 'regions', 'region', "Name a US state that joined the Union after 1850",
    "us-minnesota us-oregon us-kansas us-west-virginia us-nevada us-nebraska us-colorado us-north-dakota us-south-dakota us-montana us-washington us-idaho us-wyoming us-utah us-oklahoma us-new-mexico us-arizona us-alaska us-hawaii",
    "us-california",
    0.85, "To avoid a quarrel, President Harrison shuffled the papers for North and South Dakota, so nobody knows which was admitted first.",
    "us-hawaii 34, us-alaska 31, us-arizona 4, us-utah 4, us-nevada 4, us-washington 3, us-oregon 3, us-montana 3, us-colorado 3, us-new-mexico 2, us-california 2, us-oklahoma 2"),
  // W + Time_in_the_United_States
  place("mp-us-central-time", 'regions', 'region', "Name a US state that is at least partly on Central Time",
    "us-alabama us-arkansas us-illinois us-iowa us-kansas us-louisiana us-minnesota us-mississippi us-missouri us-nebraska us-north-dakota us-oklahoma us-south-dakota us-tennessee us-texas us-wisconsin us-kentucky us-indiana us-florida us-michigan",
    "",
    0.64, "Florida, Kentucky, Tennessee and Indiana are each split between Eastern and Central Time.",
    "us-texas 33, us-illinois 14, us-kansas 7, us-louisiana 6, us-tennessee 5, us-missouri 4, us-oklahoma 4, us-minnesota 4, us-alabama 4, us-iowa 3, us-wisconsin 3, us-nebraska 3, us-mississippi 2, us-arkansas 1"),
  // W + Missouri_River
  place("mp-us-missouri-river", 'regions', 'region', "Name a US state that the Missouri River touches",
    "us-montana us-north-dakota us-south-dakota us-nebraska us-iowa us-kansas us-missouri",
    "",
    0.61, "At about 2,340 miles, the Missouri is usually counted as slightly longer than the Mississippi, the river it flows into.",
    "us-missouri 68, us-montana 6, us-kansas 6, us-nebraska 5, us-iowa 3, us-south-dakota 2, us-north-dakota 2"),
  // W + Ohio_River
  place("mp-us-ohio-river", 'regions', 'region', "Name a US state that the Ohio River touches",
    "us-pennsylvania us-ohio us-west-virginia us-kentucky us-indiana us-illinois",
    "",
    0.65, "The Ohio River starts in the middle of Pittsburgh, where the Allegheny and the Monongahela meet.",
    "us-ohio 68, us-pennsylvania 8, us-kentucky 8, us-indiana 4, us-illinois 3, us-west-virginia 3"),
  // Our own list, from general knowledge
  place("mp-ca-coastline", 'regions', 'region', "Name a Canadian province or territory with a sea coast",
    "ca-british-columbia ca-manitoba ca-new-brunswick ca-newfoundland-and-labrador ca-northwest-territories ca-nova-scotia ca-nunavut ca-ontario ca-prince-edward-island ca-quebec ca-yukon",
    "",
    0.57, "Manitoba is in the middle of Canada and has a seaport, Churchill, where polar bears gather to wait for the ice on Hudson Bay.",
    "ca-british-columbia 26, ca-nova-scotia 21, ca-newfoundland-and-labrador 15, ca-quebec 13, ca-ontario 5, ca-prince-edward-island 5, ca-new-brunswick 3, ca-yukon 3, ca-nunavut 2, ca-northwest-territories 1"),
  // W + Cyclades
  place("mp-cyclades", 'physical', 'island', "Name a Greek island in the Cyclades",
    "gr-kea gr-kythnos gr-serifos gr-sikinos gr-anafi gr-kimolos gr-donousa gr-irakleia gr-koufonisia gr-schoinoussa gr-therasia santorini mykonos naxos paros milos ios sifnos folegandros tinos andros-gr syros amorgos antiparos delos",
    "",
    0.59, "The Cyclades are named after the Greek for a circle, because they ring the sacred island of Delos.",
    "santorini 39, mykonos 22, naxos 9, paros 9, milos 5, ios 5, delos 1, syros 1, tinos 1"),
  // W + Dodecanese
  place("mp-dodecanese", 'physical', 'island', "Name a Greek island in the Dodecanese",
    "gr-kasos gr-nisyros gr-tilos gr-halki gr-astypalaia gr-lipsi gr-kastellorizo gr-agathonisi gr-pserimos rhodes kos patmos kalymnos leros symi karpathos",
    "",
    0.51, "Dodecanese means 'twelve islands', though there are 15 larger ones and well over 100 in all.",
    "rhodes 43, kos 28, symi 5, kalymnos 4, karpathos 4, patmos 3, leros 1"),
  // W + Ionian_Islands
  place("mp-ionian", 'physical', 'island', "Name a Greek island in the Ionian Sea",
    "gr-antipaxos gr-meganisi corfu paxos lefkada ithaca kefalonia zakynthos kythira",
    "",
    0.37, "Britain ruled the Ionian Islands from 1815 to 1864, which is why Corfu still has a cricket pitch.",
    "corfu 42, zakynthos 18, kefalonia 18, lefkada 5, ithaca 4, paxos 4"),
  // W + Azores
  place("mp-azores", 'physical', 'island', "Name an island in the Azores",
    "pt-corvo sao-miguel terceira pico faial graciosa-azores flores-azores sao-jorge santa-maria-azores",
    "azores",
    0.37, "Flores and Corvo sit on the North American plate, and the other seven Azores are on the far side of the Mid-Atlantic Ridge.",
    "sao-miguel 42, pico 13, terceira 12, azores 8, faial 6, flores-azores 4, santa-maria-azores 1, sao-jorge 1, pt-corvo 1"),
  // W + Inner_Hebrides and Outer_Hebrides
  place("mp-hebrides", 'physical', 'island', "Name an island in the Hebrides, Inner or Outer",
    "gb-colonsay gb-lismore gb-ulva gb-gigha gb-muck gb-canna gb-kerrera gb-benbecula gb-berneray gb-eriskay gb-vatersay gb-scalpay gb-taransay gb-mingulay skye lewis-and-harris outer-hebrides inner-hebrides mull islay jura iona staffa tiree coll eigg rum raasay barra north-uist south-uist",
    "st-kilda",
    0.38, "George Orwell finished Nineteen Eighty-Four in a farmhouse on Jura, where he nearly drowned in a whirlpool.",
    "skye 32, lewis-and-harris 19, mull 12, islay 7, barra 5, jura 4, iona 3, north-uist 2, south-uist 2, st-kilda 2, eigg 1, rum 1, tiree 1, gb-benbecula 1"),
  // Our own list, from general knowledge
  place("mp-orkney-shetland", 'physical', 'island', "Name an island in Orkney or Shetland",
    "gb-mainland-orkney gb-stronsay gb-sanday gb-westray gb-papa-westray gb-rousay gb-south-ronaldsay gb-north-ronaldsay gb-shapinsay gb-burray gb-flotta gb-eday gb-egilsay gb-wyre gb-graemsay gb-mainland-shetland gb-yell gb-fetlar gb-foula gb-bressay gb-whalsay gb-papa-stour gb-mousa gb-muckle-flugga gb-out-skerries hoy unst fair-isle orkney shetland",
    "",
    0.54, "The flight from Westray to Papa Westray in Orkney is the world's shortest scheduled one, and takes under two minutes.",
    "orkney 22, shetland 18, fair-isle 11, hoy 10, unst 7, gb-yell 5, gb-mainland-shetland 4, gb-mainland-orkney 3, gb-south-ronaldsay 1, gb-stronsay 1, gb-foula 1"),
  // Our own list, from general knowledge
  place("mp-island-with-capital", 'physical', 'island', "Name an island that has a country's capital city on it",
    "great-britain ireland iceland zealand malta cyprus cuba hispaniola jamaica new-providence barbados trinidad saint-lucia grenada saint-vincent dominica antigua saint-kitts madagascar mauritius mahe grande-comore sao-tome sri-lanka singapore java borneo luzon honshu timor new-guinea guadalcanal efate viti-levu tongatapu upolu tarawa funafuti pohnpei nauru north-island",
    "bioko taiwan greenland puerto-rico isle-of-man jersey guernsey bermuda new-caledonia aruba curacao tahiti guam saipan grand-cayman faroe-islands ile-de-la-cite ile-saint-louis museum-island margaret-island montserrat anguilla tortola st-helena hong-kong-island lantau pitcairn turks-caicos martinique guadeloupe reunion fk-falkland-islands fk-east-falkland tc-grand-turk vg-british-virgin-islands",
    0.63, "Three countries share Borneo, and only one of them, tiny Brunei, has its capital there.",
    "great-britain 14, ireland 13, cuba 9, iceland 9, malta 9, jamaica 8, cyprus 6, sri-lanka 5, madagascar 5, singapore 5, java 3, honshu 3, barbados 3, taiwan 1, trinidad 1, mauritius 1"),
  // W + British_Overseas_Territories
  place("mp-british-territory", 'physical', 'island', "Name an island in a British Overseas Territory",
    "fk-falkland-islands fk-east-falkland fk-west-falkland gs-south-georgia io-diego-garcia vg-british-virgin-islands vg-virgin-gorda ky-cayman-brac ky-little-cayman tc-grand-turk tc-providenciales pn-henderson-island sh-gough-island bermuda montserrat anguilla tortola grand-cayman turks-caicos st-helena ascension tristan-da-cunha pitcairn",
    "cyprus",
    0.49, "Pitcairn has only a few dozen people, many of them descended from the mutineers of HMS Bounty.",
    "fk-falkland-islands 40, bermuda 16, grand-cayman 10, st-helena 8, montserrat 3, ascension 3, vg-british-virgin-islands 3, anguilla 2, pitcairn 2, tristan-da-cunha 2, gs-south-georgia 2, io-diego-garcia 2"),
  // W + Decade_Volcanoes
  place("mp-decade-volcano", 'physical', 'volcano', "Name a volcano on the UN-backed list of the 16 to study most closely",
    "etna vesuvius santorini teide sakurajima unzen merapi taal nyiragongo mauna-loa rainier colima santa-maria galeras",
    "",
    0.7, "They are called the Decade Volcanoes, picked in the 1990s because they are dangerous and close to large numbers of people.",
    "vesuvius 41, etna 32, mauna-loa 5, rainier 3, teide 3, merapi 2, santorini 2, sakurajima 1, nyiragongo 1, taal 1"),
];

/**
 * The added towns and islands also answer prompts in the other place files. Until each of these is
 * added to that prompt's `valid`, a player who types one there is told it is wrong.
 */
export const MORE_PLACES_JOIN: Record<string, string[]> = {
  "cities-in-gb": keys('city', "gb-skegness gb-cromer gb-whitstable gb-broadstairs gb-ramsgate gb-deal gb-hythe gb-herne-bay gb-bexhill-on-sea gb-seaford gb-newhaven gb-shoreham-by-sea gb-selsey gb-lyme-regis gb-sidmouth gb-exmouth gb-dawlish gb-teignmouth gb-paignton gb-brixham gb-dartmouth gb-salcombe gb-ilfracombe gb-woolacombe gb-looe gb-falmouth gb-st-ives gb-padstow gb-bude gb-perranporth gb-polperro gb-minehead gb-burnham-on-sea gb-clevedon gb-lytham-st-annes gb-fleetwood gb-bridlington gb-filey gb-saltburn-by-the-sea gb-redcar gb-whitley-bay gb-south-shields gb-mablethorpe gb-cleethorpes gb-hunstanton gb-sheringham gb-southwold gb-aldeburgh gb-felixstowe gb-frinton-on-sea gb-walton-on-the-naze gb-swanage gb-berwick-upon-tweed gb-hornsea gb-withernsea gb-cowes gb-ryde gb-sandown gb-shanklin gb-ventnor gb-new-brighton gb-robin-hoods-bay gb-seahouses gb-windsor gb-henley-on-thames gb-marlow gb-abingdon-on-thames gb-wallingford gb-lechlade gb-cricklade gb-gravesend gb-tilbury gb-dartford gb-walton-on-thames gb-weybridge gb-chertsey gb-egham gb-kingston-upon-thames gb-richmond gb-kings-lynn gb-bury-st-edmunds gb-rochester gb-southwell gb-oban gb-aviemore gb-pitlochry gb-elgin gb-wick gb-thurso gb-ullapool gb-lerwick gb-kirkwall gb-stornoway gb-peterhead gb-fraserburgh gb-arbroath gb-montrose gb-john-o-groats gb-portree gb-tobermory gb-nairn gb-dunblane gb-glenrothes gb-alloa gb-forfar gb-dunoon gb-helensburgh gb-grangemouth gb-crieff gb-callander gb-inverurie gb-stonehaven"),
  "cities-in-gb-not-capital": keys('city', "gb-skegness gb-cromer gb-whitstable gb-broadstairs gb-ramsgate gb-deal gb-hythe gb-herne-bay gb-bexhill-on-sea gb-seaford gb-newhaven gb-shoreham-by-sea gb-selsey gb-lyme-regis gb-sidmouth gb-exmouth gb-dawlish gb-teignmouth gb-paignton gb-brixham gb-dartmouth gb-salcombe gb-ilfracombe gb-woolacombe gb-looe gb-falmouth gb-st-ives gb-padstow gb-bude gb-perranporth gb-polperro gb-minehead gb-burnham-on-sea gb-clevedon gb-lytham-st-annes gb-fleetwood gb-bridlington gb-filey gb-saltburn-by-the-sea gb-redcar gb-whitley-bay gb-south-shields gb-mablethorpe gb-cleethorpes gb-hunstanton gb-sheringham gb-southwold gb-aldeburgh gb-felixstowe gb-frinton-on-sea gb-walton-on-the-naze gb-swanage gb-berwick-upon-tweed gb-hornsea gb-withernsea gb-cowes gb-ryde gb-sandown gb-shanklin gb-ventnor gb-new-brighton gb-robin-hoods-bay gb-seahouses gb-windsor gb-henley-on-thames gb-marlow gb-abingdon-on-thames gb-wallingford gb-lechlade gb-cricklade gb-gravesend gb-tilbury gb-dartford gb-walton-on-thames gb-weybridge gb-chertsey gb-egham gb-kingston-upon-thames gb-richmond gb-kings-lynn gb-bury-st-edmunds gb-rochester gb-southwell gb-oban gb-aviemore gb-pitlochry gb-elgin gb-wick gb-thurso gb-ullapool gb-lerwick gb-kirkwall gb-stornoway gb-peterhead gb-fraserburgh gb-arbroath gb-montrose gb-john-o-groats gb-portree gb-tobermory gb-nairn gb-dunblane gb-glenrothes gb-alloa gb-forfar gb-dunoon gb-helensburgh gb-grangemouth gb-crieff gb-callander gb-inverurie gb-stonehaven"),
  "cities-in-gb-england": keys('city', "gb-skegness gb-cromer gb-whitstable gb-broadstairs gb-ramsgate gb-deal gb-hythe gb-herne-bay gb-bexhill-on-sea gb-seaford gb-newhaven gb-shoreham-by-sea gb-selsey gb-lyme-regis gb-sidmouth gb-exmouth gb-dawlish gb-teignmouth gb-paignton gb-brixham gb-dartmouth gb-salcombe gb-ilfracombe gb-woolacombe gb-looe gb-falmouth gb-st-ives gb-padstow gb-bude gb-perranporth gb-polperro gb-minehead gb-burnham-on-sea gb-clevedon gb-lytham-st-annes gb-fleetwood gb-bridlington gb-filey gb-saltburn-by-the-sea gb-redcar gb-whitley-bay gb-south-shields gb-mablethorpe gb-cleethorpes gb-hunstanton gb-sheringham gb-southwold gb-aldeburgh gb-felixstowe gb-frinton-on-sea gb-walton-on-the-naze gb-swanage gb-berwick-upon-tweed gb-hornsea gb-withernsea gb-cowes gb-ryde gb-sandown gb-shanklin gb-ventnor gb-new-brighton gb-robin-hoods-bay gb-seahouses gb-windsor gb-henley-on-thames gb-marlow gb-abingdon-on-thames gb-wallingford gb-lechlade gb-cricklade gb-gravesend gb-tilbury gb-dartford gb-walton-on-thames gb-weybridge gb-chertsey gb-egham gb-kingston-upon-thames gb-richmond gb-kings-lynn gb-bury-st-edmunds gb-rochester gb-southwell"),
  "cities-europe-letter-c": keys('city', "gb-cromer gb-clevedon gb-cleethorpes gb-cowes gb-cricklade gb-chertsey gb-crieff gb-callander fr-chamonix it-cortina-dampezzo"),
  "cities-europe-letter-b": keys('city', "gb-broadstairs gb-bexhill-on-sea gb-brixham gb-bude gb-burnham-on-sea gb-bridlington gb-berwick-upon-tweed gb-bury-st-edmunds"),
  "cities-europe-letter-l": keys('city', "gb-lyme-regis gb-looe gb-lytham-st-annes gb-lechlade gb-lerwick no-longyearbyen"),
  "cities-europe-letter-p": keys('city', "gb-paignton gb-padstow gb-perranporth gb-polperro gb-pitlochry gb-peterhead gb-portree"),
  "cities-europe-letter-m": keys('city', "gb-minehead gb-mablethorpe gb-marlow gb-montrose ie-millstreet"),
  "cities-europe-letter-a": keys('city', "gb-aldeburgh gb-abingdon-on-thames gb-aviemore gb-arbroath gb-alloa fr-albertville no-alta"),
  "cities-europe-letter-v": keys('city', "gb-ventnor"),
  "cities-in-gb-scotland": keys('city', "gb-oban gb-aviemore gb-pitlochry gb-elgin gb-wick gb-thurso gb-ullapool gb-lerwick gb-kirkwall gb-stornoway gb-peterhead gb-fraserburgh gb-arbroath gb-montrose gb-john-o-groats gb-portree gb-tobermory gb-nairn gb-dunblane gb-glenrothes gb-alloa gb-forfar gb-dunoon gb-helensburgh gb-grangemouth gb-crieff gb-callander gb-inverurie gb-stonehaven"),
  "cities-letter-u": keys('city', "gb-ullapool us-utqiagvik"),
  "cities-in-fr": keys('city', "fr-chamonix fr-albertville"),
  "cities-in-fr-not-capital": keys('city', "fr-chamonix fr-albertville"),
  "cities-in-ch": keys('city', "ch-st-moritz"),
  "cities-in-ch-not-capital": keys('city', "ch-st-moritz"),
  "cities-in-us": keys('city', "us-lake-placid us-squaw-valley us-utqiagvik"),
  "cities-in-us-new-york": keys('city', "us-lake-placid"),
  "cities-in-us-california": keys('city', "us-squaw-valley"),
  "cities-north-america-letter-s": keys('city', "us-squaw-valley"),
  "cities-in-de": keys('city', "de-garmisch-partenkirchen"),
  "cities-in-de-not-capital": keys('city', "de-garmisch-partenkirchen"),
  "cities-in-de-bavaria": keys('city', "de-garmisch-partenkirchen"),
  "cities-in-it": keys('city', "it-cortina-dampezzo"),
  "cities-in-it-not-capital": keys('city', "it-cortina-dampezzo"),
  "cities-in-kr": keys('city', "kr-pyeongchang"),
  "cities-in-ie": keys('city', "ie-millstreet"),
  "cities-in-se": keys('city', "se-kiruna"),
  "cities-in-no": keys('city', "no-narvik no-hammerfest no-alta no-longyearbyen"),
  "island-europe": keys('island', "gr-kea gr-kythnos gr-serifos gr-sikinos gr-anafi gr-kimolos gr-donousa gr-irakleia gr-koufonisia gr-schoinoussa gr-therasia gr-kasos gr-nisyros gr-tilos gr-halki gr-astypalaia gr-lipsi gr-kastellorizo gr-agathonisi gr-pserimos gr-antipaxos gr-meganisi pt-corvo gb-colonsay gb-lismore gb-ulva gb-gigha gb-muck gb-canna gb-kerrera gb-benbecula gb-berneray gb-eriskay gb-vatersay gb-scalpay gb-taransay gb-mingulay gb-mainland-orkney gb-stronsay gb-sanday gb-westray gb-papa-westray gb-rousay gb-south-ronaldsay gb-north-ronaldsay gb-shapinsay gb-burray gb-flotta gb-eday gb-egilsay gb-wyre gb-graemsay gb-mainland-shetland gb-yell gb-fetlar gb-foula gb-bressay gb-whalsay gb-papa-stour gb-mousa gb-muckle-flugga gb-out-skerries"),
  "island-greek": keys('island', "gr-kea gr-kythnos gr-serifos gr-sikinos gr-anafi gr-kimolos gr-donousa gr-irakleia gr-koufonisia gr-schoinoussa gr-therasia gr-kasos gr-nisyros gr-tilos gr-halki gr-astypalaia gr-lipsi gr-kastellorizo gr-agathonisi gr-pserimos gr-antipaxos gr-meganisi"),
  "island-mediterranean": keys('island', "gr-kea gr-kythnos gr-serifos gr-sikinos gr-anafi gr-kimolos gr-donousa gr-irakleia gr-koufonisia gr-schoinoussa gr-therasia gr-kasos gr-nisyros gr-tilos gr-halki gr-astypalaia gr-lipsi gr-kastellorizo gr-agathonisi gr-pserimos gr-antipaxos gr-meganisi"),
  "island-portugal": keys('island', "pt-corvo"),
  "island-atlantic": keys('island', "pt-corvo gb-colonsay gb-lismore gb-ulva gb-gigha gb-muck gb-canna gb-kerrera gb-benbecula gb-berneray gb-eriskay gb-vatersay gb-scalpay gb-taransay gb-mingulay gb-mainland-orkney gb-stronsay gb-sanday gb-westray gb-papa-westray gb-rousay gb-south-ronaldsay gb-north-ronaldsay gb-shapinsay gb-burray gb-flotta gb-eday gb-egilsay gb-wyre gb-graemsay gb-mainland-shetland gb-yell gb-fetlar gb-foula gb-bressay gb-whalsay gb-papa-stour gb-mousa gb-muckle-flugga gb-out-skerries fk-falkland-islands fk-east-falkland fk-west-falkland gs-south-georgia vg-british-virgin-islands vg-virgin-gorda ky-cayman-brac ky-little-cayman tc-grand-turk tc-providenciales sh-gough-island"),
  "island-scottish": keys('island', "gb-colonsay gb-lismore gb-ulva gb-gigha gb-muck gb-canna gb-kerrera gb-benbecula gb-berneray gb-eriskay gb-vatersay gb-scalpay gb-taransay gb-mingulay gb-mainland-orkney gb-stronsay gb-sanday gb-westray gb-papa-westray gb-rousay gb-south-ronaldsay gb-north-ronaldsay gb-shapinsay gb-burray gb-flotta gb-eday gb-egilsay gb-wyre gb-graemsay gb-mainland-shetland gb-yell gb-fetlar gb-foula gb-bressay gb-whalsay gb-papa-stour gb-mousa gb-muckle-flugga gb-out-skerries"),
  "island-british-isles": keys('island', "gb-colonsay gb-lismore gb-ulva gb-gigha gb-muck gb-canna gb-kerrera gb-benbecula gb-berneray gb-eriskay gb-vatersay gb-scalpay gb-taransay gb-mingulay gb-mainland-orkney gb-stronsay gb-sanday gb-westray gb-papa-westray gb-rousay gb-south-ronaldsay gb-north-ronaldsay gb-shapinsay gb-burray gb-flotta gb-eday gb-egilsay gb-wyre gb-graemsay gb-mainland-shetland gb-yell gb-fetlar gb-foula gb-bressay gb-whalsay gb-papa-stour gb-mousa gb-muckle-flugga gb-out-skerries"),
  "island-south-america": keys('island', "fk-falkland-islands fk-east-falkland fk-west-falkland"),
  "island-indian": keys('island', "io-diego-garcia"),
  "island-asia": keys('island', "io-diego-garcia"),
  "island-caribbean": keys('island', "vg-british-virgin-islands vg-virgin-gorda ky-cayman-brac ky-little-cayman tc-grand-turk tc-providenciales"),
  "island-north-america": keys('island', "vg-british-virgin-islands vg-virgin-gorda ky-cayman-brac ky-little-cayman tc-grand-turk tc-providenciales"),
  "island-pacific": keys('island', "pn-henderson-island"),
  "island-oceania": keys('island', "pn-henderson-island"),
  "cities-in-pt": keys('city', "pt-guimaraes"),
};
