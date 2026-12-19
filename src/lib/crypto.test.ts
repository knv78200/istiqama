import { expect, test } from 'vitest'
import { decrypt, encrypt } from './crypto.ts'

test('chiffrement : aller-retour, mauvais mot de passe refusé, ancien JSON intact', async () => {
  const json = '{"app":"istiqama","note":"élève"}'
  const secret = await encrypt(json, 'mot de passe')
  expect(secret).not.toContain('élève')
  expect(await decrypt(secret, 'mot de passe')).toBe(json)
  await expect(decrypt(secret, 'autre')).rejects.toThrow('mot de passe incorrect')
  await expect(decrypt(secret, '')).rejects.toThrow('chiffré')
  expect(await decrypt(json, '')).toBe(json)
})
