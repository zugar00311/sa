// Antep ağzı sözlüğü ve içerik metinleri
export type District = {
  id: string;
  name: string;
  subtitle: string;
  position: [number, number, number];
  color: string;
  accent: string;
  icon: string;
  description: string;
  facts: string[];
  quest: string;
  achievement: { title: string; subtitle: string };
};

export const DISTRICTS: District[] = [
  {
    id: "kale",
    name: "Gaziantep Kalesi",
    subtitle: "Tarihin Taşa İşlendiği Yer",
    position: [0, 0, -60],
    color: "#c8a165",
    accent: "#f0c987",
    icon: "🏰",
    description:
      "Roma döneminden bu yana şehre nöbet tutan dev surlar, bayraklar ve meşaleler arasında yükselir. Hele bi yaklaş, taşın nefesini hisseden.",
    facts: [
      "Roma İmparatoru Justinianus döneminde bugünkü formunu aldı.",
      "Surların çevresinde 12 burç bulunur.",
      "Kalenin gıdıhından şehrin tamamı görünür.",
    ],
    quest: "Kalenin gıdıhına çık, surları yakından incele.",
    achievement: {
      title: "Kalenin Sırrı Açıldı",
      subtitle: "Kalenin gıdıhına kadar gezdin, rafık.",
    },
  },
  {
    id: "bakir",
    name: "Bakırcılar Çarşısı",
    subtitle: "Çekiç Sesinin Hiç Susmadığı Sokak",
    position: [-70, 0, -10],
    color: "#b87333",
    accent: "#e89b4a",
    icon: "⚒️",
    description:
      "Dar sokaklar, asılı bakır tabaklar ve usta ellerin tıngırtısı. Baa, bu çarşı eskilerden galma, kokusu bile başgadır.",
    facts: [
      "500 yılı aşkın süredir bakır işçiliği yapılır.",
      "Her usta kendi mührünü bakıra vurur.",
      "Geleneksel kazanlar hâlâ elde dövülür.",
    ],
    quest: "Bakırcıların ahengini dinle, üç dükkâna uğra.",
    achievement: {
      title: "Bakırın Ahengi",
      subtitle: "Çarşının nefesini içine çektin, gardaş.",
    },
  },
  {
    id: "baklava",
    name: "Baklava Bölgesi",
    subtitle: "Kırk Yufkanın Altın Katmanı",
    position: [70, 0, -20],
    color: "#f0c060",
    accent: "#ffd97a",
    icon: "🍯",
    description:
      "Altın tonlu vitrinler, şerbetin parlayan yansıması, havada şeker tozu. Baklavanın katına ulaşmak, sabır işidir.",
    facts: [
      "Hakiki Antep baklavası 40 kat yufkadan oluşur.",
      "Antep fıstığı coğrafi işaretli ürünlerdendir.",
      "Şerbeti, soğuk baklavaya sıcak dökülür.",
    ],
    quest: "Baklavanın katmanlarını say, fıstığın hasını bul.",
    achievement: {
      title: "Baklavanın Katına Ulaştın",
      subtitle: "Tatlının hasını tattın, helal olsun.",
    },
  },
  {
    id: "kebap",
    name: "Patlıcan Kebabı",
    subtitle: "Tepsinin Ortasında Antep",
    position: [55, 0, 55],
    color: "#7a2a14",
    accent: "#ff8a4c",
    icon: "🍆",
    description:
      "Tepsiye dizilen balcanlar, aralarına sıkışan közlenmiş köfteler ve tam ortada domates ile sivri biber. Antep'in en hası, gardaş — fırınnan çıkınca kokusu mahalleyi tutan.",
    facts: [
      "Tepsi kebabı, fırında pişen patlıcanlı köfte yemeğidir.",
      "Antep'te balcan derler patlıcana.",
      "Aralarına domates, biber ve sarımsak dizilir.",
    ],
    quest: "Tepsiyi etrafından gez, sıralanışını incele.",
    achievement: {
      title: "Balcan Kebabı Yorumu",
      subtitle: "Balcanı tepside hasıyla gördün rafık.",
    },
  },
  {
    id: "zeugma",

    name: "Zeugma Bölgesi",
    subtitle: "Mozaiğin Gözlerine Bakan",
    position: [-65, 0, 60],
    color: "#5b8db8",
    accent: "#8fc4e8",
    icon: "🏛️",
    description:
      "Antik dünyanın kayıp şehri, dijital ışıkla yeniden doğdu. Çingene Kızı'nın bakışı seni içine çeken.",
    facts: [
      "Zeugma, Helenistik dönemde Fırat'ın kavşağıydı.",
      "Çingene Kızı mozaiği dünyaca ünlüdür.",
      "Müze, dünyanın en büyük mozaik koleksiyonlarındandır.",
    ],
    quest: "Üç holografik mozaik panelini incele.",
    achievement: {
      title: "Rafık, Zeugma'yı Çözdün",
      subtitle: "Antik gözler artık seni tanıyor.",
    },
  },
];

export const HINTS = [
  "Hele bi gez, acele etme rafık.",
  "Uvak detaylar gözünden gaçmasın.",
  "Mahana arama, dolaş bakalım.",
  "Gonşu bölgeleri de bi yokla.",
  "Çelem gibi sağlam yürü, düşmey.",
];
