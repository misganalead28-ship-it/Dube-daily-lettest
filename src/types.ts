export type Role = 'customer' | 'merchant' | 'courier' | 'admin';

export type AreaCode =
  | ''
  | 'mrs'
  | 'hsl'
  | 'dla'
  | 'msl'
  | 'dls'
  | 'mkl'
  | 'gys'
  | 'tkm'
  | 'oth';

export type OrderStatus =
  | 'requested'
  | 'priced'
  | 'confirmed'
  | 'accepted'
  | 'pickedup'
  | 'delivered'
  | 'declined'
  | 'cancelled';

export type TxnStatus = 'pending' | 'confirmed' | 'rejected';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  pin: string;
  area: AreaCode;
  home: string;
  ccode: string;
  employer: string;
  etype: '' | 'gov' | 'private';
  letter: string;
  limit: number;
  used: number;
  cash: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Merchant {
  id: string;
  name: string;
  phone: string;
  email: string;
  pin: string;
  area: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantDirectory {
  id: string;
  name: string;
  area: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Courier {
  id: string;
  name: string;
  phone: string;
  email: string;
  pin: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PurchaseCode {
  code: string;
  cid: string;
  customerName: string;
  customerEmail: string;
  exp: number;
  used: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  cid: string;
  customerName: string;
  customerEmail: string;
  mid: string;
  merchantName: string;
  merchantEmail: string;
  amount: number;
  fee: number;
  comm: number;
  status: TxnStatus;
  date: string;
  oid: string;
  cash: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Order {
  id: string;
  cid: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  mid: string;
  merchantName: string;
  merchantEmail: string;
  items: string;
  addr: string;
  ccode: string;
  area: AreaCode;
  pay: 'credit' | 'cash';
  status: OrderStatus;
  amount: number;
  cfee: number;
  kid: string;
  courierName: string;
  courierEmail: string;
  pcode: string;
  dcode: string;
  remit: boolean;
  date: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppState {
  customers: Customer[];
  merchants: Merchant[];
  merchantDirectory: MerchantDirectory[];
  couriers: Courier[];
  codes: PurchaseCode[];
  txns: Transaction[];
  orders: Order[];
}

export const ADMIN_EMAIL = 'misganalead28@gmail.com';
export const FEE = 0.08;
export const COM = 0.04;

export const AREAS: {k: Exclude<AreaCode, ''>; am: string; p: string}[] = [
  {k: 'mrs', am: 'ማርያም ሰፈር', p: 'MRS'},
  {k: 'hsl', am: 'ሃይስኩል', p: 'HSL'},
  {k: 'dla', am: 'ዴላ', p: 'DLA'},
  {k: 'msl', am: 'መሳለሚያ', p: 'MSL'},
  {k: 'dls', am: 'ዲላ ሰፈር', p: 'DLS'},
  {k: 'mkl', am: 'ሚካኤል', p: 'MKL'},
  {k: 'gys', am: 'ጊዮርጊስ ሰፈር', p: 'GYS'},
  {k: 'tkm', am: 'ቴክኒክና ሙያ', p: 'TKM'},
  {k: 'oth', am: 'ሌላ አካባቢ', p: 'GEN'},
];

export const GOV_GROUPS: [string, string[]][] = [
  [
    'የፌዴራል ሚኒስቴር መስሪያ ቤቶች',
    [
      'የውጭ ጉዳይ ሚኒስቴር',
      'የመከላከያ ሚኒስቴር',
      'የፍትሕ ሚኒስቴር',
      'የሰላም ሚኒስቴር',
      'የገንዘብ ሚኒስቴር',
      'የገቢዎች ሚኒስቴር',
      'የንግድና ክልላዊ ትስስር ሚኒስቴር',
      'የኢንዱስትሪ ሚኒስቴር',
      'የማዕድን ሚኒስቴር',
      'የብሔራዊ ስትራቴጂክ ጉዳዮች ሚኒስቴር',
      'የውሃና ኢነርጂ ሚኒስቴር',
      'የሎጂስቲክስ (ትራንስፖርት) ሚኒስቴር',
      'የከተማና መሠረተ ልማት ሚኒስቴር',
      'የመስኖና ቆላማ አካባቢ ልማት ሚኒስቴር',
      'የግብርና ሚኒስቴር',
      'የኢኖቬሽንና ቴክኖሎጂ ሚኒስቴር',
      'የትምህርት ሚኒስቴር',
      'የጤና ሚኒስቴር',
      'የሥራና ክህሎት ሚኒስቴር',
      'የሴቶችና ማኅበራዊ ጉዳይ ሚኒስቴር',
      'የባህልና ቱሪዝም ሚኒስቴር',
      'የወጣቶችና ስፖርት ሚኒስቴር',
    ],
  ],
  [
    'ሌሎች የፌዴራል ተቋማት እና የመንግስት ድርጅቶች',
    [
      'ጠቅላይ ሚኒስትር ጽ/ቤት',
      'ብሔራዊ ባንክ ኢትዮጵያ',
      'የፌዴራል ፖሊስ',
      'የፌዴራል ፍርድ ቤት',
      'ዋና ኦዲተር መስሪያ ቤት',
      'ኢትዮጵያ ንግድ ባንክ',
      'ኢትዮ ቴሌኮም',
      'ኢትዮጵያ ኤሌክትሪክ ኃይል',
      'ኢትዮጵያ አየር መንገድ',
      'ኢትዮጵያ ፖስታ አገልግሎት',
    ],
  ],
  [
    'የክልል፣ የዞን፣ የከተማ እና የወረዳ ተቋማት',
    [
      'የክልል መንግስት ጽ/ቤት',
      'የዞን አስተዳደር',
      'የከተማ አስተዳደር',
      'የወረዳ አስተዳደር',
      'ጤና ጽ/ቤት',
      'ትምህርት ጽ/ቤት',
      'ግብርና ጽ/ቤት',
      'ፋይናንስ ጽ/ቤት',
      'ገቢዎች ጽ/ቤት',
      'ፖሊስ ጽ/ቤት',
      'ፍርድ ቤት',
      'ሆስፒታል / ጤና ጣቢያ',
      'ትምህርት ቤት',
      'ዩኒቨርሲቲ / ኮሌጅ',
      'ቴክኒክና ሙያ ኮሌጅ',
    ],
  ],
  ['ሌላ', ['ሌላ የመንግስት ተቋም', 'የግል ድርጅት']],
];

export const ROLES: Record<Role, string> = {
  customer: 'ደንበኛ',
  merchant: 'ነጋዴ',
  courier: 'ዴሊቨሪ',
  admin: 'አስተዳደር',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  requested: 'ነጋዴው ዋጋ እያወጣ ነው',
  priced: 'ዋጋ ማረጋገጫ ይጠብቃል',
  confirmed: 'ዴሊቨሪ ወጣት እየተፈለገ ነው',
  accepted: 'ወጣቱ ወደ ሱቅ እየሄደ ነው',
  pickedup: 'ዕቃው በመንገድ ላይ ነው',
  delivered: 'ደርሷል',
  declined: 'ሱቁ አልተቀበለም',
  cancelled: 'ተሰርዟል',
};

export const LIVE_ORDER_STATUSES: OrderStatus[] = [
  'requested',
  'priced',
  'confirmed',
  'accepted',
  'pickedup',
];

export interface MenuItem {
  id: string;
  label: string;
  icon: 'summary' | 'report' | 'statement' | 'orders' | 'profile' | 'people' | 'revenue' | 'cash' | 'add';
}

export const ROLE_MENUS: Record<Role, MenuItem[]> = {
  customer: [
    {id: 'sum', label: 'ማጠቃለያ', icon: 'summary'},
    {id: 'stmt', label: 'ስቴትመንት', icon: 'statement'},
    {id: 'ord', label: 'የትዕዛዝ ታሪክ', icon: 'orders'},
    {id: 'me', label: 'የእኔ መረጃ', icon: 'profile'},
  ],
  merchant: [
    {id: 'sum', label: 'ማጠቃለያ', icon: 'summary'},
    {id: 'rep', label: 'የሽያጭ ሪፖርት', icon: 'report'},
    {id: 'stmt', label: 'ስቴትመንት', icon: 'statement'},
    {id: 'ord', label: 'የትዕዛዝ ታሪክ', icon: 'orders'},
  ],
  courier: [
    {id: 'sum', label: 'ማጠቃለያ', icon: 'summary'},
    {id: 'rep', label: 'የዴሊቨሪ ሪፖርት', icon: 'report'},
    {id: 'cash', label: 'የካሽ ስቴትመንት', icon: 'cash'},
    {id: 'ord', label: 'የእኔ ዴሊቨሪዎች', icon: 'orders'},
  ],
  admin: [
    {id: 'c', label: 'ሰዎች', icon: 'people'},
    {id: 't', label: 'ግብይቶች', icon: 'statement'},
    {id: 'r', label: 'ገቢ', icon: 'revenue'},
    {id: 'k', label: 'ካሽ', icon: 'cash'},
    {id: 'n', label: 'አዲስ ምዝገባ', icon: 'add'},
  ],
};

export const HOME_LABELS: Record<Role, string> = {
  customer: 'መነሻ',
  merchant: 'መነሻ',
  courier: 'መነሻ',
  admin: 'በአጭሩ',
};

export function r2(x: number): number {
  return Math.round(x * 100) / 100;
}

export function br(n: number): string {
  return `${r2(Number(n) || 0).toLocaleString('en-US', {
    maximumFractionDigits: 2,
  })} ብር`;
}

export function calc(price: number, customFee?: number | null) {
  const p = Number(price) || 0;
  const fee = customFee == null ? r2(p * FEE) : r2(customFee);
  const comm = r2(p * COM);
  return {
    fee,
    comm,
    total: r2(p + fee),
    net: r2(p - comm),
  };
}

export function calcOrder(o: Order) {
  return calc(o.amount, o.pay === 'cash' ? o.cfee || 0 : null);
}

export function maxPrice(remaining: number): number {
  if (remaining <= 0) return 0;
  return Math.floor(remaining / (1 + FEE));
}

export function sumOrdersTotal(list: Order[]): number {
  return list.reduce((a, o) => a + calcOrder(o).total, 0);
}

export function sumTxnsPrice(list: Transaction[]): number {
  return list.reduce((a, t) => a + t.amount, 0);
}

export function sumTxnsTotal(list: Transaction[]): number {
  return list.reduce((a, t) => a + t.amount + (t.fee || 0), 0);
}

export function sumTxnsNet(list: Transaction[]): number {
  return list.reduce((a, t) => a + t.amount - (t.comm || 0), 0);
}

export function sumTxnsComm(list: Transaction[]): number {
  return list.reduce((a, t) => a + (t.comm || 0), 0);
}

export function sumTxnsRev(list: Transaction[]): number {
  return list.reduce((a, t) => a + (t.fee || 0) + (t.comm || 0), 0);
}

export function areaName(k: string): string {
  return AREAS.find((a) => a.k === k)?.am || '';
}

export function addrOf(c: Customer): string {
  return [areaName(c.area), c.home].filter(Boolean).join(' · ');
}

export function formatPhone(p: string): string {
  const d = String(p || '').replace(/\D/g, '');
  return /^0\d{9}$/.test(d) ? d.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3') : p || '—';
}

export function genCcode(area: AreaCode, customers: Customer[]): string {
  const p = AREAS.find((a) => a.k === area)?.p || 'GEN';
  let maxN = 0;
  for (const c of customers) {
    const m = /^([A-Z]+)-(\d+)$/.exec(c.ccode || '');
    if (m && m[1] === p) {
      maxN = Math.max(maxN, Number(m[2]));
    }
  }
  return `${p}-${String(maxN + 1).padStart(3, '0')}`;
}

export function rndDigits(n: number): string {
  return String(Math.floor(Math.random() * 10 ** n)).padStart(n, '0');
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function newDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function txnKindLabel(t: Transaction): string {
  return `${t.oid ? 'ዴሊቨሪ' : 'ሱቅ'} · ${t.cash ? 'ካሽ' : 'ዱቤ'}`;
}

export function txnStatusLabel(s: TxnStatus): string {
  return {
    pending: 'ማረጋገጫ ይጠብቃል',
    confirmed: 'ተረጋግጧል',
    rejected: 'ውድቅ',
  }[s];
}

export function createDemoSeedState(): AppState {
  const today = todayIso();
  return {
    customers: [
      {
        id: 'cust_demo_1',
        name: 'አበበ ከበደ',
        phone: '0911223344',
        email: '',
        pin: '1234',
        area: 'mrs',
        home: 'ከቅድስት ማርያም ቤተክርስቲያን ጀርባ',
        ccode: 'MRS-001',
        employer: 'የትምህርት ሚኒስቴር',
        etype: 'gov',
        letter: 'ET-2017/104',
        limit: 8000,
        used: 1296,
        cash: false,
      },
      {
        id: 'cust_demo_2',
        name: 'ሳራ ተስፋዬ',
        phone: '0922334455',
        email: '',
        pin: '2345',
        area: 'hsl',
        home: 'ከሃይስኩል መታጠፊያ 100 ሜትር',
        ccode: 'HSL-001',
        employer: '',
        etype: '',
        letter: '',
        limit: 0,
        used: 0,
        cash: true,
      },
    ],
    merchants: [
      {
        id: 'merch_demo_1',
        name: 'ብርሃን ግሮሰሪ',
        phone: '0933445566',
        email: '',
        pin: '3456',
        area: 'ማርያም ሰፈር',
      },
      {
        id: 'merch_demo_2',
        name: 'ሰላም ሱፐርማርኬት',
        phone: '0944556677',
        email: '',
        pin: '4567',
        area: 'ሃይስኩል',
      },
    ],
    merchantDirectory: [
      {id: 'merch_demo_1', name: 'ብርሃን ግሮሰሪ', area: 'ማርያም ሰፈር', active: true},
      {id: 'merch_demo_2', name: 'ሰላም ሱፐርማርኬት', area: 'ሃይስኩል', active: true},
    ],
    couriers: [
      {
        id: 'cour_demo_1',
        name: 'ዳዊት ኃይሉ',
        phone: '0955667788',
        email: '',
        pin: '5678',
      },
    ],
    codes: [],
    txns: [
      {
        id: 'txn_demo_1',
        cid: 'cust_demo_1',
        customerName: 'አበበ ከበደ',
        customerEmail: '',
        mid: 'merch_demo_1',
        merchantName: 'ብርሃን ግሮሰሪ',
        merchantEmail: '',
        amount: 1200,
        fee: 96,
        comm: 48,
        status: 'confirmed',
        date: today,
        oid: '',
        cash: false,
      },
    ],
    orders: [
      {
        id: 'ord_demo_1',
        cid: 'cust_demo_1',
        customerName: 'አበበ ከበደ',
        customerPhone: '0911223344',
        customerEmail: '',
        mid: 'merch_demo_1',
        merchantName: 'ብርሃን ግሮሰሪ',
        merchantEmail: '',
        items: '5 ኪሎ ስኳር፣ 2 ሊትር ዘይት፣ 1 ፓኬት ሻይ ቅጠል',
        addr: 'ማርያም ሰፈር · ከቅድስት ማርያም ቤተክርስቲያን ጀርባ',
        ccode: 'MRS-001',
        area: 'mrs',
        pay: 'credit',
        status: 'confirmed',
        amount: 950,
        cfee: 0,
        kid: '',
        courierName: '',
        courierEmail: '',
        pcode: '4821',
        dcode: '7394',
        remit: false,
        date: today,
      },
    ],
  };
}
