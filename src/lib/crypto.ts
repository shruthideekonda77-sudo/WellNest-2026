import type { EncryptedPayload, EncryptionMeta } from '@/types/wellnest';

const PBKDF2_ITERATIONS = 310_000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function getCrypto(): Crypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API (AES-GCM / PBKDF2) is unavailable in this environment.');
  }
  return globalThis.crypto;
}

export function generateRecoveryKey(): string {
  const cryptoApi = getCrypto();
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
  return `WNST-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 24)}`;
}

async function deriveWrappingKey(secret: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const cryptoApi = getCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey', 'encrypt', 'decrypt']
  );
}

async function generateContentKey(): Promise<CryptoKey> {
  const cryptoApi = getCrypto();
  return cryptoApi.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

async function wrapContentKey(
  contentKey: CryptoKey,
  wrappingKey: CryptoKey
): Promise<{ iv: string; ciphertext: string }> {
  const cryptoApi = getCrypto();
  const iv = new Uint8Array(12);
  cryptoApi.getRandomValues(iv);
  const rawKey = new Uint8Array(await cryptoApi.subtle.exportKey('raw', contentKey));
  const encrypted = new Uint8Array(
    await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, wrappingKey, rawKey)
  );
  // Zero out temporary exported key bytes
  rawKey.fill(0);
  return {
    iv: toBase64(iv),
    ciphertext: toBase64(encrypted),
  };
}

async function unwrapContentKey(
  wrappedCiphertextB64: string,
  ivB64: string,
  wrappingKey: CryptoKey
): Promise<CryptoKey> {
  const cryptoApi = getCrypto();
  const iv = fromBase64(ivB64);
  const ciphertext = fromBase64(wrappedCiphertextB64);
  const rawBytes = await cryptoApi.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    wrappingKey,
    toArrayBuffer(ciphertext)
  );
  const contentKey = await cryptoApi.subtle.importKey(
    'raw',
    rawBytes,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  new Uint8Array(rawBytes).fill(0);
  return contentKey;
}

export async function encryptJsonPayload(data: unknown, contentKey: CryptoKey): Promise<EncryptedPayload> {
  const cryptoApi = getCrypto();
  const iv = new Uint8Array(12);
  cryptoApi.getRandomValues(iv);
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = new Uint8Array(
    await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, contentKey, encoded)
  );
  return {
    version: 1,
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  };
}

export async function decryptJsonPayload<T = unknown>(
  payload: EncryptedPayload,
  contentKey: CryptoKey
): Promise<T> {
  const cryptoApi = getCrypto();
  const iv = fromBase64(payload.iv);
  const ciphertext = fromBase64(payload.ciphertext);
  const plainBuffer = await cryptoApi.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    contentKey,
    toArrayBuffer(ciphertext)
  );
  const text = new TextDecoder().decode(plainBuffer);
  return JSON.parse(text) as T;
}

export async function encryptBinaryBuffer(
  buffer: ArrayBuffer,
  contentKey: CryptoKey
): Promise<{ encryptedBuffer: ArrayBuffer; iv: string }> {
  const cryptoApi = getCrypto();
  const iv = new Uint8Array(12);
  cryptoApi.getRandomValues(iv);
  const encryptedBuffer = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    contentKey,
    buffer
  );
  return { encryptedBuffer, iv: toBase64(iv) };
}

export async function decryptBinaryBuffer(
  encryptedBuffer: ArrayBuffer,
  ivB64: string,
  contentKey: CryptoKey
): Promise<ArrayBuffer> {
  const cryptoApi = getCrypto();
  const iv = fromBase64(ivB64);
  return cryptoApi.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    contentKey,
    encryptedBuffer
  );
}

export async function createFileEncryptionBundle(password: string, initialData: unknown): Promise<{
  encryptionMeta: EncryptionMeta;
  encryptedPayload: EncryptedPayload;
  recoveryKey: string;
  contentKey: CryptoKey;
}> {
  if (password.length < 4) {
    throw new Error('File lock password or PIN must be at least 4 characters.');
  }

  const cryptoApi = getCrypto();
  const contentKey = await generateContentKey();
  const recoveryKey = generateRecoveryKey();

  const salt = new Uint8Array(16);
  const recoverySalt = new Uint8Array(16);
  cryptoApi.getRandomValues(salt);
  cryptoApi.getRandomValues(recoverySalt);

  const passwordWrappingKey = await deriveWrappingKey(password, salt, PBKDF2_ITERATIONS);
  const recoveryWrappingKey = await deriveWrappingKey(recoveryKey, recoverySalt, PBKDF2_ITERATIONS);

  const wrappedByPassword = await wrapContentKey(contentKey, passwordWrappingKey);
  const wrappedByRecovery = await wrapContentKey(contentKey, recoveryWrappingKey);
  const keyCheck = await encryptJsonPayload({ check: 'WELLNEST_LOCK_VERIFIED' }, contentKey);
  const encryptedPayload = await encryptJsonPayload(initialData, contentKey);

  const encryptionMeta: EncryptionMeta = {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: toBase64(salt),
    wrappedKeyIv: wrappedByPassword.iv,
    wrappedKeyCiphertext: wrappedByPassword.ciphertext,
    recoverySalt: toBase64(recoverySalt),
    recoveryWrappedKeyIv: wrappedByRecovery.iv,
    recoveryWrappedKeyCiphertext: wrappedByRecovery.ciphertext,
    keyCheckIv: keyCheck.iv,
    keyCheckCiphertext: keyCheck.ciphertext,
  };

  return { encryptionMeta, encryptedPayload, recoveryKey, contentKey };
}

async function verifyContentKey(contentKey: CryptoKey, meta: EncryptionMeta): Promise<void> {
  const result = await decryptJsonPayload<{ check?: string }>(
    {
      version: 1,
      iv: meta.keyCheckIv,
      ciphertext: meta.keyCheckCiphertext,
    },
    contentKey
  );
  if (result?.check !== 'WELLNEST_LOCK_VERIFIED') {
    throw new Error('Key verification failed.');
  }
}

export async function unlockFileWithPassword(password: string, meta: EncryptionMeta): Promise<CryptoKey> {
  try {
    const salt = fromBase64(meta.salt);
    const wrappingKey = await deriveWrappingKey(password, salt, meta.iterations || PBKDF2_ITERATIONS);
    const contentKey = await unwrapContentKey(meta.wrappedKeyCiphertext, meta.wrappedKeyIv, wrappingKey);
    await verifyContentKey(contentKey, meta);
    return contentKey;
  } catch {
    throw new Error('Incorrect file password or PIN.');
  }
}

export async function unlockFileWithRecoveryKey(
  recoveryKey: string,
  meta: EncryptionMeta
): Promise<CryptoKey> {
  try {
    const normalized = recoveryKey.trim().toUpperCase();
    const salt = fromBase64(meta.recoverySalt);
    const wrappingKey = await deriveWrappingKey(normalized, salt, meta.iterations || PBKDF2_ITERATIONS);
    const contentKey = await unwrapContentKey(
      meta.recoveryWrappedKeyCiphertext,
      meta.recoveryWrappedKeyIv,
      wrappingKey
    );
    await verifyContentKey(contentKey, meta);
    return contentKey;
  } catch {
    throw new Error('Invalid recovery key.');
  }
}

export async function changeFilePassword(
  currentPassword: string,
  newPassword: string,
  meta: EncryptionMeta
): Promise<EncryptionMeta> {
  if (newPassword.length < 4) {
    throw new Error('New file password or PIN must be at least 4 characters.');
  }
  const contentKey = await unlockFileWithPassword(currentPassword, meta);
  const cryptoApi = getCrypto();
  const newSalt = new Uint8Array(16);
  cryptoApi.getRandomValues(newSalt);

  const newWrappingKey = await deriveWrappingKey(newPassword, newSalt, PBKDF2_ITERATIONS);
  const wrapped = await wrapContentKey(contentKey, newWrappingKey);

  return {
    ...meta,
    iterations: PBKDF2_ITERATIONS,
    salt: toBase64(newSalt),
    wrappedKeyIv: wrapped.iv,
    wrappedKeyCiphertext: wrapped.ciphertext,
  };
}

export async function changeFilePasswordWithRecoveryKey(
  recoveryKey: string,
  newPassword: string,
  meta: EncryptionMeta
): Promise<EncryptionMeta> {
  if (newPassword.length < 4) {
    throw new Error('New file password or PIN must be at least 4 characters.');
  }
  const contentKey = await unlockFileWithRecoveryKey(recoveryKey, meta);
  const cryptoApi = getCrypto();
  const newSalt = new Uint8Array(16);
  cryptoApi.getRandomValues(newSalt);
  const newWrappingKey = await deriveWrappingKey(newPassword, newSalt, PBKDF2_ITERATIONS);
  const wrapped = await wrapContentKey(contentKey, newWrappingKey);

  return {
    ...meta,
    iterations: PBKDF2_ITERATIONS,
    salt: toBase64(newSalt),
    wrappedKeyIv: wrapped.iv,
    wrappedKeyCiphertext: wrapped.ciphertext,
  };
}
