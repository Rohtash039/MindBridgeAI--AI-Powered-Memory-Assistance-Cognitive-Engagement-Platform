import type { GameType, SupportedLanguage } from "../types";

export interface LocalizedGameMeta {
  title: string;
  description: string;
  instructions: string;
}

export interface LocalizedWordPrompt {
  word: string;
  options: string[];
  answer: string;
}

const GAME_CATALOG_L10N: Record<SupportedLanguage, Record<GameType, LocalizedGameMeta>> = {
  en: {
    memory_match: {
      title: "Memory Match",
      description: "Calm visual card matching featuring gentle daily symbols.",
      instructions: "Tap two cards at a time to find matching pairs. There is no rush.",
    },
    picture_recall: {
      title: "Picture Recall",
      description: "Gentle short-term visual familiarity exercise with everyday pictures.",
      instructions: "Look calmly at the pictures, then pick the ones you remember seeing.",
    },
    number_sequence: {
      title: "Number Sequence",
      description: "Short calm number series to recall in order.",
      instructions: "Read the numbers calmly, then enter them in the same order.",
    },
    word_association: {
      title: "Word Association",
      description: "Connect warm everyday and cultural words at your own pace.",
      instructions: "Choose a related word or type your own comfortable connection.",
    },
  },
  hi: {
    memory_match: {
      title: "मेमोरी मैच (स्मृति मिलान)",
      description: "शांत दैनिक प्रतीकों के साथ कार्ड मिलान का आसान खेल।",
      instructions: "एक बार में दो कार्ड टैप करें और समान जोड़ी खोजें। कोई जल्दी नहीं है।",
    },
    picture_recall: {
      title: "चित्र पहचान (पिक्चर रिकॉल)",
      description: "रोज़मर्रा के चित्रों को ध्यान से देखकर पहचानने का सरल अभ्यास।",
      instructions: "चित्रों को शांति से देखें, फिर जो चित्र आपने देखे थे उन्हें चुनें।",
    },
    number_sequence: {
      title: "संख्या क्रम (नंबर सीक्वेंस)",
      description: "छोटी संख्याओं की श्रृंखला को उसी क्रम में याद रखने का खेल।",
      instructions: "संख्याओं को ध्यान से पढ़ें और उसी क्रम में लिखें।",
    },
    word_association: {
      title: "शब्द संबंध (वर्ड एसोसिएशन)",
      description: "दैनिक और सांस्कृतिक शब्दों को अपनी गति से जोड़ें।",
      instructions: "संबंधित शब्द चुनें या अपनी पसंद का शब्द लिखें।",
    },
  },
  as: {
    memory_match: {
      title: "স্মৃতি মিলন (Memory Match)",
      description: "দৈনন্দিন চিহ্নৰ সৈতে কাৰ্ড মিলোৱা শান্ত খেল।",
      instructions: "এবাৰত দুখন কাৰ্ড টিপি একেই যোৰা বিচাৰক। খৰধৰ নাই।",
    },
    picture_recall: {
      title: "ছবি চিনাক্তকৰণ (Picture Recall)",
      description: "দৈনন্দিন ছবি মনত ৰাখি বাছনি কৰাৰ সহজ অভ্যাস।",
      instructions: "ছবিবোৰ শান্তমনে চাওক, তাৰ পিছত দেখা ছবিবোৰ বাছনি কৰক।",
    },
    number_sequence: {
      title: "সংখ্যা ক্ৰম (Number Sequence)",
      description: "সৰু সংখ্যাৰ শাৰী একে ক্ৰমত মনত ৰখা খেল।",
      instructions: "সংখ্যাবোৰ মনত ৰাখক আৰু একে ক্ৰমত লিখক।",
    },
    word_association: {
      title: "শব্দ সংযোগ (Word Association)",
      description: "সাংস্কৃতিক আৰু দৈনন্দিন শব্দ সহজভাৱে সংযোগ কৰক।",
      instructions: "সংলগ্ন শব্দ বাছনি কৰক বা নিজৰ শব্দ লিখক।",
    },
  },
  bn: {
    memory_match: {
      title: "স্মৃতি মিল (Memory Match)",
      description: "পরিচিত প্রতীক দিয়ে কার্ড মেলানোর শান্ত খেলা।",
      instructions: "একবারে দুটি কার্ড ট্যাপ করে মিলিয়ে নিন। তাড়াহুড়ো নেই।",
    },
    picture_recall: {
      title: "ছবি স্মরণ (Picture Recall)",
      description: "পরিচিত ছবি দেখে মনে রাখার সহজ অনুশীলন।",
      instructions: "শান্তভাবে ছবিগুলো দেখুন এবং পরে দেখা ছবিগুলো বেছে নিন।",
    },
    number_sequence: {
      title: "সংখ্যা ক্রম (Number Sequence)",
      description: "ছোট সংখ্যার ধারা সঠিক ক্রমে মনে রাখার খেলা।",
      instructions: "সংখ্যাগুলো দেখে মনে রাখুন এবং একই ক্রমে লিখুন।",
    },
    word_association: {
      title: "শব্দ সংযোগ (Word Association)",
      description: "দৈনন্দিন ও সাংস্কৃতিক শব্দ নিজের গতিতে যুক্ত করুন।",
      instructions: "সম্পর্কিত শব্দ বেছে নিন অথবা নিজের শব্দ লিখুন।",
    },
  },
  mni: {
    memory_match: {
      title: "মেমোরি মেচ (Memory Match)",
      description: "নোংমগী শক্লোনশিংগা কার্ড চানা শান্নবা।",
      instructions: "কার্ড অনি হাপ্পগা মান্নবা খল্লু। অথু-অকাই লৈতে।",
    },
    picture_recall: {
      title: "শক্লোন নিংশিংবা (Picture Recall)",
      description: "নোংমগী শক্লোন উরগা নিংশিংবগী শান্নবা।",
      instructions: "শক্লোনশিং য়েংলগা মতুংদা অদোম্না উখিবা অদু খল্লু।",
    },
    number_sequence: {
      title: "মশিং মথং-মনাও (Number Sequence)",
      description: "মশিং মথং-মনাও ওইনা নিংশিংবা।",
      instructions: "মশিংশিং য়েংলগা চপ মান্নবা মথং-মনাওদা ইয়ু।",
    },
    word_association: {
      title: "ৱাহৈ শম্নবা (Word Association)",
      description: "নুংঙাইনা ৱাহৈশিং মরী শম্নবা শান্নবা।",
      instructions: "মরী লৈনবা ৱাহৈ খল্লু নত্ত্রগা নহাক্কী ৱাহৈ ইয়ু।",
    },
  },
  brx: {
    memory_match: {
      title: "मेमरि मेच (Memory Match)",
      description: "सिनफोरजों कार्ड गोरोबहोनाय गोजोन गेम।",
      instructions: "खेबसेयाव मोननै कार्ड थुनानै रोखा जरा नागिर।",
    },
    picture_recall: {
      title: "सावगारि गोसोखांनाय (Picture Recall)",
      description: "सानफ्रोमबोनि सावगारि नायनानै गोसोखांनाय गेम।",
      instructions: "सावगारिफोरखौ लासैयै नाय आरो उनाव नुनाय सावगारिखौ सायख'।",
    },
    number_sequence: {
      title: "अनजिमा फारि (Number Sequence)",
      description: "अनजिमाफोरखौ बे फारियावनो गोसोखांनाय।",
      instructions: "अनजिमाफोरखौ फरायनानै बे फारियावनो लिर।",
    },
    word_association: {
      title: "सोदोब गोरोबहोनाय (Word Association)",
      description: "सोदोबफोरखौ गोरोबहोनानै गेलेनाय।",
      instructions: "सोमोन्दो गोनां सोदोब सायख' एबा गावनि सोदोब लिर।",
    },
  },
  kha: {
    memory_match: {
      title: "Ia-biang Jingkynmaw (Memory Match)",
      description: "Jinglehkai pyniasnoh ia ki dur ba suk ha ka jingim man la ka sngi.",
      instructions: "Khynrad ar tylli ki card ha kawei ka por ban shem ia ki ba ia-biang.",
    },
    picture_recall: {
      title: "Kynmaw Dur (Picture Recall)",
      description: "Jinglehkai ban peit bad kynmaw ia ki dur ba paw.",
      instructions: "Peit bha ia ki dur, nangta jied ia kiba phi kynmaw.",
    },
    number_sequence: {
      title: "Ryntih Jingkhein (Number Sequence)",
      description: "Jinglehkai kynmaw ia ki nombor ha ka ryntih jong ki.",
      instructions: "Pule ia ki nombor, nangta thep biang ha kajuh ka ryntih.",
    },
    word_association: {
      title: "Iasnoh Ktien (Word Association)",
      description: "Pyniasoh ia ki ktien ba iadei ha la ka por.",
      instructions: "Jied ia ka ktien ba iadei lane thoh da ka jong phi hi.",
    },
  },
  grt: {
    memory_match: {
      title: "Gisik Meliatani (Memory Match)",
      description: "Salgipinni chinsongrangko meliate kal·ani.",
      instructions: "Sakgnigipa card-rangko rim·e apsan jorako am·bo.",
    },
    picture_recall: {
      title: "Noksa Gisik Ra·ani (Picture Recall)",
      description: "Noksarangko nie gisik ra·atani kal·ani.",
      instructions: "Noksarangko ka·sine nibo, unon nangni nikgiminrangko sebo.",
    },
    number_sequence: {
      title: "Chanani Srik (Number Sequence)",
      description: "Chanani nomborrangko srik gita gisik ra·ani.",
      instructions: "Nomborrangko poraibo, unon apsan sriko sebo.",
    },
    word_association: {
      title: "Katta Meliatani (Word Association)",
      description: "Kattarangko an·tangni somoio chapataniko dakbo.",
      instructions: "Meligipa kattako sebo ba an·tangni kattako sebo.",
    },
  },
  lus: {
    memory_match: {
      title: "Hriatrengna Inmil (Memory Match)",
      description: "Card inmil zawnna infiamna dam diai.",
      instructions: "A rualin card pahnih zelah hmet la, a inmil zawng chhuak rawh.",
    },
    picture_recall: {
      title: "Milem Hriat Chhuah (Picture Recall)",
      description: "Milem hmuh tawh hriat chhuah lehna infiamna.",
      instructions: "Milemte hi ngun takin en la, i hmuh tawhte kha thlang leh rawh.",
    },
    number_sequence: {
      title: "Number Indawt (Number Sequence)",
      description: "Number indawt dan hriat chhuah lehna.",
      instructions: "Number-te hi chhiar la, a indawt dan chiahin chhu lut leh rawh.",
    },
    word_association: {
      title: "Thumal Inzawm (Word Association)",
      description: "Thumal inzawm thei thlanna infiamna.",
      instructions: "A mil ber thumal thlang rawh emaw i thumal duh chhu lut rawh.",
    },
  },
};

export function getLocalizedGameMeta(
  gameType: GameType,
  language: SupportedLanguage,
  fallback?: LocalizedGameMeta
): LocalizedGameMeta {
  return (
    GAME_CATALOG_L10N[language]?.[gameType] ||
    GAME_CATALOG_L10N.en[gameType] ||
    fallback || { title: gameType, description: "", instructions: "" }
  );
}

const SYMBOL_LABELS: Record<string, Record<SupportedLanguage, string>> = {
  tea: {
    en: "Assam Tea",
    hi: "असम चाय",
    as: "অসম চাহ",
    bn: "আসাম চা",
    mni: "অসাম চা",
    brx: "आसाम साहा",
    kha: "Sha Assam",
    grt: "Assam Cha",
    lus: "Assam Thingpui",
  },
  orchid: {
    en: "Orchid",
    hi: "ऑर्किड फूल",
    as: "কপৌ ফুল",
    bn: "অর্কিড ফুল",
    mni: "লৈ",
    brx: "कपौ बिबार",
    kha: "Tiew-dieng",
    grt: "Bibal",
    lus: "Nauban",
  },
  sun: {
    en: "Morning Sun",
    hi: "सुबह की धूप",
    as: "পুৱাৰ বেলি",
    bn: "সকালের সূর্য",
    mni: "অয়ুক্কী নুমিৎ",
    brx: "फुंनि सान",
    kha: "Ka Sngi Step",
    grt: "Pringni Sal",
    lus: "Zing Ni Chhuak",
  },
  drum: {
    en: "Bihu Drum",
    hi: "बिहू ढोल",
    as: "বিহু ঢোল",
    bn: "ঢোল",
    mni: "পুং",
    brx: "खाम",
    kha: "Ka Ksing",
    grt: "Kram",
    lus: "Khuang",
  },
  bird: {
    en: "Hornbill",
    hi: "धनेश पक्षी",
    as: "ধনেশ পখী",
    bn: "ধনেশ পাখি",
    mni: "উচেক",
    brx: "दाउ",
    kha: "Ka Sim",
    grt: "Do·o",
    lus: "Vahai",
  },
  river: {
    en: "Brahmaputra",
    hi: "ब्रह्मपुत्र नदी",
    as: "ব্ৰহ্মপুত্ৰ নৈ",
    bn: "ব্রহ্মপুত্র নদী",
    mni: "তুরেল",
    brx: "बुरलुंबुथुर दैमा",
    kha: "Ka Wah",
    grt: "Chibima",
    lus: "Lui",
  },
  mango: {
    en: "Mango",
    hi: "आम",
    as: "আম",
    bn: "আম",
    mni: "হৈনৌ",
    brx: "थाइजौ",
    kha: "Sohpieng",
    grt: "Te·gat",
    lus: "Theihai",
  },
  lamp: {
    en: "Diya Lamp",
    hi: "दीया",
    as: "চাকি",
    bn: "প্রদীপ",
    mni: "থৌমৈ",
    brx: "आलारि",
    kha: "Ka Sharak",
    grt: "Chaki",
    lus: "Khawnvar",
  },
  flower: {
    en: "Hibiscus",
    hi: "गुड़हल फूल",
    as: "জবা ফুল",
    bn: "জবা ফুল",
    mni: "জুবা লৈ",
    brx: "बिबार",
    kha: "Syntiew",
    grt: "Bibal",
    lus: "Pangpar",
  },
  bamboo: {
    en: "Bamboo",
    hi: "बाँस",
    as: "বাঁহ",
    bn: "বাঁশ",
    mni: "ৱা",
    brx: "औवा",
    kha: "U Siej",
    grt: "Wa·a",
    lus: "Mau",
  },
  book: {
    en: "Story Book",
    hi: "कहानी की किताब",
    as: "সাধুকথা কিতাপ",
    bn: "গল্পের বই",
    mni: "লাইরিক",
    brx: "सल' बिजाब",
    kha: "Ka Kot",
    grt: "Kitap",
    lus: "Lehkhabu",
  },
  umbrella: {
    en: "Umbrella",
    hi: "छाता",
    as: "ছাতি",
    bn: "ছাতা",
    mni: "পে",
    brx: "साता",
    kha: "Ka Shata",
    grt: "Sata",
    lus: "Nihliap",
  },
  bicycle: {
    en: "Bicycle",
    hi: "साइकिल",
    as: "চাইকেল",
    bn: "সাইকেল",
    mni: "সাইকেল",
    brx: "साइकिल",
    kha: "Saikel",
    grt: "Saikel",
    lus: "Thirsakawr",
  },
  music: {
    en: "Folk Flute",
    hi: "बाँसुरी",
    as: "বাঁহী",
    bn: "বাঁশি",
    mni: "বাঁশী",
    brx: "सिफुं",
    kha: "Ka Besli",
    grt: "Bansi",
    lus: "Phenglawng",
  },
};

export function getSymbolLabel(id: string, language: SupportedLanguage, fallback: string): string {
  return SYMBOL_LABELS[id]?.[language] || SYMBOL_LABELS[id]?.en || fallback;
}

const WORD_PROMPTS_L10N: Record<SupportedLanguage, LocalizedWordPrompt[]> = {
  en: [
    { word: "Assam Tea", options: ["Morning Cup", "Ice Skate", "Telescope", "Hammer"], answer: "Morning Cup" },
    { word: "Rongali Bihu", options: ["Spring Festival", "Snowstorm", "Submarine", "Helmet"], answer: "Spring Festival" },
    { word: "Orchid Garden", options: ["Blooming Flowers", "Traffic Light", "Concrete", "Wrench"], answer: "Blooming Flowers" },
    { word: "Rainy Monsoon", options: ["Umbrella", "Desert Cactus", "Ski Boots", "Microwave"], answer: "Umbrella" },
    { word: "Family Dinner", options: ["Warm Kitchen", "Space Station", "Anchor", "Ladder"], answer: "Warm Kitchen" },
    { word: "Morning Walk", options: ["Fresh Air", "Midnight Alarm", "Suitcase", "Stapler"], answer: "Fresh Air" },
  ],
  hi: [
    { word: "असम चाय", options: ["सुबह का प्याला", "बर्फ़ के जूते", "दूरबीन", "हथौड़ा"], answer: "सुबह का प्याला" },
    { word: "रोंगाली बिहू", options: ["वसंत उत्सव", "बर्फ़ीला तूफ़ान", "पनडुब्बी", "हेलमेट"], answer: "वसंत उत्सव" },
    { word: "फूलों का बगीचा", options: ["खिलते फूल", "ट्रैफिक लाइट", "सीमेंट", "पाना"], answer: "खिलते फूल" },
    { word: "बरसात का मौसम", options: ["छाता", "रेगिस्तानी कैक्टस", "स्की बूट", "माइक्रोवेव"], answer: "छाता" },
    { word: "परिवार का भोजन", options: ["गरम रसोई", "अंतरिक्ष यान", "लंगर", "सीढ़ी"], answer: "गरम रसोई" },
    { word: "सुबह की सैर", options: ["ताज़ी हवा", "आधी रात का अलार्म", "सूटकेस", "स्टेपलर"], answer: "ताज़ी हवा" },
  ],
  as: [
    { word: "অসম চাহ", options: ["পুৱাৰ কাপ", "বৰফৰ জোতা", "দূৰবীণ", "হাতুৰী"], answer: "পুৱাৰ কাপ" },
    { word: "ৰঙালী বিহু", options: ["বসন্ত উৎসৱ", "বৰফৰ ধুমুহা", "ছাবমেৰিন", "হেলমেট"], answer: "বসন্ত উৎসৱ" },
    { word: "কপৌ ফুলৰ বাগিচা", options: ["ফুলি থকা ফুল", "ট্ৰেফিক লাইট", "চিমেন্ট", "ৰেঞ্চ"], answer: "ফুলি থকা ফুল" },
    { word: "বাৰিষাৰ বৰষুণ", options: ["ছাতি", "মৰুভূমি", "বৰফ", "অভেন"], answer: "ছাতি" },
    { word: "পৰিয়ালৰ আহাৰ", options: ["উষ্ণ পাকঘৰ", "মহাকাশ", "লংগৰ", "জখলা"], answer: "উষ্ণ পাকঘৰ" },
    { word: "পুৱাৰ খোজকাঢ়া", options: ["সতেজ বতাহ", "মাজনিশাৰ ঘণ্টা", "ছ্যুটকেছ", "ষ্টেপলাৰ"], answer: "সতেজ বতাহ" },
  ],
  bn: [
    { word: "আসাম চা", options: ["সকালের কাপ", "বরফের জুতো", "দূরবীন", "হাতুড়ি"], answer: "সকালের কাপ" },
    { word: "বসন্ত উৎসব", options: ["রঙিন উৎসব", "তুষারঝড়", "সাবমেরিন", "হেলমেট"], answer: "রঙিন উৎসব" },
    { word: "ফুলের বাগান", options: ["ফোটা ফুল", "ট্রাফিক সিগন্যাল", "সিমেন্ট", "রেঞ্চ"], answer: "ফোটা ফুল" },
    { word: "বর্ষার বৃষ্টি", options: ["ছাতা", "মরুভূমি", "স্কি বুট", "মাইক্রোওয়েভ"], answer: "ছাতা" },
    { word: "পারিবারিক আহার", options: ["উষ্ণ রান্নাঘর", "মহাকাশ", "নোঙর", "মই"], answer: "উষ্ণ রান্নাঘর" },
    { word: "সকালের হাঁটা", options: ["তাজা বাতাস", "মধ্যরাতের ঘড়ি", "স্যুটকেস", "স্ট্যাপলার"], answer: "তাজা বাতাস" },
  ],
  mni: [
    { word: "অসাম চা", options: ["অয়ুক্কী কাপ", "বরফ", "টেলিস্কোপ", "হাতুড়ি"], answer: "অয়ুক্কী কাপ" },
    { word: "চৈরাওবা", options: ["য়েনিংথা কুম্মৈ", "উন নুংশিৎ", "জহাজ", "হেলমেট"], answer: "য়েনিংথা কুম্মৈ" },
    { word: "লৈকোল", options: ["শাত্পা লৈ", "লাইট", "নুং", "যন্ত্র"], answer: "শাত্পা লৈ" },
    { word: "নোং জুবা", options: ["পে (Umbrella)", "লৈকঙ", "চাক", "মৈ"], answer: "পে (Umbrella)" },
    { word: "ইমুং চাক্লেন", options: ["চাকখুম অশাবা", "অতিয়া", "লংগর", "কাদাই"], answer: "চাকখুম অশাবা" },
    { word: "অয়ুক চৎপা", options: ["নুংশিৎ অশেংবা", "অহিং", "ব্যাগ", "স্তেপলর"], answer: "নুংশিৎ অশেংবা" },
  ],
  brx: [
    { word: "आसाम साहा", options: ["फुंनि काप", "बरफ", "टेलिस्कप", "हाथुरा"], answer: "फुंनि काप" },
    { word: "बैसागु", options: ["गोजोन फोरबो", "बरफ बारहुंखा", "जाहाज", "हेलमेट"], answer: "गोजोन फोरबो" },
    { word: "बिबार बागान", options: ["फुफ्लांनाय बिबार", "लामा लाइट", "सिमेन्ट", "रेन्च"], answer: "फुफ्लांनाय बिबार" },
    { word: "अखा हानाय", options: ["साता", "बालाहामा", "बरफ जूता", "ओभेन"], answer: "साता" },
    { word: "नखर ओंखाम", options: ["गोजोन आदार सालि", "अख्रां", "लंगर", "सिड़ि"], answer: "गोजोन आदार सालि" },
    { word: "फुंनि थाबायनाय", options: ["गोजोन बार", "हर गेजेर घन्टा", "सुटकेस", "स्टेपलार"], answer: "गोजोन बार" },
  ],
  kha: [
    { word: "Sha Assam", options: ["Khuri Mynstep", "Thah", "Durbin", "Tyndong"], answer: "Khuri Mynstep" },
    { word: "Shad Suk Mynsiem", options: ["Ka Jingkmen", "Eriong Thah", "Lieng", "Tupia"], answer: "Ka Jingkmen" },
    { word: "Kper Syntiew", options: ["Ki Syntiew Ba Phuh", "Sharak Surok", "Maw", "Nar"], answer: "Ki Syntiew Ba Phuh" },
    { word: "Lyngngam Slap", options: ["Shata", "Ri Shyiap", "Juti Thah", "Shet"], answer: "Shata" },
    { word: "Jingbam Iing", options: ["Kamra Shet Ba Syaid", "Bneng", "Lyngkor", "Jingkieng"], answer: "Kamra Shet Ba Syaid" },
    { word: "Ia-id Mynstep", options: ["Lyer Ba Khuid", "Gonta Mynmiet", "Byrni", "Nar"], answer: "Lyer Ba Khuid" },
  ],
  grt: {
    0: { word: "Assam Cha", options: ["Pringni Kap", "Su·uri", "Durbin", "Haturi"], answer: "Pringni Kap" },
    1: { word: "Wangala", options: ["Kusi Man·ani", "Balwa Raka", "Jahas", "Tupi"], answer: "Kusi Man·ani" },
    2: { word: "Bibal Bagan", options: ["Bibal Mikkang", "Sorok Light", "Rong", "Sil"], answer: "Bibal Mikkang" },
    3: { word: "Wachi", options: ["Sata", "A·bri", "Su·uri Juta", "Chu·ni"], answer: "Sata" },
    4: { word: "Nokdang Mi", options: ["Chakri Nok", "Salgi", "Gari", "Ja·dil"], answer: "Chakri Nok" },
    5: { word: "Pringni Re·ani", options: ["Balwa Rongtala", "Walni Gonta", "Bosta", "Sil"], answer: "Balwa Rongtala" },
  } as unknown as LocalizedWordPrompt[],
  lus: [
    { word: "Assam Thingpui", options: ["Zing No", "Vur", "Enlenna", "Tuboh"], answer: "Zing No" },
    { word: "Chapchar Kut", options: ["Thal Kut", "Vur Thli", "Lawng", "Lukhum"], answer: "Thal Kut" },
    { word: "Pangpar Huan", options: ["Pangpar Par", "Kawtthler Eng", "Lung", "Thirkawm"], answer: "Pangpar Par" },
    { word: "Fur Ruahsur", options: ["Nihliap", "Thlaler", "Vur Pheikhawk", "Thuk"], answer: "Nihliap" },
    { word: "Chhungkaw Chawhlui", options: ["Choka Lum", "Van Boruak", "Thirkhai", "Leihlawn"], answer: "Choka Lum" },
    { word: "Zing Kal", options: ["Boruak Thiang", "Zanlai Dar", "Bag", "Stapler"], answer: "Boruak Thiang" },
  ],
};

export function getLocalizedWordPrompts(language: SupportedLanguage): LocalizedWordPrompt[] {
  const entry = WORD_PROMPTS_L10N[language];
  if (Array.isArray(entry)) return entry;
  if (entry && typeof entry === "object") return Object.values(entry);
  return WORD_PROMPTS_L10N.en;
}
