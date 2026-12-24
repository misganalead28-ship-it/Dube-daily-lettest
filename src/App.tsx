import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  KeyRound,
  MapPin,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  calc,
  calcOrder,
  genCcode,
  maxPrice,
  newDocId,
  rndDigits,
  ROLES,
  todayIso,
  type AppState,
  type AreaCode,
  type Courier,
  type Customer,
  type Merchant,
  type MerchantDirectory,
  type Order,
  type PurchaseCode,
  type Role,
  type Transaction,
} from './types';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  clearPinLock,
  loadStoredPinLock,
  savePinLock,
  verifyPinLock,
  type StoredPinLock,
} from './utils/pinLock';
import {CustomerPortal} from './components/CustomerPortal';
import {MerchantPortal} from './components/MerchantPortal';
import {CourierPortal} from './components/CourierPortal';
import {AdminPortal} from './components/AdminPortal';
import {DrawerMenu} from './components/DrawerMenu';
import {OfflineBanner, PWAInstallButton} from './components/PWAInstallButton';
import {PromoBanner} from './components/PromoBanner';
import {PinLockScreen} from './components/PinLockScreen';
import {
  hasAcceptedTerms,
  markTermsAccepted,
  TERMS_AGREE_LABEL,
  TermsModal,
} from './components/TermsModal';

const EMPTY_STATE: AppState = {
  customers: [],
  merchants: [],
  merchantDirectory: [],
  couriers: [],
  codes: [],
  txns: [],
  orders: [],
};

function mergeById<T extends {id: string}>(parts: Record<string, T[]>): T[] {
  const map = new Map<string, T>();
  for (const list of Object.values(parts)) {
    for (const item of list) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.27A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.27v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.63l4 3.1c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDelegatedAdmin, setIsDelegatedAdmin] = useState(false);

  // Returning quick-PIN unlock state
  const [pinRecord, setPinRecord] = useState<StoredPinLock | null>(() => loadStoredPinLock());
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pinMode, setPinMode] = useState<'none' | 'setup'>('none');
  const [promptedPinForUid, setPromptedPinForUid] = useState<string | null>(null);

  const [role, setRole] = useState<Role>('customer');
  const [page, setPage] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [termsTab, setTermsTab] = useState<'short' | 'full'>('short');
  const [termsAccepted, setTermsAccepted] = useState<boolean>(() => hasAcceptedTerms());

  const [who, setWho] = useState<{
    customer: string | null;
    merchant: string | null;
    courier: string | null;
  }>({
    customer: null,
    merchant: null,
    courier: null,
  });

  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [globalErr, setGlobalErr] = useState('');
  const [notes, setNotes] = useState<Record<Role, string>>({
    customer: '',
    merchant: '',
    courier: '',
    admin: '',
  });

  // Phone + PIN login state (for admin portal quick switching)
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const txnsBucketsRef = useRef<Record<string, Transaction[]>>({});
  const ordersBucketsRef = useRef<Record<string, Order[]>>({});

  const isAdmin = Boolean(
    user?.emailVerified &&
      ((user.email || '').toLowerCase() === ADMIN_EMAIL || isDelegatedAdmin),
  );

  // Sync data-role attribute for role-tinted background
  useEffect(() => {
    document.documentElement.setAttribute('data-role', role);
  }, [role]);

  // Initial Firebase connectivity probe + Auth state listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setIsDelegatedAdmin(false);

      if (!nextUser) {
        setPinUnlocked(false);
        setPinMode('none');
        setAuthReady(true);
        return;
      }

      const saved = loadStoredPinLock();
      if (saved && saved.uid === nextUser.uid) {
        setPinRecord(saved);
        // Require quick PIN unlock when returning with a saved device PIN
        setPinUnlocked(false);
      } else {
        setPinRecord(null);
        setPinUnlocked(true);
      }

      if (
        nextUser.emailVerified &&
        (nextUser.email || '').toLowerCase() !== ADMIN_EMAIL
      ) {
        try {
          const snap = await getDocFromServer(doc(db, 'admins', nextUser.uid));
          setIsDelegatedAdmin(snap.exists());
        } catch {
          setIsDelegatedAdmin(false);
        }
      }

      if (
        nextUser.emailVerified &&
        (nextUser.email || '').toLowerCase() === ADMIN_EMAIL
      ) {
        setRole('admin');
      }

      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Prompt first-time PIN setup after fresh Google sign-in
  useEffect(() => {
    if (
      authReady &&
      user &&
      user.emailVerified &&
      !pinRecord &&
      pinMode === 'none' &&
      promptedPinForUid !== user.uid
    ) {
      setPromptedPinForUid(user.uid);
      setPinMode('setup');
    }
  }, [authReady, user, pinRecord, pinMode, promptedPinForUid]);

  // Real-time Firestore listeners (gated on authReady + verified user)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setState(EMPTY_STATE);
      return;
    }

    setGlobalErr('');
    const unsubs: (() => void)[] = [];
    txnsBucketsRef.current = {};
    ordersBucketsRef.current = {};

    const onErr = (op: OperationType, path: string) => (err: unknown) => {
      setGlobalErr(handleFirestoreError(err, op, path));
    };

    const email = (user.email || '').toLowerCase();

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'customers'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              customers: snap.docs.map((d) => ({...(d.data() as Customer), id: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'customers'),
        ),
        onSnapshot(
          query(collection(db, 'merchants'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              merchants: snap.docs.map((d) => ({...(d.data() as Merchant), id: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'merchants'),
        ),
        onSnapshot(
          query(collection(db, 'merchantDirectory'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              merchantDirectory: snap.docs.map((d) => ({
                ...(d.data() as MerchantDirectory),
                id: d.id,
              })),
            }));
          },
          onErr(OperationType.LIST, 'merchantDirectory'),
        ),
        onSnapshot(
          query(collection(db, 'couriers'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              couriers: snap.docs.map((d) => ({...(d.data() as Courier), id: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'couriers'),
        ),
        onSnapshot(
          query(collection(db, 'codes'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              codes: snap.docs.map((d) => ({...(d.data() as PurchaseCode), code: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'codes'),
        ),
        onSnapshot(
          query(collection(db, 'txns'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              txns: snap.docs.map((d) => ({...(d.data() as Transaction), id: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'txns'),
        ),
        onSnapshot(
          query(collection(db, 'orders'), limit(200)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              orders: snap.docs.map((d) => ({...(d.data() as Order), id: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'orders'),
        ),
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'merchantDirectory'), where('active', '==', true), limit(100)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              merchantDirectory: snap.docs.map((d) => ({
                ...(d.data() as MerchantDirectory),
                id: d.id,
              })),
            }));
          },
          onErr(OperationType.LIST, 'merchantDirectory'),
        ),
        onSnapshot(
          query(collection(db, 'customers'), where('email', '==', email), limit(10)),
          (snap) => {
            const list = snap.docs.map((d) => ({...(d.data() as Customer), id: d.id}));
            setState((prev) => ({...prev, customers: list}));
            if (list.length > 0) {
              setWho((prev) => ({...prev, customer: prev.customer || list[0].id}));
            }
          },
          onErr(OperationType.LIST, 'customers'),
        ),
        onSnapshot(
          query(collection(db, 'merchants'), where('email', '==', email), limit(10)),
          (snap) => {
            const list = snap.docs.map((d) => ({...(d.data() as Merchant), id: d.id}));
            setState((prev) => ({...prev, merchants: list}));
            if (list.length > 0) {
              setWho((prev) => ({...prev, merchant: prev.merchant || list[0].id}));
            }
          },
          onErr(OperationType.LIST, 'merchants'),
        ),
        onSnapshot(
          query(collection(db, 'couriers'), where('email', '==', email), limit(10)),
          (snap) => {
            const list = snap.docs.map((d) => ({...(d.data() as Courier), id: d.id}));
            setState((prev) => ({...prev, couriers: list}));
            if (list.length > 0) {
              setWho((prev) => ({...prev, courier: prev.courier || list[0].id}));
            }
          },
          onErr(OperationType.LIST, 'couriers'),
        ),
        onSnapshot(
          query(collection(db, 'codes'), where('customerEmail', '==', email), limit(50)),
          (snap) => {
            setState((prev) => ({
              ...prev,
              codes: snap.docs.map((d) => ({...(d.data() as PurchaseCode), code: d.id})),
            }));
          },
          onErr(OperationType.LIST, 'codes'),
        ),
      );

      for (const field of ['customerEmail', 'merchantEmail'] as const) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'txns'), where(field, '==', email), limit(100)),
            (snap) => {
              txnsBucketsRef.current[field] = snap.docs.map((d) => ({
                ...(d.data() as Transaction),
                id: d.id,
              }));
              setState((prev) => ({...prev, txns: mergeById(txnsBucketsRef.current)}));
            },
            onErr(OperationType.LIST, `txns:${field}`),
          ),
        );
      }

      for (const field of ['customerEmail', 'merchantEmail', 'courierEmail'] as const) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'orders'), where(field, '==', email), limit(100)),
            (snap) => {
              ordersBucketsRef.current[field] = snap.docs.map((d) => ({
                ...(d.data() as Order),
                id: d.id,
              }));
              setState((prev) => ({...prev, orders: mergeById(ordersBucketsRef.current)}));
            },
            onErr(OperationType.LIST, `orders:${field}`),
          ),
        );
      }
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isAdmin]);

  const setNote = useCallback((r: Role, msg: string) => {
    setNotes((prev) => ({...prev, [r]: msg}));
  }, []);

  const shopDirectory = useMemo<MerchantDirectory[]>(() => {
    if (state.merchantDirectory.length > 0) return state.merchantDirectory;
    return state.merchants.map((m) => ({
      id: m.id,
      name: m.name,
      area: m.area,
      active: true,
    }));
  }, [state.merchantDirectory, state.merchants]);

  const activeCustomer = useMemo(
    () => state.customers.find((c) => c.id === who.customer) || null,
    [state.customers, who.customer],
  );
  const activeMerchant = useMemo(
    () => state.merchants.find((m) => m.id === who.merchant) || null,
    [state.merchants, who.merchant],
  );
  const activeCourier = useMemo(
    () => state.couriers.find((k) => k.id === who.courier) || null,
    [state.couriers, who.courier],
  );

  // Clean up stale selections if deleted
  useEffect(() => {
    if (who.customer && !state.customers.some((c) => c.id === who.customer)) {
      setWho((prev) => ({...prev, customer: null}));
    }
    if (who.merchant && !state.merchants.some((m) => m.id === who.merchant)) {
      setWho((prev) => ({...prev, merchant: null}));
    }
    if (who.courier && !state.couriers.some((k) => k.id === who.courier)) {
      setWho((prev) => ({...prev, courier: null}));
    }
  }, [state.customers, state.merchants, state.couriers, who]);

  const handleSignOut = async () => {
    try {
      clearPinLock();
      setPinRecord(null);
      setPinUnlocked(false);
      setPinMode('none');
      setPromptedPinForUid(null);
      await signOutUser();
      setWho({customer: null, merchant: null, courier: null});
      setPage(null);
    } catch (e) {
      setGlobalErr(handleFirestoreError(e, OperationType.WRITE, 'auth/signOut'));
    }
  };

  const handleGoogleSignIn = async () => {
    if (!termsAccepted) {
      setGlobalErr('እባክዎ መጀመሪያ የአጠቃቀም ውሉን (Terms & Conditions) አንብበው «እስማማለሁ» የሚለውን ምልክት ያድርጉ።');
      return;
    }
    setAuthBusy(true);
    setGlobalErr('');
    try {
      await signInWithGoogle();
      markTermsAccepted();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/popup-closed-by-user/i.test(msg)) {
        setGlobalErr(`በ Google መግባት አልተሳካም፦ ${msg.slice(0, 90)}`);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSetupPin = async (pin: string) => {
    if (!user) return;
    const saved = await savePinLock({
      uid: user.uid,
      email: (user.email || '').toLowerCase(),
      displayName: user.displayName || (isAdmin ? 'አስተዳደር' : ''),
      pin,
    });
    setPinRecord(saved);
    setPinUnlocked(true);
    setPinMode('none');
  };

  const handleUnlockWithPin = async (pin: string): Promise<boolean> => {
    if (!pinRecord) return false;
    const ok = await verifyPinLock(pin, pinRecord);
    if (ok) {
      setPinUnlocked(true);
    }
    return ok;
  };

  // ---------- Customer Actions ----------
  const handleGenCode = async () => {
    if (!activeCustomer) return;
    if (activeCustomer.limit - activeCustomer.used <= 0) {
      setNote('customer', 'ሊሚትዎ አልቋል።');
      return;
    }
    let code = '';
    do {
      code = rndDigits(6);
    } while (state.codes.some((k) => k.code === code && !k.used));

    const payload: PurchaseCode = {
      code,
      cid: activeCustomer.id,
      customerName: activeCustomer.name,
      customerEmail: activeCustomer.email || '',
      exp: Date.now() + 15 * 60000,
      used: false,
    };

    try {
      await setDoc(doc(db, 'codes', code), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNote('customer', '');
    } catch (e) {
      setNote('customer', handleFirestoreError(e, OperationType.CREATE, `codes/${code}`));
    }
  };

  const handleDecideTxn = async (txn: Transaction, ok: boolean) => {
    const cust = state.customers.find((c) => c.id === txn.cid);
    if (!cust) return;
    const total = calc(txn.amount).total;
    const approve = ok && total <= cust.limit - cust.used;
    const nextStatus = approve ? 'confirmed' : 'rejected';
    const nextUsed = approve ? Math.round((cust.used + total) * 100) / 100 : cust.used;

    if (ok && !approve) {
      setNote('customer', 'ሊሚትዎ አይበቃም፤ ግዢው ውድቅ ሆኗል።');
    } else {
      setNote('customer', '');
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'txns', txn.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      if (approve) {
        batch.update(doc(db, 'customers', cust.id), {
          used: nextUsed,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (e) {
      setNote('customer', handleFirestoreError(e, OperationType.UPDATE, `txns/${txn.id}`));
    }
  };

  const handleSendOrder = async (params: {
    mid: string;
    items: string;
    addr: string;
    pay: 'credit' | 'cash';
  }): Promise<boolean> => {
    if (!activeCustomer) return false;
    const items = params.items.trim();
    const addr = params.addr.trim();
    if (!items || !addr) {
      setNote('customer', 'ዕቃዎቹን እና አድራሻውን ያስገቡ።');
      return false;
    }
    const shop = shopDirectory.find((m) => m.id === params.mid);
    if (!shop) {
      setNote('customer', 'እባክዎ ሱቅ ይምረጡ።');
      return false;
    }
    const fullMerch = state.merchants.find((m) => m.id === shop.id);
    const id = newDocId('ord');
    const order: Order = {
      id,
      cid: activeCustomer.id,
      customerName: activeCustomer.name,
      customerPhone: activeCustomer.phone,
      customerEmail: activeCustomer.email || '',
      mid: shop.id,
      merchantName: shop.name,
      merchantEmail: fullMerch?.email || '',
      items,
      addr,
      ccode: activeCustomer.ccode || '',
      area: activeCustomer.area || '',
      pay: activeCustomer.cash ? 'cash' : params.pay,
      status: 'requested',
      amount: 0,
      cfee: 0,
      kid: '',
      courierName: '',
      courierEmail: '',
      pcode: '',
      dcode: '',
      remit: false,
      date: todayIso(),
    };

    try {
      await setDoc(doc(db, 'orders', id), {
        ...order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNote('customer', 'ትዕዛዝዎ ለሱቁ ተልኳል። ዋጋ እስኪወጣ ይጠብቁ።');
      return true;
    } catch (e) {
      setNote('customer', handleFirestoreError(e, OperationType.CREATE, `orders/${id}`));
      return false;
    }
  };

  const handleDecideOrder = async (order: Order, ok: boolean) => {
    const cust = state.customers.find((c) => c.id === order.cid);
    if (!cust) return;
    const c = calcOrder(order);
    const canApprove = ok && (order.pay === 'cash' || c.total <= cust.limit - cust.used);

    if (ok && !canApprove) {
      setNote('customer', 'ሊሚትዎ አይበቃም፤ ትዕዛዙ ተሰርዟል።');
    } else {
      setNote('customer', '');
    }

    const pcode = canApprove ? rndDigits(4) : '';
    const dcode = canApprove ? rndDigits(4) : '';
    const nextStatus = canApprove ? 'confirmed' : 'cancelled';
    const nextUsed =
      canApprove && order.pay !== 'cash'
        ? Math.round((cust.used + c.total) * 100) / 100
        : cust.used;

    const txnId = newDocId('txn');
    const newTxn: Transaction = {
      id: txnId,
      cid: cust.id,
      customerName: cust.name,
      customerEmail: cust.email || '',
      mid: order.mid,
      merchantName: order.merchantName,
      merchantEmail: order.merchantEmail || '',
      amount: order.amount,
      fee: c.fee,
      comm: c.comm,
      status: 'confirmed',
      date: todayIso(),
      oid: order.id,
      cash: order.pay === 'cash',
    };

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: nextStatus,
        pcode,
        dcode,
        updatedAt: serverTimestamp(),
      });
      if (canApprove) {
        if (order.pay !== 'cash') {
          batch.update(doc(db, 'customers', cust.id), {
            used: nextUsed,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'txns', txnId), {
          ...newTxn,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (e) {
      setNote('customer', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
    }
  };

  // ---------- Merchant Actions ----------
  const handleLookupCode = async (code: string): Promise<PurchaseCode | null> => {
    const localFound = state.codes.find(
      (k) => k.code === code && !k.used && k.exp > Date.now(),
    );
    if (localFound) {
      setNote('merchant', '');
      return localFound;
    }
    if (/^\d{6}$/.test(code)) {
      try {
        const snap = await getDoc(doc(db, 'codes', code));
        if (snap.exists()) {
          const data = snap.data() as PurchaseCode;
          if (!data.used && data.exp > Date.now()) {
            setNote('merchant', '');
            return data;
          }
        }
      } catch {
        // fall through to invalid message
      }
    }
    setNote('merchant', 'ኮዱ ትክክል አይደለም ወይም ጊዜው አልፏል።');
    return null;
  };

  const handleSendAmount = async (codeObj: PurchaseCode, amount: number): Promise<boolean> => {
    if (!activeMerchant) return false;
    if (!amount || amount <= 0) {
      setNote('merchant', 'ዋጋ ያስገቡ።');
      return false;
    }
    const cust = state.customers.find((c) => c.id === codeObj.cid);
    const c = calc(amount);
    if (cust && c.total > cust.limit - cust.used) {
      const rem = cust.limit - cust.used;
      setNote(
        'merchant',
        `ዋጋው ከደንበኛው ቀሪ ሊሚት (${rem.toLocaleString('en-US')} ብር) ይበልጣል። ከፍተኛው ዋጋ ${maxPrice(rem).toLocaleString('en-US')} ብር ነው (8% ክፍያ ተጨምሮ)።`,
      );
      return false;
    }
    const txnId = newDocId('txn');
    const newTxn: Transaction = {
      id: txnId,
      cid: codeObj.cid,
      customerName: cust?.name || codeObj.customerName,
      customerEmail: cust?.email || codeObj.customerEmail || '',
      mid: activeMerchant.id,
      merchantName: activeMerchant.name,
      merchantEmail: activeMerchant.email || '',
      amount,
      fee: c.fee,
      comm: c.comm,
      status: 'pending',
      date: todayIso(),
      oid: '',
      cash: false,
    };

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'codes', codeObj.code), {
        used: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'txns', txnId), {
        ...newTxn,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setNote('merchant', 'ዋጋው ተልኳል። ደንበኛው እስኪያረጋግጥ ይጠብቁ።');
      return true;
    } catch (e) {
      setNote('merchant', handleFirestoreError(e, OperationType.WRITE, `txns/${txnId}`));
      return false;
    }
  };

  const handlePriceOrder = async (
    order: Order,
    amount: number,
    cfee: number,
  ): Promise<boolean> => {
    if (!amount || amount <= 0) {
      setNote('merchant', 'ዋጋ ያስገቡ።');
      return false;
    }
    const cust = state.customers.find((c) => c.id === order.cid);
    if (order.pay !== 'cash' && cust && calc(amount).total > cust.limit - cust.used) {
      const rem = cust.limit - cust.used;
      setNote(
        'merchant',
        `ዋጋው ከደንበኛው ቀሪ ሊሚት (${rem.toLocaleString('en-US')} ብር) ይበልጣል። ከፍተኛው ዋጋ ${maxPrice(rem).toLocaleString('en-US')} ብር ነው (8% ክፍያ ተጨምሮ)።`,
      );
      return false;
    }
    if (order.pay === 'cash' && (Number.isNaN(cfee) || cfee < 0)) {
      setNote('merchant', 'የካሽ ትዕዛዝ ስለሆነ የዴሊቨሪ ኮሚሽን ያስገቡ።');
      return false;
    }
    const feeValue = order.pay === 'cash' ? cfee : 0;

    try {
      await updateDoc(doc(db, 'orders', order.id), {
        amount,
        cfee: feeValue,
        status: 'priced',
        updatedAt: serverTimestamp(),
      });
      setNote('merchant', 'ዋጋው ተልኳል። ደንበኛው እስኪያረጋግጥ ይጠብቁ።');
      return true;
    } catch (e) {
      setNote('merchant', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
      return false;
    }
  };

  const handleDeclineOrder = async (order: Order) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
      setNote('merchant', '');
    } catch (e) {
      setNote('merchant', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
    }
  };

  const handleHandover = async (order: Order, pickupCode: string): Promise<boolean> => {
    if (pickupCode !== order.pcode) {
      setNote('merchant', 'የወጣቱ ኮድ ትክክል አይደለም።');
      return false;
    }
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'pickedup',
        updatedAt: serverTimestamp(),
      });
      setNote('merchant', 'ዕቃው ለወጣቱ ተላልፏል።');
      return true;
    } catch (e) {
      setNote('merchant', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
      return false;
    }
  };

  // ---------- Courier Actions ----------
  const handleAcceptOrder = async (order: Order) => {
    if (!activeCourier) return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'accepted',
        kid: activeCourier.id,
        courierName: activeCourier.name,
        courierEmail: activeCourier.email || '',
        updatedAt: serverTimestamp(),
      });
      setNote('courier', '');
    } catch (e) {
      setNote('courier', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
    }
  };

  const handleDeliverOrder = async (order: Order, deliveryCode: string): Promise<boolean> => {
    if (deliveryCode !== order.dcode) {
      setNote('courier', 'የደንበኛው ኮድ ትክክል አይደለም።');
      return false;
    }
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'delivered',
        updatedAt: serverTimestamp(),
      });
      setNote('courier', 'ዴሊቨሪው ተጠናቋል።');
      return true;
    } catch (e) {
      setNote('courier', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
      return false;
    }
  };

  // ---------- Admin Actions ----------
  const handleUpdateCustomerLimit = async (cust: Customer, newLimit: number) => {
    if (Number.isNaN(newLimit) || newLimit < 0) return;
    try {
      await updateDoc(doc(db, 'customers', cust.id), {
        limit: newLimit,
        updatedAt: serverTimestamp(),
      });
      setNote('admin', `የ ${cust.name} ሊሚት ተቀይሯል።`);
    } catch (e) {
      setNote('admin', handleFirestoreError(e, OperationType.UPDATE, `customers/${cust.id}`));
    }
  };

  const handleMarkCustomerRepaid = async (cust: Customer) => {
    try {
      await updateDoc(doc(db, 'customers', cust.id), {
        used: 0,
        updatedAt: serverTimestamp(),
      });
      setNote('admin', `የ ${cust.name} ዕዳ ተከፍሏል ተብሎ ተመዝግቧል።`);
    } catch (e) {
      setNote('admin', handleFirestoreError(e, OperationType.UPDATE, `customers/${cust.id}`));
    }
  };

  const handleAssignCustomerCode = async (cust: Customer, area: AreaCode) => {
    const ccode = genCcode(area, state.customers);
    try {
      await updateDoc(doc(db, 'customers', cust.id), {
        area,
        ccode,
        updatedAt: serverTimestamp(),
      });
      setNote('admin', `ለ ${cust.name} ኮድ ${ccode} ተሰጥቷል።`);
    } catch (e) {
      setNote('admin', handleFirestoreError(e, OperationType.UPDATE, `customers/${cust.id}`));
    }
  };

  const handleRemitCash = async (order: Order) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        remit: true,
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      setNote('admin', handleFirestoreError(e, OperationType.UPDATE, `orders/${order.id}`));
    }
  };

  const handleRegisterUser = async (payload: {
    type: 'credit' | 'cash' | 'merchant' | 'courier';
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
  }) => {
    if (!payload.name || payload.phone.length < 4) {
      setNote('admin', 'እባክዎ ስም እና ትክክለኛ ስልክ ቁጥር ያስገቡ።');
      return null;
    }
    const pin = rndDigits(4);
    const typeLabel = {
      credit: 'የዱቤ ደንበኛ',
      cash: 'የካሽ ደንበኛ',
      merchant: 'ነጋዴ',
      courier: 'ዴሊቨሪ ወጣት',
    }[payload.type];

    if (payload.type === 'credit' || payload.type === 'cash') {
      const id = newDocId('cust');
      const ccode = genCcode(payload.area, state.customers);
      const cust: Customer = {
        id,
        name: payload.name,
        phone: payload.phone,
        email: payload.email.trim().toLowerCase(),
        pin,
        area: payload.area,
        home: payload.home,
        ccode,
        employer: payload.type === 'credit' ? payload.employer : '',
        etype: payload.type === 'credit' ? payload.etype : '',
        letter: payload.type === 'credit' ? payload.letter : '',
        limit: payload.type === 'credit' ? payload.limit : 0,
        used: 0,
        cash: payload.type === 'cash',
      };
      try {
        await setDoc(doc(db, 'customers', id), {
          ...cust,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        setNote('admin', handleFirestoreError(e, OperationType.CREATE, `customers/${id}`));
        return null;
      }
      setNote('admin', '');
      return {name: cust.name, phone: cust.phone, pin, type: typeLabel, ccode};
    }

    if (payload.type === 'merchant') {
      const id = newDocId('merch');
      const merch: Merchant = {
        id,
        name: payload.name,
        phone: payload.phone,
        email: payload.email.trim().toLowerCase(),
        pin,
        area: payload.areaLabel,
      };
      const dirEntry: MerchantDirectory = {
        id,
        name: payload.name,
        area: payload.areaLabel,
        active: true,
      };
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'merchants', id), {
          ...merch,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'merchantDirectory', id), {
          ...dirEntry,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (e) {
        setNote('admin', handleFirestoreError(e, OperationType.CREATE, `merchants/${id}`));
        return null;
      }
      setNote('admin', '');
      return {name: merch.name, phone: merch.phone, pin, type: typeLabel};
    }

    const id = newDocId('cour');
    const cour: Courier = {
      id,
      name: payload.name,
      phone: payload.phone,
      email: payload.email.trim().toLowerCase(),
      pin,
    };
    try {
      await setDoc(doc(db, 'couriers', id), {
        ...cour,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      setNote('admin', handleFirestoreError(e, OperationType.CREATE, `couriers/${id}`));
      return null;
    }
    setNote('admin', '');
    return {name: cour.name, phone: cour.phone, pin, type: typeLabel};
  };

  // Phone + PIN login handler (for admin portal quick switching)
  const handlePinLogin = (r: Exclude<Role, 'admin'>) => {
    setLoginErr('');
    const cleanPhone = loginPhone.replace(/\D/g, '');
    const cleanPin = loginPin.trim();
    const list =
      r === 'customer'
        ? state.customers
        : r === 'merchant'
          ? state.merchants
          : state.couriers;
    const found = list.find(
      (item) => item.phone.replace(/\D/g, '') === cleanPhone && item.pin === cleanPin,
    );
    if (!found) {
      setLoginErr('ስልክ ቁጥር ወይም የይለፍ ኮድ (PIN) ትክክል አይደለም።');
      return;
    }
    setWho((prev) => ({...prev, [r]: found.id}));
    setLoginPhone('');
    setLoginPin('');
  };

  // ---------- Loading Gate ----------
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-sm w-full space-y-4">
          <div className="h-36 rounded-3xl bg-black/[0.05] animate-pulse" />
          <div className="h-24 rounded-3xl bg-black/[0.05] animate-pulse" />
          <div className="h-24 rounded-3xl bg-black/[0.05] animate-pulse" />
        </div>
      </div>
    );
  }

  // ---------- First-Time Mobile-First Sign-In Screen ----------
  if (!user) {
    return (
      <div className="min-h-[100dvh] flex flex-col justify-between lg:justify-center px-4 py-5 sm:py-8">
        <div className="max-w-4xl mx-auto w-full flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-center">
          {/* Compact Mobile Brand Bar / Desktop Hero */}
          <div className="lg:col-span-6 space-y-4">
            {/* Mobile compact brand header */}
            <div className="flex lg:hidden items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/logo.png"
                  alt="ዱቤ ዴሊ"
                  className="w-11 h-11 object-contain p-1.5 rounded-2xl bg-white shadow-sm ring-1 ring-amber-400/35 shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="text-xl font-extrabold text-[#0B5B3E] leading-none truncate">
                    ዱቤ ዴሊ
                  </h1>
                  <div className="text-[9.5px] font-bold tracking-[0.28em] text-[#B45F06] mt-1">
                    DUBE DAILY
                  </div>
                </div>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 border border-black/10 text-[11px] font-semibold text-[#0B5B3E] shrink-0">
                <MapPin className="w-3 h-3" />
                አለታ ወንዶ
              </div>
            </div>

            {/* Desktop rich emerald hero */}
            <div className="hidden lg:block rounded-3xl bg-gradient-to-br from-[#0B5B3E] via-[#0F6B45] to-[#163829] text-white p-8 shadow-xl relative overflow-hidden">
              <div className="absolute -right-14 -top-14 w-48 h-48 rounded-full bg-amber-400/20 blur-2xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-16 w-44 h-44 rounded-full bg-emerald-300/15 blur-2xl pointer-events-none" />

              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src="/logo.png"
                      alt="ዱቤ ዴሊ"
                      className="w-14 h-14 object-contain p-2 rounded-2xl bg-white shadow-md"
                    />
                    <div>
                      <h1 className="text-3xl font-extrabold tracking-tight leading-none text-white">
                        ዱቤ ዴሊ
                      </h1>
                      <div className="text-[10px] font-bold tracking-[0.3em] text-[#FFB84D] mt-1">
                        DUBE DAILY
                      </div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 border border-white/20 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                    <MapPin className="w-3 h-3" />
                    አለታ ወንዶ
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <h2 className="text-2xl font-bold leading-snug text-white">
                    ዛሬ ይግዙ፣ በደመወዝ ይክፈሉ
                  </h2>
                  <p className="text-sm text-white/80 leading-relaxed">
                    በደንበኛ፣ ነጋዴ፣ ዴሊቨሪ ወጣት እና አስተዳደር መካከል የተሳሰረ ፈጣን እና ታማኝ የግሮሰሪ ዱቤ አገልግሎት።
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                    <ShoppingBag className="w-4 h-4 mx-auto text-[#FFB84D] mb-1" />
                    <div className="text-[11px] font-bold text-white">ደንበኛ</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                    <Store className="w-4 h-4 mx-auto text-[#FFB84D] mb-1" />
                    <div className="text-[11px] font-bold text-white">ነጋዴ</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                    <Truck className="w-4 h-4 mx-auto text-[#FFB84D] mb-1" />
                    <div className="text-[11px] font-bold text-white">ዴሊቨሪ</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="hidden lg:block">
              <PromoBanner />
            </div>
          </div>

          {/* Primary Sign-In Card (immediately above the fold on phones!) */}
          <div className="lg:col-span-6 space-y-4">
            <section className="dd-surface rounded-3xl p-5 sm:p-8 space-y-4 sm:space-y-5">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F6B45]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  ደህንነቱ የተጠበቀ መግቢያ
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#16243A] leading-snug">
                  ዛሬ ይግዙ፣ በደመወዝ ይክፈሉ
                </h2>
                <p className="text-xs sm:text-sm text-[#5E6B7C] leading-relaxed">
                  ለመጀመሪያ ጊዜ በ Google ይግቡ፤ ሌላ ጊዜ በ4 አሃዝ ፒን ብቻ ይገባሉ።
                </p>
              </div>

              {globalErr && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-800">
                  {globalErr}
                </div>
              )}

              <div className="rounded-2xl bg-[#0B5B3E]/[0.045] border border-[#0B5B3E]/15 p-3 space-y-1.5">
                <label className="flex items-start gap-2.5 text-[11.5px] sm:text-xs leading-snug text-[#16243A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      if (e.target.checked) {
                        markTermsAccepted();
                        setGlobalErr('');
                      }
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-[#0B5B3E] shrink-0"
                  />
                  <span>{TERMS_AGREE_LABEL}</span>
                </label>
                <div className="pl-6">
                  <button
                    type="button"
                    onClick={() => {
                      setTermsTab('short');
                      setTermsOpen(true);
                    }}
                    className="text-[11.5px] font-bold text-[#0B5B3E] underline underline-offset-2 hover:text-[#0F6B45] cursor-pointer"
                  >
                    የአጠቃቀም ውል እና ስምምነት ያንብቡ
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="w-full rounded-2xl py-3.5 sm:py-4 px-5 bg-white hover:bg-slate-50 active:scale-[0.99] border border-black/15 shadow-sm text-sm sm:text-base font-bold text-[#16243A] flex items-center justify-center gap-3 transition cursor-pointer disabled:opacity-60 min-h-[52px]"
              >
                <GoogleIcon />
                <span>{authBusy ? 'በመግባት ላይ…' : 'በ Google ይግቡ (Sign In)'}</span>
              </button>

              <div className="rounded-2xl bg-[#0B5B3E]/[0.055] border border-[#0B5B3E]/15 px-3.5 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#0B5B3E]/10 text-[#0B5B3E] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div className="text-xs leading-snug">
                  <div className="font-bold text-[#0B5B3E]">አንዴ ሳይን ኢን → ቀጥሎ በፒን ብቻ</div>
                  <div className="text-[#5E6B7C] mt-0.5">
                    ፒንዎ በስልክዎ ላይ ተጠብቆ ይቀመጣል።
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/[0.07]">
                <a
                  href="tel:0911959146"
                  className="text-xs font-semibold text-[#5E6B7C] hover:text-[#0B5B3E]"
                >
                  0911 959 146
                </a>
                <PWAInstallButton />
              </div>
            </section>

            <div className="lg:hidden">
              <PromoBanner />
            </div>
          </div>
        </div>
        <TermsModal
          open={termsOpen}
          onClose={() => setTermsOpen(false)}
          defaultTab={termsTab}
          showAcceptButton
          accepted={termsAccepted}
          onAccept={() => {
            setTermsAccepted(true);
            markTermsAccepted();
            setGlobalErr('');
          }}
        />
        <OfflineBanner />
      </div>
    );
  }

  // ---------- Returning User: Quick 4-Digit PIN Unlock ----------
  if (pinRecord && !pinUnlocked && pinMode === 'none') {
    return (
      <>
        <PinLockScreen
          mode="unlock"
          userEmail={(user.email || pinRecord.email).toLowerCase()}
          userName={pinRecord.displayName || user.displayName || (isAdmin ? 'አስተዳደር' : '')}
          onUnlock={handleUnlockWithPin}
          onSignOut={() => void handleSignOut()}
        />
        <OfflineBanner />
      </>
    );
  }

  // ---------- First-Time / Change 4-Digit PIN Setup ----------
  if (pinMode === 'setup') {
    return (
      <>
        <PinLockScreen
          mode="setup"
          userEmail={(user.email || '').toLowerCase()}
          userName={user.displayName || (isAdmin ? 'አስተዳደር' : '')}
          onSetup={handleSetupPin}
          onSkipSetup={() => setPinMode('none')}
          onSignOut={() => void handleSignOut()}
        />
        <OfflineBanner />
      </>
    );
  }

  // ---------- Active User Metadata ----------
  const activeEntityName =
    role === 'admin'
      ? 'አስተዳደር'
      : role === 'customer'
        ? activeCustomer?.name
        : role === 'merchant'
          ? activeMerchant?.name
          : activeCourier?.name;

  const activeEntityCode = role === 'customer' ? activeCustomer?.ccode : undefined;

  const canOpenDrawer =
    role === 'admin'
      ? isAdmin
      : role === 'customer'
        ? Boolean(activeCustomer)
        : role === 'merchant'
          ? Boolean(activeMerchant)
          : Boolean(activeCourier);

  const navItems: {id: Role; label: string; icon: typeof UserIcon}[] = [
    {id: 'customer', label: ROLES.customer, icon: ShoppingBag},
    {id: 'merchant', label: ROLES.merchant, icon: Store},
    {id: 'courier', label: ROLES.courier, icon: Truck},
    ...(isAdmin ? [{id: 'admin' as Role, label: ROLES.admin, icon: ShieldCheck}] : []),
  ];

  // ---------- Role Login / Empty Selection View ----------
  const renderRoleGate = (r: Exclude<Role, 'admin'>) => {
    const list =
      r === 'customer'
        ? state.customers
        : r === 'merchant'
          ? state.merchants
          : state.couriers;

    return (
      <section className="dd-surface rounded-3xl p-6 sm:p-8 max-w-lg mx-auto space-y-5">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold text-[#0B5B3E]">
            {ROLES[r]} መግቢያ
          </h2>
          {!isAdmin && user.email && (
            <p className="text-xs text-[#5E6B7C]">
              የተገናኙበት ኢሜይል፦ <b>{user.email}</b>
            </p>
          )}
        </div>

        {isAdmin && list.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5E6B7C]">
              በቀጥታ ይክፈቱ ({ROLES[r]})
            </div>
            <div className="grid gap-2">
              {list.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setWho((prev) => ({...prev, [r]: item.id}));
                    setPage(null);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-black/[0.035] hover:bg-black/[0.07] border border-black/10 text-left cursor-pointer min-h-[48px]"
                >
                  <div>
                    <div className="font-bold text-sm text-[#0B5B3E]">{item.name}</div>
                    <div className="text-xs text-[#5E6B7C]">{item.phone}</div>
                  </div>
                  <span className="text-xs font-bold text-[#0F6B45]">ክፈት →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {isAdmin && list.length > 0 && (
          <form
            className="space-y-3 pt-3 border-t border-black/10"
            onSubmit={(e) => {
              e.preventDefault();
              handlePinLogin(r);
            }}
          >
            <div className="text-xs font-semibold text-[#5E6B7C]">
              ወይም በስልክ እና PIN ይግቡ
            </div>
            <input
              type="tel"
              placeholder="ስልክ ቁጥር (09xxxxxxxx)"
              value={loginPhone}
              onChange={(e) => setLoginPhone(e.target.value)}
              className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm focus:border-amber-500 focus:outline-none"
            />
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="4 አሃዝ PIN"
              value={loginPin}
              onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ''))}
              className="w-full rounded-2xl px-4 py-3 bg-black/[0.035] border border-black/10 text-sm tracking-[0.22em] text-center focus:border-amber-500 focus:outline-none"
            />
            {loginErr && (
              <div className="text-xs text-rose-700 font-semibold">{loginErr}</div>
            )}
            <button
              type="submit"
              className="dd-btn-primary w-full rounded-2xl py-3 text-sm font-bold cursor-pointer min-h-[44px]"
            >
              ግባ
            </button>
          </form>
        )}

        {!isAdmin && list.length === 0 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3.5 text-sm text-amber-900 leading-relaxed">
            ይህ Google ኢሜይል ገና በአስተዳዳሪው እንደ {ROLES[r]} አልተመዘገበም። እባክዎ አስተዳዳሪውን ኢሜይልዎን ({user.email}) እንዲያክል ይጠይቁ።
          </div>
        )}

        {isAdmin && list.length === 0 && (
          <div className="text-center space-y-3">
            <p className="text-sm text-[#5E6B7C]">
              ገና ምንም {ROLES[r]} አልተመዘገበም።
            </p>
            <button
              type="button"
              onClick={() => {
                setRole('admin');
                setPage('n');
              }}
              className="dd-btn-primary rounded-2xl px-5 py-3 text-sm font-bold cursor-pointer"
            >
              አሁን መዝግብ
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="min-h-screen pb-16">
      {/* Header */}
      <header className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo.png"
            alt="ዱቤ ዴሊ"
            className="w-11 h-11 sm:w-12 sm:h-12 object-contain p-1.5 rounded-2xl bg-white shadow-sm ring-1 ring-amber-400/40 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#0B5B3E] leading-tight truncate">
              ዱቤ ዴሊ
            </h1>
            <div className="text-[10px] font-bold tracking-[0.26em] text-[#B45F06]">
              DUBE DAILY
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="ሜኑ"
            className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/90 border border-black/10 text-[#16243A] hover:text-[#0B5B3E] shadow-xs cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Role Switcher */}
      <nav
        aria-label="ፖርታል ምርጫ"
        className="max-w-xl mx-auto px-4 sm:px-6 my-4"
      >
        <div className="bg-white/70 backdrop-blur-lg border border-white/90 rounded-2xl p-1.5 shadow-sm flex gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRole(item.id);
                  setPage(null);
                  setMenuOpen(false);
                }}
                className={`flex-1 flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-xs font-bold transition cursor-pointer min-h-[52px] ${
                  active
                    ? 'dd-btn-primary border-b-[3px] border-b-[#F5A21B]'
                    : 'text-[#5E6B7C] hover:text-[#16243A] hover:bg-black/[0.03]'
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-1 space-y-4">
        {globalErr && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
            {globalErr}
          </div>
        )}

        {role === 'customer' &&
          (activeCustomer ? (
            <CustomerPortal
              customer={activeCustomer}
              page={page}
              onGoHome={() => setPage(null)}
              merchants={shopDirectory}
              codes={state.codes}
              txns={state.txns}
              orders={state.orders}
              note={notes.customer}
              onGenCode={handleGenCode}
              onDecideTxn={handleDecideTxn}
              onSendOrder={handleSendOrder}
              onDecideOrder={handleDecideOrder}
            />
          ) : (
            renderRoleGate('customer')
          ))}

        {role === 'merchant' &&
          (activeMerchant ? (
            <MerchantPortal
              merchant={activeMerchant}
              page={page}
              onGoHome={() => setPage(null)}
              customers={state.customers}
              codes={state.codes}
              txns={state.txns}
              orders={state.orders}
              note={notes.merchant}
              onLookupCode={handleLookupCode}
              onSendAmount={handleSendAmount}
              onPriceOrder={handlePriceOrder}
              onDeclineOrder={handleDeclineOrder}
              onHandover={handleHandover}
            />
          ) : (
            renderRoleGate('merchant')
          ))}

        {role === 'courier' &&
          (activeCourier ? (
            <CourierPortal
              courier={activeCourier}
              page={page}
              onGoHome={() => setPage(null)}
              customers={state.customers}
              merchants={shopDirectory}
              orders={state.orders}
              note={notes.courier}
              onAcceptOrder={handleAcceptOrder}
              onDeliverOrder={handleDeliverOrder}
            />
          ) : (
            renderRoleGate('courier')
          ))}

        {role === 'admin' && isAdmin && (
          <AdminPortal
            page={page}
            onSelectPage={setPage}
            customers={state.customers}
            merchants={state.merchants}
            couriers={state.couriers}
            txns={state.txns}
            orders={state.orders}
            note={notes.admin}
            onUpdateCustomerLimit={handleUpdateCustomerLimit}
            onMarkCustomerRepaid={handleMarkCustomerRepaid}
            onAssignCustomerCode={handleAssignCustomerCode}
            onRemitCash={handleRemitCash}
            onRegisterUser={handleRegisterUser}
            onOpenTerms={(defaultTab = 'full') => {
              setTermsTab(defaultTab);
              setTermsOpen(true);
            }}
          />
        )}

        <div className="sm:hidden pt-2 flex justify-center">
          <PWAInstallButton />
        </div>
      </main>

      <DrawerMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        role={role}
        activePage={page}
        onSelectPage={setPage}
        userName={activeEntityName || ROLES[role]}
        userCode={activeEntityCode}
        hasPinLock={Boolean(pinRecord)}
        onLockApp={() => setPinUnlocked(false)}
        onSetupPin={() => setPinMode('setup')}
        onOpenTerms={() => {
          setTermsTab('short');
          setTermsOpen(true);
        }}
        onSwitchUser={
          role !== 'admin' && isAdmin
            ? () => setWho((prev) => ({...prev, [role]: null}))
            : undefined
        }
        onSignOut={() => void handleSignOut()}
      />

      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        defaultTab={termsTab}
      />

      <OfflineBanner />
    </div>
  );
}
