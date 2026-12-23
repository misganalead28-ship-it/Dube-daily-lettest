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
  LogOut,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  addrOf,
  calc,
  calcOrder,
  createDemoSeedState,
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
import {CustomerPortal} from './components/CustomerPortal';
import {MerchantPortal} from './components/MerchantPortal';
import {CourierPortal} from './components/CourierPortal';
import {AdminPortal} from './components/AdminPortal';
import {DrawerMenu} from './components/DrawerMenu';
import {OfflineBanner, PWAInstallButton} from './components/PWAInstallButton';

const EMPTY_STATE: AppState = {
  customers: [],
  merchants: [],
  merchantDirectory: [],
  couriers: [],
  codes: [],
  txns: [],
  orders: [],
};

const DEMO_STORAGE_KEY = 'dd_local_demo_v2';

function loadDemoState(): AppState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (Array.isArray(parsed.customers) && Array.isArray(parsed.merchants)) {
        return {
          customers: parsed.customers || [],
          merchants: parsed.merchants || [],
          merchantDirectory:
            parsed.merchantDirectory ||
            (parsed.merchants || []).map((m) => ({
              id: m.id,
              name: m.name,
              area: m.area,
              active: true,
            })),
          couriers: parsed.couriers || [],
          codes: parsed.codes || [],
          txns: parsed.txns || [],
          orders: parsed.orders || [],
        };
      }
    }
  } catch {
    // ignore storage read errors
  }
  return createDemoSeedState();
}

function mergeById<T extends {id: string}>(parts: Record<string, T[]>): T[] {
  const map = new Map<string, T>();
  for (const list of Object.values(parts)) {
    for (const item of list) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDelegatedAdmin, setIsDelegatedAdmin] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [role, setRole] = useState<Role>('customer');
  const [page, setPage] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const [who, setWho] = useState<{customer: string | null; merchant: string | null; courier: string | null}>({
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

  // Phone + PIN login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const txnsBucketsRef = useRef<Record<string, Transaction[]>>({});
  const ordersBucketsRef = useRef<Record<string, Order[]>>({});

  const isAdmin =
    isDemoMode ||
    Boolean(
      user?.emailVerified &&
        ((user.email || '').toLowerCase() === ADMIN_EMAIL || isDelegatedAdmin),
    );

  // Sync data-role attribute for role-tinted background
  useEffect(() => {
    document.documentElement.setAttribute('data-role', role);
  }, [role]);

  // Persist demo state to localStorage when in demo mode
  useEffect(() => {
    if (!isDemoMode) return;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [isDemoMode, state]);

  // Initial Firebase connectivity probe + Auth state listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setIsDelegatedAdmin(false);
      if (
        nextUser &&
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
        nextUser &&
        nextUser.emailVerified &&
        (nextUser.email || '').toLowerCase() === ADMIN_EMAIL
      ) {
        setRole('admin');
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Real-time Firestore listeners (gated on authReady + signed-in verified user)
  useEffect(() => {
    if (isDemoMode || !authReady || !user || !user.emailVerified) {
      if (!isDemoMode) {
        setState(EMPTY_STATE);
      }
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
      // Scoped queries for non-admin verified Google users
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
  }, [authReady, user, isAdmin, isDemoMode]);

  // Helper to update role note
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

  // Clean up stale active profile selections if deleted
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

  const enterDemoMode = () => {
    const seed = loadDemoState();
    setState(seed);
    setIsDemoMode(true);
    setWho({
      customer: seed.customers[0]?.id || null,
      merchant: seed.merchants[0]?.id || null,
      courier: seed.couriers[0]?.id || null,
    });
    setRole('customer');
    setPage(null);
    setGlobalErr('');
  };

  const handleSignOut = async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setState(EMPTY_STATE);
      setWho({customer: null, merchant: null, courier: null});
      setPage(null);
      return;
    }
    try {
      await signOutUser();
      setWho({customer: null, merchant: null, courier: null});
      setPage(null);
    } catch (e) {
      setGlobalErr(handleFirestoreError(e, OperationType.WRITE, 'auth/signOut'));
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setGlobalErr('');
    try {
      await signInWithGoogle();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/popup-closed-by-user/i.test(msg)) {
        setGlobalErr(`በ Google መግባት አልተሳካም፦ ${msg.slice(0, 90)}`);
      }
    } finally {
      setAuthBusy(false);
    }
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

    if (isDemoMode) {
      setState((prev) => ({...prev, codes: [...prev.codes, payload]}));
      setNote('customer', '');
      return;
    }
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

    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        txns: prev.txns.map((t) => (t.id === txn.id ? {...t, status: nextStatus} : t)),
        customers: prev.customers.map((c) =>
          c.id === cust.id ? {...c, used: nextUsed} : c,
        ),
      }));
      return;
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

    if (isDemoMode) {
      setState((prev) => ({...prev, orders: [...prev.orders, order]}));
      setNote('customer', 'ትዕዛዝዎ ለሱቁ ተልኳል። ዋጋ እስኪወጣ ይጠብቁ።');
      return true;
    }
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

    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id ? {...o, status: nextStatus, pcode, dcode} : o,
        ),
        customers: prev.customers.map((x) =>
          x.id === cust.id ? {...x, used: nextUsed} : x,
        ),
        txns: canApprove ? [...prev.txns, newTxn] : prev.txns,
      }));
      return;
    }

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
    if (!isDemoMode && /^\d{6}$/.test(code)) {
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

    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        codes: prev.codes.map((k) =>
          k.code === codeObj.code ? {...k, used: true} : k,
        ),
        txns: [...prev.txns, newTxn],
      }));
      setNote('merchant', 'ዋጋው ተልኳል። ደንበኛው እስኪያረጋግጥ ይጠብቁ።');
      return true;
    }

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

    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id ? {...o, amount, cfee: feeValue, status: 'priced'} : o,
        ),
      }));
      setNote('merchant', 'ዋጋው ተልኳል። ደንበኛው እስኪያረጋግጥ ይጠብቁ።');
      return true;
    }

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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id ? {...o, status: 'declined'} : o,
        ),
      }));
      setNote('merchant', '');
      return;
    }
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id ? {...o, status: 'pickedup'} : o,
        ),
      }));
      setNote('merchant', 'ዕቃው ለወጣቱ ተላልፏል።');
      return true;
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: 'accepted',
                kid: activeCourier.id,
                courierName: activeCourier.name,
                courierEmail: activeCourier.email || '',
              }
            : o,
        ),
      }));
      setNote('courier', '');
      return;
    }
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id ? {...o, status: 'delivered'} : o,
        ),
      }));
      setNote('courier', 'ዴሊቨሪው ተጠናቋል።');
      return true;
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === cust.id ? {...c, limit: newLimit} : c,
        ),
      }));
      setNote('admin', `የ ${cust.name} ሊሚት ተቀይሯል።`);
      return;
    }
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === cust.id ? {...c, used: 0} : c,
        ),
      }));
      setNote('admin', `የ ${cust.name} ዕዳ ተከፍሏል ተብሎ ተመዝግቧል።`);
      return;
    }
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === cust.id ? {...c, area, ccode} : c,
        ),
      }));
      setNote('admin', `ለ ${cust.name} ኮድ ${ccode} ተሰጥቷል።`);
      return;
    }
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
    if (isDemoMode) {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === order.id ? {...o, remit: true} : o,
        ),
      }));
      return;
    }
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
      if (isDemoMode) {
        setState((prev) => ({...prev, customers: [...prev.customers, cust]}));
      } else {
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
      if (isDemoMode) {
        setState((prev) => ({
          ...prev,
          merchants: [...prev.merchants, merch],
          merchantDirectory: [...prev.merchantDirectory, dirEntry],
        }));
      } else {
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
    if (isDemoMode) {
      setState((prev) => ({...prev, couriers: [...prev.couriers, cour]}));
    } else {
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
    }
    setNote('admin', '');
    return {name: cour.name, phone: cour.phone, pin, type: typeLabel};
  };

  // Phone + PIN login handler (for Demo Mode / Admin quick portal switching)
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
  if (!authReady && !isDemoMode) {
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

  // ---------- Auth Gate (Signed out & not in Demo Mode) ----------
  if (!user && !isDemoMode) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="max-w-4xl w-full grid gap-6 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.png"
                alt="ዱቤ ዴሊ"
                className="w-14 h-14 object-contain p-2 rounded-2xl bg-white shadow-md ring-1 ring-amber-400/40"
              />
              <div>
                <h1 className="font-display font-extrabold text-3xl dd-gradient-text leading-tight">
                  ዱቤ ዴሊ
                </h1>
                <div className="text-[11px] font-bold tracking-[0.28em] text-[#B45F06] mt-0.5">
                  DUBE DAILY
                </div>
              </div>
            </div>

            <div className="rounded-3xl overflow-hidden shadow-lg border border-black/5 bg-white">
              <img
                src="/banner.jpg"
                alt="ዛሬ ዱቤ አለ — Dube Daily"
                className="w-full aspect-[2/1] object-cover block"
              />
            </div>

            <p className="text-sm text-[#5E6B7C] leading-relaxed">
              በደንበኛ፣ ነጋዴ፣ ዴሊቨሪ ወጣት እና አስተዳደር መካከል የተሳሰረ ዲጂታል የግሮሰሪ ዱቤ እና ፈጣን ዴሊቨሪ መተግበሪያ።
            </p>
          </div>

          <div className="lg:col-span-6">
            <section className="dd-surface rounded-3xl p-7 sm:p-8 space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-[#0B5B3E]">እንኳን ደህና መጡ</h2>
                <p className="text-sm text-[#5E6B7C] mt-1">
                  በGoogle መለያዎ ይግቡ ወይም በማሳያ ሁነታ አራቱንም ፖርታሎች ይሞክሩ።
                </p>
              </div>

              {globalErr && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
                  {globalErr}
                </div>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="dd-btn-primary w-full rounded-2xl py-4 px-5 text-base font-bold cursor-pointer disabled:opacity-60 min-h-[52px]"
              >
                {authBusy ? 'በመግባት ላይ…' : 'በ Google ይግቡ'}
              </button>

              <button
                type="button"
                onClick={enterDemoMode}
                className="w-full rounded-2xl py-3.5 px-5 text-sm font-bold bg-black/[0.04] hover:bg-black/[0.08] border border-black/10 text-[#16243A] cursor-pointer min-h-[48px]"
              >
                የማሳያ ሁነታ (Local Demo Mode)
              </button>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/[0.07]">
                <span className="text-xs text-[#5E6B7C]">
                  ደንበኛ፣ ነጋዴ እና ዴሊቨሪ በስልክ ሊጫኑት ይችላሉ
                </span>
                <PWAInstallButton />
              </div>
            </section>
          </div>
        </div>
        <OfflineBanner />
      </div>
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
          {!isAdmin && user?.email && (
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
            ይህ Google ኢሜይል ገና በአስተዳዳሪው እንደ {ROLES[r]} አልተመዘገበም። እባክዎ አስተዳዳሪውን ኢሜይልዎን ({user?.email}) እንዲያክል ይጠይቁ።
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
            <h1 className="font-display font-extrabold text-xl sm:text-2xl dd-gradient-text leading-tight truncate">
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

          {canOpenDrawer && (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="ሜኑ"
              className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/90 border border-black/10 text-[#16243A] hover:text-[#0B5B3E] shadow-xs cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            title={isDemoMode ? 'ከማሳያ ሁነታ ውጣ' : 'ውጣ'}
            aria-label={isDemoMode ? 'ከማሳያ ሁነታ ውጣ' : 'ውጣ'}
            className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/90 border border-black/10 text-[#5E6B7C] hover:text-rose-700 shadow-xs cursor-pointer"
          >
            <LogOut className="w-4.5 h-4.5" />
          </button>
        </div>
      </header>

      {/* Role Switcher */}
      <nav
        aria-label="ፖርታል ምርጫ"
        className="max-w-xl mx-auto px-4 sm:px-6 my-4"
      >
        <div className="bg-white/65 backdrop-blur-lg border border-white/90 rounded-2xl p-1.5 shadow-sm flex gap-1">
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
        {isDemoMode && (
          <div className="rounded-2xl bg-amber-500/12 border border-amber-500/30 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#7A3F00] flex items-center justify-between gap-3">
            <span>የማሳያ ሁነታ፦ ዳታው በዚህ ስልክ ብቻ ይቀመጣል (ከሌሎች ስልኮች ጋር አይጋራም)።</span>
            <button
              type="button"
              onClick={() => {
                const seed = createDemoSeedState();
                setState(seed);
                setWho({
                  customer: seed.customers[0]?.id || null,
                  merchant: seed.merchants[0]?.id || null,
                  courier: seed.couriers[0]?.id || null,
                });
              }}
              className="underline font-bold whitespace-nowrap cursor-pointer"
            >
              ዳግም አስጀምር
            </button>
          </div>
        )}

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
        isDemoMode={isDemoMode}
        onSwitchUser={
          role !== 'admin' && isAdmin
            ? () => setWho((prev) => ({...prev, [role]: null}))
            : undefined
        }
        onSignOut={() => void handleSignOut()}
      />

      <OfflineBanner />
    </div>
  );
}
