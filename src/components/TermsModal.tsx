import {useEffect, useState} from 'react';
import {CheckCircle2, FileText, Printer, Scale, ShieldCheck, X} from 'lucide-react';

const TERMS_STORAGE_KEY = 'dd_terms_accepted_v1';
const TERMS_VERSION = 'v1';

export function hasAcceptedTerms(): boolean {
  try {
    const raw = window.localStorage.getItem(TERMS_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {version?: string};
    return parsed?.version === TERMS_VERSION;
  } catch {
    return false;
  }
}

export function markTermsAccepted(email?: string): void {
  try {
    window.localStorage.setItem(
      TERMS_STORAGE_KEY,
      JSON.stringify({
        version: TERMS_VERSION,
        acceptedAt: new Date().toISOString(),
        email: (email || '').toLowerCase(),
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

export const SHORT_TERMS_CLAUSES: {title: string; body: string}[] = [
  {
    title: '1. የአገልግሎቱ ባህሪ',
    body: 'ዱቤ ዴይሊ ለመንግሥትና ለግል ድርጅት ሠራተኞች በመተግበሪያ ወይም በSMS የአስቤዛ ዕቃዎችን በብድር/ዱቤ ያቀርባል፤ ዕቃዎቹን በተረከቡበት ቅጽበት ዕዳው ተረጋግጧል ይቆጠራል።',
  },
  {
    title: '2. የአገልግሎት ክፍያ (8%)',
    body: 'በወሩ ውስጥ ለወሰዱት ጠቅላላ የአስቤዛ ዋጋ በየወሩ 8% የአገልግሎት ክፍያ ይታሰባል።',
  },
  {
    title: '3. ክፍያና የጊዜ ገደብ',
    body: 'ዋናውን ዕዳና የ8% ክፍያ በየወሩ በተወሰነው የደሞዝ ክፍያ ቀን (ከወሩ 25–30) ሙሉ በሙሉ የመክፈል ግዴታ አለብዎት።',
  },
  {
    title: '4. ዘግይቶ ክፍያና እገዳ',
    body: 'ክፍያ ቢዘገይ አካውንትዎ ይታገዳል፤ በውሉ መሠረት ቅጣት (penalty) ሊታሰብ፣ ከዋስትና ወይም ከቀጣሪ መሥሪያ ቤት ጋር የተያያዙ እርምጃዎች ሊወሰዱ ይችላሉ።',
  },
  {
    title: '5. ዲጂታል ፊርማና ደህንነት',
    body: 'OTP/PIN እና በተመዘገበ ስልክዎ የሚላኩ ትዕዛዞች እንደ ሕጋዊ ፊርማ ይቆጠራሉ፤ ስልክዎን ወይም ኮድዎን አያጋሩ።',
  },
  {
    title: '6. የግል መረጃና አለመግባባት',
    body: 'የሰጡት መረጃ ትክክለኛ መሆኑን ያረጋግጣሉ፤ ለብድር ግምገማና ለክፍያ ክትትል ጥቅም ላይ ይውላል። ክርክር ቢነሳ በድርድር፣ ካልተፈታ በአለታ ወንዶ ሥልጣን ባለው ፍርድ ቤት ይታያል።',
  },
];

export const TERMS_AGREE_LABEL =
  'የዱቤ ዴይሊ የአጠቃቀም ውል (Terms & Conditions) አንብቤ ተረድቻለሁ፤ በ8% ወርሃዊ የአገልግሎት ክፍያና በክፍያ ግዴታዎች እስማማለሁ።';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'short' | 'full';
  showAcceptButton?: boolean;
  accepted?: boolean;
  onAccept?: () => void;
}

export function TermsModal({
  open,
  onClose,
  defaultTab = 'short',
  showAcceptButton = false,
  accepted = false,
  onAccept,
}: TermsModalProps) {
  const [tab, setTab] = useState<'short' | 'full'>(defaultTab);
  const [checked, setChecked] = useState(accepted);

  useEffect(() => {
    if (open) {
      setTab(defaultTab);
      setChecked(accepted);
    }
  }, [open, defaultTab, accepted]);

  if (!open) return null;

  const handlePrint = () => {
    setTab('full');
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="የአጠቃቀም ውል እና ስምምነት"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 backdrop-blur-xs print:static print:bg-white print:p-0"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/10 flex flex-col overflow-hidden print:max-h-none print:shadow-none print:border-0 print:rounded-none">
        {/* Header */}
        <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between gap-3 bg-[#f7faf8] shrink-0 print:bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0B5B3E]/10 text-[#0B5B3E] flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0B5B3E] leading-tight truncate">
                የአጠቃቀም ውል እና ስምምነት
              </h2>
              <div className="text-[11px] font-medium text-[#5E6B7C]">
                ዱቤ ዴይሊ · አለታ ወንዶ
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              aria-label="ውሉን አትም"
              className="w-9 h-9 rounded-xl border border-black/10 bg-white text-[#16243A] hover:text-[#0B5B3E] flex items-center justify-center cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ዝጋ"
              className="w-9 h-9 rounded-xl border border-black/10 bg-white text-[#5E6B7C] hover:text-[#16243A] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 bg-white border-b border-black/[0.06] shrink-0 print:hidden">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/[0.045]">
            <button
              type="button"
              onClick={() => setTab('short')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer min-h-[38px] ${
                tab === 'short'
                  ? 'bg-white text-[#0B5B3E] shadow-xs'
                  : 'text-[#5E6B7C] hover:text-[#16243A]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              አጭር ውል (T&amp;C)
            </button>
            <button
              type="button"
              onClick={() => setTab('full')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer min-h-[38px] ${
                tab === 'full'
                  ? 'bg-white text-[#0B5B3E] shadow-xs'
                  : 'text-[#5E6B7C] hover:text-[#16243A]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              ሙሉ የብድር ውል
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-sm text-[#16243A] leading-relaxed">
          {tab === 'short' ? (
            <>
              <div className="rounded-2xl bg-[#0B5B3E]/[0.06] border border-[#0B5B3E]/15 p-3.5 text-xs sm:text-sm text-[#16243A]">
                «እስማማለሁ» (I Agree) የሚለውን ከመጫንዎ በፊት የሚከተሉትን ነጥቦች በጥንቃቄ ያንብቡ።
                በመመዝገብዎ በኢትዮጵያ የፍትሐ ብሔር ሕግ (አንቀጽ 1675 እና 1731) እና በኤሌክትሮኒክስ
                ትራንዛክሽን አዋጅ ቁጥር 1205/2012 መሠረት ከዱቤ ዴይሊ የአስቤዛ ብድር አገልግሎት
                (አድራሻ፦ አለታ ወንዶ) ጋር አስገዳጅ ዲጂታል ስምምነት ይገባሉ።
              </div>

              <div className="space-y-2.5">
                {SHORT_TERMS_CLAUSES.map((clause) => (
                  <div
                    key={clause.title}
                    className="rounded-2xl border border-black/[0.08] bg-white p-3.5 shadow-xs"
                  >
                    <div className="font-bold text-[#0B5B3E] text-sm mb-1">
                      {clause.title}
                    </div>
                    <p className="text-xs sm:text-sm text-[#425264] leading-relaxed">
                      {clause.body}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-4 text-xs sm:text-sm leading-relaxed">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                <b>ማሳሰቢያ፦</b> ይህ የውል ረቂቅ ለመረጃ እና ለሥራ መነሻነት የተዘጋጀ ሲሆን፣ በኢትዮጵያ
                የንግድና የፋይናንስ ሕጎች መሠረት (በተለይ የብድርና የአገልግሎት ክፍያ አወሳሰንን በተመለከተ)
                በሕግ ባለሙያ እንዲታይ ይመከራል።
              </div>

              <div className="text-center space-y-1 border-b border-black/10 pb-3">
                <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0B5B3E]">
                  የዲጂታል የአስቤዛ ብድር (ዱቤ) እና አገልግሎት አቅርቦት ውል ስምምነት
                </h3>
                <p className="text-xs text-[#5E6B7C]">
                  ይህ ውል በኢትዮጵያ ፌዴራላዊ ዴሞክራሲያዊ ሪፐብሊክ የፍትሐ ብሔር ሕግ ቁጥር 1675፣ 1731
                  (የውል አስገዳጅነት)፣ 2471–2489 (የብድር ውል) እና በኤሌክትሮኒክስ ትራንዛክሽን አዋጅ ቁጥር
                  1205/2012 መሠረት ዛሬ [ቀን/ወር/ዓ.ም] በአለታ ወንዶ ከተማ በሚከተሉት ተዋዋይ ወገኖች
                  መካከል ተፈርሟል።
                </p>
              </div>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">አንቀጽ 1፦ ተዋዋይ ወገኖች</h4>
                <p>
                  <b>አበዳሪ / አገልግሎት አቅራቢ፦</b> ዱቤ ዴይሊ የአስቤዛ ብድር አገልግሎት (Dube Daily) —
                  ሲዳማ ክልል፣ አለታ ወንዶ ከተማ፣ ስልክ፦ 0911 959 146፣ ኢሜይል፦
                  misganalead28@gmail.com (ከዚህ በኋላ «አበዳሪ» እየተባለ የሚጠራ)።
                </p>
                <p className="text-[#425264]">
                  <b>ተበዳሪ / ተጠቃሚ፦</b> ሙሉ ስም፡ __________________ | የሥራ ሁኔታ፡ የመንግሥት /
                  የግል ድርጅት ሠራተኛ | መሥሪያ ቤት፡ __________________ | አድራሻ፡ አለታ ወንዶ | ስልክ፡
                  ______________ | መታወቂያ / Fayda ቁጥር፡ ______________
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">አንቀጽ 2፦ የውሉ ዓላማ እና የአገልግሎቱ ባህሪ</h4>
                <p className="text-[#425264]">
                  አበዳሪው በዲጂታል መተግበሪያ (Web/Mobile App) እና በአጭር የጽሑፍ መልዕክት (SMS)
                  ሥርዓት አማካኝነት ለተበዳሪው የዕለት ተዕለት የፍጆታ ዕቃዎችን (አስቤዛን) በዱቤ/ብድር ያቀርባል።
                  ይህ ብድር የሚሰጠው በጥሬ ገንዘብ ሳይሆን በተመረጡ የአስቤዛ ዕቃዎች ዋጋ መጠን ልክ ሆኖ፣
                  ዕቃዎቹ ለተበዳሪው በተረከቡበት ቅጽበት ብድሩ እንደተወሰደ ይቆጠራል (የፍትሐ ብሔር ሕግ ቁጥር
                  2471 እና 2472)።
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">አንቀጽ 3፦ የብድር ገደብ እና አጠቃቀም</h4>
                <p className="text-[#425264]">
                  የተበዳሪው ወርሃዊ ከፍተኛ የብድር ገደብ (Credit Limit) በወርሃዊ ደሞዙ እና በክፍያ ታሪኩ
                  መሠረት ይወሰናል። ተበዳሪው በመተግበሪያው ወይም በተመዘገበው ስልክ ቁጥር በSMS የሚልካቸው
                  ትዕዛዞች እና የማረጋገጫ ኮዶች (OTP/PIN) በኤሌክትሮኒክስ ትራንዛክሽን አዋጅ ቁጥር
                  1205/2012 አንቀጽ 6 እና 11 መሠረት እንደ ሕጋዊ ፊርማ እና የዕዳ ማረጋገጫ ሰነድ ያገለግላሉ።
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">አንቀጽ 4፦ የአገልግሎት ክፍያ እና የመክፈያ ጊዜ</h4>
                <p className="text-[#425264]">
                  <b>የአገልግሎት ክፍያ (Service Fee)፦</b> ተበዳሪው በወሩ ውስጥ ለወሰደው ጠቅላላ የአስቤዛ
                  ዋጋ (Principal) በየወሩ <b>8% (ስምንት በመቶ)</b> የዲጂታል ፕላትፎርም፣ የአስተዳደር እና
                  የአገልግሎት ክፍያ ይከፍላል።
                </p>
                <p className="text-[#425264]">
                  <b>የመክፈያ ጊዜ፦</b> ጠቅላላ የአስቤዛ ዋጋው ከ8% የአገልግሎት ክፍያ ጋር በየወሩ መጨረሻ
                  (ከወሩ 25 እስከ 30) ሙሉ በሙሉ የመክፈል ግዴታ አለበት (የፍትሐ ብሔር ሕግ ቁጥር 2481)።
                  ክፍያው በባንክ ሂሳብ፣ በዲጂታል ክፍያ ወይም በደሞዝ ተቀናሽ ውክልና መሠረት ይፈጸማል።
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">
                  አንቀጽ 5፦ የዘገየ ክፍያ፣ ቅጣት እና የሕግ ውጤት
                </h4>
                <p className="text-[#425264]">
                  ተበዳሪው በተወሰነው ጊዜ ውስጥ ክፍያውን ካልፈጸመ የዲጂታል አገልግሎቱ ወዲያውኑ ይታገዳል።
                  ክፍያው ካለፈ በፍትሐ ብሔር ሕግ ቁጥር 1803፣ 1889 እና 2489 መሠረት የመዘግየት ቅጣት
                  ሊታሰብበት ይችላል፤ ከ30 ቀናት በላይ ከዘገየ አበዳሪው ጉዳዩን ወደ ሕግ የመውሰድና ከቀጣሪ መሥሪያ
                  ቤት ወይም ከዋስትና ሰጪው ላይ በሕግ አግባብ የማስከፈል መብት አለው።
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">አንቀጽ 6፦ የተበዳሪ ግዴታዎች እና ዋስትና</h4>
                <p className="text-[#425264]">
                  ተበዳሪው አድራሻ ወይም የሥራ ቦታ ከቀየረ በ5 የሥራ ቀናት ውስጥ የማሳወቅ ግዴታ አለበት።
                  የአካውንት PIN/Password እና ስልክ በጥንቃቄ መያዝ አለበት። ለብድሩ ዋስትና የመሥሪያ ቤት የሥራና
                  ደሞዝ ማረጋገጫ ደብዳቤ ወይም በፍትሐ ብሔር ሕግ ቁጥር 1920 መሠረት የግል ዋስ ያቀርባል።
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">አንቀጽ 7፦ ውሉ የሚቋረጥበት ሁኔታ</h4>
                <p className="text-[#425264]">
                  ተበዳሪው ዕዳውንና የአገልግሎት ክፍያውን ሙሉ በሙሉ ከከፈለ በኋላ በማንኛውም ጊዜ አገልግሎቱን
                  ማቋረጥ ይችላል። ግዴታ ካልተፈጸመ ወይም የተሳሳተ መረጃ ከቀረበ አበዳሪው ውሉን ወዲያውኑ ማቋረጥ
                  ይችላል (የፍትሐ ብሔር ሕግ ቁጥር 1784)።
                </p>
              </section>

              <section className="space-y-1.5">
                <h4 className="font-bold text-[#0B5B3E]">
                  አንቀጽ 8፦ አለመግባባት አፈታት እና ተፈጻሚ ሕግ
                </h4>
                <p className="text-[#425264]">
                  አለመግባባት በቅድሚያ በሰላማዊ ድርድር ይፈታል፤ ካልተቻለ በአለታ ወንዶ ከተማ ሥልጣን ባለው ፍርድ
                  ቤት በኢትዮጵያ ሕግ መሠረት ይታያል።
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-bold text-[#0B5B3E]">
                  አንቀጽ 9፦ የውሉ ጸንቶ መቆያ ጊዜ እና ፊርማ
                </h4>
                <p className="text-[#425264]">
                  ይህ ውል በሁለቱ ወገኖች ከተፈረመበት ቀን ጀምሮ የጸና ሲሆን፣ ተዋዋይ ወገኖች ሙሉ ይዘቱን አንብበውና
                  ተስማምተው ፈርመዋል (የፍትሐ ብሔር ሕግ ቁጥር 1731)።
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="rounded-xl border border-black/15 p-3 space-y-1.5">
                    <div className="font-bold text-[#0B5B3E]">ስለ አበዳሪ (ዱቤ ዴይሊ)</div>
                    <div>ስም፦ ____________________</div>
                    <div>ኃላፊነት፦ ________________</div>
                    <div>ፊርማ እና ማህተም፦ ________</div>
                  </div>
                  <div className="rounded-xl border border-black/15 p-3 space-y-1.5">
                    <div className="font-bold text-[#0B5B3E]">ስለ ተበዳሪ</div>
                    <div>ስም፦ ____________________</div>
                    <div>ፊርማ፦ __________________</div>
                    <div>ቀን፦ ____________________</div>
                  </div>
                </div>
                <div className="rounded-xl border border-black/15 p-3 text-xs space-y-1.5">
                  <div className="font-bold text-[#0B5B3E]">
                    ምስክሮች (የፍትሐ ብሔር ሕግ ቁጥር 1727)
                  </div>
                  <div>1. ስም፦ ______________ አድራሻ፦ __________ ፊርማ፦ ________</div>
                  <div>2. ስም፦ ______________ አድራሻ፦ __________ ፊርማ፦ ________</div>
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t border-black/10 bg-[#f7faf8] shrink-0 space-y-3 print:hidden"
          style={{paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)'}}
        >
          {showAcceptButton && onAccept ? (
            <>
              <label className="flex items-start gap-2.5 text-xs leading-snug text-[#16243A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-[#0B5B3E] shrink-0"
                />
                <span>{TERMS_AGREE_LABEL}</span>
              </label>
              <button
                type="button"
                disabled={!checked}
                onClick={() => {
                  onAccept();
                  onClose();
                }}
                className="dd-btn-primary w-full rounded-2xl py-3 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 min-h-[46px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                እስማማለሁ (I Agree)
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-black/10 bg-white text-xs font-bold text-[#16243A] hover:text-[#0B5B3E] cursor-pointer min-h-[42px]"
              >
                <Printer className="w-4 h-4" />
                አትም
              </button>
              <button
                type="button"
                onClick={onClose}
                className="dd-btn-primary px-6 py-2.5 rounded-2xl text-xs font-bold cursor-pointer min-h-[42px]"
              >
                ዝጋ
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
