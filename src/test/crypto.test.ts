import { describe, expect, it } from 'vitest';
import {
  changeFilePassword,
  changeFilePasswordWithRecoveryKey,
  createFileEncryptionBundle,
  decryptBinaryBuffer,
  decryptJsonPayload,
  encryptBinaryBuffer,
  encryptJsonPayload,
  unlockFileWithPassword,
  unlockFileWithRecoveryKey,
} from '@/lib/crypto';
import { unlockedKeyStore } from '@/lib/unlockedKeys';

describe('AES-256-GCM File Encryption & Key Store', () => {
  it('encrypts and decrypts structured file payloads with password and recovery key', async () => {
    const original = {
      content: { type: 'doc', text: 'Highly private diary entry' },
      entries: [{ id: 'e1', title: 'Secret Day' }],
    };

    const { encryptionMeta, encryptedPayload, recoveryKey, contentKey } =
      await createFileEncryptionBundle('MySecretPin123', original);

    expect(recoveryKey).toMatch(/^WNST-/);
    expect(encryptionMeta.kdf).toBe('PBKDF2-SHA256');
    expect(encryptionMeta.iterations).toBeGreaterThanOrEqual(310_000);
    expect(encryptedPayload.ciphertext).not.toContain('Highly private');

    // Decrypt using active key
    const decryptedImmediate = await decryptJsonPayload<typeof original>(encryptedPayload, contentKey);
    expect(decryptedImmediate).toEqual(original);

    // Wrong password must fail
    await expect(unlockFileWithPassword('WrongPassword', encryptionMeta)).rejects.toThrow();

    // Correct password unlocks
    const unlockedKey = await unlockFileWithPassword('MySecretPin123', encryptionMeta);
    const decryptedWithPass = await decryptJsonPayload<typeof original>(encryptedPayload, unlockedKey);
    expect(decryptedWithPass).toEqual(original);

    // Recovery key unlocks
    const recoveredKey = await unlockFileWithRecoveryKey(recoveryKey, encryptionMeta);
    const decryptedWithRec = await decryptJsonPayload<typeof original>(encryptedPayload, recoveredKey);
    expect(decryptedWithRec).toEqual(original);
  });

  it('re-wraps key on password change while preserving encrypted content', async () => {
    const secretPayload = { note: 'Preserved across password rotation' };
    const { encryptionMeta, encryptedPayload } = await createFileEncryptionBundle(
      'OldPass1',
      secretPayload
    );

    const updatedMeta = await changeFilePassword('OldPass1', 'NewPass2', encryptionMeta);

    await expect(unlockFileWithPassword('OldPass1', updatedMeta)).rejects.toThrow();
    const newKey = await unlockFileWithPassword('NewPass2', updatedMeta);
    const decrypted = await decryptJsonPayload<typeof secretPayload>(encryptedPayload, newKey);
    expect(decrypted).toEqual(secretPayload);

    // Also verifies re-encryption with updated key
    const reEncrypted = await encryptJsonPayload({ note: 'Updated note' }, newKey);
    const decUpdated = await decryptJsonPayload<{ note: string }>(reEncrypted, newKey);
    expect(decUpdated.note).toBe('Updated note');
  });

  it('allows the diary password to be reset with the recovery key', async () => {
    const payload = { diary: 'private memories stay encrypted' };
    const { encryptionMeta, encryptedPayload, recoveryKey } = await createFileEncryptionBundle(
      'OldDiaryPass',
      payload
    );

    const updatedMeta = await changeFilePasswordWithRecoveryKey(
      recoveryKey,
      'NewDiaryPass',
      encryptionMeta
    );

    await expect(unlockFileWithPassword('OldDiaryPass', updatedMeta)).rejects.toThrow();
    const nextKey = await unlockFileWithPassword('NewDiaryPass', updatedMeta);
    await expect(decryptJsonPayload<typeof payload>(encryptedPayload, nextKey)).resolves.toEqual(payload);
    const stillRecoverable = await unlockFileWithRecoveryKey(recoveryKey, updatedMeta);
    await expect(decryptJsonPayload<typeof payload>(encryptedPayload, stillRecoverable)).resolves.toEqual(payload);
  });

  it('encrypts and decrypts binary media buffers', async () => {
    const { contentKey } = await createFileEncryptionBundle('MediaPass99', {});
    const bytes = new Uint8Array([10, 20, 30, 40, 50, 60]);
    const { encryptedBuffer, iv } = await encryptBinaryBuffer(bytes.buffer, contentKey);
    const decryptedBuffer = await decryptBinaryBuffer(encryptedBuffer, iv, contentKey);
    expect(new Uint8Array(decryptedBuffer)).toEqual(bytes);
  });

  it('clears unlocked keys from memory store cleanly', async () => {
    const { contentKey } = await createFileEncryptionBundle('LockMem1', {});
    unlockedKeyStore.setKey('file-1', contentKey);
    expect(unlockedKeyStore.isUnlocked('file-1', 5)).toBe(true);
    unlockedKeyStore.clearAll();
    expect(unlockedKeyStore.isUnlocked('file-1', 5)).toBe(false);
  });
});
