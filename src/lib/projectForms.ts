/**
 * Структурні анкети проєктів (за ТЗ замовника): набір полів + вид звернення. Заявка потрапляє в адмінку «Пропозиції»
 * (project_suggestions) у вигляді «[Назва розділу] Поле: значення | …». Грошей система не рухає.
 * Підписи: projects.f.<форма>.title, projects.fld.<поле>, projects.fopt.<поле>.<значення>, projects.fh.<заголовок>.
 * Модуль без залежностей: безпечний і на клієнті, і на сервері.
 */
export type FieldType = 'text' | 'area' | 'tel' | 'email' | 'date' | 'num' | 'sel';
export interface FieldDef { t: FieldType; opts?: string[] }
export type FormKind = 'request' | 'consult' | 'suggestion' | 'complaint' | 'specialist' | 'market';
export interface FormDef {
  kind: FormKind;
  /** Поле з «*» обов'язкове; «#назва» — заголовок підгрупи; «photos» — додавання до 3 фото */
  fields: string[];
  /** Після заголовка показати пояснення projects.fnote.<ключ> */
  note?: string;
  /** Багатокрокова анкета: кожен «#заголовок» — окремий крок, наприкінці перегляд і підтвердження */
  wizard?: boolean;
}

const YN = ['yes', 'no'];
export const FIELDS: Record<string, FieldDef> = {
  name: { t: 'text' }, phone: { t: 'tel' }, email: { t: 'email' },
  country: { t: 'text' }, region: { t: 'text' }, city: { t: 'text' }, address: { t: 'text' },
  desc: { t: 'area' }, what: { t: 'area' }, text: { t: 'area' }, exp: { t: 'area' }, services: { t: 'area' }, character: { t: 'area' }, care: { t: 'area' }, routes: { t: 'area' }, categories: { t: 'area' }, delivery: { t: 'area' }, goal: { t: 'area' }, resources: { t: 'area' },
  date: { t: 'date' }, dateFrom: { t: 'date' }, dateTo: { t: 'date' }, back: { t: 'date' },
  title: { t: 'text' }, budget: { t: 'text' }, deadline: { t: 'text' }, term: { t: 'text' }, site: { t: 'text' }, company: { t: 'text' }, price: { t: 'text' }, schedule: { t: 'text' },
  direction: { t: 'text' }, specialty: { t: 'text' }, education: { t: 'text' }, languagePairs: { t: 'text' }, srcLang: { t: 'text' }, dstLang: { t: 'text' }, docType: { t: 'text' },
  pet: { t: 'text' }, age: { t: 'text' }, medical: { t: 'text' }, from: { t: 'text' }, to: { t: 'text' }, class: { t: 'text' }, baggage: { t: 'text' }, ages: { t: 'text' }, purpose: { t: 'text' }, countries: { t: 'text' }, hotel: { t: 'text' }, children: { t: 'text' },
  car: { t: 'text' }, jobWanted: { t: 'text' }, salary: { t: 'text' }, startWhen: { t: 'text' }, volumes: { t: 'text' }, terms: { t: 'text' }, buy: { t: 'text' }, product: { t: 'text' }, amount: { t: 'text' },
  shopName: { t: 'text' }, products: { t: 'text' }, cargo: { t: 'text' }, org: { t: 'text' }, proof: { t: 'text' }, report: { t: 'text' }, parent: { t: 'text' }, exportCountries: { t: 'text' },
  adults: { t: 'num' }, days: { t: 'num' }, count: { t: 'num' },
  bizCat: { t: 'area' }, social: { t: 'text' }, coverage: { t: 'text' }, weight: { t: 'text' }, size: { t: 'text' }, yearFrom: { t: 'text' }, yearTo: { t: 'text' }, mileage: { t: 'text' }, rooms: { t: 'text' },
  gearbox: { t: 'sel', opts: ['any', 'manual', 'automatic'] },
  fuelType: { t: 'sel', opts: ['any', 'petrol', 'diesel', 'gas', 'hybrid', 'electric'] },
  bodyKind: { t: 'sel', opts: ['any', 'sedan', 'hatchback', 'wagon', 'suv', 'minivan', 'coupe', 'pickup'] },
  cargoKind: { t: 'sel', opts: ['food', 'things', 'documents', 'other'] },
  tempMode: { t: 'sel', opts: ['none', 'cool', 'frozen', 'warm'] },
  propDeal: { t: 'sel', opts: ['buy', 'rent'] },
  propKind: { t: 'sel', opts: ['apartment', 'house', 'land', 'commercial', 'garage', 'any'] },
  marketKind: { t: 'sel', opts: ['any', 'primary', 'secondary'] },
  location: { t: 'sel', opts: ['ua', 'abroad'] },
  activity: { t: 'sel', opts: ['producer', 'seller', 'shopOwner', 'farm', 'master', 'other'] },
  productKind: { t: 'sel', opts: ['food', 'meatDairy', 'fish', 'sweets', 'drinks', 'textile', 'souvenirs', 'other'] },
  exportDocs: { t: 'sel', opts: ['yes', 'no', 'partly'] }, exportExp: { t: 'sel', opts: YN }, hasStore: { t: 'sel', opts: YN }, sellsUa: { t: 'sel', opts: YN },
  restKind: { t: 'sel', opts: ['sea', 'family', 'romantic', 'excursion', 'active', 'mountain', 'other'] },
  need: { t: 'sel', opts: ['services', 'goods', 'suppliers', 'staff', 'export', 'purchases', 'other'] },
  freq: { t: 'sel', opts: ['once', 'regular'] },
  supplier: { t: 'sel', opts: ['local', 'abroad', 'any'] },
  export: { t: 'sel', opts: YN },
  format: { t: 'sel', opts: ['online', 'offline', 'both'] },
  official: { t: 'sel', opts: YN },
  storeKind: { t: 'sel', opts: ['store', 'warehouse'] },
  deptType: { t: 'sel', opts: ['main', 'sub'] },
  placeLevel: { t: 'sel', opts: ['country', 'region', 'city', 'breed'] },
  prodForm: { t: 'sel', opts: ['fresh', 'frozen', 'processed', 'dried', 'other'] },
  farmName: { t: 'text' }, productName: { t: 'text' }, category: { t: 'text' }, sort: { t: 'text' }, quality: { t: 'text' }, volume: { t: 'text' }, minBatch: { t: 'text' }, readyPeriod: { t: 'text' },
  marketWhere: { t: 'area' }, buyers: { t: 'area' }, transport: { t: 'text' }, temp: { t: 'text' }, payTerms: { t: 'text' }, contactPerson: { t: 'text' }, sphere: { t: 'text' }, source: { t: 'text' }, comment: { t: 'area' },
  languages: { t: 'text' }, help: { t: 'area' }, area: { t: 'text' }, season: { t: 'text' }, supply: { t: 'text' }, buyer: { t: 'text' },
  regDocNumber: { t: 'text' },
  applicant: { t: 'sel', opts: ['person', 'entrepreneur', 'ngo', 'fund', 'veteran', 'other'] },
  skills: { t: 'area' }, portfolio: { t: 'text' }, devices: { t: 'text' }, want: { t: 'area' }, wishes: { t: 'area' }, consent: { t: 'sel', opts: YN },
  profession: { t: 'text' }, bio: { t: 'area' }, merit: { t: 'area' }, evidence: { t: 'area' }, witnesses: { t: 'area' }, recordValue: { t: 'text' }, recordDate: { t: 'date' }, place: { t: 'text' },
  offerKind: { t: 'sel', opts: ['land', 'house', 'village', 'farm', 'program'] }, termsKind: { t: 'sel', opts: ['free', 'preferential', 'rent', 'buy'] },
  needs: { t: 'area' }, topic: { t: 'text' }, orgType: { t: 'sel', opts: ['organization', 'business', 'team', 'person', 'community'] }, regions: { t: 'text' }, seeking: { t: 'area' },
  live: { t: 'sel', opts: YN }, teach: { t: 'sel', opts: YN }, seekingKind: { t: 'text' },
  courseKind: { t: 'sel', opts: ['amateur', 'certified'] },
  district: { t: 'text' }, duration: { t: 'text' }, interests: { t: 'area' }, item: { t: 'text' },
};

const P = ['phone*'];
const base = (kind: FormKind, ...fields: string[]): FormDef => ({ kind, fields });
const ORG = ['name*', 'country*', 'region', 'city*', 'exp', 'resources', 'site', 'phone*'];

export const FORMS: Record<string, FormDef> = {
  // Загальні
  consult: base('consult', 'name', 'country', 'city', 'desc*', ...P),
  join: base('request', 'name*', 'country*', 'region', 'city*', 'exp*', 'desc', 'social', ...P),
  service: base('request', 'desc*', 'country*', 'city*', 'date', ...P),
  training: base('request', 'desc*', 'country', 'city', 'format', ...P),
  newDirection: base('suggestion', 'title*', 'desc*', 'country', 'phone'),
  referralApply: base('request', 'name*', 'country*', 'region', 'city', 'count', 'desc', ...P),
  communityApply: base('request', 'name*', 'country*', 'region*', 'district', 'city*', 'count*', 'desc*', 'help', ...P),
  partnerApply: base('request', 'name*', 'company*', 'country*', 'region', 'city', 'desc*', 'site', 'social', 'photos', ...P),
  shopApply: base('request', 'shopName*', 'country*', 'region', 'categories', 'desc*', 'site', 'delivery', 'photos', ...P),
  carrierAdd: base('request', 'name*', 'country*', 'city*', 'routes*', 'cargo', 'schedule', 'price', 'photos', ...P),
  becomeSpecialist: base('specialist', 'name*', 'country*', 'city*', 'specialty*', 'exp*', 'services', 'price', 'site', 'social', 'photos', ...P),
  addSection: base('suggestion', 'title*', 'deptType*', 'parent', 'desc*', 'categories', 'country', 'city', 'photos', ...P),
  addDept: base('suggestion', 'title*', 'deptType*', 'parent', 'desc*', 'categories', 'country', 'city', 'photos', ...P),
  addPlace: base('request', 'placeLevel*', 'title*', 'desc', 'phone'),
  serviceRequest: base('request', 'country*', 'city', 'company', 'desc*', 'freq', 'deadline', ...P),
  bizHelp: base('request', 'company*', 'country*', 'city*', 'need*', 'desc*', ...P),
  // Помічник на годину
  masterApply: base('specialist', 'name*', 'country*', 'region', 'city*', 'direction*', 'services', 'exp', 'social', 'photos', ...P),
  orderWork: base('request', 'what*', 'country', 'city*', 'address', 'date', 'budget', 'photos', ...P),
  offerWork: base('request', 'desc*', 'price', 'schedule', ...P),
  rentRequest: base('request', 'title*', 'date', 'term', ...P),
  // Робота
  jobSeeker: base('request', 'name*', 'phone*', 'country*', 'region*', 'city', 'jobWanted*', 'salary', 'schedule', 'exp*', 'startWhen', 'desc'),
  // Автосалон
  carPick: base('request', 'country*', 'region', 'car*', 'yearFrom', 'yearTo', 'gearbox', 'fuelType', 'bodyKind', 'mileage', 'budget*', 'desc', ...P),
  carRentRequest: base('request', 'country*', 'region', 'car*', 'gearbox', 'fuelType', 'bodyKind', 'date', 'term', 'budget', 'desc', ...P),
  // Крамниця
  partnerStore: base('request', 'storeKind*', 'name*', 'country*', 'region', 'city*', 'address', 'desc*', 'products*', 'social', 'photos', ...P),
  partnerShop: base('request', 'name*', 'country*', 'region', 'city*', 'address', 'desc*', 'products*', 'social', 'photos', ...P),
  partnerWarehouse: base('request', 'name*', 'country*', 'region', 'city*', 'address', 'desc*', 'products*', 'social', 'photos', ...P),
  // Доставка: анкета як у «Нової пошти» — звідки/куди, вага й обʼєм, що всередині, температурний режим
  deliveryRequest: base('request', 'from*', 'to*', 'weight*', 'size', 'cargoKind*', 'cargo', 'tempMode', 'date', 'desc', ...P),
  // Нерухомість: заявка на підбір (оголошення подаються окремо)
  pickProperty: base('request', 'propDeal*', 'propKind*', 'country*', 'city*', 'district', 'budget*', 'marketKind', 'area', 'rooms', 'desc', ...P),
  // Бізнес офлайн / онлайн: коротка заявка адміністратору (докладну анкету адміністратор надішле сам)
  bizOfflineApply: base('request', 'name*', 'country*', 'region*', 'city*', 'address*', 'bizCat*', 'desc*', 'social', ...P),
  bizOnlineApply: base('request', 'name*', 'country*', 'coverage*', 'bizCat*', 'desc*', 'site', 'social', ...P),
  // Бізнес під ключ
  partnerSearch: base('request', 'country*', 'city', 'company*', 'buy*', 'desc*', 'volumes', 'freq', 'supplier', ...P),
  marketSearch: base('market', 'product*', 'volumes', 'countries*', 'export', 'terms', 'desc', ...P),
  // Інвестиції
  investApply: base('request', 'name*', 'country', 'amount*', 'desc*', ...P),
  projectContact: base('consult', 'desc*', ...P),
  // Перекладач
  translateRequest: base('request', 'srcLang*', 'dstLang*', 'docType', 'desc*', 'deadline', ...P),
  translateOfficial: { kind: 'request', fields: ['srcLang*', 'dstLang*', 'docType*', 'country', 'text*', 'deadline', ...P], note: 'privacy' },
  translateDocs: { kind: 'request', fields: ['srcLang*', 'dstLang*', 'docType*', 'text*', 'deadline', ...P], note: 'privacy' },
  translateText: { kind: 'request', fields: ['srcLang*', 'dstLang*', 'text*', 'deadline', ...P], note: 'privacy' },
  newLanguage: base('suggestion', 'title*', 'desc', 'phone'),
  becomeTranslator: base('specialist', 'name*', 'country*', 'city', 'languagePairs*', 'education', 'exp*', 'direction', 'format', 'price', 'official', 'photos', ...P),
  // Турагентство
  tourRequest: base('request', 'country*', 'from*', 'date*', 'adults*', 'children', 'budget', 'desc', ...P),
  seatRequest: base('request', 'adults*', 'from', 'desc', ...P),
  askOrganizer: base('consult', 'desc*', 'phone'),
  bookTour: base('request', 'date', 'adults', 'from', 'desc', ...P),
  checkSeats: base('consult', 'date', 'desc*', ...P),
  pickRest: base('request', 'countries*', 'from*', 'dateFrom*', 'days', 'adults*', 'children', 'budget*', 'restKind', 'hotel', 'desc', ...P),
  ticketRequest: base('request', 'from*', 'to*', 'date*', 'back', 'adults*', 'class', 'baggage', ...P),
  insuranceRequest: base('request', 'country*', 'dateFrom*', 'dateTo*', 'count*', 'ages*', 'purpose', 'desc', ...P),
  becomeAgent: base('specialist', 'name*', 'country*', 'city', 'exp*', 'direction*', 'desc', ...P),
  becomeOrganizer: base('request', 'name*', 'country*', 'city*', 'exp*', 'desc*', ...P),
  // Зоомагазин
  lesson: base('request', 'pet*', 'desc*', 'city', 'format', ...P),
  appointment: base('request', 'pet*', 'desc*', 'date', 'city', ...P),
  groomRequest: base('request', 'pet*', 'country*', 'city*', 'date', 'desc', ...P),
  sittingRequest: base('request', 'pet*', 'age', 'country*', 'city*', 'dateFrom*', 'dateTo*', 'character', 'care', 'medical', ...P),
  walkRequest: base('request', 'pet*', 'country*', 'city*', 'schedule*', 'desc', ...P),
  bookPlace: base('request', 'pet*', 'dateFrom*', 'dateTo*', 'desc', ...P),
  petTransport: base('request', 'from*', 'to*', 'pet*', 'date', 'desc', ...P),
  volunteer: base('request', 'desc*', 'country', 'city', ...P),
  charityPropose: base('suggestion', 'org*', 'goal*', 'country', 'city', 'proof', 'report', ...P),
  // Антикварна лавка
  appraisalRequest: base('request', 'item*', 'country*', 'city', 'desc*', 'format', 'photos', ...P),
  // Клуби за інтересами
  joinClub: base('request', 'name*', 'country*', 'region', 'city*', 'district', 'interests', 'photos', ...P),
  becomeBlogger: base('specialist', 'name*', 'country', 'city', 'site*', 'desc*', 'photos', ...P),
  offerCourse: base('request', 'title*', 'courseKind*', 'format', 'duration', 'price', 'terms', 'site', 'desc*', 'photos', ...P),
  newClub: base('suggestion', 'title*', 'desc*', 'country', 'city', 'phone'),
  // Знайомства, містика, гранти, краса, варті уваги, медіамережа, кооперативи, застосунки, відбудова
  participate: base('request', 'name*', 'age*', 'country*', 'city*', 'format', 'wishes', ...P),
  dateRequest: base('request', 'name*', 'age', 'country*', 'city*', 'format', 'wishes*', ...P),
  hostApply: base('specialist', 'name*', 'country*', 'city', 'site', 'desc*', 'photos', ...P),
  teamApply: base('request', 'name*', 'country*', 'city', 'want*', 'help', ...P),
  specialistApply: base('specialist', 'name*', 'country*', 'city', 'direction*', 'exp', 'services*', 'site', 'live', 'teach', 'format', 'photos', ...P),
  grantWrite: base('request', 'name*', 'applicant*', 'direction*', 'desc*', 'help*', ...P),
  grantIdea: base('request', 'name*', 'applicant*', 'direction*', 'desc*', 'help', ...P),
  grantFind: base('request', 'name*', 'applicant*', 'direction*', 'desc*', 'help', ...P),
  grantOrg: base('request', 'name*', 'applicant*', 'direction*', 'desc*', 'help', ...P),
  grantConsult: base('request', 'name*', 'applicant', 'direction', 'desc*', 'help', ...P),
  addGrant: base('suggestion', 'title*', 'country*', 'desc*', 'site', 'amount', 'deadline', 'phone'),
  grantSpecialist: base('specialist', 'name*', 'country', 'specialty*', 'services*', 'exp', 'site', ...P),
  addSuccess: base('suggestion', 'title*', 'desc*', 'amount', 'org', 'phone'),
  applyCourse: base('request', 'name*', 'title*', 'format', ...P),
  createGroup: base('request', 'title*', 'courseKind', 'format', 'desc*', ...P),
  nominate: base('suggestion', 'name*', 'country*', 'city', 'profession*', 'bio*', 'merit*', 'photos', 'consent*', 'phone*'),
  nominateOther: base('suggestion', 'name*', 'country*', 'city', 'profession*', 'bio*', 'merit*', 'photos', 'consent*', 'phone*'),
  recordApply: base('suggestion', 'name*', 'country*', 'city', 'title*', 'category', 'desc*', 'recordDate', 'place', 'recordValue', 'evidence', 'witnesses', 'photos', 'consent*', 'phone*'),
  recordOther: base('suggestion', 'name*', 'country*', 'city', 'title*', 'category', 'desc*', 'recordDate', 'place', 'recordValue', 'evidence', 'witnesses', 'photos', 'consent*', 'phone*'),
  joinTeam: base('specialist', 'name*', 'country*', 'city', 'specialty*', 'exp', 'skills', 'portfolio', 'site', ...P),
  becomeAuthor: base('specialist', 'name*', 'country*', 'city', 'topic', 'site', 'desc*', 'photos', ...P),
  joinProject: base('request', 'name*', 'skills*', 'exp', 'country', ...P),
  proposeProject: base('suggestion', 'title*', 'country*', 'city', 'desc*', 'needs', 'phone*'),
  addOpportunity: base('request', 'country*', 'city*', 'offerKind*', 'title*', 'desc*', 'termsKind', 'site*', 'photos', ...P),
  createTeam: base('request', 'title*', 'direction*', 'country*', 'desc*', ...P),
  becomeTester: base('specialist', 'name*', 'country*', 'city', 'devices*', 'want', 'exp', 'format', ...P),
  devApply: base('specialist', 'name*', 'country*', 'city', 'specialty*', 'skills*', 'exp', 'portfolio', 'format', ...P),
  proposeCoop: base('request', 'org*', 'country*', 'direction*', 'help*', 'seeking', 'regions', 'site', ...P),
  readyCoop: base('request', 'org*', 'orgType*', 'country*', 'city*', 'direction*', 'exp', 'resources', 'seeking', 'site', ...P),
  // Український експортний альянс
  farmApply: base('request', 'farmName*', 'country*', 'region', 'city', 'direction', 'area', 'products*', 'volume', 'season', 'delivery', 'site', 'photos', ...P),
  supplierApply: base('request', 'company*', 'country*', 'city', 'categories*', 'regDocNumber', 'desc*', 'delivery', 'site', 'photos', ...P),
  marketRequest: { kind: 'request', fields: ['#product', 'productName*', 'category', 'sort', 'quality', 'desc', '#volume', 'volume*', 'minBatch', 'readyPeriod', '#form', 'prodForm*', '#place', 'country*', 'region', 'city', '#market', 'marketWhere*', '#buyers', 'buyers', '#terms', 'transport', 'temp', 'price', 'payTerms', 'delivery', '#mrContacts', 'company', 'contactPerson*', 'phone*', 'email', 'photos'], note: 'marketNoGuarantee', wizard: true },
  helpBuyer: base('request', 'desc*', 'country', 'phone*'),
  addCompany: base('request', 'company*', 'country*', 'city*', 'address', 'sphere', 'buy', 'site', 'source', 'comment', 'photos', ...P),
  becomeRepresentative: base('specialist', 'name*', 'country*', 'region', 'city*', 'languages', 'exp*', 'categories', 'countries', 'help', 'email', ...P),
  commercialOffer: base('request', 'buyer*', 'product*', 'volumes', 'price', 'terms', 'delivery', 'desc', 'photos', ...P),
  routeCalc: base('request', 'from*', 'to*', 'cargo*', 'volumes*', 'transport', 'temp', ...P),
  shareStory: base('suggestion', 'title*', 'desc*', 'phone'),
  // Ярмарки
  tradeProducer: { kind: 'request', fields: ['#where', 'location*', 'activity*', 'productKind*', '#ifUa', 'exportDocs', 'exportExp', 'exportCountries', '#ifAbroad', 'country', 'region', 'city', 'hasStore', 'sellsUa', '#contacts', 'name*', 'phone*', 'email', 'site', 'photos'], note: 'tradeNoGuarantee' },
  organizerSelf: base('request', ...ORG),
  organizerMember: base('request', ...ORG),
  organizerVenue: base('request', ...ORG),
};

export const parseField = (spec: string): { key: string; required: boolean; heading: boolean } => {
  const heading = spec.charAt(0) === '#';
  const required = spec.charAt(spec.length - 1) === '*';
  return { key: spec.replace(/^#|\*$/g, ''), required, heading };
};

/** Статуси заявок (project_suggestions.status) */
export const REQUEST_STATUSES = ['new', 'review', 'offers', 'clarify', 'done', 'rejected', 'closed'] as const;
