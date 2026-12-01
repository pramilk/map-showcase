import { useEffect, useRef, useState } from 'react';
import type { DeliveryJob, DeliveryPlan, DeliveryProgress } from '../domain/DeliveryPlan';
import type { PlanCosts } from '../domain/planCosts';
import type { DeliveryRouter } from '../services/DeliveryClient';

/** Waits for typing and dragging to settle before planning. */
const DELAY_MS = 500;

export interface Planning extends DeliveryProgress {
  /** Time since this plan was asked for. */
  seconds: number;
}

export interface PlanState {
  /** The last plan for these places; it may be of older rules while a new one is made. */
  plan: DeliveryPlan | null;
  planning: Planning | null;
  /** Follows the plan a little later; null until then. */
  costs: PlanCosts | null;
  problem: string | null;
}

const placesOf = ({ start, stops }: DeliveryJob) => JSON.stringify([start, stops.map((stop) => stop.point)]);

/** Plans the job while `live`, and again whenever it changes. `onProblem` is called when a plan fails. */
export function useDeliveryPlan(
  job: DeliveryJob | null,
  live: boolean,
  router: DeliveryRouter,
  onProblem: () => void,
): PlanState {
  const [result, setResult] = useState<{ places: string; key: string; plan: DeliveryPlan } | null>(null);
  const [costed, setCosted] = useState<{ key: string; costs: PlanCosts } | null>(null);
  const [planning, setPlanning] = useState<Planning | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const key = job ? JSON.stringify(job) : '';
  const latest = useRef({ job, onProblem });
  latest.current = { job, onProblem };

  useEffect(() => {
    const { job: wanted } = latest.current;
    setPlanning(null);
    // The key is the job written out, so an empty one means there is nothing to plan.
    if (!key || !wanted || !live) return;
    setProblem(null);
    const controller = new AbortController();
    let ticker: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(async () => {
      const started = Date.now();
      let progress: DeliveryProgress = { phase: 'roads', done: 0, total: wanted.stops.length + 1 };
      const report = () => setPlanning({ ...progress, seconds: Math.floor((Date.now() - started) / 1000) });
      report();
      ticker = setInterval(report, 500);
      try {
        const plan = await router.plan(wanted, controller.signal, (next) => {
          progress = next;
          report();
        });
        setResult({ places: placesOf(wanted), key, plan });
        clearInterval(ticker);
        setPlanning(null);
        // The route is on screen; now plan it again without its rules, to say what they cost.
        const costs = await router.costs(wanted, controller.signal);
        setCosted({ key, costs });
      } catch (error) {
        if (controller.signal.aborted) return;
        setProblem(error instanceof Error ? error.message : String(error));
        latest.current.onProblem();
      } finally {
        clearInterval(ticker);
        if (!controller.signal.aborted) setPlanning(null);
      }
    }, DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(ticker);
    };
  }, [key, live, router]);

  const plan = result && job && result.places === placesOf(job) ? result.plan : null;
  return { plan, costs: plan && costed?.key === result?.key ? (costed?.costs ?? null) : null, planning, problem };
}
