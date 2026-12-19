import { describe, expect, it } from 'vitest';
import { createInitialGameState, d, Decimal } from '../../core';
import {
  createMemorySaveStorage,
  decodeSaveCode,
  encodeSaveCode,
  exportSaveJson,
  importSaveJson,
  IndexedDbSaveProvider,
  migrateSerializedSave,
  serializeGameState,
  SLOT_BACKUP,
  SLOT_META,
  SLOT_PRIMARY,
  verifySaveChecksum,
} from '../index';

describe('persistence (SaveCodec, migrations, IndexedDbSaveProvider)', () => {
  it('round-trips full GameState including extreme Decimals via ASTRA1 code and JSON', () => {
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

    const code = encodeSaveCode(rich, 1_700_000_123_000);
    expect(code.startsWith('ASTRA1:')).toBe(true);
    const decoded = decodeSaveCode(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.state.run.lumen.eq(rich.run.lumen)).toBe(true);
    expect(decoded.state.stats.totalLumenAllTime.eq(rich.stats.totalLumenAllTime)).toBe(true);
    expect(decoded.state.meta.pollen.eq(rich.meta.pollen)).toBe(true);
    expect(decoded.state.meta.mutations).toEqual(rich.meta.mutations);
    expect(decoded.state.meta.guardians['micelio_batedor']?.level).toBe(4);
    expect(decoded.state.meta.achievements).toEqual(rich.meta.achievements);
    expect(decoded.state.meta.journalUnlocked).toEqual(rich.meta.journalUnlocked);
    expect(decoded.state.meta.everBrokenSoilBarriers).toEqual([1, 2, 3]);
    expect(decoded.state.meta.autoBuyerMode).toBe('bottleneck');
    expect(decoded.state.meta.autoBreakBarriersEnabled).toBe(false);
    expect(decoded.state.settings.notation).toBe('scientific');

    // JSON export/import round-trip
    const json = exportSaveJson(rich, 1_700_000_123_000);
    const fromJson = importSaveJson(json);
    expect(fromJson.ok).toBe(true);
    if (!fromJson.ok) return;
    expect(fromJson.state.run.lumen.eq(rich.run.lumen)).toBe(true);

    // Pasting raw JSON into decodeSaveCode also succeeds
    expect(decodeSaveCode(json).ok).toBe(true);
  });

  it('rejects empty, truncated, or checksum-tampered save codes and JSON', () => {
    expect(decodeSaveCode('   ')).toEqual({ ok: false, error: 'EMPTY_INPUT' });
    expect(decodeSaveCode('WRONG:1234')).toEqual({ ok: false, error: 'INVALID_PREFIX' });

    const code = encodeSaveCode(createInitialGameState(1000), 1000);
    expect(decodeSaveCode(code.slice(0, code.length - 5))).toEqual({
      ok: false,
      error: 'CHECKSUM_MISMATCH',
    });

    const json = exportSaveJson(createInitialGameState(1000), 1000);
    const tampered = json.replace('"trunkLevel": 1', '"trunkLevel": 999');
    expect(importSaveJson(tampered)).toEqual({
      ok: false,
      error: 'CHECKSUM_MISMATCH',
    });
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

  it('rotates primary/backup slots and recovers automatically when the active slot is corrupted', async () => {
    const storage = createMemorySaveStorage();
    const provider = new IndexedDbSaveProvider(storage, null);

    const s1 = serializeGameState(
      { ...createInitialGameState(1000), run: { ...createInitialGameState(1000).run, lumen: d(100) } },
      1000,
    );
    const s2 = serializeGameState(
      { ...createInitialGameState(2000), run: { ...createInitialGameState(2000).run, lumen: d(250) } },
      2000,
    );

    expect(verifySaveChecksum(s1)).toBe(true);
    await provider.save(s1);
    await provider.save(s2);

    const meta = (await storage.get<{ activeSlot: string }>(SLOT_META))!;
    expect([SLOT_PRIMARY, SLOT_BACKUP]).toContain(meta.activeSlot);

    const loadedLatest = await provider.load();
    expect(loadedLatest?.run.lumen).toBe('250');

    // Corrupt active slot -> provider must seamlessly fall back to the intact backup slot!
    const activeSlot = meta.activeSlot;
    await storage.set(activeSlot, { ...s2, checksum: 'deadbeef' });

    const recovered = await provider.load();
    expect(recovered).not.toBeNull();
    expect(recovered?.run.lumen).toBe('100');

    await provider.clear();
    expect(await provider.load()).toBeNull();
  });
});
