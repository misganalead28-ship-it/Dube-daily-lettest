import {useState} from 'react';
import {ArrowLeft, MapPin, ShoppingBag, Truck} from 'lucide-react';
import {
  addrOf,
  areaName,
  br,
  calc,
  calcOrder,
  formatPhone,
  ORDER_STATUS_LABELS,
  sumTxnsTotal,
  txnKindLabel,
  txnStatusLabel,
  type Customer,
  type MerchantDirectory,
  type Order,
  type PurchaseCode,
  type Transaction,
} from '../types';
import {DataTable, KeyValueRow, Tag} from './DataTable';

interface CustomerPortalProps {
  customer: Customer;
  page: string | null;
  onGoHome: () => void;
  merchants: MerchantDirectory[];
  codes: PurchaseCode[];
  txns: Transaction[];
  orders: Order[];
  note: string;
  onGenCode: () => Promise<void>;
  onDecideTxn: (txn: Transaction, ok: boolean) => Promise<void>;
  onSendOrder: (params: {mid: string; items: string; addr: string; pay: 'credit' | 'cash'}) => Promise<boolean>;
  onDecideOrder: (order: Order, ok: boolean) => Promise<void>;
}

export function CustomerPortal({
  customer,
  page,
  onGoHome,
  merchants,
  codes,
  txns,
  orders,
  note,
  onGenCode,
  onDecideTxn,
  onSendOrder,
  onDecideOrder,
}: CustomerPortalProps) {
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [payMode, setPayMode] = useState<'credit' | 'cash'>(customer.cash ? 'cash' : 'credit');
  const [selectedMid, setSelectedMid] = useState(merchants[0]?.id || '');
  const [items, setItems] = useState('');
  const [addr, setAddr] = useState(addrOf(customer));
  const [busy, setBusy] = useState(false);

  const myTxns = txns.filter((t) => t.cid === customer.id).slice().reverse();
  const okTxns = myTxns.filter((t) => t.status === 'confirmed');
  const pendingTxns = myTxns.filter((t) => t.status === 'pending');
  const myOrders = orders.filter((o) => o.cid === customer.id).slice().reverse();
  const pricedOrders = myOrders.filter((o) => o.status === 'priced');
  const activeOrders = myOrders.filter((o) =>
    ['requested', 'confirmed', 'accepted', 'pickedup'].includes(o.status),
  );
  const activeCode = codes
    .filter((k) => k.cid === customer.id && !k.used && k.exp > Date.now())
    .sort((a, b) => b.exp - a.exp)[0];

  const remaining = Math.max(0, customer.limit - customer.used);
  const usedPct = customer.limit > 0 ? Math.min(100, Math.round((customer.used / customer.limit) * 100)) : 0;

  const merchantLabel = (mid: string, fallback?: string) =>
    merchants.find((m) => m.id === mid)?.name || fallback || 'ሱቅ';

  const statusTag = (s: Transaction['status']) => (
    <Tag variant={s === 'confirmed' ? 'ok' : s === 'rejected' ? 'no' : 'wa'}>
      {txnStatusLabel(s)}
    </Tag>
  );

  const backHeader = (title: string) => (
    <div className="mb-5">
      <button
        type="button"
        onClick={onGoHome}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/85 border border-black/10 text-sm font-semibold text-[#5E6B7C] hover:text-[#0B5B3E] shadow-xs cursor-pointer mb-3 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        ተመለስ
      </button>
      <h2 className="text-2xl font-bold text-[#0B5B3E] tracking-tight">{title}</h2>
    </div>
  );

  if (page === 'sum') {
    return (
      <div className="space-y-5">
        {backHeader('ማጠቃለያ')}
        <section className="dd-hero rounded-3xl p-6">
          <div className="text-sm text-[#5E6B7C]">
            {customer.cash ? 'ጠቅላላ የካሽ ግዢ' : 'ቀሪ ሊሚት'}
          </div>
          <div className="font-display font-extrabold text-4xl dd-gradient-text mt-1">
            {br(customer.cash ? sumTxnsTotal(okTxns) : remaining)}
          </div>
          {!customer.cash && (
            <>
              <div className="text-sm text-[#5E6B7C] mt-1">
                ከ{br(customer.limit)} · የተጠቀሙት {br(customer.used)}
              </div>
              <div className="h-2.5 bg-black/[0.08] rounded-full overflow-hidden mt-4">
                <div className="h-full dd-meter-fill rounded-full" style={{width: `${usedPct}%`}} />
              </div>
            </>
          )}
        </section>

        <section className="dd-surface rounded-3xl p-6">
          <KeyValueRow label="ጠቅላላ የተረጋገጡ ግዢዎች" value={okTxns.length} />
          <KeyValueRow label="ጠቅላላ ወጪ" value={br(sumTxnsTotal(okTxns))} />
          <KeyValueRow label="በሂደት ያሉ ትዕዛዞች" value={activeOrders.length + pricedOrders.length} />
          <KeyValueRow label="የደረሱ ትዕዛዞች" value={myOrders.filter((o) => o.status === 'delivered').length} />
        </section>
      </div>
    );
  }

  if (page === 'stmt') {
    return (
      <div className="space-y-5">
        {backHeader('ስቴትመንት')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ነጋዴ'},
              {label: 'ዓይነት'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ክፍያ', align: 'right'},
              {label: 'ጠቅላላ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={myTxns.map((t) => [
              t.date,
              merchantLabel(t.mid, t.merchantName),
              txnKindLabel(t),
              br(t.amount),
              br(t.fee || 0),
              <b key="tot" className="text-[#0B5B3E]">{br(t.amount + (t.fee || 0))}</b>,
              statusTag(t.status),
            ])}
            footer={['', '', '', '', 'ድምር', <b key="s">{br(sumTxnsTotal(okTxns))}</b>, '']}
          />
        </section>
      </div>
    );
  }

  if (page === 'ord') {
    return (
      <div className="space-y-5">
        {backHeader('የትዕዛዝ ታሪክ')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ነጋዴ'},
              {label: 'ዕቃ'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={myOrders.map((o) => [
              o.date,
              merchantLabel(o.mid, o.merchantName),
              o.items.slice(0, 32),
              o.amount ? br(o.amount) : '—',
              <Tag key="st" variant={o.status === 'delivered' ? 'ok' : o.status === 'declined' || o.status === 'cancelled' ? 'no' : 'default'}>
                {ORDER_STATUS_LABELS[o.status]}
              </Tag>,
            ])}
          />
        </section>
      </div>
    );
  }

  if (page === 'me') {
    return (
      <div className="space-y-5">
        {backHeader('የእኔ መረጃ')}
        <section className="dd-surface rounded-3xl p-6">
          <KeyValueRow label="ስም" value={customer.name} />
          <KeyValueRow label="ስልክ" value={formatPhone(customer.phone)} />
          {customer.email && <KeyValueRow label="Google ኢሜይል" value={customer.email} />}
          {customer.ccode && (
            <>
              <KeyValueRow label="የደንበኛ ኮድ" value={customer.ccode} />
              <KeyValueRow label="አካባቢ" value={areaName(customer.area) || '—'} />
              {customer.home && <KeyValueRow label="የቤት መለያ" value={customer.home} />}
            </>
          )}
          <KeyValueRow label="ዓይነት" value={customer.cash ? 'የካሽ ደንበኛ' : 'የዱቤ ደንበኛ'} />
          {!customer.cash && (
            <>
              <KeyValueRow label="መስሪያ ቤት" value={customer.employer || '—'} />
              <KeyValueRow label="የደብዳቤ ቁጥር" value={customer.letter || '—'} />
              <KeyValueRow label="የተፈቀደ ሊሚት" value={br(customer.limit)} />
            </>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Greeting chip */}
      <div className="dd-surface rounded-2xl px-5 py-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm text-[#5E6B7C]">
            ሰላም {customer.name.split(' ')[0]}
          </div>
          {customer.ccode && (
            <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full bg-[#0F6B45]/10 border border-[#0F6B45]/25 text-[#0B5B3E] text-xs font-extrabold tracking-widest">
              <MapPin className="w-3 h-3" />
              {customer.ccode}
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="font-display font-extrabold text-lg sm:text-xl text-[#0B5B3E]">
            {customer.cash ? 'በካሽ ክፍያ' : `${br(remaining)} ቀሪ`}
          </div>
          {!customer.cash && (
            <div className="text-xs text-[#5E6B7C]">ከ{br(customer.limit)} ሊሚት</div>
          )}
        </div>
      </div>

      {/* Pending confirmations */}
      {(pendingTxns.length > 0 || pricedOrders.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {pendingTxns.map((t) => {
            const c = calc(t.amount);
            return (
              <section
                key={t.id}
                className="dd-surface rounded-3xl p-6 border-2 border-[#F5A21B]"
              >
                <div className="text-sm text-[#5E6B7C]">
                  {merchantLabel(t.mid, t.merchantName)} ዋጋ ልኳል
                </div>
                <div className="font-display font-extrabold text-4xl dd-gradient-text mt-1">
                  {br(c.total)}
                </div>
                <div className="text-sm text-[#5E6B7C] mt-1">
                  ዋጋ {br(t.amount)} + የአገልግሎት ክፍያ 8% {br(c.fee)}
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onDecideTxn(t, true);
                      setBusy(false);
                    }}
                    className="dd-btn-primary rounded-2xl py-3.5 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[48px]"
                  >
                    አረጋግጥ
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onDecideTxn(t, false);
                      setBusy(false);
                    }}
                    className="rounded-2xl py-3.5 text-sm font-bold border border-rose-500/40 text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-60 min-h-[48px]"
                  >
                    ውድቅ አድርግ
                  </button>
                </div>
              </section>
            );
          })}

          {pricedOrders.map((o) => {
            const c = calcOrder(o);
            return (
              <section
                key={o.id}
                className="dd-surface rounded-3xl p-6 border-2 border-[#F5A21B]"
              >
                <div className="text-sm text-[#5E6B7C]">
                  {merchantLabel(o.mid, o.merchantName)} ዋጋ አውጥቷል
                </div>
                <div className="text-sm font-semibold text-[#16243A] mt-1">{o.items}</div>
                {o.pay === 'cash' && (
                  <div className="text-xs text-amber-800 mt-1">ክፍያ፦ ዕቃው ሲደርስ በካሽ</div>
                )}
                <div className="font-display font-extrabold text-4xl dd-gradient-text mt-2">
                  {br(c.total)}
                </div>
                <div className="text-sm text-[#5E6B7C] mt-1">
                  ዋጋ {br(o.amount)} + {o.pay === 'cash' ? 'ኮሚሽን' : 'የአገልግሎት ክፍያ 8%'}{' '}
                  {br(c.fee)}
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onDecideOrder(o, true);
                      setBusy(false);
                    }}
                    className="dd-btn-primary rounded-2xl py-3.5 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[48px]"
                  >
                    አረጋግጥ
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onDecideOrder(o, false);
                      setBusy(false);
                    }}
                    className="rounded-2xl py-3.5 text-sm font-bold border border-rose-500/40 text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-60 min-h-[48px]"
                  >
                    ሰርዝ
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Main layout grid on desktop */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="space-y-5 lg:col-span-7">
          {/* Active code or action card */}
          <section className="dd-surface rounded-3xl p-6">
            {activeCode ? (
              <div>
                <h2 className="text-lg font-bold text-[#0B5B3E] mb-4">
                  ይህን ኮድ ለነጋዴው ያሳዩ
                </h2>
                <div className="dd-code-box rounded-2xl py-6 text-center font-display font-extrabold text-5xl tracking-[0.22em] pl-[0.22em] text-[#0B5B3E]">
                  {activeCode.code}
                </div>
                <div className="text-sm text-[#5E6B7C] text-center mt-3">
                  እስከ{' '}
                  {new Date(activeCode.exp).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  ይሰራል
                </div>
              </div>
            ) : showOrderForm ? (
              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  const mid = selectedMid || merchants[0]?.id || '';
                  const ok = await onSendOrder({
                    mid,
                    items,
                    addr,
                    pay: customer.cash ? 'cash' : payMode,
                  });
                  setBusy(false);
                  if (ok) {
                    setShowOrderForm(false);
                    setItems('');
                  }
                }}
              >
                <h2 className="text-lg font-bold text-[#0B5B3E]">ዴሊቨሪ ትዕዛዝ</h2>

                {!customer.cash && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPayMode('credit')}
                      className={`rounded-2xl py-3 text-sm font-bold cursor-pointer transition min-h-[44px] ${
                        payMode === 'credit'
                          ? 'dd-btn-primary'
                          : 'bg-black/[0.04] text-[#16243A] border border-black/10'
                      }`}
                    >
                      በዱቤ
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMode('cash')}
                      className={`rounded-2xl py-3 text-sm font-bold cursor-pointer transition min-h-[44px] ${
                        payMode === 'cash'
                          ? 'dd-btn-primary'
                          : 'bg-black/[0.04] text-[#16243A] border border-black/10'
                      }`}
                    >
                      በካሽ
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                    ሱቅ ይምረጡ
                  </label>
                  <select
                    value={selectedMid || merchants[0]?.id || ''}
                    onChange={(e) => setSelectedMid(e.target.value)}
                    className="w-full rounded-2xl px-4 py-3.5 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    {merchants.length === 0 && <option value="">ሱቅ የለም</option>}
                    {merchants.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.area ? `· ${m.area}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                    የሚፈልጉትን ዕቃዎች ይጻፉ
                  </label>
                  <textarea
                    value={items}
                    onChange={(e) => setItems(e.target.value)}
                    placeholder="ምሳሌ፦ 5 ኪሎ ስኳር፣ 2 ሊትር ዘይት፣ 1 ኪሎ ቡና"
                    rows={3}
                    className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5E6B7C] mb-1.5">
                    የመላኪያ አድራሻ
                  </label>
                  <input
                    type="text"
                    value={addr}
                    onChange={(e) => setAddr(e.target.value)}
                    placeholder="አካባቢ እና የቤት መለያ"
                    className="w-full rounded-2xl px-4 py-3.5 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={busy || merchants.length === 0}
                    className="dd-btn-primary rounded-2xl py-3.5 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[48px]"
                  >
                    ትዕዛዝ ላክ
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOrderForm(false)}
                    className="rounded-2xl py-3.5 text-sm font-bold bg-black/[0.04] border border-black/10 text-[#16243A] cursor-pointer min-h-[48px]"
                  >
                    ተመለስ
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#0B5B3E]">ግዢ ለመጀመር</h2>
                {!customer.cash && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onGenCode();
                      setBusy(false);
                    }}
                    className="dd-btn-primary w-full rounded-2xl py-4 px-5 text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 min-h-[52px]"
                  >
                    <ShoppingBag className="w-5 h-5" />
                    ሱቅ ሄጄ ልግዛ (ኮድ አውጣ)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMid((prev) => prev || merchants[0]?.id || '');
                    setAddr((prev) => prev || addrOf(customer));
                    setShowOrderForm(true);
                  }}
                  className={`w-full rounded-2xl py-4 px-5 text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer min-h-[52px] ${
                    customer.cash
                      ? 'dd-btn-primary'
                      : 'bg-white/85 border border-black/10 text-[#16243A] hover:bg-white'
                  }`}
                >
                  <Truck className="w-5 h-5" />
                  ዴሊቨሪ እዘዝ
                </button>
              </div>
            )}

            {note && (
              <div className="mt-4 rounded-2xl bg-amber-500/12 border border-amber-500/30 px-4 py-3 text-sm text-[#16243A]">
                {note}
              </div>
            )}
          </section>

          {/* Active delivery orders */}
          {activeOrders.map((o) => (
            <section key={o.id} className="dd-surface rounded-3xl p-6 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <b className="text-[#0B5B3E]">{merchantLabel(o.mid, o.merchantName)}</b>
                <Tag variant="ok">{o.pay === 'cash' ? 'ካሽ' : 'ዱቤ'}</Tag>
              </div>
              <div className="text-sm text-[#5E6B7C]">{o.items}</div>
              <div className="text-sm font-semibold text-[#0F6B45] pt-1">
                {ORDER_STATUS_LABELS[o.status]}
              </div>
              {o.dcode && (
                <div className="pt-2">
                  <div className="text-xs text-[#5E6B7C] mb-2">
                    ዕቃው ሲደርስ ለወጣቱ ይህን ኮድ
                    {o.pay === 'cash' ? ` እና ${br(calcOrder(o).total)}` : ''} ይስጡ
                  </div>
                  <div className="dd-code-box rounded-2xl py-4 text-center font-display font-extrabold text-3xl tracking-[0.22em] pl-[0.22em] text-[#0B5B3E]">
                    {o.dcode}
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Promo banner + quick limit snapshot */}
        <div className="space-y-5 lg:col-span-5">
          {!customer.cash && (
            <section className="dd-hero rounded-3xl p-6">
              <div className="flex items-center justify-between gap-2 text-sm text-[#5E6B7C]">
                <span>ቀሪ የዱቤ ሊሚት</span>
                <span>{usedPct}% ጥቅም ላይ</span>
              </div>
              <div className="font-display font-extrabold text-3xl dd-gradient-text mt-1">
                {br(remaining)}
              </div>
              <div className="h-2 bg-black/[0.08] rounded-full overflow-hidden mt-3">
                <div className="h-full dd-meter-fill rounded-full" style={{width: `${usedPct}%`}} />
              </div>
              <div className="flex items-center justify-between text-xs text-[#5E6B7C] mt-2">
                <span>የተጠቀሙት {br(customer.used)}</span>
                <span>ጠቅላላ {br(customer.limit)}</span>
              </div>
            </section>
          )}

          <div className="rounded-3xl overflow-hidden shadow-md border border-black/5 bg-white">
            <img
              src="/banner.jpg"
              alt="ዛሬ ዱቤ አለ — Dube Daily"
              className="w-full aspect-[2/1] object-cover block"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
