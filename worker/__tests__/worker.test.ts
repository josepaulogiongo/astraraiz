import { describe, expect, it } from 'vitest';
import { handleApiRequest, type PlayerRepo, type PlayerRow, type RankRow } from '../index';

function createMemoryPlayerRepo(): PlayerRepo {
  const rows = new Map<string, PlayerRow>();
  const toRankRow = (r: PlayerRow): RankRow => ({
    name_key: r.name_key,
    name: r.name,
    score: r.score,
    score_text: r.score_text,
    planet: r.planet,
    tier: r.tier,
    updated_at: r.updated_at,
  });

  return {
    async findByKey(nameKey) {
      return rows.get(nameKey) ?? null;
    },
    async create(row) {
      rows.set(row.name_key, { ...row });
    },
    async updateAuthState(nameKey, fails, lockedUntil) {
      const r = rows.get(nameKey);
      if (r) {
        r.fails = fails;
        r.locked_until = lockedUntil;
      }
    },
    async updateSave(nameKey, save, score, scoreText, planet, tier, updatedAt) {
      const r = rows.get(nameKey);
      if (r) {
        r.save = save;
        r.score = score;
        r.score_text = scoreText;
        r.planet = planet;
        r.tier = tier;
        r.updated_at = updatedAt;
      }
    },
    async getTopRank(limit) {
      return [...rows.values()]
        .filter((r) => r.save !== null)
        .sort((a, b) => b.score - a.score || a.updated_at - b.updated_at)
        .slice(0, limit)
        .map(toRankRow);
    },
    async getRankPosition(nameKey) {
      const sorted = [...rows.values()]
        .filter((r) => r.save !== null)
        .sort((a, b) => b.score - a.score || a.updated_at - b.updated_at);
      const idx = sorted.findIndex((r) => r.name_key === nameKey);
      if (idx === -1) return null;
      return { rank: idx + 1, row: toRankRow(sorted[idx]!) };
    },
  };
}

function makePost(path: string, body: Record<string, unknown>, origin = 'https://astraraiz.giongo.dev.br') {
  return new Request(`https://astraraiz.giongo.dev.br${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

describe('Worker D1 Accounts & Global Rank API', () => {
  it('creates accounts, rejects wrong PIN, and locks after 8 failed attempts', async () => {
    const repo = createMemoryPlayerRepo();
    const baseTime = 1_700_000_000_000;

    // Create account
    const req1 = makePost('/api/login', { name: 'Jose', pin: '1234' });
    const res1 = await handleApiRequest(req1, repo, new URL(req1.url), baseTime);
    expect(res1.status).toBe(200);
    const data1 = (await res1.json()) as { ok: boolean; created: boolean; token: string };
    expect(data1.ok).toBe(true);
    expect(data1.created).toBe(true);
    expect(data1.token.length).toBeGreaterThan(16);

    // Same PIN logs back in with same deterministic token
    const req2 = makePost('/api/login', { name: 'jose', pin: '1234' });
    const res2 = await handleApiRequest(req2, repo, new URL(req2.url), baseTime + 100);
    const data2 = (await res2.json()) as { ok: boolean; created: boolean; token: string };
    expect(data2.created).toBe(false);
    expect(data2.token).toBe(data1.token);

    // 7 wrong PINs -> 401 WRONG_PIN
    for (let i = 0; i < 7; i += 1) {
      const bad = makePost('/api/login', { name: 'Jose', pin: '9999' });
      const r = await handleApiRequest(bad, repo, new URL(bad.url), baseTime + 200 + i);
      expect(r.status).toBe(401);
    }

    // 8th wrong PIN -> 429 LOCKED
    const bad8 = makePost('/api/login', { name: 'Jose', pin: '9999' });
    const r8 = await handleApiRequest(bad8, repo, new URL(bad8.url), baseTime + 300);
    expect(r8.status).toBe(429);

    // Still locked even with right PIN
    const rightLocked = makePost('/api/login', { name: 'Jose', pin: '1234' });
    const rl = await handleApiRequest(rightLocked, repo, new URL(rightLocked.url), baseTime + 400);
    expect(rl.status).toBe(429);

    // Unlocks after 15 min
    const afterLock = makePost('/api/login', { name: 'Jose', pin: '1234' });
    const ra = await handleApiRequest(afterLock, repo, new URL(afterLock.url), baseTime + 16 * 60_000);
    expect(ra.status).toBe(200);
  });

  it('saves progress, enforces token auth, and orders global rank by score DESC', async () => {
    const repo = createMemoryPlayerRepo();

    const p1 = (await (
      await handleApiRequest(
        makePost('/api/login', { name: 'Ana', pin: '1111' }),
        repo,
        new URL('https://astraraiz.giongo.dev.br/api/login'),
      )
    ).json()) as { token: string };

    const p2 = (await (
      await handleApiRequest(
        makePost('/api/login', { name: 'Beto', pin: '2222' }),
        repo,
        new URL('https://astraraiz.giongo.dev.br/api/login'),
      )
    ).json()) as { token: string };

    // Bad token rejected
    const badSave = await handleApiRequest(
      makePost('/api/save', { name: 'Ana', token: 'wrong-token-value-123456', save: 'abc', score: 99 }),
      repo,
      new URL('https://astraraiz.giongo.dev.br/api/save'),
    );
    expect(badSave.status).toBe(401);

    // Valid saves
    await handleApiRequest(
      makePost('/api/save', { name: 'Ana', token: p1.token, save: 'saveAna', score: 5.5, scoreText: '3.16e5', planet: 'gaia', tier: 2 }),
      repo,
      new URL('https://astraraiz.giongo.dev.br/api/save'),
    );
    await handleApiRequest(
      makePost('/api/save', { name: 'Beto', token: p2.token, save: 'saveBeto', score: 12.2, scoreText: '1.58e12', planet: 'cristalia', tier: 3 }),
      repo,
      new URL('https://astraraiz.giongo.dev.br/api/save'),
    );

    const rankUrl = new URL('https://astraraiz.giongo.dev.br/api/rank?me=Ana');
    const rankRes = await handleApiRequest(new Request(rankUrl), repo, rankUrl);
    expect(rankRes.status).toBe(200);
    const rankData = (await rankRes.json()) as {
      ok: boolean;
      entries: Array<{ rank: number; name: string; score: number }>;
      me: { rank: number; name: string } | null;
    };
    expect(rankData.entries.length).toBe(2);
    expect(rankData.entries[0]?.name).toBe('Beto');
    expect(rankData.entries[0]?.rank).toBe(1);
    expect(rankData.entries[1]?.name).toBe('Ana');
    expect(rankData.me?.rank).toBe(2);
  });

  it('rejects invalid nicknames, cross-origin writes, and oversized payloads', async () => {
    const repo = createMemoryPlayerRepo();

    const shortName = makePost('/api/login', { name: 'ab', pin: '1234' });
    expect((await handleApiRequest(shortName, repo, new URL(shortName.url))).status).toBe(400);

    const badOrigin = makePost('/api/login', { name: 'Maria', pin: '1234' }, 'https://evil.example');
    expect((await handleApiRequest(badOrigin, repo, new URL(badOrigin.url))).status).toBe(403);

    const huge = makePost('/api/save', { name: 'Maria', token: 'a'.repeat(32), save: 'x'.repeat(70_000) });
    expect((await handleApiRequest(huge, repo, new URL(huge.url))).status).toBe(413);
  });
});
