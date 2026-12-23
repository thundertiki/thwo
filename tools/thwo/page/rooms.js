// What the rooms hold: laws, words, what was really written down, and the stories. Every form is checked (docs/sources.md at the top of the repo); the tests check
// that the recorded history of each room is an order the machine agrees with. Notation: engine.js.
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Rooms = make();
})(typeof self === "undefined" ? this : self, () => {
  "use strict";
  const list = [];

  list.push({
    id: "grimm",
    name: "Grimm's chain",
    ask: "Why is it father, when Rome said pater?",
    when: "Germanic, some time in the last thousand years BC",
    brief: "English, Latin and Sanskrit descend from one language that nobody wrote down, Proto-Indo-European. Each brass plate is one sound change on the way to English. Drag the three into the right order, and every word comes out as the oldest relatives of English wrote it, mostly in Gothic.",
    from: "Proto-Indo-European", to: "Written down",
    start: ["grimm2", "grimm3", "grimm1"],
    laws: {
      grimm1: {run: "grimm1", sign: "p t k > f þ h", name: "Stops start to hiss", says: "p, t and k let the air through and become f, th and h. After s, or right behind another such sound, they hold."},
      grimm2: {run: "grimm2", sign: "b d g > p t k", name: "Voice drops out", says: "b, d and g lose their buzz and become p, t and k."},
      grimm3: {run: "grimm3", sign: "bʰ dʰ gʰ > b d g", name: "Breath drops out", says: "The breathy bh, dh and gh become plain b, d and g."},
    },
    words: [
      {id: "father", means: "father", start: "[p]ətḗr", end: "[f]adar", lang: "Gothic", kin: "Latin pater, Greek patḗr, Sanskrit pitár", note: "Only the first sound is judged here. Look at the middle one: by this chain the t should have become þ, as in brother, and Gothic has d. That word is the whole of the next room."},
      {id: "three", means: "three", start: "[t]réyes", end: "[þ]reis", lang: "Gothic", kin: "Latin trēs, Greek treîs, Sanskrit tráyas"},
      {id: "two", means: "two", start: "[d]wóh₁", end: "[t]wai", lang: "Gothic", kin: "Latin duo, Greek dúo, Sanskrit dvā́"},
      {id: "ten", means: "ten", start: "[d]é[ḱ]m̥", end: "[t]aí[h]un", lang: "Gothic", kin: "Latin decem, Greek déka, Sanskrit dáśa"},
      {id: "foot", means: "foot", start: "[p]ó[d]s", end: "[f]ō[t]us", lang: "Gothic", kin: "Latin pēs, pedis, Greek poús, podós"},
      {id: "heart", means: "heart", start: "[ḱ]ér[d]", end: "[h]aír[t]ō", lang: "Gothic", kin: "Latin cor, cordis, Greek kardíā"},
      {id: "eight", means: "eight", start: "o[ḱ][t]ṓw", end: "a[h][t]áu", lang: "Gothic", kin: "Latin octō, Greek oktṓ", note: "The k shifts, and by standing there it shields the t behind it. That is why English has t in eight, night and right, where Latin has ct."},
      {id: "fish", means: "fish", start: "[p]is[k]", end: "[f]is[k]s", lang: "Gothic", kin: "Latin piscis, Old Irish íasc", note: "One word, two p-t-k sounds, one shift: the s protected its neighbour."},
      {id: "brother", means: "brother", start: "[bʰ]réh₂[t]ēr", end: "[b]rō[þ]ar", lang: "Gothic", kin: "Latin frāter, Greek phrā́tēr, Sanskrit bhrā́tar"},
      {id: "door", means: "door", start: "[dʰ]ur", end: "[d]aúr", lang: "Gothic", kin: "Latin forēs, Greek thúrā"},
      {id: "goose", means: "goose", start: "[ǵʰ]ans", end: "[g]ōs", lang: "Old English", kin: "Latin ānser, Greek khḗn, Sanskrit haṃsá"},
      {id: "knee", means: "knee", start: "[ǵ]néwom", end: "[k]niu", lang: "Gothic", kin: "Latin genū, Greek gónu", note: "The k was said aloud until about the 1600s."},
      {id: "deep", means: "deep", start: "[dʰ]éw[b]", end: "[d]iu[p]s", lang: "Gothic", kin: "Lithuanian dubùs", note: "Sound b was so rare in Proto-Indo-European that some doubt it existed. This is one of the few words that may show it, and even this one is disputed."},
      {id: "hemp", means: "hemp", start: "[k]ána[b]", end: "[h]æne[p]", lang: "Old English", kin: "Greek kánnabis", note: "Not an inherited word at all. It was borrowed, perhaps by way of the steppe, where Herodotus has the Scythians howling with pleasure in its smoke. Since it went through the shift, it must have arrived before the shift."},
    ],
    print: {title: "Your English", parts: ["", ["brother", 0], "ro", ["brother", 1], "er, ", ["two", 0], "wo ", ["deep", 0], "ee", ["deep", 1], "-", ["heart", 0], "ear", ["heart", 1], "ed ", ["goose", 0], "eese are at the ", ["door", 0], "oor."], cap: true, spell: "en"},
    solved: "Each plate empties the place the next one fills. Once p, t and k have hissed away, the old b, d and g can take their seats without colliding, and then bh, dh and gh can take theirs. Run the second plate before the first and two sounds merge for good: that is thwo, sharing its first sound with three.",
    more: [
      {title: "The other Grimm book", text: "Jacob Grimm, of the fairy tales, set the pattern out in the 1822 edition of his German grammar. The Dane Rasmus Rask had described most of it in 1818. What was new was the system: three rows turning together, and then a second turn in German. Grimm still allowed for stragglers. The idea that every exception needs a cause came fifty years later."},
      {title: "What the asterisk admits", text: "Nobody wrote Proto-Indo-European. Every form in the first column is worked out from its daughters and would carry an asterisk in print: *tréyes. The last column comes from written languages, though a dictionary form such as Gothic þreis is filled in from its other cases. Gothic is our oldest long Germanic text, a Bible translation of the 300s."},
      {title: "Another reading", text: "The plates follow the textbook sounds. Some linguists think the parent's b, d and g were really tense or popped sounds, which would make the chain shorter. The rows still match. What the sounds were like in the mouth is the uncertain part."},
    ],
    keys: [["OE", "Old English"], ["þ", "th in thin"], ["bʰ dʰ gʰ", "b, d, g with a breathy puff"], ["ḱ ǵ", "k and g made further forward"], ["h₁ h₂", "throat sounds, lost nearly everywhere"], ["r̥ n̥ m̥", "r, n or m carrying a syllable"], ["´", "the stressed vowel"]],
  });

  list.push({
    id: "verner",
    name: "Verner's exception",
    ask: "Brother kept its th. Why did father get a d?",
    when: "Germanic, right after Grimm's chain",
    brief: "Grimm's three plates are bolted together here as one. For fifty years a list of words refused to obey it. Find where Verner's plate goes, and why it stops working if the stress moves too soon.",
    from: "Before the shift", to: "Written down",
    start: ["stress", "zr", "grimm", "verner"],
    laws: {
      grimm: {run: "grimm", sign: "p t k > f þ h", name: "Grimm's chain", says: "All three of Grimm's steps, in the order you found: p t k hiss, b d g lose voice, bh dh gh lose breath."},
      verner: {run: "verner", sign: "f þ h s > b d g z", name: "Verner's voicing", says: "A hiss inside a word starts to buzz, unless the stress falls right before it."},
      stress: {run: "stress", sign: "patḗr > pátēr", name: "Stress jumps forward", says: "Every word is now stressed on its first syllable."},
      zr: {run: "zr", sign: "z > r", name: "Buzz turns to r", says: "z becomes r. English and German did this; Gothic, further east, did not."},
    },
    words: [
      {id: "brother", means: "brother", start: "[bʰ]réh₂[t]ēr", end: "[b]rō[þ]or", lang: "Old English", kin: "Sanskrit bhrā́tar, stressed at the front"},
      {id: "father", means: "father", start: "[p]ə[t]ḗr", end: "[f]æ[d]er", lang: "Old English", kin: "Sanskrit pitár, stressed at the end", note: "Old English really did say fæder. The th in modern father is a separate, later change, from around 1400."},
      {id: "hundred", means: "hundred", start: "[ḱ]m̥[t]óm", end: "[h]un[d]", lang: "Old English", kin: "Greek hekatón, Sanskrit śatám"},
      {id: "became1", means: "he became", start: "wór[t]e", end: "wear[þ]", lang: "Old English", kin: "Sanskrit vavárta"},
      {id: "became2", means: "they became", start: "wr̥[t]ń̥t", end: "wur[d]on", lang: "Old English", kin: "Sanskrit vāvr̥túr, stress moved to the ending", note: "One verb, two consonants: the ending took the stress in the plural. Old English schoolchildren simply had to know it."},
      {id: "was", means: "was", start: "wó[s]e", end: "wæ[s]", lang: "Old English", kin: "Sanskrit vásati, he dwells"},
      {id: "were", means: "were", start: "wē[s]ń̥t", end: "wǣ[r]on", lang: "Old English", kin: "", note: "You still say this one. Was and were differ because of a stress that has not been there for two thousand years."},
      {id: "lose", means: "to lose", start: "léw[s]e", end: "-lēo[s]an", lang: "Old English", kin: "Greek lū́ō, I loosen"},
      {id: "lorn", means: "lost, forlorn", short: "forlorn", start: "lu[s]onós", end: "-lo[r]en", lang: "Old English", kin: "", note: "Forlorn is the old participle of forlēosan, to lose, left behind with its r. Modern lose comes from a related verb."},
      {id: "fil", means: "father-in-law", start: "swé[ḱ]uros", end: "swe[h]ur", lang: "Old High German", kin: "Latin socer, Greek hekurós, Sanskrit śváśura"},
      {id: "mil", means: "mother-in-law", start: "swe[ḱ]rúh₂", end: "swi[g]ar", lang: "Old High German", kin: "Latin socrus, Sanskrit śvaśrū́", note: "The couple were told apart by stress. The stress left, and the consonants went on telling them apart."},
      {id: "snoru", means: "daughter-in-law", start: "snu[s]ós", end: "sno[r]u", lang: "Old English", kin: "Latin nurus, Greek nuós, Sanskrit snuṣā́"},
    ],
    print: {title: "Your English", parts: ["we we", ["were", 0], "e a hun", ["hundred", 1], "red times forlo", ["lorn", 0], "n."], cap: true, spell: "en"},
    solved: "The two sounds began as one: a hiss that buzzed in some places and not others, always for the same reason. Those are allophones, two versions of one sound, and nobody has to learn which goes where. Then the stress moved and took the reason with it. From that day the difference had to be memorised word by word. With s and z, an allophone had become a phoneme, and you watched it happen. The other voiced hisses fell in with the b, d and g that Grimm's last plate had made.",
    more: [
      {title: "A nap in Aarhus", text: "Karl Verner said it came to him in the 1870s, when he took a dull grammar to bed to help him sleep. It fell open at the Sanskrit for father and brother, pitár and bhrā́tar, with their accents printed. Sanskrit had kept the stress that Germanic lost."},
      {title: "What it did to linguistics", text: "Grimm had been content to say the shift worked in most cases. Verner showed that the leftovers had a law of their own. A group of young scholars in Leipzig drew the conclusion that sound laws have no exceptions: a misfit means another law, a borrowing, or a word reshaped to match its relatives. Every reconstruction still leans on that bet."},
      {title: "How do we know the stress moved?", text: "Nobody wrote stress down. But old Germanic poetry, such as Beowulf and the Edda, holds its lines together by matching the first sounds of stressed syllables, and those are nearly always the first sounds of the words, unstressed prefixes aside. The machine checks for it: a word stressed anywhere else is marked wrong."},
      {title: "Verner first?", text: "The plates are worded in the usual way, with the hiss before the buzz. Some linguists put Verner's step before Grimm's and word both differently, which works as well. Few dispute the other half: the stress moved after Verner."},
    ],
    keys: [["þ", "th in thin"], ["OE", "Old English"], ["OHG", "Old High German"], ["æ", "a in cat"], ["ə", "a in about"], ["r̥ n̥ m̥", "r, n or m carrying a syllable"], ["´", "the stressed vowel"]],
  });

  list.push({
    id: "latin",
    name: "The missing s",
    ask: "Why is it rustic but rural, just but jury?",
    when: "Rome, before about 350 BC",
    brief: "The oldest Latin is full of an s that classical Latin does not have. It vanished from one position only, and took the names of Rome's great families with it. Set the plates so that everything that kept its s has an alibi.",
    from: "Old Latin", to: "Classical Latin",
    start: ["ss", "loan", "zr", "sz"],
    laws: {
      sz: {run: "sz", sign: "s > z between vowels", name: "s starts to buzz", says: "Between two vowels, s is voiced to z. No certain Latin spelling shows this step: it is inferred."},
      zr: {run: "zr", sign: "z > r", name: "Buzz turns to r", says: "z becomes r. This one the stonecutters had to notice."},
      ss: {run: "ss", sign: "ss > s", name: "Double s shortens", says: "After a long vowel or a pair of vowels, ss is said as a single s."},
      loan: {run: "arrive", sign: "rosa, basis", name: "Foreign words arrive", says: "Latin takes words from its neighbours. They meet only the plates still to come."},
    },
    words: [
      {id: "valerius", means: "Valerius, a family", short: "Valerius", start: "Vale[s]ios", end: "Vale[r]ius", lang: "Latin", kin: "", note: "A temple stone from Satricum, cut around 500 BC, names the companions of Popliosio Valesiosio: Publius Valerius, perhaps the man tradition made a founder of the Republic."},
      {id: "numerius", means: "for Numerius", short: "Numerius", start: "Numa[s]iōi", end: "Nume[r]iō", lang: "Latin", kin: "", note: "Scratched on a gold brooch from Praeneste, in some of the oldest Latin we have: Manios med fhefhaked Numasioi, Manius made me for Numerius."},
      {id: "lares", means: "Lares, gods of the house", short: "Lares", start: "La[s]es", end: "La[r]es", lang: "Latin", kin: "", note: "The Arval priests still sang enos Lases iuvate, help us, Lases, in AD 218. By then its Latin was centuries out of date, and the man who carved it probably did not follow it all."},
      {id: "genera", means: "kinds", start: "gene[s]a", end: "gene[r]a", lang: "Latin", kin: "genus: general, generic", note: "The singular genus ends in s, so it was safe. English borrowed both halves: genus and general."},
      {id: "flower", means: "of a flower", start: "flō[s]es", end: "flō[r]is", lang: "Latin", kin: "flōs: floral"},
      {id: "law", means: "of the law", start: "yowe[s]es", end: "iū[r]is", lang: "Latin", kin: "iūs: jury, perjure, beside just"},
      {id: "country", means: "of the country", start: "rowe[s]es", end: "rū[r]is", lang: "Latin", kin: "rūs: rural, beside rustic"},
      {id: "is", means: "is", start: "e[s]ti", end: "e[s]t", lang: "Latin", kin: "Greek estí, Sanskrit ásti"},
      {id: "willbe", means: "will be", start: "e[s]eti", end: "e[r]it", lang: "Latin", kin: "", note: "The same verb as est. There a t follows the s, here a vowel does."},
      {id: "causa", means: "cause", start: "cau[ss]a", end: "cau[s]a", lang: "Latin", kin: "", note: "An s between vowels, in plain breach of the rule. But Quintilian reports that Cicero and Virgil still wrote caussa, with two. It was double when the plate came down."},
      {id: "missus", means: "sent", start: "mi[ss]us", end: "mi[ss]us", lang: "Latin", kin: "mission"},
      {id: "rosa", means: "rose", start: "ro[s]a", end: "ro[s]a", lang: "Latin", joins: "loan", kin: "", note: "The rose probably escaped the plate because it was not in Rome yet. The word is a loan, probably linked to Greek rhódon, by a route nobody has settled."},
      {id: "basis", means: "pedestal", start: "ba[s]is", end: "ba[s]is", lang: "Latin", joins: "loan", kin: "Greek básis"},
    ],
    print: {title: "Your English", parts: ["the ju", ["law", 0], "y found it a ru", ["country", 0], "al, flo", ["flower", 0], "al and gene", ["genera", 0], "al cau", ["causa", 0], "e."], cap: true, spell: "en"},
    solved: "Every exception turned out to be a date. Causa had a double s at the time, and rosa was probably not there yet. That is how words without dates can be put in order: anything that dodged a law was either in a protected spot or not in the room.",
    more: [
      {title: "Cicero dates it", text: "Cicero teases a friend, Papirius Paetus, that his forebears were called Papisius, and that Lucius Papirius Crassus, dictator in 340 BC (339 by Cicero's count), was the first to give it up. That dates the spelling. The sound had probably changed a little earlier, since stonecutters and proud families are slow to follow."},
      {title: "The same change, twice", text: "Germanic did this too, s to z to r, on its own: that is was and were in the last room. Two languages finding the same road does not make them closer relatives. The road is simply downhill."},
      {title: "One that got away", text: "Miser, wretched, has an s between vowels and no good alibi. The usual guess is that the r in the next syllable held the change back, since the result would have been *mirer. But soror, sister, once had an s before an r too, and it changed. So miser is left out of the machine."},
    ],
    keys: [["ā ē ō", "a long vowel"], ["y", "y in yes; Latin writes it i"], ["z", "z in zoo"]],
  });

  list.push({
    id: "greek",
    name: "One hair, two hairs",
    ask: "Why does Greek say thríks for a hair and tríkhes for hairs?",
    when: "Greek, probably after the Mycenaean tablets, about 1200 to 700 BC",
    brief: "The breath jumps from one end of the word to the other. Nothing here needs another language to compare with: Greek contradicts itself, and the contradiction points to an older form. Three of the four plates may stand in any order. The fourth must come last.",
    from: "Early Greek", to: "Greek",
    start: ["grassmann", "clip", "unvoice", "sh"],
    laws: {
      unvoice: {run: "unvoice", sign: "bʰ dʰ gʰ > pʰ tʰ kʰ", name: "Breath without buzz", says: "Breathy bh, dh, gh lose their voice but keep the puff: ph, th, kh."},
      sh: {run: "sh", sign: "s- > h-", name: "s fades to h", says: "At the start of a word before a vowel, s becomes h, a bare breath."},
      clip: {run: "clip", sign: "kʰs > ks", name: "s cuts the breath", says: "Right before s there is no room for a puff of air, so it is lost."},
      grassmann: {run: "grassmann", sign: "tʰ…kʰ > t…kʰ", name: "One breath is enough", says: "If two syllables close together both have a breath, the first usually gives its up."},
    },
    words: [
      {id: "hair", means: "a hair", start: "[dʰ]rí[gʰ]s", end: "[tʰ]rí[k]s", script: "θρίξ", lang: "Greek", kin: "", note: "Greek itself proves the two breaths, not the buzz. The origin of this word is unknown, and dʰ and gʰ are the conventional guess."},
      {id: "hairs", means: "hairs", start: "[dʰ]rí[gʰ]es", end: "[t]rí[kʰ]es", script: "τρίχες", lang: "Greek", kin: "trichology"},
      {id: "feed", means: "I feed", start: "[dʰ]ré[bʰ]ō", end: "[t]ré[pʰ]ō", script: "τρέφω", lang: "Greek", kin: "atrophy, hypertrophy"},
      {id: "willfeed", means: "I will feed", start: "[dʰ]ré[bʰ]sō", end: "[tʰ]ré[p]sō", script: "θρέψω", lang: "Greek", kin: ""},
      {id: "hold", means: "I hold", start: "[s]é[gʰ]ō", end: "[∅]é[kʰ]ō", script: "ἔχω", lang: "Greek", kin: "epoch; Sanskrit sáhate, he overcomes", note: "The h is a breath too, so it obeys the same law. It leaves nothing behind: the smooth breathing on the epsilon only says that there is no h."},
      {id: "willhold", means: "I will hold", start: "[s]é[gʰ]sō", end: "[h]é[k]sō", script: "ἕξω", lang: "Greek", kin: "hectic", note: "The s of the future cut off the second breath, so the first one survived."},
      {id: "put", means: "I put", start: "[dʰ]í[dʰ]ēmi", end: "[t]í[tʰ]ēmi", script: "τίθημι", lang: "Greek", kin: "thesis; Sanskrit dádhāmi", note: "Verbs like this repeat their first sound. Greek should have said thithēmi."},
      {id: "fled", means: "I have fled", start: "[bʰ]é[bʰ]euga", end: "[p]é[pʰ]euga", script: "πέφευγα", lang: "Greek", kin: "Latin fugiō: fugitive"},
      {id: "persuade", means: "I persuade", start: "[bʰ]éy[dʰ]ō", end: "[p]eí[tʰ]ō", script: "πείθω", lang: "Greek", kin: "Latin fīdō, I trust; English bide"},
      {id: "carry", means: "I carry", start: "[bʰ]érō", end: "[pʰ]érō", script: "φέρω", lang: "Greek", kin: "Latin ferō, English bear", note: "Only one breath in the word, so nothing has to give."},
      {id: "smoke", means: "spirit, once smoke", short: "spirit", start: "[dʰ]ūmós", end: "[tʰ]ūmós", script: "θυμός", lang: "Greek", kin: "Latin fūmus, smoke; Sanskrit dhūmá"},
      {id: "seven", means: "seven", start: "[s]eptḿ̥", end: "[h]eptá", script: "ἑπτά", lang: "Greek", kin: "Latin septem, Sanskrit saptá"},
    ],
    solved: "This is internal reconstruction. No sister language was needed: thríks and tríkhes cannot both be original, and only a form with two breaths explains them both. The words also show the limit of the method. They prove which plate came last, and say nothing at all about the order of the other three.",
    more: [
      {title: "The mathematician", text: "Hermann Grassmann was a schoolteacher in Stettin who invented much of linear algebra in 1844 and was ignored for it. He turned to Sanskrit, published this law in 1863, and made a dictionary of the Rigveda that is still in use. The honorary doctorate he finally got, from Tübingen, was for the Sanskrit."},
      {title: "Sanskrit does it too", text: "Sanskrit has dádhāmi, I put, not dhádhāmi. So was the law inherited by both? Probably not. In Greek the breathy sounds must have lost their voice first, or the result would be dríkhes. Sanskrit never lost the voice. Two languages, one tongue-twister, solved alike."},
      {title: "What a breath was", text: "Greek φ, θ and χ were p, t and k with a puff of air, as in English pot, top and cot said firmly. English makes the puff without noticing it, and drops it after s, as in spot. In Greek it could change the word. The f and th in modern Greek came later."},
    ],
    keys: [["pʰ tʰ kʰ", "p, t, k with a puff, as in pot"], ["∅", "nothing left"], ["ā ē ō", "a long vowel"]],
  });

  list.push({
    id: "german",
    name: "It happened again",
    ask: "Why does English say water when German says Wasser?",
    when: "The German-speaking south, roughly AD 400 to 900 (the dates are disputed)",
    brief: "A thousand years after Grimm's chain, the south of the German-speaking world pulled the same chain a second time. English, by then across the sea, was not there. Two plates here are not sounds but people: traders and monks, bringing Latin words.",
    from: "West Germanic", to: "Modern German",
    start: ["thd", "monks", "dt", "german", "traders"],
    laws: {
      traders: {run: "arrive", sign: "pondō, piper", name: "Traders arrive", says: "Roman goods cross the Rhine and bring their names: pound, pepper, street, tile."},
      german: {run: "german", sign: "p t k > pf z ch", name: "Stops start to hiss", says: "At the start of a word or when doubled, p and t become pf and z (tz). After a vowel, p, t and k become ff, ss and ch."},
      dt: {run: "dt", sign: "d > t", name: "Voice drops out", says: "d loses its buzz and becomes t."},
      thd: {run: "thd", sign: "þ > d", name: "th closes up", says: "th becomes d. This one spread north through all of German, and Dutch too."},
      monks: {run: "arrive", sign: "templum", name: "Monks arrive", says: "The Church brings a second load of Latin."},
    },
    words: [
      {id: "ten", means: "ten", start: "[t]ehun", end: "[z]ehn", lang: "German", kin: ""},
      {id: "water", means: "water", start: "wa[t]ar", end: "Wa[ss]er", lang: "German", kin: "Dutch water"},
      {id: "make", means: "to make", start: "ma[k]ōn", end: "ma[ch]en", lang: "German", kin: "Dutch maken", note: "The line between maken and machen still runs across Germany, and crosses the Rhine at Benrath, by Düsseldorf. In the Rhineland each word has a line of its own, and they spread out like a fan."},
      {id: "apple", means: "apple", start: "a[pp]lu", end: "A[pf]el", lang: "German", kin: "Dutch appel"},
      {id: "attila", means: "Attila the Hun", short: "Attila", start: "A[tt]ila", end: "E[tz]el", lang: "German", kin: "", note: "Attila died in 453. In the Nibelungenlied he is King Etzel, with a shifted t. So the t was still waiting to shift when people here learned his name."},
      {id: "day", means: "day", start: "[d]ag", end: "[T]ag", lang: "German", kin: "Dutch dag"},
      {id: "door", means: "door", start: "[d]uru", end: "[T]ür", lang: "German", kin: "Dutch deur"},
      {id: "father", means: "father", start: "fa[d]ar", end: "Va[t]er", lang: "German", kin: "Old English fæder", note: "After two shifts and one exception, German is back where the parent language started, with a t in the middle of father. Pure coincidence."},
      {id: "brother", means: "brother", start: "brō[þ]ar", end: "Bru[d]er", lang: "German", kin: "Old English brōþor", note: "Vater but Bruder. Verner's stress is long gone, and German still keeps the two apart."},
      {id: "three", means: "three", start: "[þ]rī", end: "[d]rei", lang: "German", kin: ""},
      {id: "pound", means: "pound", start: "[p]und", end: "[Pf]und", lang: "German", joins: "traders", kin: "Latin pondō"},
      {id: "pepper", means: "pepper", start: "[p]i[p]ar", end: "[Pf]e[ff]er", lang: "German", joins: "traders", kin: "Latin piper"},
      {id: "street", means: "street", start: "s[t]rā[t]a", end: "S[t]ra[ß]e", lang: "German", joins: "traders", kin: "Latin (via) strāta, a paved road"},
      {id: "tile", means: "tile", start: "[t]ēgula", end: "[Z]iegel", lang: "German", joins: "traders", kin: "Latin tēgula"},
      {id: "temple", means: "temple", start: "[t]em[p]lu", end: "[T]em[p]el", lang: "German", joins: "monks", kin: "Latin templum", note: "An untouched t and p. The word came after the plate had fallen."},
    ],
    print: {title: "Your German", parts: ["", ["three", 0], "rei Brü", ["brother", 0], "er ma", ["make", 0], "en Va", ["father", 0], "er ", ["ten", 0], "ehn A", ["apple", 0], "elkuchen."], cap: true, spell: "de"},
    solved: "It is Grimm's chain again: stops hiss, voiced stops take their place, and something new takes theirs. And the loanwords date it. Pfund and Pfeffer were already in the language when it began, Tempel came after, and the shift stands between the Roman merchant and the Christian monk.",
    more: [
      {title: "Your word list is the older one", text: "Where English and German disagree this way, English usually has the older consonant: water, make, ten, apple, day. With th it is English alone, or nearly, with Icelandic beside it. Hold the machine's rules in your head and a page of German opens up: Zunge, tongue. Pfeife, pipe. Tochter, daughter. Dieb, thief."},
      {title: "How far did it reach?", text: "The further south, the more of it. In the far south even the k at the start of a word went, so most Swiss German says Chind for Kind, child. Standard German took most of the shift but not that step."},
      {title: "A small simplification", text: "The machine leaves out a few details: t held its ground before r, as in treu, true; and after n the new t later went back to d, as in Pfund, once pfunt. The words here were chosen to show the rule, and each one is real."},
    ],
    keys: [["þ", "th in thin"], ["z tz", "ts in cats"], ["ch", "ch in loch, or a hissed h"], ["ß", "ss"]],
  });

  for (const w of list.find((r) => r.id === "verner").words) w.front = true;

  // ---- Four daughters ---------------------------------------------------------------------------------------------------------------
  // `d`: the sound at issue in each daughter; `w`: the word with it in brackets; `at`: where it stands (only sounds in the same place compete).
  const daughters = {
    langs: [["it", "Italian"], ["es", "Spanish"], ["fr", "French"], ["ro", "Romanian"]],
    tray: ["p", "b", "v", "f", "h", "t", "d", "tt", "kt", "pt", "k", "ch"],
    rows: [
      {id: "night", at: "inside", means: "night", w: {it: "no[tt]e", es: "no[ch]e", fr: "nui[t]", ro: "noa[pt]e"}, d: {it: "tt", es: "ch", fr: "t", ro: "pt"}, is: "kt", latin: "no[ct]em"},
      {id: "goat", at: "inside", means: "goat", w: {it: "ca[p]ra", es: "ca[b]ra", fr: "chè[v]re", ro: "ca[p]ră"}, d: {it: "p", es: "b", fr: "v", ro: "p"}, is: "p", latin: "ca[p]ram"},
      {id: "flour", at: "at the start", means: "flour", w: {it: "[f]arina", es: "[h]arina", fr: "[f]arine", ro: "[f]ăină"}, d: {it: "f", es: "h", fr: "f", ro: "f"}, is: "f", latin: "[f]arīnam"},
      {id: "seven", at: "inside", means: "seven", w: {it: "se[tt]e", es: "sie[t]e", fr: "sep[t]", ro: "șa[pt]e"}, d: {it: "tt", es: "t", fr: "t", ro: "pt"}, is: "pt", latin: "se[pt]em", note: "French writes a p here and does not say it. Scribes put it back to look like Latin, so it counts as t."},
      {id: "milk", at: "inside", means: "milk", w: {it: "la[tt]e", es: "le[ch]e", fr: "lai[t]", ro: "la[pt]e"}, d: {it: "tt", es: "ch", fr: "t", ro: "pt"}, is: "kt", latin: "la[ct]em", note: "Classical Latin said lac. Lactem is the later form the daughters inherit."},
      {id: "wheel", at: "inside", means: "wheel", w: {it: "ruo[t]a", es: "rue[d]a", fr: "rou[∅]e", ro: "roa[t]ă"}, d: {it: "t", es: "d", fr: "∅", ro: "t"}, is: "t", latin: "ro[t]am"},
      {id: "field", at: "at the start", means: "field", w: {it: "[c]ampo", es: "[c]ampo", fr: "[ch]amp", ro: "[c]âmp"}, d: {it: "k", es: "k", fr: "ch", ro: "k"}, is: "k", latin: "[c]ampum"},
      {id: "smoke", at: "at the start", means: "smoke", w: {it: "[f]umo", es: "[h]umo", fr: "[f]umée", ro: "[f]um"}, d: {it: "f", es: "h", fr: "f", ro: "f"}, is: "f", latin: "[f]ūmum", note: "French fumée is built on the verb fumer. The direct heir of fūmum was Old French fum."},
      {id: "put", at: "inside", means: "to put", w: {it: "me[tt]ere", es: "me[t]er", fr: "met[t]re", ro: "trimi[t]e"}, d: {it: "tt", es: "t", fr: "t", ro: "t"}, is: "tt", latin: "mi[tt]ere", note: "Romanian trimite means to send. It comes from trāmittere, to send across, built on mittere, which itself meant to send."},
      {id: "eight", at: "inside", means: "eight", w: {it: "o[tt]o", es: "o[ch]o", fr: "hui[t]", ro: "o[pt]"}, d: {it: "tt", es: "ch", fr: "t", ro: "pt"}, is: "kt", latin: "o[ct]ō"},
      {id: "soap", at: "inside", means: "soap", w: {it: "sa[p]one", es: "ja[b]ón", fr: "sa[v]on", ro: "să[p]un"}, d: {it: "p", es: "b", fr: "v", ro: "p"}, is: "p", latin: "sā[p]ōnem"},
      {id: "life", at: "inside", means: "life", w: {it: "vi[t]a", es: "vi[d]a", fr: "vi[∅]e", ro: "vi[t]ă"}, d: {it: "t", es: "d", fr: "∅", ro: "t"}, is: "t", latin: "vī[t]am", note: "Romanian vită means a head of cattle: livestock, from life. Its word for life, viață, comes from a longer form."},
      {id: "sing", at: "at the start", means: "to sing", w: {it: "[c]antare", es: "[c]antar", fr: "[ch]anter", ro: "[c]ânta"}, d: {it: "k", es: "k", fr: "ch", ro: "k"}, is: "k", latin: "[c]antāre"},
    ],
  };

  // ---- Your words -------------------------------------------------------------------------------------------------------------------
  const bench = {
    laws: {
      a: {run: "grimm1", sign: "p t k > f th h", name: "Grimm one"},
      b: {run: "grimm2", sign: "b d g > p t k", name: "Grimm two"},
      c: {run: "grimm3", sign: "bh dh gh > b d g", name: "Grimm three"},
      d: {run: "german", sign: "p t k > pf z ch", name: "German hiss"},
      e: {run: "dt", sign: "d > t", name: "German d"},
      f: {run: "thd", sign: "th > d", name: "German th"},
      g: {run: "sz", sign: "s > z between vowels", name: "Roman buzz"},
      h: {run: "zr", sign: "z > r", name: "Roman r"},
    },
    sets: [
      {id: "grimm", name: "Pull Grimm's chain again", runs: ["a", "b", "c"]},
      {id: "german", name: "Take it to Bavaria", runs: ["d", "e", "f"]},
      {id: "roman", name: "Lose the s, like Rome", runs: ["g", "h"]},
      {id: "all", name: "The whole lot at once", runs: ["a", "b", "c", "d", "e", "f", "g", "h"]},
    ],
    texts: [
      "To be or not to be, that is the question",
      "Peter Piper picked a peck of pickled peppers",
      "Two roads diverged in a yellow wood",
      "The unexamined life is not worth living",
    ],
  };
  return {list, daughters, bench, byId: (id) => list.find((r) => r.id === id) || null};
});
