import {useEffect, useState} from 'react';
import {Mail, MapPin, Phone, ShoppingBag, Truck} from 'lucide-react';

const SLIDE_COUNT = 4;

export function PromoBanner() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setIndex((prev) => (prev + 1) % SLIDE_COUNT);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className="relative rounded-2xl overflow-hidden shadow-md border border-black/5 bg-white h-[126px] sm:h-[144px]"
      role="region"
      aria-label="ማስታወቂያ"
    >
      <div
        className="flex h-full w-full transition-transform duration-700 ease-out"
        style={{transform: `translateX(-${index * 100}%)`}}
      >
        {/* Slide 1: Real Dube Daily grocer banner */}
        <div className="w-full h-full shrink-0 relative">
          <img
            src="/banner.jpg"
            alt="ዛሬ ዱቤ አለ — Dube Daily"
            className="w-full h-full object-cover object-center block"
          />
        </div>

        {/* Slide 2: Buy now, pay on payday */}
        <div className="w-full h-full shrink-0 bg-gradient-to-r from-[#0B5B3E] via-[#0F6B45] to-[#1D8C5B] text-white px-5 sm:px-7 flex items-center justify-between gap-4 relative overflow-hidden">
          <div className="min-w-0 z-10">
            <div className="text-[11px] font-bold tracking-[0.22em] text-[#FFB84D] uppercase">
              DUBE DAILY
            </div>
            <div className="font-display font-extrabold text-lg sm:text-xl leading-snug mt-0.5">
              ዛሬ ይግዙ · በወር መጨረሻ ይክፈሉ
            </div>
            <div className="text-xs text-white/85 mt-1 line-clamp-1">
              በ6 አሃዝ ኮድ በቀላሉ በአቅራቢያዎ ሱቅ ይገበያዩ
            </div>
          </div>
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 z-10">
            <ShoppingBag className="w-6 h-6 sm:w-7 sm:h-7 text-[#FFB84D]" />
          </div>
          <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-amber-400/15 pointer-events-none" />
        </div>

        {/* Slide 3: Fast delivery */}
        <div className="w-full h-full shrink-0 bg-gradient-to-r from-[#B45F06] via-[#C97308] to-[#0B5B3E] text-white px-5 sm:px-7 flex items-center justify-between gap-4 relative overflow-hidden">
          <div className="min-w-0 z-10">
            <div className="text-[11px] font-bold tracking-[0.22em] text-amber-200 uppercase">
              ፈጣን ዴሊቨሪ
            </div>
            <div className="font-display font-extrabold text-lg sm:text-xl leading-snug mt-0.5">
              ቤትዎ ድረስ እናደርሳለን
            </div>
            <div className="text-xs text-white/90 mt-1 line-clamp-1">
              በዱቤ ወይም በካሽ — ሲደርስ በ4 አሃዝ ኮድ ያረጋግጡ
            </div>
          </div>
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 z-10">
            <Truck className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
          </div>
          <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
        </div>

        {/* Slide 4: Contact & Aleta Wendo address */}
        <div className="w-full h-full shrink-0 bg-gradient-to-r from-[#0F6B45] via-[#0B5B3E] to-[#16243A] text-white px-5 sm:px-7 flex items-center justify-between gap-3 relative overflow-hidden pb-3">
          <div className="min-w-0 z-10 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFB84D]">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>ለበለጠ መረጃ · አድራሻ፦ አለታ ወንዶ</span>
            </div>
            <a
              href="tel:0911959146"
              className="flex items-center gap-2 font-display font-extrabold text-base sm:text-lg text-white hover:text-[#FFB84D] transition-colors w-fit"
            >
              <Phone className="w-4 h-4 text-[#FFB84D] shrink-0" />
              <span>0911 959 146</span>
            </a>
            <a
              href="mailto:misganalead28@gmail.com"
              className="flex items-center gap-2 text-xs text-white/90 hover:text-white transition-colors truncate w-fit"
            >
              <Mail className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">misganalead28@gmail.com</span>
            </a>
          </div>
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center shrink-0 z-10">
            <Phone className="w-5 h-5 sm:w-6 sm:h-6 text-[#FFB84D]" />
          </div>
          <div className="absolute -right-8 -bottom-10 w-36 h-36 rounded-full bg-amber-400/15 pointer-events-none" />
        </div>
      </div>

      {/* Pagination dots */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20 px-2 py-1 rounded-full bg-black/25 backdrop-blur-xs">
        {Array.from({length: SLIDE_COUNT}).map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`ስላይድ ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
              index === i ? 'w-5 bg-[#FFB84D]' : 'w-1.5 bg-white/60 hover:bg-white'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
