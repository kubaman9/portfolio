// Data for the family page. Edit here; index.html only draws it.
// Place status: "family" (the family says so), "record" (in the parish books), "lead" (a guess, not confirmed).
const GT = "https://geneteka.genealodzy.pl/index.php?op=gt&lang=eng&w=";
window.FAMILY = {
  places: {
    mtprospect: { name: "Mount Prospect", lat: 42.0664, lon: -87.9373, status: "family" },
    zabno: { name: "Żabno", lat: 50.1328, lon: 20.8853, status: "family" },
    elk: { name: "Ełk", lat: 53.8278, lon: 22.3611, status: "family" },
    wietrzychowice: { name: "Wietrzychowice", lat: 50.2, lon: 20.6667, status: "family" },
    siedliszowice: { name: "Siedliszowice", lat: 50.2039, lon: 20.7708, status: "record" },
    greboszow: { name: "Gręboszów", lat: 50.2386, lon: 20.7869, status: "record" },
    odporyszow: { name: "Odporyszów", lat: 50.15, lon: 20.9167, status: "record" },
    tarnow: { name: "Tarnów", lat: 50.0121, lon: 20.9858, status: "lead" },
    strzelce: { name: "Strzelce Wielkie", lat: 50.1, lon: 20.5667, status: "lead" },
    kielczew: { name: "Kiełczew", lat: 52.6694, lon: 21.9461, status: "lead" },
    kamienczyk: { name: "Kamieńczyk", lat: 52.6, lon: 21.55, status: "record" },
    korytnica: { name: "Korytnica", lat: 52.417, lon: 21.85, status: "record" },
    postoliska: { name: "Postoliska", lat: 52.45, lon: 21.467, status: "record" },
    wisniew: { name: "Wiśniew", lat: 52.0722, lon: 22.2936, status: "record" },
    mszczonow: { name: "Mszczonów", lat: 51.9745, lon: 20.5222, status: "record" },
    krakow: { name: "Kraków", lat: 50.0614, lon: 19.9366, status: "lead" }
  },

  // Satellite pictures baked into the page (Sentinel-2 cloudless by EOX), so the map has real detail even offline.
  imagery: [
    ["world", [[-8, -130], [78, 45]]], ["poland", [[47.0, 11.5], [56.5, 26.5]]], ["masovia", [[51.2, 19.4], [53.4, 23.5]]],
    ["elk", [[53.0, 20.9], [54.6, 23.8]]], ["tarnow", [[49.7, 19.9], [50.6, 21.6]]], ["home", [[49.98, 20.42], [50.42, 21.12]]],
    ["chicago", [[41.65, -88.6], [42.45, -87.3]]], ["krakow", [[49.55, 19.5], [50.75, 21.3]]]
  ],
  geoLabels: [
    ["Dunajec river", 50.165, 20.86], ["Vistula river", 50.292, 20.88], ["Lake Ełk", 53.81, 22.385], ["Atlantic Ocean", 45, -35], ["Lake Michigan", 42.6, -87.0]
  ],

  sides: {
    kielczewski: {
      name: "Kielczewski", polish: "Kiełczewski", who: "Dad’s side", color: "red",
      blurb: "Grandpa Jan and Grandma Krystyna. Ełk in the lake country, Żabno in the south, and a name that started northeast of Warsaw.",
      guide: {
        say: "kyew-CHEF-skee",
        letters: [
          ["ł", "sounds like an English w. Dropped in America, which is how Kiełczewski became Kielczewski."],
          ["ie", "a y sound before the vowel: “kye”."],
          ["cz", "sounds like ch in church."],
          ["w", "turns into an f sound before s, so “-wski” sounds like “-fskee”."],
          ["-ski / -ska", "the ending changes with who carries it: a man is Kiełczewski, a woman is Kiełczewska."]
        ],
        meaning: "Names ending in -ewski usually mean “the one from” a place. Kiełczewski points to a village called Kiełczew. The parishes around the Kiełczew near Ostrów Mazowiecka, northeast of Warsaw, are full of Kiełczewski baptisms in the 1700s, so that is the best guess for where the name began. There was also a noble family, the Kiełczewskis of Kiełczew with the Pomian coat of arms, such as Seweryn (1810 to 1863), an officer in the 1830 uprising with estates near Hrubieszów. Most families named after a village were not nobles, and nothing we found ties ours to them.",
        seen: ["Kiełczewski", "Kielczewski", "Kiełczowski", "Kiełczawski"]
      },
      chapters: [
        { year: "Today", title: "Jan and Krystyna", box: [[14, 49], [24.2, 54.9]], focus: ["elk", "zabno"],
          text: "Grandpa Jan and Grandma Krystyna, and their son Adam. The family towns are Ełk, in the far northeast, and Żabno, near Tarnów: 423 km apart, at opposite ends of Poland.",
          more: "Ełk and Żabno are about as far apart as two Polish towns can be. Ełk is in Masuria, a region of lakes and forests that belonged to Germany until 1945. Żabno is a small farming town in the south, on the plain where the Dunajec river meets the Vistula. The family story ties both ends together, and the map stops below follow each thread back as far as the records go.",
          then: "Ełk sits among the Masurian lakes. Żabno sits on the Dunajec river." },
        { year: "1688 to 1818", title: "Where the name began", box: [[21.1, 51.9], [22.6, 52.8]], focus: ["kielczew", "kamienczyk", "korytnica", "postoliska", "wisniew"],
          text: "Over 100 baptisms in these years name a Kiełczewski baby or a Kiełczewska mom, in parishes northeast of Warsaw. The most were in Wiśniew (26), Kamieńczyk (23) and Korytnica (22), in the same region as the village of Kiełczew.",
          more: "Parish priests wrote every baptism in a book, and volunteers have typed millions of those entries into Geneteka, a free index. Searching it for Kiełczewski turns up a tight cluster of villages northeast of Warsaw, close to a village actually called Kiełczew. A surname that points to a village usually started as a label for people who came from there, so this cluster is the best guess for the family’s first home. It is a guess: we can’t yet draw a line of parents and children from these babies to us.",
          then: "In 1795 Poland was split up by its neighbors. This area went to Prussia, then in 1815 to Russia." },
        { year: "1815", title: "Another Krystyna Kiełczewska", box: [[20.2, 51.8], [22.6, 52.8]], focus: ["mszczonow"],
          text: "Teodor Kiełczewski and his wife Krystyna baptize sons in Mszczonów in 1815 and 1817. Two hundred years before Grandma, there was already a Krystyna Kiełczewska.",
          more: "Mszczonów is a small town west of Warsaw. The baptism books there show Teodor Kiełczewski and his wife Krystyna bringing two sons to church, in 1815 and 1817. Nothing ties them to us, but it is a nice coincidence that the same first name and surname appear two centuries before Grandma.",
          then: "Napoleon is defeated at Waterloo the same year." },
        { year: "1802", title: "A Kiełczewski in Tarnów", box: [[20.45, 49.95], [21.15, 50.3]], focus: ["tarnow", "zabno"],
          text: "Aleksander Kiełczewski marries Marianna Kuczkowska at Tarnów Cathedral, 15 km from Żabno. Their sons are born in 1809 and 1813. Not linked to us yet, but the name was near Żabno over 200 years ago.",
          more: "This is the first time the name shows up in the south, near where the family lived later. Aleksander and Marianna married at the cathedral in Tarnów, the big town 15 km from Żabno. Southern Poland was then Galicia, ruled from Vienna by Austria, so their papers would have been Austrian ones. We can’t yet connect them to later Kiełczewskis.",
          then: "Tarnów was in Galicia, the slice of Poland ruled by Austria from 1772 to 1918." },
        { year: "1942", title: "Kiełczewskis near Szczurowa", box: [[20.4, 50.02], [21.0, 50.3]], focus: ["strzelce", "zabno"],
          text: "A 1942 burial record in Strzelce Wielkie, about 23 km from Żabno, names a son of Grzegorz Kiełczewski and Stanisława Grad. They are the only Kiełczewskis in the index anywhere near Żabno in the 1900s, and the right age to be Grandpa Jan’s parents. That is a guess. Grandma Krystyna or Dad may know.",
          more: "This entry is a burial record from the middle of World War II, in the parish of Strzelce Wielkie, near Szczurowa. It names the parents, Grzegorz Kiełczewski and Stanisława, born Grad. Polish records stay closed for 80 to 100 years, so nothing newer can be searched. That makes Grzegorz and Stanisława the closest Kiełczewskis we can find to where the family lived, and the right generation to be Grandpa Jan’s parents. It is still only a guess.",
          then: "Poland was under German occupation from 1939 to 1945." },
        { year: "1945", title: "Ełk becomes Polish", box: [[21.6, 53.55], [22.9, 54.1]], focus: ["elk"],
          text: "Until 1945, Ełk was the German town of Lyck. In April 1945 it was handed to Poland, its German residents were expelled, and new Polish families moved in. That may be how Kielczewskis came to live at both ends of the country.",
          more: "At the end of World War II, Poland’s borders moved west. The German province of East Prussia was split, and its southern part, including Lyck, became Polish Ełk. The German population was expelled, and Polish families from other regions moved in to rebuild the town. Many came from the south and from lands Poland lost in the east. We don’t know yet when or why Kiełczewskis came to Ełk.",
          then: "The town sits on the shore of Lake Ełk, a lake carved by a glacier. You can see it on the satellite map." },
        { year: "Adam", title: "Across the Atlantic", box: [[-95, 36], [28, 60]], focus: ["zabno", "elk", "mtprospect"], arcs: [["elk", "mtprospect"], ["zabno", "mtprospect"]],
          text: "Dad, Adam, son of Jan and Krystyna. From Poland to the Chicago suburbs, about 4,760 miles.",
          more: "Polish families have been moving to Chicago since the 1800s, and the city still has one of the largest Polish communities in the world. Dad made the same move as so many before him, from Poland to the Chicago suburbs.",
          then: "Chicago has one of the biggest Polish communities outside Poland." },
        { year: "Now", title: "Mount Prospect", box: [[-88.1, 41.98], [-87.8, 42.15]], focus: ["mtprospect"],
          text: "Where Jakub grew up.",
          more: "Mount Prospect is a suburb northwest of Chicago, near O’Hare airport. Jakub grew up here and now studies computer science at Indiana University.", then: "" }
      ],
      bars: { title: "Kiełczewski baptisms by parish, 1688 to 1818", rows: [["Wiśniew", 26], ["Kamieńczyk", 23], ["Korytnica", 22], ["Postoliska", 10], ["Mszczonów", 2], ["Others", 17]] },
      stats: [["100+", "Kiełczewski baptisms in the 1700s, northeast of Warsaw"], ["423 km", "between Ełk and Żabno"], ["4", "spellings in the records"]],
      cousins: [
        { name: "Aunt Joanna", where: "Dad’s sister",
          text: "Grandpa Jan and Grandma Krystyna’s daughter, Adam’s sister.", src: "Family notice in a Chicago-area paper" },
        { name: "Stephanie and Donna", where: "Grandpa Jan’s sisters",
          text: "Grandpa Jan’s two sisters, Jakub’s great-aunts. Stephanie married into the Marciniak family, so Mark Marciniak and his family near Mount Prospect are Dad’s cousins.", src: "Family notice in a Chicago-area paper, and Jakub" },
        { name: "Ewynn", where: "Aunt Joanna’s side",
          text: "Jakub’s first cousin.", src: "Jakub" },
        { name: "The Grodzkis", where: "Ełk and Warsaw",
          text: "Cousins who run Grodzki Development, a family business in Ełk. It has worked in construction since 2008, starting with renting and managing property and moving into building apartment houses: Symfonia Park and Nadjeziorna Residence in Ełk, and projects in Łomża and Pisz.",
          src: "Company profiles on TabelaOfert, Otodom and Pewny Lokal" }
      ],
      sources: [
        ["Kiełczew, a village near Ostrów Mazowiecka", "https://en.wikipedia.org/wiki/Kie%C5%82czew"],
        ["Seweryn Kiełczewski of Kiełczew, Pomian coat of arms, 1810 to 1863 (Polish Wikipedia)", "https://pl.wikipedia.org/wiki/Seweryn_Kie%C5%82czewski"],
        ["Ełk was the German town of Lyck until 1945, on the shore of Lake Ełk", "https://en.wikipedia.org/wiki/Lyck"],
        ["Galicia, ruled by Austria from 1772 to 1918, included Tarnów", "https://en.wikipedia.org/wiki/Kingdom_of_Galicia_and_Lodomeria"],
        ["Grodzki Development, family business in Ełk since 2008", "https://tabelaofert.pl/grodzkidevelopment"]
      ],
      records: [
        { year: 1775, text: "Kiełczewski baptisms in Kamieńczyk, Korytnica, Postoliska and Wiśniew", url: GT + "07mz&rid=B&bdm=B&search_lastname=Kie%C5%82czewski&search_lastname2=&from_date=&to_date=&exac=1" },
        { year: 1802, text: "Wedding of Aleksander Kiełczewski and Marianna Kuczkowska, Tarnów", url: GT + "06mp&rid=S&bdm=S&search_lastname=Kie%C5%82czewski&search_lastname2=&from_date=&to_date=&exac=&rpp1=&ordertable=" },
        { year: 1942, text: "Record naming Grzegorz Kiełczewski and Stanisława Grad, Strzelce Wielkie", url: GT + "06mp&rid=D&bdm=D&search_lastname=Kie%C5%82czewski&search_lastname2=&from_date=&to_date=&exac=&rpp1=&ordertable=" }
      ]
    },

    nagorzanski: {
      name: "Nagórzański", polish: "Nagórzański", who: "Mom’s side", color: "pine",
      blurb: "Grandpa Marian and Grandma Mary. Three and a half centuries in the same few villages around Wietrzychowice and Żabno.",
      guide: {
        say: "nah-goo-ZHAHN-skee",
        letters: [
          ["ó", "sounds exactly like u, an “oo”. That is why the priests also wrote Nagurzański."],
          ["rz", "sounds like the s in measure, a “zh”."],
          ["ń", "a soft n, like the ny in canyon."],
          ["-ański / -ańska", "the ending changes with who carries it: Grandpa is Nagórzański, Grandma and Mom were Nagórzańska."]
        ],
        meaning: "Na górze is Polish for “up on the hill”. Names ending in -ański usually come from a place or from a word for its people, so Nagórzański most likely meant the family from up the hill. In English letters, without the accents, it is Nagorzanski.",
        seen: ["Nagórzański", "Nagorzański", "Nagurzański", "Nagorzanski"]
      },
      chapters: [
        { year: "Today", title: "Marian and Mary", box: [[20.55, 50.1], [20.98, 50.28]], focus: ["wietrzychowice", "siedliszowice", "odporyszow"],
          text: "Grandpa Marian and Grandma Mary, from Wietrzychowice, and their daughter Agnes, Mom. The family villages all sit inside a circle about 20 km across.",
          more: "Every Nagórzański place on this map fits inside a small circle of villages north of Tarnów: Wietrzychowice, Siedliszowice, Gręboszów and Bucze. This is flat, fertile land between two big rivers, the Vistula and the Dunajec. For more than 350 years the family farmed here, married people from the next village and baptized their children at the same few churches.",
          then: "This is flat farmland near where the Dunajec river flows into the Vistula." },
        { year: "1663", title: "The oldest record", box: [[20.6, 50.15], [20.95, 50.3]], focus: ["greboszow"],
          text: "Szymon Nagórzański marries Małgorzata Wietrzyk in the church at Gręboszów. It is the oldest Nagórzański entry we found, 363 years ago.",
          more: "This is the oldest entry with the family name in the index. Szymon married Małgorzata Wietrzyk at the church in Gręboszów, a village just north of Siedliszowice. Spelling was loose then, and priests wrote names the way they heard them, so the name shows up as Nagórzański, Nagurzański and Nagorzański over the years.",
          then: "Twenty years later, in 1683, Polish king Jan Sobieski beats the Ottoman army at Vienna." },
        { year: "1669 to 1694", title: "Seventeen babies in Siedliszowice", box: [[20.6, 50.15], [20.9, 50.26]], focus: ["siedliszowice", "wietrzychowice"],
          text: "Two couples, Szymon and Elżbieta, and Piotr and Zofia, baptize 17 children at Wietrzychowice in 25 years. Almost every Nagórzański baby for the next 160 years is born in Siedliszowice.",
          more: "Siedliszowice belonged to the parish of Wietrzychowice, so families brought their babies there to be baptized. Two couples in these years, Szymon and Elżbieta, and Piotr and Zofia, are probably brothers or cousins, but the books don’t say. From here on almost every Nagórzański baby in the records comes from Siedliszowice.",
          then: "Siedliszowice is 7 km from the Wietrzychowice church, a long walk with a newborn." },
        { year: "1668", title: "Grandma Mary’s family, the Bratkos", box: [[20.55, 50.13], [20.9, 50.26]], focus: ["siedliszowice", "wietrzychowice"],
          text: "Grandma Mary was born a Bratko. Bratko babies were baptized at Wietrzychowice from 1668, and by 1673 Bratkos lived in Siedliszowice, the same village as the Nagórzańskis.",
          more: "The Bratkos show up in the same parish books as the Nagórzańskis, mostly in the villages of Sikorzyce and Siedliszowice, and later in Wietrzychowice itself. In 1808 to 1817, for example, Tadeusz Bratko and Marianna Piotrek baptized three sons in Siedliszowice. So the two families were neighbors for centuries before Grandpa Marian and Grandma Mary married. Which Bratkos are Grandma’s direct ancestors is still to work out.",
          then: "Bratko sounds like a pet form of brat, the Polish word for brother." },
        { year: "1797 to 1824", title: "Błażej’s seven sons", box: [[20.6, 50.15], [20.9, 50.26]], focus: ["siedliszowice"],
          text: "Błażej Nagurzański marries Agata Rusinowska in 1797. A Błażej, probably the same man after Agata died, marries Marianna Noga in 1810. Between them, seven sons are baptized in Siedliszowice by 1824.",
          more: "Błażej is the first ancestor whose family we can follow child by child. He married twice, and the books show seven sons: Filip, Sebastian, Jan, Wawrzyniec, Tomasz, Kacper and Gabriel. Public family trees online pick up some of their families. A Geni tree says Filip died in 1860, and a MyHeritage tree has a Tomasz with five children. Those online trees are guesses until they’re matched to the parish books.",
          then: "Since 1772 this area was part of Austrian Galicia." },
        { year: "1846 to 1860", title: "The busiest decade", box: [[20.6, 49.98], [21.02, 50.26]], focus: ["siedliszowice", "tarnow"],
          text: "The 1850s are the busiest years in the Nagórzański books, with 16 baptisms. Wawrzyniec Nagorzański alone baptizes at least ten children between 1843 and 1859.",
          more: "The 1840s and 1850s were hard and important years here. In 1846 peasants around Tarnów rose up against the landowners. Two years later Austria ended serfdom, so families like ours no longer owed unpaid work to the local lord. The parish books fill up in these years, with Wawrzyniec alone baptizing at least ten children.",
          then: "In 1846 peasants around Tarnów rose up against the nobles. In 1848 Austria ended serfdom here." },
        { year: "1866", title: "The flying man of Odporyszów", box: [[20.75, 50.08], [21.05, 50.22]], focus: ["odporyszow", "zabno"],
          text: "In the parish next to Żabno, the sculptor Jan Wnęk straps on homemade wings and glides off the church tower, the story goes, again and again until 1869. Nagórzańskis were already marrying into this parish by 1861.",
          more: "Jan Wnęk was a village sculptor from Odporyszów. The story goes that he built homemade wings and launched himself from the church tower, gliding over the fields, again and again until 1869. Nagórzańskis married into this parish by 1861, and it became the family’s home parish later.",
          then: "The church has a famous image of the Virgin Mary and is still a pilgrimage site." },
        { year: "1888 to 1919", title: "The Bucze Nagórzańskis", box: [[20.75, 50.08], [21.05, 50.22]], focus: ["odporyszow", "zabno"],
          text: "Stanisław Nagórzański and Agnieszka Masłoń have four sons in Bucze, in Odporyszów parish. Their son Paweł has Jan in 1915, Zofia in 1917 and Władysław in 1919, the newest Nagórzańskis in the index.",
          more: "By the late 1800s part of the family had moved a few kilometres east, to Bucze in Odporyszów parish. Stanisław and Agnieszka raised four sons there. Their son Paweł married Kunegunda Baliga and had Jan (1915), Zofia (1917) and Władysław (1919). Grandpa Marian’s dad was Józef. No Józef shows up here, but books after 1926 are still closed, so Józef may be a younger son of Paweł. That is a guess.",
          then: "In May 1915 the Gorlice–Tarnów offensive, one of the biggest battles of World War I in the east, began south of Tarnów. Poland became independent in 1918." },
        { year: "1912 to 1978", title: "A Siedliszowice boy in Kraków", box: [[19.85, 49.98], [20.95, 50.3]], focus: ["siedliszowice", "krakow"], arcs: [["siedliszowice", "krakow"]],
          text: "Józef Nagórzański, born in Siedliszowice in 1912, went from factory worker in Kraków to head of the Kraków regional council (1955 to 1972) and a member of parliament. He is buried in the Avenue of the Meritorious at Rakowicki Cemetery. How he is related is a guess, but Siedliszowice is a small village.",
          more: "Józef Nagórzański was born in Siedliszowice in 1912. After training as a technician he worked in a machine factory in Kraków, then became a leader in the ruling Communist party of the time. From 1955 to 1972 he chaired the Kraków regional council, and he sat in the national parliament from 1957 to 1976. He is buried in the Avenue of the Meritorious at Rakowicki Cemetery in Kraków. Siedliszowice is small, so he was very likely a relative, but we haven’t found the link.",
          then: "Kraków is about 60 km west of Siedliszowice." },
        { year: "Agnes", title: "Across the Atlantic", box: [[-95, 36], [28, 60]], focus: ["wietrzychowice", "mtprospect"], arcs: [["wietrzychowice", "mtprospect"]],
          text: "Mom, Agnes, born a Nagórzańska, daughter of Marian and Mary. Grandpa Marian came to America in 1975. From Wietrzychowice to Mount Prospect, about 4,760 miles.",
          more: "Like many families from around Tarnów, the Nagórzańskis came to the Chicago area, Grandpa Marian in 1975. Grandpa Marian’s brother Józef also settled there, while two more brothers, Janusz and Franciszek, stayed in Poland.",
          then: "" },
        { year: "Now", title: "Mount Prospect", box: [[-88.1, 41.98], [-87.8, 42.15]], focus: ["mtprospect"],
          text: "Where Jakub grew up, 363 years after the first Nagórzański wedding at Gręboszów.",
          more: "Jakub grew up here, where the Nagórzański and Kiełczewski lines meet, and now studies computer science at Indiana University.", then: "" }
      ],
      bars: { title: "Nagórzański baptisms every 25 years", years: true, rows: [["1650s", 3], ["1675s", 14], ["1700s", 1], ["1725s", 0], ["1750s", 0], ["1775s", 3], ["1800s", 13], ["1825s", 10], ["1850s", 16], ["1875s", 4], ["1900s", 3]],
        note: "Empty stretches mostly mean books that are lost or not typed up yet." },
      stats: [["363", "years since the oldest record"], ["67", "Nagórzański baptisms found"], ["20 km", "across all the family villages"]],
      names: [["Marianna", 5], ["Jan", 5], ["Agnieszka", 4], ["Józef", 3], ["Zofia", 3]],
      cousins: [
        { name: "Grandpa Marian’s brothers", where: "Chicago area and Poland",
          text: "Józef settled in the Chicago area with his wife Maria. Their children Raphael, Maggie and Alexandra are Mom’s first cousins, and their five grandchildren are Jakub’s second cousins. Two more brothers, Janusz and Franciszek, and their families are in Poland.", src: "Family notice in a Chicago-area paper; it names Marian and Mary as Józef’s brother and sister-in-law" },
        { name: "Aunt Joanna and Aunt Beatrice", where: "Mom’s sisters",
          text: "Grandpa Marian and Grandma Mary’s other daughters.", src: "Jakub" },
        { name: "Maciek, Mikołaj and Mateusz", where: "Chicago",
          text: "Jakub’s second cousins on Mom’s side, so their parent is one of Mom’s cousins. Which branch they come from is still to fill in.", src: "Jakub" },
        { name: "Cousins in London", where: "London",
          text: "Paula, Jagoda and Kamila, the family of Grandma Mary’s sister or brother who moved to London.", src: "Jakub" }
      ],
      sources: [
        ["Odporyszów church, pilgrimage site, and Jan Wnęk’s flights from its tower, 1866 to 1869", "https://en.wikipedia.org/wiki/Odporysz%C3%B3w"],
        ["The 1846 peasant uprising around Tarnów, and the end of serfdom in Galicia in 1848", "https://en.wikipedia.org/wiki/Galician_peasant_uprising_of_1846"],
        ["The Gorlice–Tarnów offensive began on May 2, 1915", "https://en.wikipedia.org/wiki/Battle_of_Gorlice"],
        ["Siedliszowice is a village in Gmina Żabno", "https://en.wikipedia.org/wiki/Siedliszowice,_Lesser_Poland_Voivodeship"],
        ["Józef Nagórzański, born in Siedliszowice 1912, died in Kraków 1978 (Polish Wikipedia)", "https://pl.wikipedia.org/wiki/J%C3%B3zef_Nag%C3%B3rza%C5%84ski"]
      ],
      records: [
        { year: 1663, text: "Wedding of Szymon Nagórzański and Małgorzata Wietrzyk, Gręboszów", url: GT + "06mp&rid=S&bdm=S&search_lastname=Nag%C3%B3rza%C5%84ski&search_lastname2=&from_date=&to_date=&exac=&rpp1=&ordertable=" },
        { year: 1668, text: "Bratko baptisms in Wietrzychowice parish: Sikorzyce and Siedliszowice", url: GT + "06mp&rid=B&bdm=B&search_lastname=Bratko&search_lastname2=&from_date=&to_date=&exac=1" },
        { year: 1669, text: "Nagórzański baptisms in Siedliszowice, 1669 to 1830", url: GT + "06mp&rid=B&bdm=B&search_lastname=Nag%C3%B3rza%C5%84ski&search_lastname2=&from_date=&to_date=&exac=" },
        { year: 1832, text: "Nagórzański baptisms, 1832 to 1919, Siedliszowice and Bucze", url: GT + "06mp&rid=B&bdm=B&search_lastname=Nag%C3%B3rza%C5%84ski&search_lastname2=&from_date=1831&to_date=&exac=" }
      ]
    }
  },

  // The family tree drawn as a real tree: each side grows from Grandpa and Grandma, splits into their children,
  // then grandchildren. Adam and Agnes's branches meet at Jakub. unsure: true draws a dashed branch.
  tree: {
    kielczewski: { couple: "Jan + Krystyna", sub: "Grandpa and Grandma", kids: [
      { name: "Joanna", sub: "Aunt", kids: [ { name: "Ewynn", sub: "first cousin" } ] },
      { name: "Adam", sub: "Dad", main: true }
    ], sibs: [
      { name: "Family in Ełk", sub: "link to confirm", unsure: true, kids: [ { name: "The Grodzkis", sub: "Ełk and Warsaw" } ] },
      { name: "Stephanie", sub: "Grandpa’s sister", kids: [ { name: "Mark", sub: "Dad’s cousin" }, { name: "Marciniaks", sub: "near Mount Prospect" } ] },
      { name: "Donna", sub: "Grandpa’s sister" }
    ], roots: [ { name: "Grzegorz + Stanisława?", sub: "Strzelce Wielkie, 1942 · guess" }, { name: "Kiełczewskis of Tarnów", sub: "Aleksander + Marianna, 1802" }, { name: "Kiełczewskis near Kiełczew", sub: "1688 to 1818" } ] },
    nagorzanski: { couple: "Marian + Mary", sub: "Grandpa and Grandma", kids: [
      { name: "Agnes", sub: "Mom", main: true },
      { name: "Joanna", sub: "Aunt" },
      { name: "Beatrice", sub: "Aunt" }
    ], sibs: [
      { name: "Great-uncle or aunt?", sub: "to confirm", unsure: true, kids: [ { name: "Mom’s cousin?", sub: "to confirm", unsure: true, kids: [ { name: "Maciek", sub: "2nd cousin" }, { name: "Mikołaj", sub: "2nd cousin" }, { name: "Mateusz", sub: "2nd cousin" } ] } ] },
      { name: "Józef + Maria", sub: "Grandpa’s brother", kids: [ { name: "Raphael", sub: "Mom’s cousin" }, { name: "Maggie", sub: "Mom’s cousin" }, { name: "Alexandra", sub: "Mom’s cousin" } ] },
      { name: "Janusz", sub: "Grandpa’s brother" },
      { name: "Franciszek", sub: "Grandpa’s brother" },
      { name: "Grandma’s sibling", sub: "moved to London · to confirm", unsure: true, kids: [ { name: "Paula", sub: "cousin · London" }, { name: "Jagoda", sub: "cousin · London" }, { name: "Kamila", sub: "cousin · London" } ] }
    ], roots: [ { name: "Józef Nagórzański", sub: "Grandpa Marian’s dad" }, { name: "Paweł Nagórzański?", sub: "born 1889, Bucze · guess" }, { name: "Stanisław + Agnieszka", sub: "1880s, Bucze" }, { name: "Siedliszowice", sub: "Nagórzańskis since 1669" } ] },
    me: { name: "Jakub", sub: "Mount Prospect · Indiana University", sibs: [ { name: "Sofia", sub: "sister" } ] },
    // Branches read from the parish books; anything from public online trees is labeled as a guess.
    branches: [
      { title: "Siedliszowice, 1797 to 1860", root: { name: "Błażej Nagurzański", sub: "married Agata Rusinowska, 1797, then Marianna Noga, 1810", kids: [
        { name: "Filip", sub: "born 1802 · married Ewa, 1826 (written Golonka and Gała) · died 1860 per a public Geni tree, unchecked", kids: [
          { name: "Błażej", sub: "1830" }, { name: "Leopold Hipolit", sub: "1832 · full name from Geni" }, { name: "Szymon", sub: "1840" }, { name: "Apolonia", sub: "1843" }, { name: "Maria", sub: "1850" } ] },
        { name: "Sebastian", sub: "born 1807" },
        { name: "Jan", sub: "born 1811" },
        { name: "Wawrzyniec", sub: "born 1814" },
        { name: "Tomasz", sub: "born 1816 · guess: the Tomasz who married Wiktoria Barabaś (born 1821) in a public MyHeritage tree", kids: [
          { name: "Wiktoria", sub: "guess, public tree" }, { name: "Marianna", sub: "guess, public tree" }, { name: "Marcin", sub: "guess, public tree" },
          { name: "Józef", sub: "guess: maybe the Józef born in Siedliszowice 1862, died 1936 (Geni)" }, { name: "Katarzyna", sub: "married a Bochenek · guess, public tree" } ] },
        { name: "Kacper", sub: "born 1819" },
        { name: "Gabriel", sub: "born 1824" } ] } },
      { title: "Bucze, 1888 to 1919", root: { name: "Stanisław Nagórzański", sub: "married Agnieszka Masłoń", kids: [
        { name: "Jan", sub: "1888" },
        { name: "Paweł", sub: "1889 · married Kunegunda Baliga", kids: [ { name: "Jan", sub: "1915" }, { name: "Zofia", sub: "1917" }, { name: "Władysław", sub: "1919" } ] },
        { name: "Wojciech", sub: "1891" }, { name: "Stanisław", sub: "1896" } ] } }
    ]
  },

  // Where the public records stop, and why.
  trail: [
    ["Polish birth records stay closed for 100 years, marriages and deaths for 80", "So nobody born after 1926 can be looked up, which covers the grandparents’ generation."],
    ["Nagórzański side", "Grandpa Marian’s dad was Józef. The newest open records are the Bucze baptisms of 1915 to 1919, with no Józef yet. He may have been born after 1919, maybe as a son of Paweł. Grandma Mary’s family, the Bratkos, go back to 1668 in the same parish."],
    ["Kiełczewski side", "Nothing near Żabno is indexed after 1942, and no Kiełczewski records from the Ełk area are indexed at all. Grzegorz and Stanisława (1942) are the best guess for Grandpa Jan’s parents."],
    ["American records", "Immigration and naturalization indexes (FamilySearch, Ellis Island) need a free account to search, and records of recent arrivals are not public."]
  ],
  questions: [
    "Grandpa Marian: when and where was your dad Józef born, and what was your mom’s name?",
    "Grandma Mary: what were your parents’ names, and which village were the Bratkos from?",
    "Grandma Krystyna or Dad: what were Grandpa Jan’s parents’ names, and who first lived in Ełk?",
    "Grandma Krystyna or Dad: were Grandpa Jan’s parents Grzegorz and Stanisława? Did he have a brother Andrzej?",
    "Is Józef Nagórzański (1912 to 1978), from Siedliszowice, a relative, or even the same Józef as Grandpa Marian’s dad?",
    "Who moved to the Chicago area first, and what year?",
    "Are there old photos, letters or prayer cards in a drawer somewhere?"
  ]
};
