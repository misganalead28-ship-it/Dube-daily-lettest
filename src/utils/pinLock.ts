const PIN_STORAGE_KEY = 'dd_device_pin_lock_v1';

export interface StoredPinLock {
  uid: string;
  email: string;
  displayName: string;
  salt: string;
  hash: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(arr);
}

async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  // Simple fallback only for non-secure contexts without Web Crypto
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function loadStoredPinLock(): StoredPinLock | null {
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPinLock>;
    if (
      typeof parsed.uid === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.uid.length > 0 &&
      parsed.hash.length > 0
    ) {
      return {
        uid: parsed.uid,
        email: typeof parsed.email === 'string' ? parsed.email : '',
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
        salt: parsed.salt,
        hash: parsed.hash,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function savePinLock(params: {
  uid: string;
  email: string;
  displayName: string;
  pin: string;
}): Promise<StoredPinLock> {
  const salt = generateSalt();
  const hash = await hashPin(params.pin, salt);
  const record: StoredPinLock = {
    uid: params.uid,
    email: params.email,
    displayName: params.displayName,
    salt,
    hash,
  };
  try {
    localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
  return record;
}

export async function verifyPinLock(pin: string, record: StoredPinLock): Promise<boolean> {
  const candidate = await hashPin(pin, record.salt);
  return candidate === record.hash;
}

export function clearPinLock() {
  try {
    localStorage.removeItem(PIN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
