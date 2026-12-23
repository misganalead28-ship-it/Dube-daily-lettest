import {useState} from 'react';
import {ArrowLeft, CheckCircle2, MapPin, Phone} from 'lucide-react';
import {
  areaName,
  br,
  calcOrder,
  formatPhone,
  ORDER_STATUS_LABELS,
  sumOrdersTotal,
  type Courier,
  type Customer,
  type MerchantDirectory,
  type Order,
} from '../types';
import {DataTable, KeyValueRow, Tag} from './DataTable';

interface CourierPortalProps {
  courier: Courier;
  page: string | null;
  onGoHome: () => void;
  customers: Customer[];
  merchants: MerchantDirectory[];
  orders: Order[];
  note: string;
  onAcceptOrder: (order: Order) => Promise<void>;
  onDeliverOrder: (order: Order, deliveryCode: string) => Promise<boolean>;
}

export function CourierPortal({
  courier,
  page,
  onGoHome,
  customers,
  merchants,
  orders,
  note,
  onAcceptOrder,
  onDeliverOrder,
}: CourierPortalProps) {
  const [areaFilter, setAreaFilter] = useState('');
  const [deliveryCodes, setDeliveryCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const openOrders = orders
    .filter((o) => o.status === 'confirmed')
    .sort((a, b) => String(a.area).localeCompare(String(b.area)));
  const areasOpen = [...new Set(openOrders.map((o) => o.area || 'oth'))];
  const filteredOpen =
    areasOpen.length > 1 && areaFilter
      ? openOrders.filter((o) => (o.area || 'oth') === areaFilter)
      : openOrders;

  const myOrders = orders.filter((o) => o.kid === courier.id).slice().reverse();
  const going = myOrders.filter((o) => o.status === 'accepted');
  const onWay = myOrders.filter((o) => o.status === 'pickedup');
  const delivered = myOrders.filter((o) => o.status === 'delivered');
  const cashDelivered = delivered.filter((o) => o.pay === 'cash');

  const customerOf = (o: Order) => customers.find((c) => c.id === o.cid);
  const merchantName = (o: Order) =>
    merchants.find((m) => m.id === o.mid)?.name || o.merchantName || 'ሱቅ';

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
          <div className="text-sm text-[#5E6B7C]">ያደረሱት</div>
          <div className="font-display font-extrabold text-4xl dd-gradient-text mt-1">
            {delivered.length}
          </div>
        </section>
        <section className="dd-surface rounded-3xl p-6">
          <KeyValueRow label="በሂደት ያሉ" value={going.length + onWay.length} />
          <KeyValueRow
            label="በእጅዎ ያለ ካሽ"
            value={br(sumOrdersTotal(cashDelivered.filter((o) => !o.remit)))}
          />
          <KeyValueRow
            label="ለቢሮ ያስረከቡት ካሽ"
            value={br(sumOrdersTotal(cashDelivered.filter((o) => o.remit)))}
          />
        </section>
      </div>
    );
  }

  if (page === 'rep') {
    const dates = [...new Set(delivered.map((o) => o.date))].sort().reverse();
    return (
      <div className="space-y-5">
        {backHeader('የዴሊቨሪ ሪፖርት')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ዴሊቨሪ', align: 'right'},
              {label: 'ካሽ', align: 'right'},
            ]}
            rows={dates.map((d) => {
              const list = delivered.filter((o) => o.date === d);
              return [
                d,
                list.length,
                br(sumOrdersTotal(list.filter((o) => o.pay === 'cash'))),
              ];
            })}
            footer={['ድምር', delivered.length, <b key="c">{br(sumOrdersTotal(cashDelivered))}</b>]}
          />
        </section>
      </div>
    );
  }

  if (page === 'cash') {
    return (
      <div className="space-y-5">
        {backHeader('የካሽ ስቴትመንት')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ደንበኛ'},
              {label: 'ካሽ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={cashDelivered.map((o) => [
              o.date,
              customerOf(o)?.name || o.customerName,
              br(calcOrder(o).total),
              o.remit ? <Tag key="ok" variant="ok">ተረክቧል</Tag> : <Tag key="wa" variant="wa">በእጅዎ</Tag>,
            ])}
            footer={['', 'ድምር', <b key="s">{br(sumOrdersTotal(cashDelivered))}</b>, '']}
          />
        </section>
        <section className="dd-surface rounded-3xl p-6">
          <KeyValueRow
            label="በእጅዎ"
            value={br(sumOrdersTotal(cashDelivered.filter((o) => !o.remit)))}
          />
          <KeyValueRow
            label="ለቢሮ የተረከበ"
            value={br(sumOrdersTotal(cashDelivered.filter((o) => o.remit)))}
          />
        </section>
      </div>
    );
  }

  if (page === 'ord') {
    return (
      <div className="space-y-5">
        {backHeader('የእኔ ዴሊቨሪዎች')}
        <section className="dd-surface rounded-3xl p-5 sm:p-6">
          <DataTable
            columns={[
              {label: 'ቀን'},
              {label: 'ነጋዴ'},
              {label: 'ደንበኛ'},
              {label: 'ዋጋ', align: 'right'},
              {label: 'ሁኔታ'},
            ]}
            rows={myOrders.map((o) => [
              o.date,
              merchantName(o),
              <span>
                {customerOf(o)?.name || o.customerName}
                {o.ccode && <span className="text-xs text-[#5E6B7C] ml-1.5">{o.ccode}</span>}
              </span>,
              o.amount ? br(o.amount) : '—',
              <Tag key="st" variant={o.status === 'delivered' ? 'ok' : 'default'}>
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

      {/* Active summary strip */}
      <section className="dd-hero rounded-3xl p-5 grid grid-cols-3 gap-3 text-center">
        <div>
          <div className="font-display font-extrabold text-xl text-[#C25E00]">
            {going.length + onWay.length}
          </div>
          <div className="text-xs text-[#5E6B7C]">በእጅዎ</div>
        </div>
        <div>
          <div className="font-display font-extrabold text-xl text-[#0B5B3E]">
            {delivered.length}
          </div>
          <div className="text-xs text-[#5E6B7C]">ያደረሱት</div>
        </div>
        <div>
          <div className="font-display font-extrabold text-xl text-[#0B5B3E]">
            {br(sumOrdersTotal(cashDelivered.filter((o) => !o.remit)))}
          </div>
          <div className="text-xs text-[#5E6B7C]">የሚረከብ ካሽ</div>
        </div>
      </section>

      {/* Out for delivery */}
      {onWay.map((o) => {
        const cust = customerOf(o);
        const phone = cust?.phone || o.customerPhone;
        return (
          <section
            key={o.id}
            className="dd-surface rounded-3xl p-6 border-2 border-[#F5A21B] space-y-3"
          >
            <div className="text-xs font-semibold text-[#5E6B7C]">ለደንበኛው ያድርሱ</div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0F6B45]/10 border border-[#0F6B45]/25 text-[#0B5B3E] text-xs font-extrabold tracking-widest">
                <MapPin className="w-3 h-3" />
                {o.ccode || '—'}
              </span>
              <Tag>{areaName(o.area) || '—'}</Tag>
              <Tag variant={o.pay === 'cash' ? 'wa' : 'ok'}>
                {o.pay === 'cash' ? `ካሽ ${br(calcOrder(o).total)}` : 'ዱቤ'}
              </Tag>
            </div>
            <div className="font-bold text-lg text-[#0B5B3E]">
              {cust?.name || o.customerName}
            </div>
            <div className="text-sm text-[#5E6B7C] space-y-1">
              <div>{o.addr}</div>
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="inline-flex items-center gap-1.5 text-[#0F6B45] font-semibold hover:underline"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {formatPhone(phone)}
                </a>
              )}
            </div>
            {o.pay === 'cash' && (
              <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 px-4 py-2.5 text-sm font-bold text-[#7A3F00]">
                ከደንበኛው የሚቀበሉት ካሽ፦ {br(calcOrder(o).total)}
              </div>
            )}
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={deliveryCodes[o.id] || ''}
              onChange={(e) =>
                setDeliveryCodes((prev) => ({
                  ...prev,
                  [o.id]: e.target.value.replace(/\D/g, ''),
                }))
              }
              placeholder="የደንበኛው ኮድ (4 አሃዝ)"
              className="w-full rounded-2xl px-4 py-3.5 bg-black/[0.035] border border-black/10 text-center font-display text-2xl font-extrabold tracking-[0.26em] pl-[0.26em] focus:border-amber-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await onDeliverOrder(o, (deliveryCodes[o.id] || '').trim());
                setBusy(false);
                if (ok) {
                  setDeliveryCodes((prev) => ({...prev, [o.id]: ''}));
                }
              }}
              className="dd-btn-primary w-full rounded-2xl py-3.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 min-h-[48px]"
            >
              <CheckCircle2 className="w-4 h-4" />
              አደረስኩ
            </button>
          </section>
        );
      })}

      {/* Accepted, waiting to pick up from merchant */}
      {going.map((o) => (
        <section
          key={o.id}
          className="dd-surface rounded-3xl p-6 border-2 border-[#F5A21B] space-y-3"
        >
          <div className="text-xs font-semibold text-[#5E6B7C]">
            ወደ {merchantName(o)} ሄደው ዕቃውን ይረከቡ
          </div>
          <div className="font-semibold text-[#16243A]">{o.items}</div>
          <div className="text-xs text-[#5E6B7C]">ለነጋዴው ይህን ኮድ ያሳዩ</div>
          <div className="dd-code-box rounded-2xl py-4 text-center font-display font-extrabold text-3xl tracking-[0.22em] pl-[0.22em] text-[#0B5B3E]">
            {o.pcode}
          </div>
        </section>
      ))}

      {/* Area filter chips */}
      {areasOpen.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setAreaFilter('')}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer min-h-[40px] ${
              !areaFilter
                ? 'dd-btn-primary'
                : 'bg-white/85 border border-black/10 text-[#16243A]'
            }`}
          >
            ሁሉም
          </button>
          {areasOpen.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAreaFilter(a)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer min-h-[40px] ${
                areaFilter === a
                  ? 'dd-btn-primary'
                  : 'bg-white/85 border border-black/10 text-[#16243A]'
              }`}
            >
              {areaName(a) || 'ሌላ'}
            </button>
          ))}
        </div>
      )}

      {/* Open orders */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filteredOpen.map((o) => (
          <section key={o.id} className="dd-surface rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0F6B45]/10 border border-[#0F6B45]/25 text-[#0B5B3E] text-xs font-extrabold tracking-widest">
                <MapPin className="w-3 h-3" />
                {o.ccode || '—'}
              </span>
              <Tag>{areaName(o.area) || '—'}</Tag>
            </div>
            <div className="font-bold text-[#0B5B3E]">
              {merchantName(o)} → {o.addr}
            </div>
            <div className="text-sm text-[#5E6B7C]">
              {o.items}
              <div className="mt-1 font-semibold text-[#16243A]">
                {o.pay === 'cash' ? `ካሽ ${br(calcOrder(o).total)}` : br(o.amount)}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onAcceptOrder(o);
                setBusy(false);
              }}
              className="dd-btn-primary w-full rounded-2xl py-3 text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[44px]"
            >
              ተቀበል
            </button>
          </section>
        ))}
      </div>

      {!openOrders.length && !going.length && !onWay.length && (
        <section className="dd-surface rounded-3xl p-6 text-sm text-[#5E6B7C]">
          አሁን ክፍት ዴሊቨሪ የለም።
        </section>
      )}
    </div>
  );
}
