import { describe, expect, it } from 'vitest';
import { keepSame } from '../keepSame';

describe('keepSame', () => {
  const profil = { id: 'u1', full_name: 'Aya', updated_at: '2027-01-01' };

  it('garde le même objet quand seule la date de session bouge', () => {
    expect(keepSame(profil, { ...profil, updated_at: '2027-01-02' })).toBe(profil);
  });
  it('prend le nouvel objet dès qu’une vraie donnée change', () => {
    const neuf = { ...profil, full_name: 'Aya K.' };
    expect(keepSame(profil, neuf)).toBe(neuf);
  });
  it('prend le nouvel objet quand un champ apparaît ou devient vide', () => {
    const neuf = { ...profil, phone: null } as typeof profil;
    expect(keepSame(profil, neuf)).toBe(neuf);
  });
  it('laisse passer la connexion et la déconnexion', () => {
    expect(keepSame(null as typeof profil | null, profil)).toBe(profil);
    expect(keepSame(profil as typeof profil | null, null)).toBeNull();
  });
});
