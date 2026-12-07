const labels = {
  pl: {
    insightsLead: "Krótkie komentarze do zmian na rynkach surowców, regulacji i logistyki.",
    coverageLead: "Siedziba w Opolu, realizacja przez terminale i węzły handlowe w dziesięciu lokalizacjach.",
    nav: ["Kierunki", "Zasięg", "Analizy", "Kontakt"], theme: ["Motyw", "Automatycznie (jak w systemie)", "Jasny", "Ciemny"],
    language: "Język", primary: "Nawigacja główna", menu: "Menu", more: "Zobacz więcej", write: "Napisz do nas",
    read: "Czytaj analizę", all: "Wszystkie analizy", other: "Inne analizy", ask: "Zapytaj o ten kierunek",
    office: "Biuro", registry: "Dane rejestrowe", contactRoles: ["Prezes Zarządu", "Wiceprezes Zarządu"],
    regions: ["Polska", "Morze Północne", "Bałtyk i Skandynawia", "Morze Czarne i Śródziemne"], hubs: "węzły",
    home: "Surowce przemysłowe, rolne i chemiczne — od zweryfikowanego źródła.",
    headings: ["Pięć grup surowców, jeden standard weryfikacji.", "Od Opola po porty Bałtyku, Morza Północnego i Morza Czarnego.", "Notatki z rynku", "Rozmawiasz bezpośrednio z zarządem."],
    contact: "Porozmawiajmy o konkretnym ładunku.",
  },
  en: {
    insightsLead: "Short commentary on commodity markets, regulation and logistics.",
    coverageLead: "Registered office in Opole, execution through terminals and trade hubs in ten locations.",
    nav: ["Products", "Coverage", "Insights", "Contact"], theme: ["Theme", "Automatic (system)", "Light", "Dark"],
    language: "Language", primary: "Primary navigation", menu: "Menu", more: "See more", write: "Write to us",
    read: "Read the note", all: "All insights", other: "More insights", ask: "Ask about this line",
    office: "Office", registry: "Company details",
    regions: ["Poland", "North Sea", "Baltic & Scandinavia", "Black Sea & Mediterranean"], hubs: "hubs",
    home: "Industrial, agricultural and chemical raw materials — from a verified source.",
    headings: ["Five commodity groups, one verification standard.", "From Opole to the ports of the Baltic, North Sea and Black Sea.", "Market notes", "You speak directly with the management board."],
    contact: "Let’s talk about a specific cargo.",
  },
  uk: {
    insightsLead: "Короткі коментарі до змін на ринках сировини, у регулюванні та логістиці.",
    coverageLead: "Офіс в Ополі, виконання через термінали й торгові вузли в десяти локаціях.",
    nav: ["Напрями", "Географія", "Аналітика", "Контакти"], theme: ["Тема", "Автоматично (як у системі)", "Світла", "Темна"],
    language: "Мова", primary: "Основна навігація", menu: "Меню", more: "Детальніше", write: "Написати нам",
    read: "Читати", all: "Уся аналітика", other: "Інші матеріали", ask: "Запитати про цей напрям",
    office: "Офіс", registry: "Реєстраційні дані", contactRoles: ["Голова правління", "Заступник голови правління"],
    regions: ["Польща", "Північне море", "Балтика і Скандинавія", "Чорне й Середземне море"], hubs: "вузли",
    home: "Промислова, аграрна та хімічна сировина — від перевіреного джерела.",
    headings: ["П’ять груп сировини, один стандарт перевірки.", "Від Ополя до портів Балтики, Північного та Чорного морів.", "Нотатки з ринку", "Ви спілкуєтеся напряму з правлінням."],
    contact: "Поговорімо про конкретний вантаж.",
  },
  ru: {
    insightsLead: "Краткие комментарии о сырьевых рынках, регулировании и логистике.",
    coverageLead: "Офис в Ополе, исполнение через терминалы и торговые узлы в десяти местах.",
    nav: ["Направления", "География", "Аналитика", "Контакты"], theme: ["Тема", "Как в системе", "Светлая", "Тёмная"],
    language: "Язык", primary: "Основная навигация", menu: "Меню", more: "Подробнее", write: "Написать нам",
    read: "Читать", all: "Вся аналитика", other: "Другие материалы", ask: "Спросить об этом направлении",
    office: "Офис", registry: "Регистрационные данные", contactRoles: ["Председатель правления", "Заместитель председателя правления"],
    regions: ["Польша", "Северное море", "Балтика и Скандинавия", "Чёрное и Средиземное моря"], hubs: "узлы",
    home: "Промышленное, сельскохозяйственное и химическое сырьё из проверенного источника.",
    headings: ["Пять групп сырья, один стандарт проверки.", "От Ополе до портов Балтийского, Северного и Чёрного морей.", "Рыночные заметки", "Вы общаетесь напрямую с правлением."],
    contact: "Обсудим конкретный груз.",
  },
  de: {
    insightsLead: "Kurze Kommentare zu Rohstoffmärkten, Regulierung und Logistik.",
    coverageLead: "Sitz in Opole, Abwicklung über Terminals und Handelsknotenpunkte an zehn Standorten.",
    nav: ["Produkte", "Regionen", "Analysen", "Kontakt"], theme: ["Darstellung", "Systemeinstellung", "Hell", "Dunkel"],
    language: "Sprache", primary: "Hauptnavigation", menu: "Menü", more: "Mehr erfahren", write: "Schreiben Sie uns",
    read: "Analyse lesen", all: "Alle Analysen", other: "Weitere Analysen", ask: "Zu dieser Produktgruppe anfragen",
    office: "Büro", registry: "Unternehmensdaten", contactRoles: ["Vorstandsvorsitzender", "Stellvertretender Vorstandsvorsitzender"],
    regions: ["Polen", "Nordsee", "Ostsee und Skandinavien", "Schwarzes Meer und Mittelmeer"], hubs: "Knotenpunkte",
    home: "Industrielle, landwirtschaftliche und chemische Rohstoffe aus geprüfter Quelle.",
    headings: ["Fünf Rohstoffgruppen, ein Prüfstandard.", "Von Opole zu den Häfen an Ostsee, Nordsee und Schwarzem Meer.", "Marktnotizen", "Sie sprechen direkt mit dem Vorstand."],
    contact: "Sprechen wir über eine konkrete Lieferung.",
  },
  fr: {
    insightsLead: "Commentaires brefs sur les matières premières, la réglementation et la logistique.",
    coverageLead: "Siège à Opole, opérations via des terminaux et des plateformes commerciales dans dix lieux.",
    nav: ["Produits", "Couverture", "Analyses", "Contact"], theme: ["Thème", "Selon le système", "Clair", "Sombre"],
    language: "Langue", primary: "Navigation principale", menu: "Menu", more: "En savoir plus", write: "Écrivez-nous",
    read: "Lire l’analyse", all: "Toutes les analyses", other: "Autres analyses", ask: "Demander des informations sur cette gamme",
    office: "Bureau", registry: "Informations légales", contactRoles: ["Président du directoire", "Vice-président du directoire"],
    regions: ["Pologne", "Mer du Nord", "Baltique et Scandinavie", "Mer Noire et Méditerranée"], hubs: "plateformes",
    home: "Des matières premières industrielles, agricoles et chimiques de source vérifiée.",
    headings: ["Cinq familles de matières premières, un même standard de vérification.", "D’Opole aux ports de la Baltique, de la mer du Nord et de la mer Noire.", "Notes de marché", "Vous échangez directement avec la direction."],
    contact: "Parlons d’une cargaison précise.",
  },
  es: {
    insightsLead: "Comentarios breves sobre los mercados de materias primas, la regulación y la logística.",
    coverageLead: "Sede en Opole y operaciones a través de terminales y nodos comerciales en diez ubicaciones.",
    nav: ["Productos", "Cobertura", "Análisis", "Contacto"], theme: ["Tema", "Según el sistema", "Claro", "Oscuro"],
    language: "Idioma", primary: "Navegación principal", menu: "Menú", more: "Más información", write: "Escríbanos",
    read: "Leer el análisis", all: "Todos los análisis", other: "Otros análisis", ask: "Consultar sobre esta gama",
    office: "Oficina", registry: "Datos registrales", contactRoles: ["Presidente del consejo de administración", "Vicepresidente del consejo de administración"],
    regions: ["Polonia", "Mar del Norte", "Báltico y Escandinavia", "Mar Negro y Mediterráneo"], hubs: "nodos",
    home: "Materias primas industriales, agrícolas y químicas de origen verificado.",
    headings: ["Cinco grupos de materias primas, un estándar de verificación.", "De Opole a los puertos del Báltico, el mar del Norte y el mar Negro.", "Notas de mercado", "Habla directamente con la dirección."],
    contact: "Hablemos de un envío concreto.",
  },
};

export function brandLabels(lang) {
  return labels[lang] || labels.en;
}

// Product names from the design handoff and the corresponding public capability text.
// Decap's explicit items take precedence. An empty list suppresses the chips.
const defaultItems = {
  pl: [
    ["Surowy olej rzepakowy", "Surowy olej sojowy", "Techniczny olej rzepakowy", "Zużyty olej spożywczy (UCO)", "Soapstock", "Śruty oleiste", "Roślinne kwasy tłuszczowe"],
    ["Surowy olej talowy (CTO)", "Rafinowany olej talowy (RTO)", "Destylowany olej talowy (DTO)", "Kwasy tłuszczowe oleju talowego (TOFA)", "Mieszanki kwasów tłuszczowych"],
    ["Amoniak bezwodny", "Mocznik", "Chlorek potasu (MOP)", "Chemikalia azotowe", "Surowce nawozowe"],
    ["Talk", "Kaolin", "Skaleń", "Syenit nefelinowy", "Wypełniacze ceramiczne"],
    ["Olej opałowy", "VGO", "Oleje ciężkie", "Bio-nafta", "Oleje techniczne"],
  ],
  en: [
    ["Crude rapeseed oil", "Crude soybean oil", "Technical rapeseed oil", "Used cooking oil (UCO)", "Soapstock", "Oilseed meals", "Vegetable fatty acids"],
    ["Crude Tall Oil (CTO)", "Refined Tall Oil (RTO)", "Distilled Tall Oil (DTO)", "Tall Oil Fatty Acids (TOFA)", "Fatty-acid blends"],
    ["Anhydrous ammonia", "Urea", "Potassium chloride (MOP)", "Nitrogen chemicals", "Fertiliser raw materials"],
    ["Talc", "Kaolin", "Feldspar", "Nepheline syenite", "Ceramic fillers"],
    ["Fuel oil", "VGO", "Heavy oils", "Bio-naphtha", "Technical oils"],
  ],
  uk: [
    ["Сира ріпакова олія", "Сира соєва олія", "Технічна ріпакова олія", "Відпрацьована олія (UCO)", "Соапсток", "Шроти олійних культур", "Рослинні жирні кислоти"],
    ["Сира талова олія (CTO)", "Рафінована талова олія (RTO)", "Дистильована талова олія (DTO)", "Жирні кислоти талової олії (TOFA)", "Суміші жирних кислот"],
    ["Безводний аміак", "Карбамід", "Хлорид калію (MOP)", "Азотна хімія", "Сировина для добрив"],
    ["Тальк", "Каолін", "Польовий шпат", "Нефеліновий сієніт", "Керамічні наповнювачі"],
    ["Мазут", "VGO", "Важкі олії", "Біонафта", "Технічні олії"],
  ],
  ru: [
    ["Сырое рапсовое масло", "Сырое соевое масло", "Техническое рапсовое масло", "Отработанное пищевое масло (UCO)", "Соапсток", "Шроты масличных культур", "Растительные жирные кислоты"],
    ["Сырое талловое масло (CTO)", "Рафинированное талловое масло (RTO)", "Дистиллированное талловое масло (DTO)", "Жирные кислоты таллового масла (TOFA)", "Смеси жирных кислот"],
    ["Безводный аммиак", "Мочевина", "Хлорид калия (MOP)", "Азотные химикаты", "Сырьё для удобрений"],
    ["Тальк", "Каолин", "Полевой шпат", "Нефелиновый сиенит", "Керамические наполнители"],
    ["Мазут", "VGO", "Тяжёлые масла", "Бионефть", "Технические масла"],
  ],
  de: [
    ["Rohes Rapsöl", "Rohes Sojaöl", "Technisches Rapsöl", "Gebrauchtes Speiseöl (UCO)", "Soapstock", "Ölschrote", "Pflanzliche Fettsäuren"],
    ["Rohtallöl (CTO)", "Raffiniertes Tallöl (RTO)", "Destilliertes Tallöl (DTO)", "Tallölfettsäuren (TOFA)", "Fettsäuremischungen"],
    ["Wasserfreies Ammoniak", "Harnstoff", "Kaliumchlorid (MOP)", "Stickstoffchemikalien", "Düngemittel-Rohstoffe"],
    ["Talk", "Kaolin", "Feldspat", "Nephelin-Syenit", "Keramische Füllstoffe"],
    ["Schweröl", "VGO", "Schweröle", "Bio-Naphtha", "Technische Öle"],
  ],
  fr: [
    ["Huile de colza brute", "Huile de soja brute", "Huile de colza technique", "Huile de friture usagée (UCO)", "Soapstock", "Tourteaux oléagineux", "Acides gras végétaux"],
    ["Tall Oil brut (CTO)", "Tall Oil raffiné (RTO)", "Tall Oil distillé (DTO)", "Acides gras du Tall Oil (TOFA)", "Mélanges d’acides gras"],
    ["Ammoniac anhydre", "Urée", "Chlorure de potassium (MOP)", "Produits chimiques azotés", "Matières premières d’engrais"],
    ["Talc", "Kaolin", "Feldspath", "Syénite néphélinique", "Charges céramiques"],
    ["Fioul lourd", "VGO", "Huiles lourdes", "Bio-naphta", "Huiles techniques"],
  ],
  es: [
    ["Aceite de colza crudo", "Aceite de soja crudo", "Aceite técnico de colza", "Aceite de cocina usado (UCO)", "Soapstock", "Tortas oleaginosas", "Ácidos grasos vegetales"],
    ["Tall Oil crudo (CTO)", "Tall Oil refinado (RTO)", "Tall Oil destilado (DTO)", "Ácidos grasos de Tall Oil (TOFA)", "Mezclas de ácidos grasos"],
    ["Amoníaco anhidro", "Urea", "Cloruro de potasio (MOP)", "Productos químicos nitrogenados", "Materias primas de fertilizantes"],
    ["Talco", "Caolín", "Feldespato", "Sienita nefelínica", "Cargas cerámicas"],
    ["Fueloil", "VGO", "Aceites pesados", "Bio-nafta", "Aceites técnicos"],
  ],
};

export function brandProductItems(lang, number) {
  return defaultItems[lang]?.[Number(number) - 1] || [];
}
