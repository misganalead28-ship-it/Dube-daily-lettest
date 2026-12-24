import {useState} from 'react';
import {Delete, KeyRound, Lock, LogOut, ShieldCheck} from 'lucide-react';

interface PinLockScreenProps {
  mode: 'unlock' | 'setup';
  userEmail: string;
  userName?: string;
  onUnlock?: (pin: string) => Promise<boolean>;
  onSetup?: (pin: string) => Promise<void>;
  onSkipSetup?: () => void;
  onSignOut: () => void;
}

const KEY_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export function PinLockScreen({
  mode,
  userEmail,
  userName,
  onUnlock,
  onSetup,
  onSkipSetup,
  onSignOut,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const initial = (userName || userEmail || 'D').trim().charAt(0).toUpperCase();

  const handleDigit = async (digit: string) => {
    if (busy || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length !== 4) return;

    if (mode === 'unlock' && onUnlock) {
      setBusy(true);
      const ok = await onUnlock(next);
      setBusy(false);
      if (!ok) {
        setError('የገባው ፒን ትክክል አይደለም። እባክዎ እንደገና ይሞክሩ።');
        setPin('');
      }
      return;
    }

    if (mode === 'setup' && onSetup) {
      if (firstPin === null) {
        setFirstPin(next);
        setPin('');
      } else if (firstPin !== next) {
        setError('ሁለቱ ፒኖች አይመሳሰሉም። እንደገና ይሞክሩ።');
        setFirstPin(null);
        setPin('');
      } else {
        setBusy(true);
        await onSetup(next);
        setBusy(false);
      }
    }
  };

  const handleBackspace = () => {
    if (busy) return;
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const title =
    mode === 'unlock'
      ? 'በፒን ይግቡ'
      : firstPin === null
        ? 'ባለ 4 አሃዝ ፒን ይፍጠሩ'
        : 'ፒንዎን ያረጋግጡ';

  const subtitle =
    mode === 'unlock'
      ? `እንኳን ደህና ተመለሱ${userName ? `፣ ${userName.split(' ')[0]}` : ''}`
      : firstPin === null
        ? 'በሚቀጥለው ጊዜ በፍጥነት በፒን ብቻ ለመግባት ይጠቅማል።'
        : 'አዲሱን ፒንዎን እንደገና ያስገቡ።';

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center gap-2.5">
          <img
            src="/logo.png"
            alt="ዱቤ ዴሊ"
            className="w-14 h-14 object-contain p-2 rounded-2xl bg-white shadow-md ring-1 ring-amber-400/35"
          />
          <div>
            <div className="text-xl font-extrabold text-[#0B5B3E] tracking-tight">
              ዱቤ ዴሊ
            </div>
            <div className="text-[10px] font-bold tracking-[0.3em] text-[#B45F06]">
              DUBE DAILY
            </div>
          </div>
        </div>

        {/* Main PIN card */}
        <div className="dd-surface rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#0B5B3E]/10 text-[#0B5B3E] flex items-center justify-center">
              {mode === 'unlock' ? (
                <Lock className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <h2 className="text-xl font-bold text-[#16243A]">{title}</h2>
            <p className="text-xs text-[#5E6B7C] leading-relaxed">{subtitle}</p>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] text-[11px] font-medium text-[#5E6B7C] max-w-full">
              <span className="w-4 h-4 rounded-full bg-[#0B5B3E] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {initial}
              </span>
              <span className="truncate">{userEmail}</span>
            </div>
          </div>

          {/* 4 PIN dots */}
          <div className="flex items-center justify-center gap-4 py-2">
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all duration-150 ${
                    filled
                      ? 'bg-[#0B5B3E] scale-115 shadow-sm ring-4 ring-[#0B5B3E]/15'
                      : 'bg-black/[0.1] border border-black/15'
                  }`}
                />
              );
            })}
          </div>

          {error && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-700 text-center">
              {error}
            </div>
          )}

          {/* Numeric keypad */}
          <div className="space-y-2.5 pt-1">
            {KEY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="grid grid-cols-3 gap-2.5">
                {row.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDigit(digit)}
                    className="h-14 rounded-2xl bg-white hover:bg-[#0B5B3E]/[0.06] active:scale-95 border border-black/[0.08] text-xl font-bold text-[#16243A] shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    {digit}
                  </button>
                ))}
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex items-center justify-center">
                {mode === 'setup' && firstPin !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setFirstPin(null);
                      setPin('');
                      setError('');
                    }}
                    className="text-xs font-bold text-[#5E6B7C] hover:text-[#0B5B3E] cursor-pointer px-2 py-2"
                  >
                    እንደገና
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDigit('0')}
                className="h-14 rounded-2xl bg-white hover:bg-[#0B5B3E]/[0.06] active:scale-95 border border-black/[0.08] text-xl font-bold text-[#16243A] shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                0
              </button>
              <button
                type="button"
                disabled={busy || pin.length === 0}
                onClick={handleBackspace}
                aria-label="አጥፋ"
                className="h-14 rounded-2xl bg-black/[0.035] hover:bg-black/[0.07] active:scale-95 border border-black/[0.06] text-[#5E6B7C] flex items-center justify-center transition cursor-pointer disabled:opacity-40"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.07]">
            {mode === 'setup' && onSkipSetup ? (
              <button
                type="button"
                onClick={onSkipSetup}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E6B7C] hover:text-[#0B5B3E] cursor-pointer py-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                በኋላ አዘጋጃለሁ
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 cursor-pointer py-1.5 ml-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              {mode === 'unlock' ? 'ፒን ረሳሁ / ሌላ መለያ' : 'ውጣ'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
