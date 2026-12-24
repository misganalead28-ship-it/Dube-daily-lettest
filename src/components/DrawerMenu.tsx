import {
  BarChart3,
  FileText,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Package,
  Plus,
  Scale,
  TrendingUp,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {HOME_LABELS, ROLE_MENUS, ROLES, type MenuItem, type Role} from '../types';

function menuIcon(icon: MenuItem['icon']) {
  const cls = 'w-5 h-5 shrink-0';
  switch (icon) {
    case 'summary':
      return <BarChart3 className={cls} />;
    case 'report':
      return <TrendingUp className={cls} />;
    case 'statement':
      return <FileText className={cls} />;
    case 'orders':
      return <Package className={cls} />;
    case 'profile':
      return <User className={cls} />;
    case 'people':
      return <Users className={cls} />;
    case 'revenue':
      return <TrendingUp className={cls} />;
    case 'cash':
      return <Wallet className={cls} />;
    case 'add':
      return <Plus className={cls} />;
  }
}

interface DrawerMenuProps {
  open: boolean;
  onClose: () => void;
  role: Role;
  activePage: string | null;
  onSelectPage: (page: string | null) => void;
  userName: string;
  userCode?: string;
  hasPinLock: boolean;
  onLockApp: () => void;
  onSetupPin: () => void;
  onOpenTerms?: () => void;
  onSwitchUser?: () => void;
  onSignOut?: () => void;
}

export function DrawerMenu({
  open,
  onClose,
  role,
  activePage,
  onSelectPage,
  userName,
  userCode,
  hasPinLock,
  onLockApp,
  onSetupPin,
  onOpenTerms,
  onSwitchUser,
  onSignOut,
}: DrawerMenuProps) {
  if (!open) return null;

  const items = ROLE_MENUS[role];

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-label="ሜኑ"
        className="fixed top-0 bottom-0 left-0 z-50 w-[min(84vw,320px)] bg-white/95 backdrop-blur-xl border-r border-black/10 shadow-2xl p-5 flex flex-col overflow-y-auto"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 20px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
        }}
      >
        <div className="flex items-start justify-between gap-3 pb-4 mb-3 border-b border-black/10">
          <div className="min-w-0">
            <div className="font-display font-bold text-lg text-[#0B5B3E] truncate">
              {userName}
            </div>
            <div className="text-xs font-medium text-[#5E6B7C] mt-0.5">
              {ROLES[role]}
              {userCode ? ` · ${userCode}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ዝጋ"
            className="p-2 rounded-xl border border-black/10 text-[#5E6B7C] hover:bg-black/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5 flex-1">
          <button
            type="button"
            onClick={() => {
              onSelectPage(null);
              onClose();
            }}
            className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-semibold transition cursor-pointer min-h-[48px] ${
              !activePage
                ? 'bg-amber-500/15 text-[#7A3F00] border border-amber-500/35'
                : 'text-[#5E6B7C] hover:bg-black/5 hover:text-[#16243A] border border-transparent'
            }`}
          >
            <Home className="w-5 h-5 shrink-0" />
            <span>{HOME_LABELS[role]}</span>
          </button>

          {items.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPage(item.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-semibold transition cursor-pointer min-h-[48px] ${
                  active
                    ? 'bg-amber-500/15 text-[#7A3F00] border border-amber-500/35'
                    : 'text-[#5E6B7C] hover:bg-black/5 hover:text-[#16243A] border border-transparent'
                }`}
              >
                {menuIcon(item.icon)}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-4 mt-4 border-t border-black/10 space-y-2">
          {onOpenTerms && (
            <button
              type="button"
              onClick={() => {
                onOpenTerms();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-black/[0.035] hover:bg-black/[0.07] text-xs font-bold text-[#16243A] cursor-pointer min-h-[42px]"
            >
              <Scale className="w-4 h-4 text-[#0B5B3E]" />
              <span>የአጠቃቀም ውል እና ስምምነት</span>
            </button>
          )}
          {hasPinLock ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onLockApp();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#0B5B3E]/10 hover:bg-[#0B5B3E]/15 text-xs font-bold text-[#0B5B3E] cursor-pointer min-h-[44px]"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>ቆልፍ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetupPin();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-black/[0.04] hover:bg-black/[0.08] text-xs font-bold text-[#16243A] cursor-pointer min-h-[44px]"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>ፒን ቀይር</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSetupPin();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#0B5B3E]/10 hover:bg-[#0B5B3E]/15 text-sm font-bold text-[#0B5B3E] cursor-pointer min-h-[44px]"
            >
              <KeyRound className="w-4 h-4" />
              <span>የመግቢያ ፒን አዘጋጅ</span>
            </button>
          )}

          {onSwitchUser && (
            <button
              type="button"
              onClick={() => {
                onSwitchUser();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-black/[0.04] hover:bg-black/[0.08] text-sm font-semibold text-[#16243A] cursor-pointer min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>ሌላ መለያ ቀይር</span>
            </button>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-rose-500/30 text-rose-700 hover:bg-rose-50 text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>ውጣ</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
