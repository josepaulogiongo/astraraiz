import { describe, expect, it } from 'vitest';
import { getLocale, t } from '../index';

describe('i18n helper', () => {
  it('defaults to pt-BR and resolves nested keys', () => {
    expect(getLocale()).toBe('pt-BR');
    expect(t('app.title')).toBe('AstraRaiz');
    expect(t('biomes.1')).toBe('Solo Fértil');
    expect(t('canopyTiers.6')).toBe('Coroa Estelar');
    expect(t('bottleneck.trunkOverloaded')).toBe(
      'Tronco sobrecarregado — aumente Vazão do Tronco!',
    );
  });

  it('interpolates {{params}} correctly', () => {
    expect(t('actions.level', { level: 42 })).toBe('Nv 42');
    expect(t('bottleneck.harmonicBonus', { bonus: 20 })).toBe('+20% Lumen global');
    expect(t('offline.awayFor', { duration: '12h' })).toBe('Tempo ausente: 12h');
  });
});
