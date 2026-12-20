import { describe, expect, it } from 'vitest';
import { createInitialGameState, d, Decimal } from '../../core';
import {
  compressSave,
  decodeSaveCode,
  decompressSave,
  encodeSaveCode,
  exportSaveJson,
  importSaveJson,
  migrateSerializedSave,
  serializeGameState,
  verifySaveChecksum,
} from '../index';

describe('persistence (SaveCodec, migrations, LocalSave)', () => {
  it('round-trips full GameState including extreme Decimals via compressSave/decompressSave and JSON', () => {
    const base = createInitialGameState(1_700_000_000_000);
    const rich = {
      ...base,
      settings: {
        ...base.settings,
        notation: 'scientific' as const,
        batterySaver: true,
        ambientVolume: 0.45,
      },
      stats: {
        ...base.stats,
        totalPollinations: 7,
        eventsCaught: 19,
        sporesCaught: 12,
        symphoniesTriggered: 5,
        totalLumenAllTime: new Decimal('1.234567e500'),
        highestRootUnlocked: 16,
        highestCanopyTier: 4,
      },
      meta: {
        ...base.meta,
        pollen: d('987654321'),
        pollenLifetime: d('1234567890'),
        mutations: { root_vitality: 3, symphony_button: 1, auto_buyer: 2 },
        guardians: {
          micelio_batedor: { unlocked: true, level: 4, cooldownEndAt: 1_700_000_050_000 },
        },
        assignedGuardians: {
          roots: { 1: 'micelio_batedor', 2: null, 3: null, 4: null, 5: null, 6: null },
          trunk: [null],
          canopy: [null],
        },
        achievements: ['lumen_1k', 'pollinate_1'],
        journalUnlocked: ['entry_awakening', 'entry_first_pollination'],
        everBrokenSoilBarriers: [1, 2, 3],
        everBrokenSkyBarriers: [1, 2],
        autoBuyerMode: 'bottleneck' as const,
        autoBreakBarriersEnabled: false,
      },
      run: {
        ...base.run,
        lumen: new Decimal('4.2e420'),
        lumenRunTotal: new Decimal('9.9e420'),
        starDew: d(123.5),
        trunkLevel: 44,
        canopyLevel: 38,
        canopyTier: 4,
        brokenSoilBarriers: [1, 2],
        brokenSkyBarriers: [1],
      },
    };

    const compressed = compressSave(rich, 1_700_000_123_000);
    const decompressed = decompressSave(compressed);
    expect(decompressed).not.toBeNull();
    expect(decompressed?.run.lumen).toBe(rich.run.lumen.toString());
    expect(decompressed?.stats.totalLumenAllTime).toBe(rich.stats.totalLumenAllTime.toString());

    // Legacy ASTRA1: codes can still be read seamlessly by decompressSave
    const legacyCode = encodeSaveCode(rich, 1_700_000_123_000);
    expect(legacyCode.startsWith('ASTRA1:')).toBe(true);
    expect(decompressSave(legacyCode)?.run.trunkLevel).toBe(44);

    // JSON round-trip
    const json = exportSaveJson(rich, 1_700_000_123_000);
    const fromJson = importSaveJson(json);
    expect(fromJson.ok).toBe(true);
    expect(decompressSave(json)?.run.canopyLevel).toBe(38);
  });

  it('rejects empty, truncated, or invalid inputs safely', () => {
    expect(decompressSave('   ')).toBeNull();
    expect(decompressSave('NOT_VALID_DATA')).toBeNull();
    expect(decodeSaveCode('   ')).toEqual({ ok: false, error: 'EMPTY_INPUT' });
    expect(decodeSaveCode('WRONG:1234')).toEqual({ ok: false, error: 'INVALID_PREFIX' });

    const serialized = serializeGameState(createInitialGameState(1000), 1000);
    expect(verifySaveChecksum(serialized)).toBe(true);
  });

  it('migrates partial legacy saves safely without NaN or missing fields', () => {
    const legacy = {
      schemaVersion: 0,
      savedAt: 5555,
      meta: { pollen: '25', mutations: { root_vitality: 2 } },
      run: { lumen: 'not-a-number', trunkLevel: 7 },
    };
    const migrated = migrateSerializedSave(legacy);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.meta.pollen).toBe('25');
    expect(migrated.meta.mutations.root_vitality).toBe(2);
    expect(migrated.meta.autoBuyerMode).toBe('off');
    expect(migrated.meta.autoBreakBarriersEnabled).toBe(true);
    expect(migrated.meta.journalUnlocked).toContain('entry_awakening');
    expect(migrated.run.lumen).toBe('0');
    expect(migrated.run.trunkLevel).toBe(7);
    expect(migrated.run.roots[1]?.unlocked).toBe(true);
    expect(migrated.run.roots[30]?.unlocked).toBe(false);
  });
});
