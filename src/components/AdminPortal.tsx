import {useState} from 'react';
import {ArrowLeft, CheckCircle2, KeyRound, UserPlus} from 'lucide-react';
import {
  areaName,
  AREAS,
  br,
  calcOrder,
  formatPhone,
  LIVE_ORDER_STATUSES,
  LOCAL_GOV_GROUPS,
  ORDER_STATUS_LABELS,
  ORG_LEVELS,
  sumOrdersTotal,
  sumTxnsComm,
  sumTxnsNet,
  sumTxnsPrice,
  sumTxnsRev,
  txnKindLabel,
  txnStatusLabel,
  type AreaCode,
  type Courier,
  type Customer,
  type Merchant,
  type Order,
  type Transaction,
} from '../types';
import {DataTable, KeyValueRow, Tag} from './DataTable';

type RegType = 'credit' | 'cash' | 'merchant' | 'courier';

const REG_LABELS: Record<RegType, string> = {
  credit: 'የዱቤ ደንበኛ',
  cash: 'የካሽ ደንበኛ',
  merchant: 'ነጋዴ',
  courier: 'ዴሊቨሪ ወጣት',
};

interface AdminPortalProps {
  page: string | null;
  onSelectPage: (page: string | null) => void;
  customers: Customer[];
  merchants: Merchant[];
  couriers: Courier[];
  txns: Transaction[];
  orders: Order[];
  note: string;
  onUpdateCustomerLimit: (customer: Customer, newLimit: number) => Promise<void>;
  onMarkCustomerRepaid: (customer: Customer) => Promise<void>;
  onAssignCustomerCode: (customer: Customer, area: AreaCode) => Promise<void>;
  onRemitCash: (order: Order) => Promise<void>;
  onRegisterUser: (payload: {
    type: RegType;
    name: string;
    phone: string;
    email: string;
    area: AreaCode;
    areaLabel: string;
    home: string;
    employer: string;
    etype: '' | 'gov' | 'private';
    letter: string;
    limit: number;
  }) => Promise<{name: string; phone: string; pin: string; type: string; ccode?: string} | null>;
  onOpenTerms?: (defaultTab?: 'short' | 'full') => void;
}

export function AdminPortal({
  page,
  onSelectPage,
  customers,
  merchants,
  couriers,
  txns,
  orders,
  note,
  onUpdateCustomerLimit,
  onMarkCustomerRepaid,
  onAssignCustomerCode,
  onRemitCash,
  onRegisterUser,
  onOpenTerms,
}: AdminPortalProps) {
  const [regType, setRegType] = useState<RegType>('credit');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regArea, setRegArea] = useState<AreaCode>('');
  const [regAreaText, setRegAreaText] = useState('');
  const [regHome, setRegHome] = useState('');
  const [regOrgLevel, setRegOrgLevel] = useState('');
  const [regEmployer, setRegEmployer] = useState('');
  const [regEmployerCustom, setRegEmployerCustom] = useState('');
  const [regLetter, setRegLetter] = useState('');
  const [regLimit, setRegLimit] = useState('');
  const [regTermsAgreed, setRegTermsAgreed] = useState(false);
  const [regDone, setRegDone] = useState<{
    name: string;
    phone: string;
    pin: string;
    type: string;
    ccode?: string;
  } | null>(null);
  const [assignAreaMap, setAssignAreaMap] = useState<Record<string, AreaCode>>({});
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const okTxns = txns.filter((t) => t.status === 'confirmed');
  const revCreditFee = okTxns.filter((t) => !t.cash).reduce((a, t) => a + (t.fee || 0), 0);
  const revCashFee = okTxns.filter((t) => t.cash).reduce((a, t) => a + (t.fee || 0), 0);
  const revComm = sumTxnsComm(okTxns);
  const totalRev = revCreditFee + revCashFee + revComm;
  const totalDebt = customers.reduce((a, c) => a + (c.used || 0), 0);
  const cashUnremitted = orders.filter(
    (o) => o.status === 'delivered' && o.pay === 'cash' && !o.remit,
  );
  const inProgressOrders = orders.filter((o) => LIVE_ORDER_STATUSES.includes(o.status));
  const waitingCourier = orders.filter((o) => o.status === 'confirmed');

  const custName = (cid: string, fallback?: string) =>
    customers.find((c) => c.id === cid)?.name || fallback || '—';
  const merchName = (mid: string, fallback?: string) =>
    merchants.find((m) => m.id === mid)?.name || fallback || '—';

  const statusTag = (s: Transaction['status']) => (
    <Tag variant={s === 'confirmed' ? 'ok' : s === 'rejected' ? 'no' : 'wa'}>
      {txnStatusLabel(s)}
    </Tag>
  );

  const pageHeader = (title: string) => (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => onSelectPage(null)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/85 border border-black/10 text-sm font-semibold text-[#5E6B7C] hover:text-[#0B5B3E] shadow-xs cursor-pointer mb-3 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        ተመለስ
      </button>
      <h2 className="text-2xl font-bold text-[#0B5B3E] tracking-tight">{title}</h2>
    </div>
  );

  if (page === 'c') {
    return (
      <div className="space-y-5">
        {pageHeader('ሰዎች')}
        {note && (
          <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-4 py-3 text-sm text-[#16243A]">
            {note}
          </div>
        )}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">ደንበኞች ({customers.length})</h2>
          <DataTable
            emptyText="ገና ምንም ደንበኛ አልተመዘገበም።"
            columns={[
              {label: 'ደንበኛ'},
              {label: 'መስሪያ ቤት'},
              {label: 'ስልክ'},
              {label: 'ሊሚት', align: 'right'},
              {label: 'ዕዳ', align: 'right'},
              {label: 'ቀሪ', align: 'right'},
              {label: 'የይለፍ ኮድ'},
              {label: 'እርምጃ'},
            ]}
            rows={customers.map((c) => {
              const draft = limitDrafts[c.id] ?? String(c.limit);
              const rem = Math.max(0, c.limit - c.used);
              return [
                <div key="nm">
                  <b className="text-[#0B5B3E]">{c.name}</b>
                  <div className="text-xs text-[#5E6B7C]">
                    {c.ccode ? `${c.ccode} · ${areaName(c.area)}` : 'ኮድ የለም'}
                  </div>
                </div>,
                c.cash ? 'የካሽ ደንበኛ' : c.employer || '—',
                formatPhone(c.phone),
                c.cash ? (
                  '—'
                ) : (
                  <div key="lim" className="inline-flex items-center gap-1.5 justify-end">
                    <input
                      type="number"
                      inputMode="decimal"
                      value={draft}
                      onChange={(e) =>
                        setLimitDrafts((prev) => ({...prev, [c.id]: e.target.value}))
                      }
                      className="w-24 px-2.5 py-1.5 rounded-xl bg-black/[0.04] border border-black/10 text-right text-xs font-semibold"
                    />
                    {Number(draft) !== c.limit && (
                      <button
                        type="button"
                        onClick={() => void onUpdateCustomerLimit(c, Number(draft))}
                        className="px-2.5 py-1.5 rounded-xl dd-btn-primary text-[11px] font-bold cursor-pointer"
                      >
                        አስቀምጥ
                      </button>
                    )}
                  </div>
                ),
                c.cash ? '—' : br(c.used),
                c.cash ? '—' : br(rem),
                <span
                  key="pin"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.04] border border-black/10 text-xs font-bold tracking-widest"
                >
                  <KeyRound className="w-3 h-3 text-[#5E6B7C]" />
                  {c.pin}
                </span>,
                <div key="act" className="flex items-center gap-2">
                  {!c.cash && c.used > 0 && (
                    <button
                      type="button"
                      onClick={() => void onMarkCustomerRepaid(c)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0B5B3E] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      ተከፍሏል
                    </button>
                  )}
                  {!c.ccode && (
                    <div className="flex items-center gap-1">
                      <select
                        value={assignAreaMap[c.id] || ''}
                        onChange={(e) =>
                          setAssignAreaMap((prev) => ({
                            ...prev,
                            [c.id]: e.target.value as AreaCode,
                          }))
                        }
                        className="px-2 py-1.5 rounded-xl bg-black/[0.04] border border-black/10 text-xs"
                      >
                        <option value="">አካባቢ</option>
                        {AREAS.map((a) => (
                          <option key={a.k} value={a.k}>
                            {a.am}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!assignAreaMap[c.id]}
                        onClick={() => {
                          const a = assignAreaMap[c.id];
                          if (a) void onAssignCustomerCode(c, a);
                        }}
                        className="px-2.5 py-1.5 rounded-xl dd-btn-primary text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        ኮድ ስጥ
                      </button>
                    </div>
                  )}
                </div>,
              ];
            })}
          />
        </section>

        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">ነጋዴዎች ({merchants.length})</h2>
          <DataTable
            emptyText="ገና ምንም ነጋዴ አልተመዘገበም።"
            columns={[
              {label: 'ነጋዴ'},
              {label: 'አካባቢ'},
              {label: 'ስልክ'},
              {label: 'Google ኢሜይል'},
              {label: 'የይለፍ ኮድ'},
            ]}
            rows={merchants.map((m) => [
              <b key="n" className="text-[#0B5B3E]">{m.name}</b>,
              m.area || '—',
              formatPhone(m.phone),
              m.email || '—',
              <span
                key="pin"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.04] border border-black/10 text-xs font-bold tracking-widest"
              >
                {m.pin}
              </span>,
            ])}
          />
        </section>

        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">
            ዴሊቨሪ ወጣቶች ({couriers.length})
          </h2>
          <DataTable
            emptyText="ገና ምንም ዴሊቨሪ ወጣት አልተመዘገበም።"
            columns={[
              {label: 'ወጣት'},
              {label: 'ስልክ'},
              {label: 'Google ኢሜይል'},
              {label: 'የይለፍ ኮድ'},
            ]}
            rows={couriers.map((k) => [
              <b key="n" className="text-[#0B5B3E]">{k.name}</b>,
              formatPhone(k.phone),
              k.email || '—',
              <span
                key="pin"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.04] border border-black/10 text-xs font-bold tracking-widest"
              >
                {k.pin}
              </span>,
            ])}
          />
        </section>
      </div>
    );
  }

  if (page === 't') {
    const pendingOrders = orders.filter((o) =>
      ['requested', 'priced'].includes(o.status),
    );
    return (
      <div className="space-y-5">
        {pageHeader('ግብይቶች')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">ግብይቶች ({txns.length})</h2>
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ደንበኛ'},
              {label: 'ነጋዴ'},
              {label: 'ዓይነት'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ክፍያ', align: 'right'},
              {label: 'ኮሚሽን', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={txns
              .slice()
              .reverse()
              .map((t) => [
                t.date,
                custName(t.cid, t.customerName),
                merchName(t.mid, t.merchantName),
                txnKindLabel(t),
                br(t.amount),
                br(t.fee || 0),
                br(t.comm || 0),
                statusTag(t.status),
              ])}
          />
        </section>

        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">
            ገና ያልተረጋገጡ ትዕዛዞች ({pendingOrders.length})
          </h2>
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ደንበኛ'},
              {label: 'ነጋዴ'},
              {label: 'ዕቃ'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={pendingOrders.map((o) => [
              o.date,
              custName(o.cid, o.customerName),
              merchName(o.mid, o.merchantName),
              o.items.slice(0, 28),
              o.amount ? br(o.amount) : '—',
              <Tag key="st" variant="wa">{ORDER_STATUS_LABELS[o.status]}</Tag>,
            ])}
          />
        </section>
      </div>
    );
  }

  if (page === 'r') {
    const dates = [...new Set(okTxns.map((t) => t.date))].sort().reverse();
    return (
      <div className="space-y-5">
        {pageHeader('ገቢ')}
        <section className="dd-hero rounded-3xl p-6">
          <div className="text-sm text-[#5E6B7C]">የዱቤ ዴሊ ገቢ</div>
          <div className="font-display font-extrabold text-4xl dd-gradient-text mt-1">
            {br(totalRev)}
          </div>
          <div className="text-xs text-[#5E6B7C] mt-1">
            ከደንበኛ (8% ወይም የካሽ ኮሚሽን) + ከነጋዴ 4%
          </div>
        </section>

        <section className="dd-surface rounded-3xl p-6">
          <KeyValueRow label="የዱቤ ደንበኛ አገልግሎት ክፍያ (8%)" value={br(revCreditFee)} />
          <KeyValueRow label="የካሽ ደንበኛ ኮሚሽን (እንደ ዕቃው)" value={br(revCashFee)} />
          <KeyValueRow label="የነጋዴ ኮሚሽን (4%)" value={br(revComm)} />
          <KeyValueRow label="ጠቅላላ የሽያጭ መጠን" value={br(sumTxnsPrice(okTxns))} />
        </section>

        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">በነጋዴ</h2>
          <DataTable
            columns={[
              {label: 'ነጋዴ'},
              {label: 'ግብይት', align: 'right'},
              {label: 'ሽያጭ', align: 'right'},
              {label: 'ኮሚሽን', align: 'right'},
              {label: 'የሚከፈል', align: 'right'},
            ]}
            rows={merchants.map((m) => {
              const list = okTxns.filter((t) => t.mid === m.id);
              return [
                m.name,
                list.length,
                br(sumTxnsPrice(list)),
                br(sumTxnsComm(list)),
                <b key="n" className="text-[#0B5B3E]">{br(sumTxnsNet(list))}</b>,
              ];
            })}
          />
        </section>

        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">በቀን</h2>
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ግብይት', align: 'right'},
              {label: 'ገቢ', align: 'right'},
            ]}
            rows={dates.map((d) => {
              const list = okTxns.filter((t) => t.date === d);
              return [
                d,
                list.length,
                <b key="r" className="text-[#0B5B3E]">{br(sumTxnsRev(list))}</b>,
              ];
            })}
          />
        </section>
      </div>
    );
  }

  if (page === 'k') {
    const remitted = orders.filter(
      (o) => o.status === 'delivered' && o.pay === 'cash' && o.remit,
    );
    return (
      <div className="space-y-5">
        {pageHeader('ካሽ')}
        <section className="dd-hero rounded-3xl p-6">
          <div className="text-sm text-[#5E6B7C]">በወጣቶች እጅ ያለ ካሽ</div>
          <div className="font-display font-extrabold text-4xl dd-gradient-text mt-1">
            {br(sumOrdersTotal(cashUnremitted))}
          </div>
        </section>

        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">የሚረከብ ካሽ</h2>
          <DataTable
            emptyText="በወጣቶች እጅ ያለ ካሽ የለም።"
            columns={[
              {label: 'ቀን'},
              {label: 'ወጣት'},
              {label: 'ደንበኛ'},
              {label: 'ካሽ', align: 'right'},
              {label: 'እርምጃ'},
            ]}
            rows={cashUnremitted.map((o) => [
              o.date,
              o.courierName || '—',
              custName(o.cid, o.customerName),
              <b key="amt" className="text-[#0B5B3E]">{br(calcOrder(o).total)}</b>,
              <button
                key="btn"
                type="button"
                onClick={() => void onRemitCash(o)}
                className="px-3 py-1.5 rounded-xl dd-btn-primary text-xs font-bold cursor-pointer"
              >
                ተቀብያለሁ
              </button>,
            ])}
          />
        </section>

        {remitted.length > 0 && (
          <section className="dd-surface rounded-3xl p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">የተረከበ ካሽ</h2>
            <DataTable
              columns={[
                {label: 'ቀን'},
                {label: 'ወጣት'},
                {label: 'ደንበኛ'},
                {label: 'ካሽ', align: 'right'},
              ]}
              rows={remitted.map((o) => [
                o.date,
                o.courierName || '—',
                custName(o.cid, o.customerName),
                br(calcOrder(o).total),
              ])}
            />
          </section>
        )}
      </div>
    );
  }

  if (page === 'n') {
    return (
      <div className="space-y-5">
        {pageHeader('አዲስ ምዝገባ')}

        {regDone && (
          <section className="dd-surface rounded-3xl p-6 border-2 border-[#0F6B45] space-y-2">
            <div className="flex items-center gap-2 text-[#0B5B3E] font-bold">
              <CheckCircle2 className="w-5 h-5" />
              ምዝገባው ተሳክቷል — {regDone.type}
            </div>
            <div className="text-sm text-[#16243A]">
              <b>{regDone.name}</b> · {formatPhone(regDone.phone)}
              {regDone.ccode ? ` · ኮድ ${regDone.ccode}` : ''}
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#0F6B45]/10 text-[#0B5B3E] text-sm font-bold">
              <span>የይለፍ ኮድ (PIN)፦</span>
              <span className="font-display text-xl tracking-[0.22em]">{regDone.pin}</span>
            </div>
          </section>
        )}

        <section className="dd-surface rounded-3xl p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
            {(Object.keys(REG_LABELS) as RegType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setRegType(t);
                  setRegDone(null);
                }}
                className={`rounded-2xl py-2.5 px-2 text-xs font-bold cursor-pointer min-h-[44px] ${
                  regType === t
                    ? 'dd-btn-primary'
                    : 'bg-black/[0.04] border border-black/10 text-[#16243A]'
                }`}
              >
                {REG_LABELS[t]}
              </button>
            ))}
          </div>

          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const isCustomOffice =
                regEmployer === 'ሌላ የመንግስት ተቋም' || regEmployer === 'የግል ድርጅት';
              const officeLabel =
                isCustomOffice && regEmployerCustom.trim()
                  ? regEmployerCustom.trim()
                  : regEmployer;
              const combinedEmployer =
                regType === 'credit'
                  ? [regOrgLevel, officeLabel].filter(Boolean).join(' · ')
                  : '';

              const res = await onRegisterUser({
                type: regType,
                name: regName.trim(),
                phone: regPhone.trim(),
                email: regEmail.trim(),
                area: regArea,
                areaLabel: regAreaText.trim(),
                home: regHome.trim(),
                employer: combinedEmployer,
                etype: regEmployer === 'የግል ድርጅት' ? 'private' : combinedEmployer ? 'gov' : '',
                letter: regLetter.trim(),
                limit: Number(regLimit) || 0,
              });
              setBusy(false);
              if (res) {
                setRegDone(res);
                setRegName('');
                setRegPhone('');
                setRegEmail('');
                setRegArea('');
                setRegAreaText('');
                setRegHome('');
                setRegOrgLevel('');
                setRegEmployer('');
                setRegEmployerCustom('');
                setRegLetter('');
                setRegLimit('');
                setRegTermsAgreed(false);
              }
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                  {regType === 'merchant' ? 'የሱቅ ስም' : 'ሙሉ ስም'}
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                  ስልክ ቁጥር
                </label>
                <input
                  type="tel"
                  required
                  placeholder="09xxxxxxxx"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                Google ኢሜይል (ከሌላ ስልክ ለመግባት — አማራጭ)
              </label>
              <input
                type="email"
                placeholder="name@gmail.com"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>

            {(regType === 'credit' || regType === 'cash') && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                    አካባቢ
                  </label>
                  <select
                    required
                    value={regArea}
                    onChange={(e) => setRegArea(e.target.value as AreaCode)}
                    className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">አካባቢ ይምረጡ</option>
                    {AREAS.map((a) => (
                      <option key={a.k} value={a.k}>
                        {a.am}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                    የቤት መለያ (አማራጭ)
                  </label>
                  <input
                    type="text"
                    value={regHome}
                    onChange={(e) => setRegHome(e.target.value)}
                    placeholder="ምሳሌ፦ ከቤተክርስቲያን ጀርባ"
                    className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {regType === 'merchant' && (
              <div>
                <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                  የሱቁ አካባቢ
                </label>
                <input
                  type="text"
                  value={regAreaText}
                  onChange={(e) => setRegAreaText(e.target.value)}
                  placeholder="ምሳሌ፦ ማርያም ሰፈር"
                  className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}

            {regType === 'credit' && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                      የአስተዳደር እርከን (ከተማ / ወረዳ / ዞን)
                    </label>
                    <select
                      required={regEmployer !== 'የግል ድርጅት'}
                      value={regOrgLevel}
                      onChange={(e) => setRegOrgLevel(e.target.value)}
                      className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                    >
                      <option value="">ከተማ / ወረዳ / ዞን ይምረጡ</option>
                      {ORG_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                      መስሪያ ቤት / ተቋም
                    </label>
                    <select
                      required
                      value={regEmployer}
                      onChange={(e) => {
                        setRegEmployer(e.target.value);
                        if (
                          e.target.value !== 'ሌላ የመንግስት ተቋም' &&
                          e.target.value !== 'የግል ድርጅት'
                        ) {
                          setRegEmployerCustom('');
                        }
                      }}
                      className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                    >
                      <option value="">መስሪያ ቤት ይምረጡ</option>
                      {LOCAL_GOV_GROUPS.map(([group, list]) => (
                        <optgroup key={group} label={group}>
                          {list.map((x) => (
                            <option key={x} value={x}>
                              {x}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>

                {(regEmployer === 'ሌላ የመንግስት ተቋም' || regEmployer === 'የግል ድርጅት') && (
                  <div>
                    <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                      {regEmployer === 'የግል ድርጅት'
                        ? 'የድርጅቱ ስም (አማራጭ)'
                        : 'የመስሪያ ቤቱ ስም (አማራጭ)'}
                    </label>
                    <input
                      type="text"
                      value={regEmployerCustom}
                      onChange={(e) => setRegEmployerCustom(e.target.value)}
                      placeholder="የተቋሙን ስም ይጻፉ"
                      className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                      የደብዳቤ ቁጥር
                    </label>
                    <input
                      type="text"
                      required
                      value={regLetter}
                      onChange={(e) => setRegLetter(e.target.value)}
                      className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                      የተፈቀደ የዱቤ ሊሚት (ብር)
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      inputMode="decimal"
                      value={regLimit}
                      onChange={(e) => setRegLimit(e.target.value)}
                      className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0B5B3E]/[0.045] border border-[#0B5B3E]/15 p-3.5 space-y-2">
                  <label className="flex items-start gap-2.5 text-xs leading-snug text-[#16243A] cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={regTermsAgreed}
                      onChange={(e) => setRegTermsAgreed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#0B5B3E] shrink-0"
                    />
                    <span>
                      ደንበኛው የዱቤ ዴይሊ የአጠቃቀም ውል እና የብድር ስምምነት (በ8% ወርሃዊ የአገልግሎት ክፍያ)
                      አንብቦ ተስማምቷል።
                    </span>
                  </label>
                  {onOpenTerms && (
                    <div className="pl-6">
                      <button
                        type="button"
                        onClick={() => onOpenTerms('full')}
                        className="text-xs font-bold text-[#0B5B3E] underline underline-offset-2 hover:text-[#0F6B45] cursor-pointer"
                      >
                        ሙሉ የብድር ውል ይመልከቱ / ያትሙ
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {note && (
              <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-4 py-3 text-sm text-[#16243A]">
                {note}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="dd-btn-primary w-full rounded-2xl py-3.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 min-h-[48px]"
            >
              <UserPlus className="w-4 h-4" />
              መዝግብ
            </button>
          </form>
        </section>
      </div>
    );
  }

  // Admin Overview
  return (
    <div className="space-y-5">
      <section className="dd-hero rounded-3xl p-6 sm:p-8">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#C25E00]">
              {customers.length}
            </div>
            <div className="text-xs sm:text-sm text-[#5E6B7C] mt-0.5">ደንበኞች</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#C25E00]">
              {br(totalDebt)}
            </div>
            <div className="text-xs sm:text-sm text-[#5E6B7C] mt-0.5">ያልተከፈለ ዱቤ</div>
          </div>
          <div>
            <div className="font-display font-extrabold text-2xl sm:text-3xl text-[#0B5B3E]">
              {br(totalRev)}
            </div>
            <div className="text-xs sm:text-sm text-[#5E6B7C] mt-0.5">የዱቤ ዴሊ ገቢ</div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="dd-surface rounded-3xl p-6">
          <h2 className="text-lg font-bold text-[#0B5B3E] mb-3">በአጭሩ</h2>
          <KeyValueRow label="ጠቅላላ የሽያጭ መጠን" value={br(sumTxnsPrice(okTxns))} />
          <KeyValueRow label="በሂደት ያሉ ትዕዛዞች" value={inProgressOrders.length} />
          <KeyValueRow label="ዴሊቨሪ የሚጠብቁ" value={waitingCourier.length} />
          <KeyValueRow label="በወጣቶች እጅ ያለ ካሽ" value={br(sumOrdersTotal(cashUnremitted))} />
          <KeyValueRow label="ነጋዴዎች" value={merchants.length} />
          <KeyValueRow label="ዴሊቨሪ ወጣቶች" value={couriers.length} />
        </section>

        <section className="dd-surface rounded-3xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0B5B3E] mb-2">ፈጣን እርምጃዎች</h2>
            <p className="text-sm text-[#5E6B7C] leading-relaxed">
              አዲስ ደንበኛ፣ ነጋዴ ወይም ዴሊቨሪ ወጣት ይመዝግቡ። ለደንበኛ የዱቤ ሊሚት ያስተካክሉ ወይም የተሰበሰበ ካሽ ይረከቡ።
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSelectPage('n')}
              className="dd-btn-primary rounded-2xl py-3.5 text-sm font-bold cursor-pointer min-h-[48px]"
            >
              አዲስ ምዝገባ
            </button>
            <button
              type="button"
              onClick={() => onSelectPage('c')}
              className="rounded-2xl py-3.5 text-sm font-bold bg-black/[0.04] border border-black/10 text-[#16243A] cursor-pointer min-h-[48px]"
            >
              ሰዎችን አስተዳድር
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
