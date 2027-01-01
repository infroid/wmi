/** The person's Claude API key on disk, only ever encrypted by the operating system. */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

export type Cipher = {
  /** True only when the operating system can really keep a secret. */
  ready(): Promise<boolean>
  encrypt(text: string): Promise<Buffer>
  decrypt(data: Buffer): Promise<string>
}

const MAX_KEY = 500

export function createKeyStore(file: string, cipher: Cipher) {
  return {
    async load(): Promise<string | null> {
      const data = await readFile(file).catch(() => null)
      if (!data || !(await cipher.ready())) return null
      return cipher.decrypt(data).catch(() => null)
    },

    async save(key: unknown): Promise<void> {
      if (key === null || key === '') return rm(file, { force: true })
      if (typeof key !== 'string' || key.length > MAX_KEY) throw new Error('That does not look like an API key.')
      if (!(await cipher.ready())) {
        throw new Error('This computer has no secure place to keep the key, so it was not saved. You can paste it again next time.')
      }
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, await cipher.encrypt(key), { mode: 0o600 })
    },
  }
}

export type KeyStore = ReturnType<typeof createKeyStore>
