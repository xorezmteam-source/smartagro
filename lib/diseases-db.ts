// ============================================================
// SMART AGRO AI — O'ZBEK KASALLIKLAR BAZASI
// 35+ ta kasallik · davolash · dorilar · dozalar
// Manbalar: PlantVillage, FAO, O'zbekiston Qishloq xo'jaligi vazirligi,
// CABI Plantwise, Plantix Disease Dictionary
// ============================================================

export interface Treatment {
  name: string
  dose: string
  frequency: string
  type: 'organic' | 'chemical' | 'biological'
}

export interface Disease {
  id: string
  name_uz: string
  name_lat: string
  crops: string[]
  symptoms: string[]
  conditions: string
  treatments: Treatment[]
  prevention: string[]
  severity: 'low' | 'moderate' | 'high'
  spread_speed: string
}

export const DISEASES: Disease[] = [
  // ============ POMIDOR ============
  {
    id: 'tomato_early_blight',
    name_uz: 'Pomidor erta dog\'lanishi',
    name_lat: 'Alternaria solani',
    crops: ['pomidor', 'kartoshka'],
    symptoms: ['Pastki barglarda jigarrang konsentrik halqali dog\'lar', 'Barglar quriydi va to\'kiladi', 'Mevada qora dog\'lar'],
    conditions: '24-29°C harorat va yuqori namlik (>90%)',
    treatments: [
      { name: 'Mancozeb 75% WP', dose: '2-2.5 g/litr suv', frequency: '7-10 kun oraliq, 3-4 marta', type: 'chemical' },
      { name: 'Ridomil Gold MZ', dose: '2.5 g/litr suv', frequency: '10-14 kun oraliq', type: 'chemical' },
      { name: 'Bordo aralashmasi 1%', dose: '100 g mis sulfat + 100 g ohak / 10L', frequency: 'Har 10 kun', type: 'organic' },
      { name: 'Trichoderma harzianum', dose: '5-10 g/litr suv', frequency: 'Profilaktika', type: 'biological' }
    ],
    prevention: ['3 yil ekin almashlab ekish (don ekinlari bilan)', 'Tomchilatib sug\'orish', 'Kasal barglarni yoqib yo\'q qilish', 'Eski o\'simlik qoldiqlarini olib tashlash'],
    severity: 'moderate',
    spread_speed: 'O\'rtacha (haftada 30-50%)'
  },
  {
    id: 'tomato_late_blight',
    name_uz: 'Pomidor kech dog\'lanishi (fitoftora)',
    name_lat: 'Phytophthora infestans',
    crops: ['pomidor', 'kartoshka'],
    symptoms: ['Barglarda yog\'simon kulrang dog\'lar', 'Pastki tomonda oq mog\'or', 'Mevada qattiq jigarrang chiriklar'],
    conditions: '12-25°C salqin va nam ob-havo, kechqurun shudring',
    treatments: [
      { name: 'Ridomil Gold MZ 68 WG', dose: '2.5 g/litr suv', frequency: '7-10 kun oraliq', type: 'chemical' },
      { name: 'Acrobat MZ 69 WG', dose: '2 g/litr suv', frequency: '10-14 kun', type: 'chemical' },
      { name: 'Mis xlorid (Cuprosan)', dose: '4 g/litr', frequency: 'Profilaktika 14 kun', type: 'organic' }
    ],
    prevention: ['Chidamli navlar (Imun-Prior, Defiant)', 'Ertalab sug\'orish', 'Mulchalash', '60 sm o\'simlik oralig\'i shamollatish uchun'],
    severity: 'high',
    spread_speed: 'Juda tez (2-3 kunda butun dala)'
  },
  {
    id: 'tomato_yellow_leaf',
    name_uz: 'Pomidor sariq barg viroz (TYLCV)',
    name_lat: 'Tomato Yellow Leaf Curl Virus',
    crops: ['pomidor'],
    symptoms: ['Barglarning sariqarishi va burishishi', 'O\'sish to\'xtaydi', 'Meva tugmaydi yoki kichik'],
    conditions: 'Oq pashsha orqali tarqaladi, issiq quruq havo (28-35°C)',
    treatments: [
      { name: 'Confidor (Imidakloprid 200 SL)', dose: '0.5 ml/litr', frequency: 'Oq pashshaga qarshi', type: 'chemical' },
      { name: 'Aktara 25 WG', dose: '0.8 g/litr', frequency: 'Har 7-10 kun', type: 'chemical' },
      { name: 'Sariq tutqich karton', dose: '50 ta/100 m²', frequency: 'Doimiy', type: 'biological' }
    ],
    prevention: ['TYLCV chidamli navlar (Tyking F1, TY-156)', 'Mosquito to\'r (50 mesh)', 'Oq pashshani vaqtida yo\'qotish', 'Yovvoyi solanaceous o\'simliklarni yo\'qotish'],
    severity: 'high',
    spread_speed: 'Tez (oq pashsha mavjudligida)'
  },
  {
    id: 'tomato_septoria',
    name_uz: 'Pomidor septoriozi',
    name_lat: 'Septoria lycopersici',
    crops: ['pomidor'],
    symptoms: ['Barglarda mayda dumaloq oq markazli dog\'lar', 'Dog\' atrofi qora chegara', 'Pastdan yuqoriga tarqaladi'],
    conditions: '20-25°C, namlik >85%',
    treatments: [
      { name: 'Skor 250 EC (Difenoconazole)', dose: '0.3 ml/litr', frequency: '14 kun oraliq', type: 'chemical' },
      { name: 'Mancozeb 75 WP', dose: '2 g/litr', frequency: '7-10 kun', type: 'chemical' }
    ],
    prevention: ['Pastki barglarni kesib tashlash (50 sm gacha)', 'Barglarni quruq saqlash', 'Mulchalash'],
    severity: 'moderate',
    spread_speed: 'O\'rtacha'
  },

  // ============ PAXTA ============
  {
    id: 'cotton_verticillium',
    name_uz: 'Paxta vertitsillyozi (vilt)',
    name_lat: 'Verticillium dahliae',
    crops: ['paxta'],
    symptoms: ['Barglar oraliq damarlari sariqlashadi', 'O\'simlik so\'liydi (kech tushda tiklanadi)', 'Kesilganda poyaning ichi qora'],
    conditions: '21-27°C tuproq harorati, og\'ir sug\'orish',
    treatments: [
      { name: 'Trichodermin', dose: '50-100 g/m² tuproqqa', frequency: 'Ekishdan oldin', type: 'biological' },
      { name: 'Karbendazim 50 WP', dose: '2 g/litr ildiz oldi', frequency: 'Bir martalik', type: 'chemical' }
    ],
    prevention: ['Chidamli navlar (Buxoro-6, Omad, S-6524)', '5-6 yil almashlab ekish (g\'alla bilan)', 'Tuproq solyarizatsiya (yozda plyonka)', 'Optimal sug\'orish — ortiqcha namlik yo\'q'],
    severity: 'high',
    spread_speed: 'Sekin (mavsumiy)'
  },
  {
    id: 'cotton_bollworm',
    name_uz: 'Paxta ko\'sak qurti',
    name_lat: 'Helicoverpa armigera',
    crops: ['paxta', 'pomidor', 'makkajo\'xori'],
    symptoms: ['Ko\'sak ichida qurt va teshik', 'Yosh shonalarning to\'kilishi', 'Ekskrementlar (qora donalar)'],
    conditions: '25-32°C, iyul-avgust avji',
    treatments: [
      { name: 'Ditsis (Deltamethrin 2.5%)', dose: '0.4 L/ga (0.4 ml/litr)', frequency: 'EPV>5-7 dona/100 o\'simlik', type: 'chemical' },
      { name: 'Karate Zeon (Lambda-cyhalothrin)', dose: '0.2 L/ga', frequency: 'Kechqurun', type: 'chemical' },
      { name: 'Bt (Bacillus thuringiensis)', dose: '1 kg/ga', frequency: 'Yosh qurtlarga qarshi', type: 'biological' },
      { name: 'Trixogramma', dose: '50,000 dona/ga 3 marta', frequency: 'Tuxum qo\'yganda', type: 'biological' }
    ],
    prevention: ['Feromon tutqichlar (1 ta / 5 ga)', 'Ekin almashlab ekish', 'Erta yetiluvchi navlar', 'Dala chetida tuzoq ekinlar (makkajo\'xori)'],
    severity: 'high',
    spread_speed: 'Tez (1 oyda 3 ta nasl)'
  },
  {
    id: 'cotton_whitefly',
    name_uz: 'Oq pashsha (paxta)',
    name_lat: 'Bemisia tabaci',
    crops: ['paxta', 'pomidor', 'bodring', 'qovun'],
    symptoms: ['Barglar ostida mayda oq qanotli hashoratlar', 'Yopishqoq shira', 'Qora mog\'or'],
    conditions: 'Issiq quruq havo (28-35°C)',
    treatments: [
      { name: 'Aktara 25 WG', dose: '0.8 g/litr (200 g/ga)', frequency: 'Har 7-10 kun', type: 'chemical' },
      { name: 'Movento 100 SC (Spirotetramat)', dose: '0.5 L/ga', frequency: '2 marta', type: 'chemical' },
      { name: 'Sariq tutqichlar', dose: '50-100 ta/ga', frequency: 'Doimiy', type: 'biological' }
    ],
    prevention: ['Encarsia formosa parazit', 'Yulug\'on (Cassia tora) ekish', 'Reflektiv mulcha'],
    severity: 'high',
    spread_speed: 'Tez'
  },

  // ============ BUG'DOY ============
  {
    id: 'wheat_yellow_rust',
    name_uz: 'Bug\'doy sariq zang',
    name_lat: 'Puccinia striiformis',
    crops: ['bug\'doy', 'arpa'],
    symptoms: ['Barglarda chiziqli sariq pustulalar', 'Barglar quriydi', 'Donlar to\'la to\'lmaydi'],
    conditions: '10-15°C salqin, namlik yuqori (bahor)',
    treatments: [
      { name: 'Tilt 250 EC (Propiconazole)', dose: '0.5 L/ga', frequency: 'Boshlanishida', type: 'chemical' },
      { name: 'Folicur (Tebuconazole)', dose: '1 L/ga', frequency: 'Birinchi belgilarda', type: 'chemical' },
      { name: 'Falcon (Spiroxamine + Triadimenol)', dose: '0.6 L/ga', frequency: 'Boshoq chiqishida', type: 'chemical' }
    ],
    prevention: ['Chidamli navlar (Krasnodarskaya-99, Yaksart, Tanya)', 'Ekish vaqti optimizatsiyasi', 'Balanslangan o\'g\'it'],
    severity: 'high',
    spread_speed: 'Juda tez (shamol orqali)'
  },
  {
    id: 'wheat_powdery_mildew',
    name_uz: 'Un shudring (bug\'doy)',
    name_lat: 'Blumeria graminis',
    crops: ['bug\'doy', 'arpa'],
    symptoms: ['Barglar ustida oq un-simon qoplam', 'Kechroq qora doglar', 'Hosildorlik kamayadi'],
    conditions: '15-22°C, quruq havo',
    treatments: [
      { name: 'Topas 100 EC (Penconazole)', dose: '0.3 L/ga', frequency: 'Birinchi belgilarda', type: 'chemical' },
      { name: 'Bayleton 25 WP', dose: '0.5 kg/ga', frequency: 'Profilaktika', type: 'chemical' },
      { name: 'Oltingugurt kukuni', dose: '20-25 kg/ga', frequency: 'Salqin paytda', type: 'organic' }
    ],
    prevention: ['Chidamli navlar', 'Ekin qalinligini kamaytirish (250-300 dona/m²)', 'Azot o\'g\'itini kamaytirish'],
    severity: 'moderate',
    spread_speed: 'O\'rta'
  },
  {
    id: 'wheat_smut',
    name_uz: 'Bug\'doy qattiq qorakuya',
    name_lat: 'Tilletia caries',
    crops: ['bug\'doy'],
    symptoms: ['Donlar o\'rnida qora kukun', 'Boshoq orniga "siyoh" hidi', 'Donlar yengil va bo\'sh'],
    conditions: 'Tuproq sovuq (5-10°C), ekish chuqurligi noto\'g\'ri',
    treatments: [
      { name: 'Vitavax 200 FF (Carboxin)', dose: '2.5-3 L/tonna urug\'', frequency: 'Ekishdan oldin (drojirovka)', type: 'chemical' },
      { name: 'Raxil Ultra', dose: '0.4 L/tonna urug\'', frequency: 'Urug\' tayyorlash', type: 'chemical' },
      { name: 'Premis Total', dose: '1.5 L/tonna', frequency: 'Drojirovka', type: 'chemical' }
    ],
    prevention: ['SHart — drojirovka qilingan urug\' ekish', 'Toza urug\'lik', '3 yil almashlab ekish'],
    severity: 'high',
    spread_speed: 'Sekin (urug\' orqali)'
  },

  // ============ KARTOSHKA ============
  {
    id: 'potato_late_blight',
    name_uz: 'Kartoshka fitoftorasi',
    name_lat: 'Phytophthora infestans',
    crops: ['kartoshka', 'pomidor'],
    symptoms: ['Barglarda yog\'simon dog\'lar', 'Pastki tomonda oq mog\'or', 'Tugunaklarda qattiq jigarrang chirik'],
    conditions: '12-22°C, namlik >90%, yog\'inli kunlar',
    treatments: [
      { name: 'Ridomil Gold MZ 68 WG', dose: '2.5 kg/ga (2.5 g/L)', frequency: '7 kun oraliq', type: 'chemical' },
      { name: 'Acrobat MZ', dose: '2 kg/ga', frequency: 'Profilaktika', type: 'chemical' },
      { name: 'Bordo aralashmasi 1%', dose: '10 L/ga ishlov', frequency: 'Profilaktika', type: 'organic' }
    ],
    prevention: ['Chidamli navlar (Sante, Picasso, Marfona)', 'Salomat urug\'lik', 'Tepalashtirish (oqlash)', 'Yiqilgan barglarni olib tashlash'],
    severity: 'high',
    spread_speed: 'Juda tez (3-5 kunda)'
  },
  {
    id: 'colorado_beetle',
    name_uz: 'Kolorado qo\'ng\'izi',
    name_lat: 'Leptinotarsa decemlineata',
    crops: ['kartoshka', 'pomidor', 'baqlajon'],
    symptoms: ['Sariq-qora chiziqli qo\'ng\'iz', 'Qizg\'ish lichinkalar', 'Barglar yeyilgan'],
    conditions: '20-30°C, may-iyul',
    treatments: [
      { name: 'Bankol (Bensultap)', dose: '0.5 kg/ga', frequency: 'Lichinkalarga', type: 'chemical' },
      { name: 'Aktara 25 WG', dose: '0.06 kg/ga', frequency: 'Bir marta', type: 'chemical' },
      { name: 'Bt + Spinosad', dose: '0.3 L/ga', frequency: 'Yosh lichinka', type: 'biological' }
    ],
    prevention: ['Qo\'lda yig\'ish', 'Karam yo qovoq ekish (chetlatadi)', 'Karbamid + sut suvi shilliq'],
    severity: 'high',
    spread_speed: 'Tez (1 mavsumda 2 nasl)'
  },

  // ============ UZUM ============
  {
    id: 'grape_powdery_mildew',
    name_uz: 'Uzum un shudringi (oydium)',
    name_lat: 'Erysiphe necator',
    crops: ['uzum'],
    symptoms: ['Barglar ustida oq kul-simon qoplam', 'Mevalar yorilib chiriydi', 'Yosh shoxlarda qora dog\'lar'],
    conditions: '20-27°C quruq havo',
    treatments: [
      { name: 'Topas 100 EC', dose: '0.4 L/ga', frequency: 'Gullashgacha va keyin', type: 'chemical' },
      { name: 'Tiovit Jet (Sulfur 80%)', dose: '4-6 kg/ga', frequency: '10 kun oraliq', type: 'organic' },
      { name: 'Skor 250 EC', dose: '0.2 L/ga', frequency: 'Mevadan oldin', type: 'chemical' }
    ],
    prevention: ['Yashil operatsiya — chinika', 'Chidamli navlar (Husayni, Bayan Shirey)', 'To\'g\'ri shaklash'],
    severity: 'moderate',
    spread_speed: 'Tez'
  },
  {
    id: 'grape_downy_mildew',
    name_uz: 'Uzum mildyusi',
    name_lat: 'Plasmopara viticola',
    crops: ['uzum'],
    symptoms: ['Barglar ustida yog\' dog\'lari', 'Pastki tomonda oq paxta mog\'or', 'Mevalar qichiydi'],
    conditions: '20-27°C va yog\'in',
    treatments: [
      { name: 'Ridomil Gold MZ', dose: '2.5 kg/ga', frequency: '10-14 kun', type: 'chemical' },
      { name: 'Acrobat MZ', dose: '2 kg/ga', frequency: 'Profilaktika', type: 'chemical' },
      { name: 'Bordo aralashmasi 1%', dose: '10 L/ga', frequency: 'Profilaktika', type: 'organic' }
    ],
    prevention: ['Yashil operatsiyalar', 'Tomchilatib sug\'orish', 'Mulchalash'],
    severity: 'high',
    spread_speed: 'Juda tez'
  },

  // ============ QOVUN ============
  {
    id: 'melon_anthracnose',
    name_uz: 'Qovun antraknozi',
    name_lat: 'Colletotrichum lagenarium',
    crops: ['qovun', 'tarvuz', 'bodring'],
    symptoms: ['Barglarda jigarrang dog\'lar', 'Mevalarda qattiq chirik (cho\'kma)', 'Yorilish va achchiqlanish'],
    conditions: '20-27°C va yuqori namlik',
    treatments: [
      { name: 'Mancozeb 75 WP', dose: '2 g/litr', frequency: '7-10 kun', type: 'chemical' },
      { name: 'Skor 250 EC', dose: '0.3 ml/litr', frequency: 'Gullashda', type: 'chemical' },
      { name: 'Bordo 1%', dose: 'Standart', frequency: 'Profilaktika', type: 'organic' }
    ],
    prevention: ['Chidamli navlar (Mirzachuli, Gulobi)', '4 yil almashlab ekish', 'Mulchalash'],
    severity: 'moderate',
    spread_speed: 'O\'rta'
  },
  {
    id: 'melon_aphid',
    name_uz: 'Qovun shirasi',
    name_lat: 'Aphis gossypii',
    crops: ['qovun', 'tarvuz', 'bodring', 'paxta'],
    symptoms: ['Yosh barglar burishadi', 'Yopishqoq modda', 'Qora mog\'or qoplaydi'],
    conditions: '20-28°C, quruq',
    treatments: [
      { name: 'Confidor 200 SL', dose: '0.3-0.5 ml/litr', frequency: 'Bir marta yetadi', type: 'chemical' },
      { name: 'Aktara 25 WG', dose: '0.6 g/litr', frequency: 'Bir marta', type: 'chemical' },
      { name: 'Neem moyi', dose: '5 ml/litr', frequency: 'Har 5 kun', type: 'organic' },
      { name: 'Sovun suvi (sariq xo\'jalik sovuni)', dose: '20 g/litr', frequency: 'Tez ta\'sir', type: 'organic' }
    ],
    prevention: ['Foydali hashoratlar (xonqizi)', 'Sariq tutqichlar', 'Yulug\'on chetlatuvchi'],
    severity: 'moderate',
    spread_speed: 'Tez'
  },

  // ============ PIYOZ ============
  {
    id: 'onion_downy_mildew',
    name_uz: 'Piyoz peronosporozi',
    name_lat: 'Peronospora destructor',
    crops: ['piyoz', 'sarimsoq'],
    symptoms: ['Barglarda sarg\'ish dog\'lar', 'Binafsha mog\'or', 'Barglar quriydi'],
    conditions: '13-22°C va shudring',
    treatments: [
      { name: 'Ridomil Gold MZ', dose: '2.5 kg/ga', frequency: '10 kun oraliq', type: 'chemical' },
      { name: 'Mancozeb 75 WP', dose: '2 kg/ga', frequency: 'Profilaktika', type: 'chemical' }
    ],
    prevention: ['Salomat urug\'lik', '3-4 yil almashlab ekish', 'Quruq joyda ekish'],
    severity: 'high',
    spread_speed: 'Tez'
  },
  {
    id: 'onion_thrips',
    name_uz: 'Piyoz tripsi',
    name_lat: 'Thrips tabaci',
    crops: ['piyoz', 'sarimsoq', 'paxta'],
    symptoms: ['Barglarda kumush rang chiziqlar', 'Barglar burishadi', 'Hosil kamayadi'],
    conditions: '20-30°C quruq',
    treatments: [
      { name: 'Aktellik 500 EC', dose: '1 L/ga', frequency: 'Bir marta', type: 'chemical' },
      { name: 'Vertimek 018 EC', dose: '0.8 L/ga', frequency: 'Lichinkalarga', type: 'chemical' }
    ],
    prevention: ['Chidamli navlar', 'Ko\'k tutqichlar', 'Soya'],
    severity: 'moderate',
    spread_speed: 'O\'rta'
  },

  // ============ KARAM ============
  {
    id: 'cabbage_aphid',
    name_uz: 'Karam shirasi',
    name_lat: 'Brevicoryne brassicae',
    crops: ['karam', 'turp'],
    symptoms: ['Barglar ostida ko\'k-yashil koloniyalar', 'Burishish', 'O\'sish to\'xtaydi'],
    conditions: '18-25°C',
    treatments: [
      { name: 'Aktara 25 WG', dose: '0.6 g/litr', frequency: 'Bir marta', type: 'chemical' },
      { name: 'Pirimor 25 WP', dose: '0.5 kg/ga', frequency: 'Spetsifik', type: 'chemical' },
      { name: 'Sovun + tamaki suvi', dose: '50 g sovun + 200 g tamaki / 10L', frequency: '5-7 kun', type: 'organic' }
    ],
    prevention: ['Karam atrofiga ukrop, gul ekish', 'Xonqizi'],
    severity: 'moderate',
    spread_speed: 'Tez'
  },
  {
    id: 'cabbage_butterfly',
    name_uz: 'Karam kapalagi (qurti)',
    name_lat: 'Pieris brassicae',
    crops: ['karam', 'turp'],
    symptoms: ['Barglar yeyilgan', 'Yashil qurtlar', 'Kapalak — oq qanotli'],
    conditions: 'Mavsumiy, may-sentabr',
    treatments: [
      { name: 'Karate Zeon', dose: '0.15 L/ga', frequency: 'Kechqurun', type: 'chemical' },
      { name: 'Bt (Bacillus thuringiensis)', dose: '1 kg/ga', frequency: 'Yosh qurtlarga', type: 'biological' },
      { name: 'Decis (Deltamethrin)', dose: '0.5 L/ga', frequency: 'Bir marta', type: 'chemical' }
    ],
    prevention: ['Qo\'lda yig\'ish', 'Trichogramma', 'Ukrop, kashnich ekish'],
    severity: 'moderate',
    spread_speed: 'O\'rta'
  },

  // ============ OLMA ============
  {
    id: 'apple_scab',
    name_uz: 'Olma parshi',
    name_lat: 'Venturia inaequalis',
    crops: ['olma', 'nok'],
    symptoms: ['Barg va mevalarda jigarrang baxmalsimon dog\'lar', 'Meva yorilishi', 'Barglar to\'kiladi'],
    conditions: '15-20°C va yog\'in',
    treatments: [
      { name: 'Skor 250 EC', dose: '0.2 L/ga', frequency: 'Gullashda', type: 'chemical' },
      { name: 'Topaz 100 EC', dose: '0.4 L/ga', frequency: '14 kun oraliq', type: 'chemical' },
      { name: 'Bordo 1%', dose: 'Standart', frequency: 'Bahor', type: 'organic' }
    ],
    prevention: ['Chidamli navlar (Yusupiy)', 'Yiqilgan barglarni yoqish', 'Kesimda formalin bilan ishlov'],
    severity: 'moderate',
    spread_speed: 'O\'rta'
  },
  {
    id: 'apple_codling_moth',
    name_uz: 'Olma kuyasi',
    name_lat: 'Cydia pomonella',
    crops: ['olma', 'nok', 'olxo\'ri'],
    symptoms: ['Meva ichida qurt va teshik', 'Erta to\'kiluvchi mevalar', 'Mevada qora ekskrementlar'],
    conditions: 'May-iyun, avgust (2 nasl)',
    treatments: [
      { name: 'Decis Profi 250 WG', dose: '0.1 kg/ga', frequency: 'Tuxum qo\'yganda', type: 'chemical' },
      { name: 'Insegar 25 WP', dose: '0.6 kg/ga', frequency: 'Tuxumlanish', type: 'chemical' },
      { name: 'Feromon tuzog\'i', dose: '1 ta/2 ga', frequency: 'Doimiy', type: 'biological' }
    ],
    prevention: ['Feromon tutqichlar', 'Qatlamlash (kamar)', 'To\'kilgan mevalarni yig\'ish'],
    severity: 'high',
    spread_speed: 'O\'rta'
  },

  // ============ BODRING ============
  {
    id: 'cucumber_powdery_mildew',
    name_uz: 'Bodring un shudringi',
    name_lat: 'Erysiphe cichoracearum',
    crops: ['bodring', 'qovun', 'tarvuz'],
    symptoms: ['Barg ustida oq kul-simon qoplam', 'Barglar quriydi', 'Hosil kamayadi'],
    conditions: '20-25°C quruq',
    treatments: [
      { name: 'Topas 100 EC', dose: '0.3 ml/litr', frequency: '10 kun', type: 'chemical' },
      { name: 'Tiovit Jet', dose: '40 g/10 L', frequency: 'Salqin', type: 'organic' },
      { name: 'Soda + sovun (1L)', dose: '10 g + 5 g', frequency: '5 kun oraliq', type: 'organic' }
    ],
    prevention: ['Chidamli navlar (Konkurent F1)', 'Tomchilatib sug\'orish', 'Pastki barglarni olish'],
    severity: 'moderate',
    spread_speed: 'Tez'
  },
  {
    id: 'spider_mite',
    name_uz: 'O\'rgimchakkana',
    name_lat: 'Tetranychus urticae',
    crops: ['bodring', 'qovun', 'pomidor', 'paxta', 'uzum'],
    symptoms: ['Barglarda mayda oq nuqtalar', 'Barg ostida mayin to\'r', 'Barglar quriydi'],
    conditions: '25-30°C quruq',
    treatments: [
      { name: 'Vertimek 018 EC', dose: '0.8 L/ga', frequency: 'Issiq paytda', type: 'chemical' },
      { name: 'Omayt 30 WP', dose: '1 kg/ga', frequency: 'Spetsifik akaratsid', type: 'chemical' },
      { name: 'Neoseiulus californicus (foydali kana)', dose: '50 ta/m²', frequency: 'Biologik', type: 'biological' }
    ],
    prevention: ['Yuqori namlik (suv purkash)', 'Suv bilan yuvish', 'Foydali kanalar'],
    severity: 'high',
    spread_speed: 'Juda tez'
  },

  // ============ SHOLI (XORAZM MAXSUS) ============
  {
    id: 'rice_blast',
    name_uz: 'Sholi pirikulyariozi (dog\'lanish)',
    name_lat: 'Magnaporthe oryzae',
    crops: ['sholi', 'guruch'],
    symptoms: ['Barglarda ko\'zsimon kulrang-qo\'ng\'ir dog\'lar', 'Poya bo\'g\'ini qorayadi', 'Boshoq puch bo\'lib qoladi'],
    conditions: '22-28°C, yuqori namlik, ko\'p azot berilganda (Xorazm sholichiligi)',
    treatments: [
      { name: 'Beam 75 WP (Tricyclazole)', dose: '0.3-0.4 kg/ga', frequency: 'Boshoqlashdan oldin va keyin', type: 'chemical' },
      { name: 'Amistar Top', dose: '0.5 L/ga', frequency: '14 kun oraliq', type: 'chemical' },
      { name: 'Trichoderma harzianum', dose: '10 g/litr', frequency: 'Profilaktika', type: 'biological' }
    ],
    prevention: ['Azotni me\'yordan oshirmaslik', 'Kaliy bilan muvozanatlash', 'Sog\'lom urug\'lik (Alanga, Iskandar)'],
    severity: 'high',
    spread_speed: 'Tez'
  },
  {
    id: 'soil_salinity_stress',
    name_uz: 'Tuproq sho\'rlanishi stressi',
    name_lat: 'Abiotic Salt Stress',
    crops: ['paxta', 'sholi', 'bug\'doy', 'qovun', 'pomidor'],
    symptoms: ['Barg chetlari kuygan ko\'rinishda quriydi', 'O\'simlik bo\'yi past qoladi', 'Tuproq yuzasida oq tuz qoplami'],
    conditions: 'EC > 4 dS/m, sizot suvlari yaqinligi (Xorazm, Qoraqalpog\'iston, Sirdaryo)',
    treatments: [
      { name: 'Sho\'r yuvish (Melioratsiya)', dose: '2500-4000 m³/ga', frequency: 'Kuz-qishda 2-3 marta', type: 'organic' },
      { name: 'Gips + Organik kompost', dose: '2-3 tonna/ga', frequency: 'Shudgor oldidan', type: 'organic' },
      { name: 'Gumat + Kaliy (bargdan)', dose: '1 L/ga', frequency: 'Har 14 kun', type: 'biological' }
    ],
    prevention: ['Drenaj-zovurlarni tozalash', 'Tomchilatib sug\'orish', 'Sho\'rga chidamli navlar'],
    severity: 'high',
    spread_speed: 'Doimiy (mavsumiy)'
  }
]

// Tezroq qidirish uchun indeks
export const DISEASES_BY_CROP: Record<string, Disease[]> = DISEASES.reduce((acc, d) => {
  d.crops.forEach(crop => {
    if (!acc[crop]) acc[crop] = []
    acc[crop].push(d)
  })
  return acc
}, {} as Record<string, Disease[]>)

// Claude uchun qisqa kontekst (system prompt'ga inject qilish uchun)
export function getDiseaseContext(crop?: string): string {
  const list = crop ? (DISEASES_BY_CROP[crop] || DISEASES.slice(0, 8)) : DISEASES.slice(0, 12)
  return list.map(d => {
    const topTreatment = d.treatments[0]
    return `[${d.name_uz}] (${d.name_lat}) — ${d.symptoms[0]}. Davo: ${topTreatment.name} ${topTreatment.dose}, ${topTreatment.frequency}.`
  }).join('\n')
}
