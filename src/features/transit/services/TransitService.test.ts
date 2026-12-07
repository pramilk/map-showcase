// @vitest-environment node
import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { gtfsToDay } from '../build/gtfsToDay';
import { encodeTransitDay } from '../domain/transitFormat';
import { sampleFeed } from '../testing/sampleFeed';
import { timetableLoader } from './loadTimetable';
import { TransitDataError, TransitService } from './TransitService';
import type { PlanAnswer, ReachAnswer, TransitJob, TransitReply } from './transitMessages';

const day = gtfsToDay([sampleFeed()], { region: 'sample', date: '20261209' });
const timetable = { day, walk: null };
const alpha = { lat: 0, lon: 0 };
const echo = { lat: -0.01, lon: 0.01 };
const reachJob: TransitJob = {
  type: 'reach',
  region: 'sample',
  kind: 'weekday',
  origin: alpha,
  time: 8 * 3600,
  windowMinutes: 0,
  maxMinutes: 15,
};

async function ask(service: TransitService, job: TransitJob, id = 1) {
  const replies: TransitReply[] = [];
  await service.handle({ id, job }, (reply) => replies.push(reply));
  return replies;
}

describe('the transit worker', () => {
  it('loads a timetable once, saying so, and answers from it after', async () => {
    const load = vi.fn(async () => timetable);
    const service = new TransitService(load);
    const first = await ask(service, reachJob);
    expect(first.map((reply) => reply.type)).toEqual(['progress', 'done']);
    const second = await ask(service, { ...reachJob, maxMinutes: 30 }, 2);
    expect(second.map((reply) => reply.type)).toEqual(['done']);
    expect(load).toHaveBeenCalledTimes(1);

    const answer = (first[1] as { result: ReachAnswer }).result;
    expect(answer.info).toMatchObject({ region: 'sample', kind: 'weekday', date: '2026-12-09' });
    expect(answer.nearStop).toBe(true);
    expect(answer.hexes.features.length).toBeGreaterThan(0);
    const minutes = answer.hexes.features.map((hex) => hex.properties.m);
    expect(Math.max(...minutes)).toBeLessThanOrEqual(15);
    expect(answer.hexes.features[0]?.geometry.coordinates[0]).toHaveLength(7);
  });

  it('walks further to the first stop when a longer walk is chosen', async () => {
    const service = new TransitService(async () => timetable);
    // About 20 minutes' walk west of Alpha, the nearest stop.
    const far = { ...reachJob, origin: { lat: 0, lon: -0.012 } };
    const usual = (await ask(service, far))[1] as { result: ReachAnswer };
    expect(usual.result.nearStop).toBe(false);
    // Leaving at 7:30, the walk is in time for the 8:00 bus.
    const longer = (await ask(service, { ...far, time: 7.5 * 3600, maxWalkMinutes: 30, maxMinutes: 60 }, 2))[0] as {
      result: ReachAnswer;
    };
    expect(longer.result.nearStop).toBe(true);
    expect(longer.result.hexes.features.some((hex) => hex.properties.via !== '')).toBe(true);
  });

  it('plans journeys, with each walk along the streets', async () => {
    const service = new TransitService(
      async () => timetable,
      null,
      async (a, b) => [
        [a.lon, a.lat],
        [b.lon, a.lat],
        [b.lon, b.lat],
      ],
    );
    const replies = await ask(service, {
      type: 'plan',
      region: 'sample',
      kind: 'weekday',
      from: alpha,
      to: echo,
      // Earlier, walking all the way would be quicker.
      time: 7 * 3600 + 55 * 60,
      count: 3,
    });
    const answer = (replies.at(-1) as { result: PlanAnswer }).result;
    expect(answer.journeys[0]?.legs.filter((leg) => leg.kind === 'ride')).toHaveLength(2);
    const walks = answer.journeys.flatMap((journey) => journey.legs.filter((leg) => leg.kind === 'walk'));
    expect(walks.every((leg) => leg.kind === 'walk' && leg.path?.length === 3)).toBe(true);
  });

  it('prices the ways that ride, and puts no fare on walking all the way', async () => {
    const fares = { currency: 'USD', transferMinutes: 120, routes: {}, pairs: {}, zoneOf: {}, services: [], links: [] };
    const service = new TransitService(async () => ({ ...timetable, fares }));
    const plan = async (to: typeof echo, time: number) => {
      const replies = await ask(service, {
        type: 'plan',
        region: 'sample',
        kind: 'weekday',
        from: alpha,
        to,
        time,
        count: 3,
      });
      return (replies.at(-1) as { result: PlanAnswer }).result.journeys;
    };
    const riding = await plan(echo, 7 * 3600 + 55 * 60);
    expect(riding.find((journey) => journey.legs.some((leg) => leg.kind === 'ride'))?.fare).toBeDefined();
    const walking = await plan({ lat: 0, lon: 0.0005 }, 12 * 3600);
    expect(walking[0]?.legs.map((leg) => leg.kind)).toEqual(['walk']);
    expect(walking[0]?.fare).toBeUndefined();
  });

  it('says plainly when there is no timetable, and tries a failed download again', async () => {
    const load = vi
      .fn<() => Promise<typeof timetable>>()
      .mockRejectedValueOnce(new TransitDataError('There is no timetable for this area yet.'))
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(timetable);
    const service = new TransitService(load);
    expect((await ask(service, reachJob)).at(-1)).toMatchObject({
      type: 'failed',
      message: 'There is no timetable for this area yet.',
    });
    expect((await ask(service, reachJob)).at(-1)).toMatchObject({ type: 'failed', message: /Check your connection/ });
    expect((await ask(service, reachJob)).at(-1)).toMatchObject({ type: 'done' });
  });

  it('drops a search cancelled before it starts', async () => {
    const service = new TransitService(async () => timetable);
    const replies: TransitReply[] = [];
    const running = service.handle({ id: 7, job: reachJob }, (reply) => replies.push(reply));
    await service.handle({ id: 7, type: 'cancel' }, () => {});
    await running;
    expect(replies.map((reply) => reply.type)).toEqual(['progress']);
  });
});

describe('downloading a timetable', () => {
  const zipped = gzipSync(encodeTransitDay(day));
  const manifest = {
    region: 'sample',
    builtOn: '2026-12-02',
    validFrom: day.validFrom,
    validUntil: day.validUntil,
    days: [{ kind: 'weekday', date: day.date, file: 'weekday-x.bin.gz', bytes: zipped.length }],
  };
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith('/data/transit/sample/manifest.json')) return new Response(JSON.stringify(manifest));
    if (url.endsWith('/data/transit/sample/weekday-x.bin.gz')) return new Response(zipped);
    return new Response('Not found', { status: 404 });
  });

  it('reads the manifest, then the gzipped day it names', async () => {
    const load = timetableLoader('https://site.test', fetcher);
    const loaded = await load('sample', 'weekday');
    expect(loaded.day.stopNames).toEqual(day.stopNames);
    expect([...loaded.day.times]).toEqual([...day.times]);
    expect(loaded.walk).toBeNull();
    await load('sample', 'weekday');
    // The manifest is kept for a while.
    expect(fetcher.mock.calls.filter(([url]) => url.endsWith('.json'))).toHaveLength(1);
  });

  it('asks for a fresh manifest, once, when the one it has names files of an older format', async () => {
    const old = encodeTransitDay(day);
    new DataView(old.buffer).setUint32(4, 1, true);
    const stale = { ...manifest, days: [{ ...manifest.days[0], file: 'weekday-old.bin.gz' }] };
    const asked: string[] = [];
    const load = timetableLoader('https://site.test', async (url: string) => {
      asked.push(url);
      if (url.includes('sample/manifest.json'))
        return new Response(JSON.stringify(url.includes('fresh') ? manifest : stale));
      if (url.endsWith('-old.bin.gz')) return new Response(gzipSync(old));
      return new Response(zipped);
    });
    expect((await load('sample', 'weekday')).day.stopNames).toEqual(day.stopNames);
    expect(asked.filter((url) => url.includes('fresh='))).toHaveLength(1);
  });

  it('says when a region or a day has no timetable', async () => {
    const load = timetableLoader('https://site.test', fetcher);
    await expect(load('elsewhere', 'weekday')).rejects.toThrow('There is no timetable for this area yet.');
    await expect(load('sample', 'sunday')).rejects.toThrow('There is no Sunday service in this area.');
  });
});
