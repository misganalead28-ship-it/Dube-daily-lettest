import {useState} from 'react';
import {ArrowLeft, CheckCircle2, KeyRound} from 'lucide-react';
import {
  br,
  calc,
  ORDER_STATUS_LABELS,
  sumTxnsComm,
  sumTxnsNet,
  sumTxnsPrice,
  txnKindLabel,
  txnStatusLabel,
  type Customer,
  type Merchant,
  type Order,
  type PurchaseCode,
  type Transaction,
} from '../types';
import {DataTable, KeyValueRow, Tag} from './DataTable';

interface MerchantPortalProps {
  merchant: Merchant;
  page: string | null;
  onGoHome: () => void;
  customers: Customer[];
  codes: PurchaseCode[];
  txns: Transaction[];
  orders: Order[];
  note: string;
  onLookupCode: (code: string) => Promise<PurchaseCode | null>;
  onSendAmount: (code: PurchaseCode, amount: number) => Promise<boolean>;
  onPriceOrder: (order: Order, amount: number, cfee: number) => Promise<boolean>;
  onDeclineOrder: (order: Order) => Promise<void>;
  onHandover: (order: Order, pickupCode: string) => Promise<boolean>;
}

export function MerchantPortal({
  merchant,
  page,
  onGoHome,
  customers,
  txns,
  orders,
  note,
  onLookupCode,
  onSendAmount,
  onPriceOrder,
  onDeclineOrder,
  onHandover,
}: MerchantPortalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [activeCode, setActiveCode] = useState<PurchaseCode | null>(null);
  const [amtInput, setAmtInput] = useState('');
  const [orderPrices, setOrderPrices] = useState<Record<string, string>>({});
  const [orderFees, setOrderFees] = useState<Record<string, string>>({});
  const [handoverCodes, setHandoverCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const myTxns = txns.filter((t) => t.mid === merchant.id).slice().reverse();
  const okTxns = myTxns.filter((t) => t.status === 'confirmed');
  const myOrders = orders.filter((o) => o.mid === merchant.id).slice().reverse();
  const newOrders = myOrders.filter((o) => o.status === 'requested');
  const handoverOrders = myOrders.filter((o) => o.status === 'accepted');
  const waitingOrders = myOrders.filter((o) =>
    ['priced', 'confirmed', 'pickedup'].includes(o.status),
  );

  const customerLabel = (cid: string, fallback?: string) =>
    customers.find((c) => c.id === cid)?.name || fallback || 'ደንበኛ';

  const activeCustomer = activeCode
    ? customers.find((c) => c.id === activeCode.cid)
    : undefined;

  const amtNum = Number(amtInput) || 0;
  const amtPreview = amtNum > 0 ? calc(amtNum) : null;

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
          <div className="text-sm text-[#5E6B7C]">የተጣራ ገቢ (ከ4% ኮሚሽን በኋላ)</div>
          <div className="font-display font-extrabold text-4xl dd-gradient-text mt-1">
            {br(sumTxnsNet(okTxns))}
          </div>
        </section>
        <section className="dd-surface rounded-3xl p-6">
          <KeyValueRow label="ጠቅላላ ሽያጭ" value={br(sumTxnsPrice(okTxns))} />
          <KeyValueRow label="የዱቤ ዴሊ ኮሚሽን (4%)" value={br(sumTxnsComm(okTxns))} />
          <KeyValueRow
            label="በዱቤ የተሸጠ (ተጣራ)"
            value={br(sumTxnsNet(okTxns.filter((t) => !t.cash)))}
          />
          <KeyValueRow
            label="በካሽ የተሸጠ (ተጣራ)"
            value={br(sumTxnsNet(okTxns.filter((t) => t.cash)))}
          />
          <KeyValueRow label="ጠቅላላ የተረጋገጡ ግብይቶች" value={okTxns.length} />
        </section>
      </div>
    );
  }

  if (page === 'rep') {
    const dates = [...new Set(okTxns.map((t) => t.date))].sort().reverse();
    return (
      <div className="space-y-5">
        {backHeader('የሽያጭ ሪፖርት')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ግብይት', align: 'right'},
              {label: 'ሽያጭ', align: 'right'},
              {label: 'ኮሚሽን', align: 'right'},
              {label: 'የተጣራ', align: 'right'},
            ]}
            rows={dates.map((d) => {
              const list = okTxns.filter((t) => t.date === d);
              return [
                d,
                list.length,
                br(sumTxnsPrice(list)),
                br(sumTxnsComm(list)),
                <b key="n" className="text-[#0B5B3E]">{br(sumTxnsNet(list))}</b>,
              ];
            })}
            footer={[
              'ድምር',
              okTxns.length,
              br(sumTxnsPrice(okTxns)),
              br(sumTxnsComm(okTxns)),
              <b key="fn">{br(sumTxnsNet(okTxns))}</b>,
            ]}
          />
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
              {label: 'ደንበኛ'},
              {label: 'ዓይነት'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ኮሚሽን', align: 'right'},
              {label: 'የተጣራ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={myTxns.map((t) => [
              t.date,
              customerLabel(t.cid, t.customerName),
              txnKindLabel(t),
              br(t.amount),
              br(t.comm || 0),
              <b key="n" className="text-[#0B5B3E]">{br(t.amount - (t.comm || 0))}</b>,
              statusTag(t.status),
            ])}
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
              {label: 'ደንበኛ'},
              {label: 'ዕቃ'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={myOrders.map((o) => [
              o.date,
              <span>
                {customerLabel(o.cid, o.customerName)}
                {o.ccode && <span className="text-xs text-[#5E6B7C] ml-1.5">{o.ccode}</span>}
              </span>,
              o.items.slice(0, 28),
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

  return (
    <div className="space-y-5">
      {note && (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-4 py-3 text-sm text-[#16243A]">
          {note}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <div className="space-y-5 lg:col-span-6">
          {/* In-store code lookup & price entry */}
          <section className="dd-surface rounded-3xl p-6">
            {activeCode ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#0B5B3E]">
                    {activeCustomer?.name || activeCode.customerName}
                  </h2>
                  <Tag variant="ok">ኮድ {activeCode.code}</Tag>
                </div>
                <input
                  type="number"
                  min={1}
                  inputMode="decimal"
                  value={amtInput}
                  onChange={(e) => setAmtInput(e.target.value)}
                  placeholder="ዋጋ በብር"
                  className="w-full rounded-2xl px-4 py-4 bg-black/[0.035] border border-black/10 text-center font-display text-2xl font-extrabold focus:border-amber-500 focus:outline-none"
                />
                <div className="text-xs text-[#5E6B7C] text-center">
                  {amtPreview
                    ? `የሚደርስዎት፦ ${br(amtPreview.net)} (ኮሚሽን ${br(amtPreview.comm)}) · ደንበኛው የሚከፍለው፦ ${br(amtPreview.total)}`
                    : 'የሚደርስዎት = ዋጋ − 4% ኮሚሽን'}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const ok = await onSendAmount(activeCode, Number(amtInput));
                    setBusy(false);
                    if (ok) {
                      setActiveCode(null);
                      setAmtInput('');
                      setCodeInput('');
                    }
                  }}
                  className="dd-btn-primary w-full rounded-2xl py-3.5 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[48px]"
                >
                  ለደንበኛው ላክ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCode(null);
                    setAmtInput('');
                  }}
                  className="w-full rounded-2xl py-3 text-sm font-semibold bg-black/[0.04] border border-black/10 text-[#16243A] cursor-pointer min-h-[44px]"
                >
                  ሰርዝ
                </button>
              </div>
            ) : (
              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  const found = await onLookupCode(codeInput.trim());
                  setBusy(false);
                  if (found) setActiveCode(found);
                }}
              >
                <h2 className="text-lg font-bold text-[#0B5B3E] flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#F5A21B]" />
                  ሱቅ ውስጥ ግዢ · ኮድ ያስገቡ
                </h2>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="w-full rounded-2xl px-4 py-4 bg-black/[0.035] border border-black/10 text-center font-display text-3xl font-extrabold tracking-[0.28em] pl-[0.28em] focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || codeInput.trim().length !== 6}
                  className="dd-btn-primary w-full rounded-2xl py-3.5 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[48px]"
                >
                  ቀጥል
                </button>
              </form>
            )}
          </section>

          {/* Compact merchant stats */}
          <section className="dd-hero rounded-3xl p-6 grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-[#5E6B7C]">የዱቤ ሽያጭ</div>
              <div className="font-display font-extrabold text-xl text-[#C25E00] mt-0.5">
                {br(sumTxnsPrice(okTxns.filter((t) => !t.cash)))}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#5E6B7C]">የካሽ ሽያጭ</div>
              <div className="font-display font-extrabold text-xl text-[#0B5B3E] mt-0.5">
                {br(sumTxnsPrice(okTxns.filter((t) => t.cash)))}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-4 lg:col-span-6">
          {/* New delivery orders needing price */}
          {newOrders.map((o) => {
            const pVal = Number(orderPrices[o.id]) || 0;
            const fVal = o.pay === 'cash' ? Number(orderFees[o.id]) || 0 : null;
            const preview = pVal > 0 ? calc(pVal, fVal) : null;
            return (
              <section
                key={o.id}
                className="dd-surface rounded-3xl p-6 border-2 border-[#F5A21B] space-y-3"
              >
                <div className="text-xs font-semibold text-[#5E6B7C]">
                  አዲስ የዴሊቨሪ ትዕዛዝ · {customerLabel(o.cid, o.customerName)} ·{' '}
                  {o.pay === 'cash' ? 'ካሽ' : 'ዱቤ'}
                  {o.ccode ? ` · ${o.ccode}` : ''}
                </div>
                <div className="font-semibold text-[#16243A]">{o.items}</div>
                <div className="text-xs text-[#5E6B7C]">{o.addr}</div>
                <input
                  type="number"
                  min={1}
                  inputMode="decimal"
                  value={orderPrices[o.id] || ''}
                  onChange={(e) =>
                    setOrderPrices((prev) => ({...prev, [o.id]: e.target.value}))
                  }
                  placeholder="የዕቃ ዋጋ በብር"
                  className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                />
                {o.pay === 'cash' && (
                  <input
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={orderFees[o.id] || ''}
                    onChange={(e) =>
                      setOrderFees((prev) => ({...prev, [o.id]: e.target.value}))
                    }
                    placeholder="የዴሊቨሪ ኮሚሽን (ብር)"
                    className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
                  />
                )}
                <div className="text-xs text-[#5E6B7C]">
                  {preview
                    ? `የሚደርስዎት፦ ${br(preview.net)} (ኮሚሽን ${br(preview.comm)}) · ደንበኛው የሚከፍለው፦ ${br(preview.total)}`
                    : 'የሚደርስዎት = ዋጋ − 4% ኮሚሽን'}
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onPriceOrder(
                        o,
                        Number(orderPrices[o.id]),
                        o.pay === 'cash' ? Number(orderFees[o.id] ?? -1) : 0,
                      );
                      setBusy(false);
                    }}
                    className="dd-btn-primary rounded-2xl py-3 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[44px]"
                  >
                    ዋጋ ላክ
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onDeclineOrder(o);
                      setBusy(false);
                    }}
                    className="rounded-2xl py-3 text-sm font-bold border border-rose-500/40 text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-60 min-h-[44px]"
                  >
                    አትቀበል
                  </button>
                </div>
              </section>
            );
          })}

          {/* Handover orders waiting for courier code */}
          {handoverOrders.map((o) => (
            <section
              key={o.id}
              className="dd-surface rounded-3xl p-6 border-2 border-[#F5A21B] space-y-3"
            >
              <div className="text-xs font-semibold text-[#5E6B7C]">
                ለወጣቱ ያስረክቡ · {o.courierName || 'ዴሊቨሪ ወጣት'}
              </div>
              <div className="font-semibold text-[#16243A]">{o.items}</div>
              <div className="text-sm font-bold text-[#0B5B3E]">{br(o.amount)}</div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={handoverCodes[o.id] || ''}
                onChange={(e) =>
                  setHandoverCodes((prev) => ({
                    ...prev,
                    [o.id]: e.target.value.replace(/\D/g, ''),
                  }))
                }
                placeholder="የወጣቱ ኮድ (4 አሃዝ)"
                className="w-full rounded-2xl px-4 py-3.5 bg-black/[0.035] border border-black/10 text-center font-display text-2xl font-extrabold tracking-[0.26em] pl-[0.26em] focus:border-amber-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const ok = await onHandover(o, (handoverCodes[o.id] || '').trim());
                  setBusy(false);
                  if (ok) {
                    setHandoverCodes((prev) => ({...prev, [o.id]: ''}));
                  }
                }}
                className="dd-btn-primary w-full rounded-2xl py-3.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 min-h-[48px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                ዕቃውን አስረከብኩ
              </button>
            </section>
          ))}

          {/* Waiting orders */}
          {waitingOrders.map((o) => (
            <section key={o.id} className="dd-surface rounded-3xl p-5 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[#0B5B3E]">
                  {customerLabel(o.cid, o.customerName)} · {br(o.amount)}
                </div>
                <div className="text-xs text-[#0F6B45] font-semibold mt-1">
                  {ORDER_STATUS_LABELS[o.status]}
                </div>
              </div>
              <Tag>{o.pay === 'cash' ? 'ካሽ' : 'ዱቤ'}</Tag>
            </section>
          ))}

          {!newOrders.length && !handoverOrders.length && !waitingOrders.length && (
            <section className="dd-surface rounded-3xl p-6 text-sm text-[#5E6B7C]">
              አሁን በሂደት ያለ የዴሊቨሪ ትዕዛዝ የለም።
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
