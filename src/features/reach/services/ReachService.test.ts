import { describe, expect, it, vi } from 'vitest';
import { RouteError } from '../../../shared/routing/RouteError';
import { FixtureTiles } from '../../../shared/routing/testing/FixtureTiles';
import { ROAD_POINTS, STRAIGHT_ROAD } from '../../../shared/routing/testing/straightRoad';
import { ReachCalculator } from './ReachCalculator';
import { ReachService } from './ReachService';
import type { ReachReply } from './reachMessages';

const job = { origin: ROAD_POINTS[0], minutes: 5, modes: ['drive' as const] };
const request = { id: 4, archiveUrl: 'u', job };

async function run(service: ReachService) {
  const replies: ReachReply[] = [];
  await service.handle(request, (reply) => replies.push(reply));
  return replies;
}

describe('travel time areas', () => {
  const calculator = () => new ReachCalculator(new FixtureTiles([STRAIGHT_ROAD]));

  it('outlines what a car reaches on a road, sending each area as it is ready', async () => {
    const replies = await run(new ReachService(calculator));
    expect(replies.map((reply) => reply.type)).toEqual(['progress', 'done']);
    const done = replies.at(-1);
    if (done?.type !== 'done') throw new Error('not done');
    expect(done.result[0]).toMatchObject({ mode: 'drive' });
    expect(done.result[0]?.squareMetres).toBeGreaterThan(0);
    expect(done.result[0]?.shape.coordinates.length).toBeGreaterThan(0);
  });

  it('says when the pin is away from any road for that way of travelling', async () => {
    const calc = calculator();
    await expect(calc.reach(ROAD_POINTS[0], 'walk', 5, new AbortController().signal)).rejects.toThrow(
      'no road to walk',
    );
  });

  it('searches as far as the chosen speed gets in the time', async () => {
    const reach = vi.fn(async (_origin: unknown, mode: string, _minutes: number) => ({
      mode,
      shape: { type: 'MultiPolygon' as const, coordinates: [] },
      squareMetres: 0,
    }));
    const service = new ReachService(() => ({ reach }) as never);
    const paced = { ...job, minutes: 30, modes: ['walk', 'drive'] as const, paces: { walk: 1.5 } };
    await service.handle({ id: 5, archiveUrl: 'u', job: { ...paced, modes: [...paced.modes] } }, () => {});
    // Walking half as fast again, 30 minutes get as far as 20 at the usual pace; driving is as it was.
    expect(reach.mock.calls.map((call) => [call[1], call[2]])).toEqual([
      ['walk', 20],
      ['drive', 30],
    ]);
  });

  it('stops for a cancel, and hides unexpected errors behind a plain message', async () => {
    const slow = new ReachService(() => ({
      reach: (_origin, _mode, _minutes, signal) =>
        new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
    }));
    const reply = vi.fn();
    const running = slow.handle(request, reply);
    await slow.handle({ id: 4, type: 'cancel' }, reply);
    await running;
    expect(reply).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'failed' }));

    const failing = (error: Error) => run(new ReachService(() => ({ reach: () => Promise.reject(error) })));
    expect((await failing(new RouteError('Move it.')))[0]).toMatchObject({ message: 'Move it.' });
    expect((await failing(new Error('HTTP 500')))[0]).toMatchObject({
      message: expect.stringContaining('could not be calculated'),
    });
  });
});
