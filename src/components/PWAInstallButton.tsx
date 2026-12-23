import {useState} from 'react';
import {Download, Share, PlusSquare, WifiOff, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export function PWAInstallButton() {
  const {isInstallable, isIOS, isInstalled, installApp} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isIOS) {
            setShowIOSGuide(true);
          } else {
            void installApp();
          }
        }}
        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/90 hover:bg-white border border-[#0B5B3E]/20 text-[#0B5B3E] text-xs font-bold shadow-sm transition cursor-pointer whitespace-nowrap min-h-[44px]"
        aria-label="መተግበሪያ ጫን"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>መተግበሪያ ጫን</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="መተግበሪያ መጫኛ መመሪያ"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#0B5B3E]">Dube Daily ን ይጫኑ</h3>
                <p className="text-xs text-[#5E6B7C] mt-0.5">በ iPhone / iPad Safari ላይ</p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-2 rounded-xl text-[#5E6B7C] hover:bg-slate-100 cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm text-[#16243A]">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F7F5EF]">
                <Share className="w-5 h-5 text-[#0B5B3E] shrink-0" />
                <span>በታችኛው አሞሌ ላይ ያለውን Share ምልክት ይንኩ።</span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F7F5EF]">
                <PlusSquare className="w-5 h-5 text-[#0B5B3E] shrink-0" />
                <span>«Add to Home Screen» የሚለውን ይምረጡ።</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="dd-btn-primary w-full rounded-2xl py-3 text-sm font-bold cursor-pointer"
            >
              ገብቶኛል
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-40 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 shadow-lg flex items-center gap-2.5 text-sm font-semibold"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-700" />
      <span>ኢንተርኔት የለም — የተቀመጠውን መረጃ እያሳየ ነው።</span>
    </div>
  );
}
