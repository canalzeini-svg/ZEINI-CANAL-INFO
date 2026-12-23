export type SeedBroadcast = {
  id: string;
  title: string;
  showName: string;
  duration: string;
  publishedAt: string;
  isLive: boolean;
  viewers: string;
  presenter: string;
  rubric: string;
  thumbnail: string;
  summary: string;
  keyPoints: string[];
  sortOrder: number;
};

export type SeedArticle = {
  id: string;
  title: string;
  subtitle: string;
  rubric: string;
  author: string;
  location: string;
  publishedAt: string;
  publishedOrder: number;
  readTime: string;
  featured: boolean;
  image: string;
  imageCaption: string;
  content: string[];
  tags: string[];
};

export const BROADCASTS: SeedBroadcast[] = [
  {
    id: "v-live",
    title:
      "Le Grand Journal de ZEINI CANAL INFO — Édition Spéciale : « J’ai une nation qui m’attend »",
    showName: "DIRECT 24/7 • LE GRAND JOURNAL",
    duration: "EN DIRECT",
    publishedAt: "Diffusion en cours",
    isLive: true,
    viewers: "4 820 spectateurs",
    presenter: "Rédaction Centrale Zeini Canal Info",
    rubric: "Actualité locale",
    thumbnail:
      "https://images.pexels.com/photos/32287305/pexels-photo-32287305.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    summary:
      "Édition quotidienne d’information générale, correspondances régionales en direct, décryptage des enjeux humanitaires, éducatifs et économiques des territoires sahariens et sahéliens.",
    keyPoints: [
      "Correspondances en direct avec nos envoyés spéciaux et relais citoyens",
      "Dossier spécial : souveraineté hydrique et micro-centrales solaires dans les zones arides",
      "Entretien du soir : le rôle de la jeunesse instruite dans la reconstruction durable",
    ],
    sortOrder: 1,
  },
  {
    id: "v-debat",
    title:
      "Grand Débat : Jeunesse, éducation et responsabilité citoyenne face aux défis du siècle",
    showName: "J’AI UNE NATION QUI M’ATTEND",
    duration: "52:18",
    publishedAt: "Aujourd’hui • 18h00",
    isLive: false,
    viewers: "1080p HD",
    presenter: "Plateau Débat & Société",
    rubric: "Société & Nation",
    thumbnail:
      "https://images.pexels.com/photos/6878702/pexels-photo-6878702.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    summary:
      "Autour de la devise fondatrice de Zeini Canal Info, chercheurs, enseignants et entrepreneurs débattent des priorités concrètes : école, santé mobile, cohésion sociale et emploi local.",
    keyPoints: [
      "Former localement les techniciens de demain en énergie, santé et agronomie aride",
      "Créer des passerelles durables entre universités et communautés nomades et sédentaires",
      "Garantir une information vérifiée, digne et accessible dans toutes les langues nationales",
    ],
    sortOrder: 2,
  },
  {
    id: "v-tifinagh",
    title:
      "Documentaire : Tifinagh, mémoire gravée et modernité numérique des lettres sahariennes",
    showName: "VOIX & PATRIMOINE (ⵣⴰⵉⵏⵉ)",
    duration: "34:40",
    publishedAt: "Hier • 21h00",
    isLive: false,
    viewers: "1080p HD",
    presenter: "Unité Documentaires & Culture",
    rubric: "Culture & Tifinagh",
    thumbnail:
      "https://images.pexels.com/photos/35098986/pexels-photo-35098986.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    summary:
      "Des gravures rupestres millénaires aux claviers mobiles contemporains, comment la graphie Tifinagh demeure un vecteur vivant de savoir, de poésie et d’identité culturelle.",
    keyPoints: [
      "Rencontre avec des calligraphes, linguistes et développeurs d’outils pédagogiques",
      "Numérisation de manuscrits et recueils poétiques transmis de génération en génération",
      "Ateliers d’écriture et d’alphabétisation bilingue pour les jeunes générations",
    ],
    sortOrder: 3,
  },
  {
    id: "v-solaire",
    title:
      "Reportage Terrain : Quand l’énergie solaire transforme l’accès à l’eau potable et aux soins",
    showName: "TERRAIN & VÉRITÉ",
    duration: "26:12",
    publishedAt: "Il y a 2 jours",
    isLive: false,
    viewers: "1080p HD",
    presenter: "Équipe Grand Reportage",
    rubric: "Économie & Eau",
    thumbnail:
      "https://images.pexels.com/photos/39382227/pexels-photo-39382227.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    summary:
      "Immersion auprès des coopératives locales et ingénieurs hydrauliciens qui déploient des forages solaires autonomes, sécurisant la vie pastorale et le maraîchage oasien.",
    keyPoints: [
      "Réduction de 70 % des coûts d’exploitation par rapport aux groupes thermiques classiques",
      "Maintenance assurée par des jeunes techniciens formés au sein même des communes",
      "Impact direct sur la scolarisation des enfants et la santé maternelle",
    ],
    sortOrder: 4,
  },
];

export const ARTICLES: SeedArticle[] = [
  {
    id: "art-1",
    title:
      "« J’ai une nation qui m’attend » : pourquoi l’information de proximité redéfinit l’engagement citoyen",
    subtitle:
      "Face à la désinformation et à l’éloignement médiatique, ZEINI CANAL INFO place la rigueur journalistique, la parole du terrain et la transmission culturelle au cœur de sa mission.",
    rubric: "Société & Nation",
    author: "Rédaction Éditoriale Zeini Canal Info",
    location: "Bureau Central",
    publishedAt: "Il y a 2 heures",
    publishedOrder: 1,
    readTime: "5 min de lecture",
    featured: true,
    image:
      "https://images.pexels.com/photos/10014846/pexels-photo-10014846.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    imageCaption:
      "Crépuscule sur les grands espaces sahariens — relier chaque communauté à une information fiable et respectueuse.",
    content: [
      "Informer ne consiste pas seulement à relayer l’immédiateté des événements : c’est avant tout rendre visible le quotidien, les aspirations et l’intelligence collective de populations trop souvent réduites au silence ou aux clichés.",
      "À travers sa devise officielle — « J’ai une nation qui m’attend » —, ZEINI CANAL INFO affirme une responsabilité éditoriale claire : offrir un espace médiatique rigoureux où les enjeux d’éducation, d’accès à l’eau, de santé, de paix civile et de sauvegarde du patrimoine trouvent un écho fidèle.",
      "En conjuguant le français, les langues maternelles de l’espace sahélo-saharien et l’héritage graphique du Tifinagh, la chaîne tisse un trait d’union permanent entre les terroirs et la diaspora à travers le monde.",
      "Chaque semaine, nos correspondants, chroniqueurs et invités documentent les initiatives concrètes portées par les femmes, les jeunes diplômés, les artisans et les acteurs communautaires qui bâtissent l’avenir avec dignité.",
    ],
    tags: ["Éditorial", "Médias", "Citoyenneté", "Zeini Canal Info"],
  },
  {
    id: "art-2",
    title:
      "Hydraulique solaire et résilience pastorale : une révolution silencieuse au cœur des vallées arides",
    subtitle:
      "De nouveaux points d’eau photovoltaïques gérés par des comités locaux sécurisent les parcours pastoraux et dynamisent les cultures maraîchères familiales.",
    rubric: "Économie & Eau",
    author: "Pôle Économie & Développement",
    location: "Grand Sahara",
    publishedAt: "Il y a 4 heures",
    publishedOrder: 2,
    readTime: "6 min de lecture",
    featured: false,
    image:
      "https://images.pexels.com/photos/38398331/pexels-photo-38398331.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    imageCaption:
      "Mobilité quotidienne et adaptation économique au sein des localités sahariennes.",
    content: [
      "L’eau demeure la clé de voûte de toute stabilité économique et sociale dans les régions arides et semi-arides. Ces dernières années, la baisse du coût des panneaux photovoltaïques combinée au savoir-faire d’ingénieurs locaux a permis de transformer durablement la carte hydraulique de nombreuses vallées.",
      "Contrairement aux équipements dépendants d’un approvisionnement coûteux en carburant, les stations solaires de nouvelle génération fonctionnent en autonomie complète du lever au coucher du soleil, stockant l’eau dans des châteaux surélevés plutôt que dans des batteries fragiles.",
      "Autour de chaque forage réhabilité, des périmètres maraîchers féminins voient le jour, renforçant la souveraineté alimentaire locale tout en créant des revenus réguliers pour les familles.",
    ],
    tags: ["Eau potable", "Énergie solaire", "Économie rurale", "Résilience"],
  },
  {
    id: "art-3",
    title:
      "Écoles connectées et pédagogie bilingue : donner aux enfants les clés du monde sans déracinement",
    subtitle:
      "Des mallettes numériques hors-ligne alimentées à l’énergie solaire permettent aux élèves des zones éloignées d’accéder à des milliers d’ouvrages scientifiques et littéraires.",
    rubric: "Société & Nation",
    author: "Cellule Éducation & Jeunesse",
    location: "Sahel Central",
    publishedAt: "Il y a 7 heures",
    publishedOrder: 3,
    readTime: "4 min de lecture",
    featured: false,
    image:
      "https://images.pexels.com/photos/36467846/pexels-photo-36467846.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    imageCaption:
      "L’investissement dans l’instruction primaire et secondaire demeure la première attente des familles.",
    content: [
      "Comment garantir l’égalité des chances scolaires lorsque les infrastructures réseau font défaut ? Plusieurs collectifs d’enseignants et d’informaticiens déploient désormais des serveurs éducatifs compacts capables de diffuser en Wi-Fi local des encyclopédies, des cours de mathématiques et des contes patrimoniaux.",
      "Les retours des équipes pédagogiques sont unanimes : lorsque l’enfant retrouve à la fois la rigueur des sciences universelles et le respect de sa langue maternelle, le taux d’assiduité progresse nettement.",
      "ZEINI CANAL INFO consacre chaque mercredi une chronique dédiée aux initiatives éducatives reproductibles à faible coût par les collectivités et associations.",
    ],
    tags: ["Éducation", "Jeunesse", "Numérique", "Pédagogie"],
  },
  {
    id: "art-4",
    title:
      "Patrimoine vivant : l’essor de l’édition numérique en caractères Tifinagh auprès de la jeune génération",
    subtitle:
      "Applications mobiles, typographies standardisées Unicode et ateliers de poésie : une jeunesse créative s’approprie son patrimoine écrit sur tous les écrans.",
    rubric: "Culture & Tifinagh",
    author: "Rédaction Culture & Patrimoine",
    location: "Agadez • Tamanrasset • Tombouctou",
    publishedAt: "Hier",
    publishedOrder: 4,
    readTime: "5 min de lecture",
    featured: false,
    image:
      "https://images.pexels.com/photos/9351229/pexels-photo-9351229.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    imageCaption:
      "La transmission culturelle conjugue mémoire ancestrale et outils de communication contemporains.",
    content: [
      "Longtemps cantonnée aux gravures, à l’artisanat d’art et aux correspondances familiales, l’écriture Tifinagh connaît aujourd’hui une vitalité remarquable dans l’écosystème numérique.",
      "Grâce à l’intégration des blocs Unicode et à l’engagement de linguistes, de graphistes et de médias citoyens tels que ZEINI CANAL INFO, l’affichage bilingue sur les réseaux d’information devient une réalité quotidienne.",
      "Au-delà du symbole identitaire, cette dynamique favorise la sauvegarde de milliers de proverbes, de récits historiques et de traités de médecine traditionnelle et d’astronomie pastorale.",
    ],
    tags: ["Tifinagh", "Culture", "Langues", "Histoire orale"],
  },
  {
    id: "art-5",
    title:
      "Médecine mobile et télésanté : le réseau solidaire des praticiens de la diaspora s’élargit",
    subtitle:
      "Cardiologues, pédiatres et sages-femmes coordonnent des consultations à distance et des campagnes annuelles de soins gratuits en partenariat avec les dispensaires locaux.",
    rubric: "Diaspora & Jeunesse",
    author: "Bureau Diaspora & Solidarité",
    location: "International",
    publishedAt: "Hier",
    publishedOrder: 5,
    readTime: "4 min de lecture",
    featured: false,
    image:
      "https://images.pexels.com/photos/6144023/pexels-photo-6144023.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    imageCaption:
      "Entretien en studio avec les coordinateurs du réseau médical solidaire.",
    content: [
      "À des milliers de kilomètres de leur terre natale, des centaines de professionnels de santé restent quotidiennement mobilisés pour appuyer leurs confrères exerçant dans des structures médicales isolées.",
      "À l’aide d’échographes portables et de liaisons satellitaires basse consommation, des diagnostics spécialisés peuvent désormais être partagés en moins de trente minutes.",
      "Une illustration concrète de l’esprit qui anime la devise « J’ai une nation qui m’attend » : transformer chaque compétence acquise en levier d’utilité collective.",
    ],
    tags: ["Santé", "Diaspora", "Télémédecine", "Solidarité"],
  },
  {
    id: "art-6",
    title:
      "Routes transsahariennes et commerce régional : les nouveaux pôles logistiques en débat",
    subtitle:
      "Entre modernisation des corridors routiers, énergies renouvelables et entrepreneuriat des jeunes, les échanges Nord-Sud se réinventent.",
    rubric: "Actualité locale",
    author: "Desk Géopolitique & Économie",
    location: "Corridor Transsaharien",
    publishedAt: "Il y a 2 jours",
    publishedOrder: 6,
    readTime: "7 min de lecture",
    featured: false,
    image:
      "https://images.pexels.com/photos/14601012/pexels-photo-14601012.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
    imageCaption:
      "Infrastructures modernes et intégration économique régionale au cœur des analyses.",
    content: [
      "Historiquement carrefour d’échanges culturels et commerciaux entre l’Afrique du Nord et l’Afrique subsaharienne, l’espace saharo-sahélien attire de nouveaux projets d’infrastructures routières, énergétiques et numériques.",
      "Les économistes interrogés par ZEINI CANAL INFO soulignent toutefois une condition essentielle à la réussite de ces corridors : l’inclusion directe des populations riveraines dans les emplois, la logistique et la transformation locale.",
      "Notre dossier complet examine les perspectives ouvertes par le déploiement de la fibre optique transsaharienne pour les jeunes entreprises de services numériques.",
    ],
    tags: ["Actualité locale", "Commerce", "Infrastructures", "Analyse"],
  },
];

export const TICKER = [
  {
    badge: "EN DIRECT • ÉDITION SPÉCIALE",
    urgent: true,
    text: "ZEINI CANAL INFO : Suivez notre grand journal bilingue consacré aux initiatives citoyennes, à l’accès à l’eau et à la jeunesse sahélo-saharienne.",
    sortOrder: 1,
  },
  {
    badge: "19:45 • ÉDUCATION",
    urgent: false,
    text: "Numérisation et enseignement multilingue : quinze nouveaux centres communautaires équipés de bibliothèques numériques solaires.",
    sortOrder: 2,
  },
  {
    badge: "18:30 • ÉNERGIE & EAU",
    urgent: false,
    text: "Hydraulique pastorale : mise en service de nouvelles stations de pompage photovoltaïque autonomes sur les axes transhumants.",
    sortOrder: 3,
  },
  {
    badge: "17:15 • CULTURE & PATRIMOINE",
    urgent: false,
    text: "Transmission de l’écriture Tifinagh et archives orales : lancement d’un programme de collecte auprès des poètes et historiens traditionnels.",
    sortOrder: 4,
  },
  {
    badge: "16:05 • DIASPORA",
    urgent: false,
    text: "Forum « J’ai une nation qui m’attend » : médecins, ingénieurs et enseignants de la diaspora coordonnent leurs missions terrain.",
    sortOrder: 5,
  },
];

export const SCHEDULE = [
  {
    timeLabel: "🕒 07:00",
    title: "Matinale Info — Le Réveil de la Nation",
    description: "Direct • Journal & Invité du matin",
    sortOrder: 1,
  },
  {
    timeLabel: "🕒 12:30",
    title: "Édition de la Mi-Journée (Français / Tamasheq)",
    description: "Bulletin bilingue & Correspondants",
    sortOrder: 2,
  },
  {
    timeLabel: "🕒 16:00",
    title: "Terrain & Vérité — Le Magazine des Régions",
    description: "Reportage immersif & Décryptage",
    sortOrder: 3,
  },
  {
    timeLabel: "🕒 19:00",
    title: "Voix & Patrimoine (ⵣⴰⵉⵏⵉ)",
    description: "Culture, histoire orale, Tifinagh & lettres",
    sortOrder: 4,
  },
  {
    timeLabel: "🕒 20:00",
    title: "Le Grand 20H de ZEINI CANAL INFO",
    description: "Grande édition du soir en direct",
    sortOrder: 5,
  },
  {
    timeLabel: "🕒 21:15",
    title: "J’ai une nation qui m’attend — Le Grand Entretien",
    description: "Débat citoyen, prospective & diaspora",
    sortOrder: 6,
  },
];

export const RUBRICS = [
  "Tout",
  "Actualité locale",
  "Société & Nation",
  "Culture & Tifinagh",
  "Économie & Eau",
  "Diaspora & Jeunesse",
];

export type SeedArticleType = {
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
};

/** Classement des types d'informations (comme les rubriques d'un média). */
export const ARTICLE_TYPES: SeedArticleType[] = [
  { name: "Actualité", slug: "actualite", description: "Informations du jour, brèves et faits marquants.", icon: "📰", color: "#077EC0", sortOrder: 1 },
  { name: "Reportage", slug: "reportage", description: "Enquêtes et reportages de terrain.", icon: "🎥", color: "#DC2626", sortOrder: 2 },
  { name: "Grand Dossier", slug: "grand-dossier", description: "Analyses approfondies et dossiers thématiques.", icon: "📁", color: "#062A4E", sortOrder: 3 },
  { name: "Interview", slug: "interview", description: "Entretiens exclusifs avec les acteurs de la société.", icon: "🎙️", color: "#7C3AED", sortOrder: 4 },
  { name: "Éditorial", slug: "editorial", description: "Prises de position et tribunes de la rédaction.", icon: "✍️", color: "#B45309", sortOrder: 5 },
  { name: "Communiqué", slug: "communique", description: "Annonces officielles et déclarations.", icon: "📢", color: "#059669", sortOrder: 6 },
  { name: "Culture & Patrimoine", slug: "culture-patrimoine", description: "Culture, histoire, Tifinagh et patrimoine vivant.", icon: "🎭", color: "#DB2777", sortOrder: 7 },
  { name: "Économie", slug: "economie", description: "Économie, eau, énergie et développement.", icon: "💰", color: "#0D9488", sortOrder: 8 },
  { name: "Société", slug: "societe", description: "Vie sociale, éducation et vie quotidienne.", icon: "👥", color: "#2563EB", sortOrder: 9 },
  { name: "Santé", slug: "sante", description: "Santé, médecine mobile et bien-être.", icon: "🏥", color: "#E11D48", sortOrder: 10 },
  { name: "Éducation", slug: "education", description: "Écoles, jeunesse et formation.", icon: "🎓", color: "#65A30D", sortOrder: 11 },
  { name: "Sport", slug: "sport", description: "Sport et activités physiques.", icon: "⚽", color: "#EA580C", sortOrder: 12 },
];

/** Type attribué à chaque article de démonstration (par slug). */
export const ARTICLE_TYPE_BY_ID: Record<string, string> = {
  "art-1": "editorial",
  "art-2": "reportage",
  "art-3": "actualite",
  "art-4": "culture-patrimoine",
  "art-5": "interview",
  "art-6": "grand-dossier",
};

/**
 * Compte propriétaire (premier administrateur).
 * Le mot de passe est stocké haché (scrypt) — jamais en clair.
 * Le propriétaire ajoute ensuite les autres administrateurs depuis /admin.
 */
export const OWNER_ADMIN = {
  email: "canalzeini@gmail.com",
  passwordHash:
    "88e09ee7171b86ec78853dde6b775e8a:5338c51625a570428ae34d4f4670b391816d5a915fd051bb8d1f5083697cfdf3b01561e9e6093b25490171674dfa0c374efd27fc78dcc3e2e53427de062cc095",
  role: "owner",
};
