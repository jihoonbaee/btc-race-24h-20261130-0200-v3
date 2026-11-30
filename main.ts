import { readFileSync } from 'node:fs';
import { runBars } from './vendor/makefun-bars.ts';
import type { OrderInput } from './vendor/makefun-bars.ts';

type ScheduledOrder = {
  decision_seq: number;
  fill_bar_index: number;
  side: 'buy' | 'sell';
  notional_quote_units?: string;
  qty?: string;
  max_slippage_bps: number;
  expected: {
    qty: string;
    price: string;
    fee_quote_units: string;
    cash_after_quote_units: string;
    inventory_after_qty: string;
  };
};
const schedule = JSON.parse(readFileSync(new URL('./schedule.json', import.meta.url), 'utf8'));
if (schedule.format !== 'cbBTC-v3-hindsight-schedule/v1' || schedule.bars !== 1440) {
  throw new Error('Invalid schedule format');
}
const byDecision = new Map<number, ScheduledOrder>();
for (const order of schedule.orders as ScheduledOrder[]) {
  if (!Number.isInteger(order.decision_seq) || order.decision_seq < 0
      || order.decision_seq >= schedule.bars - 1
      || byDecision.has(order.decision_seq) || order.fill_bar_index !== order.decision_seq + 1) {
    throw new Error('Invalid schedule: duplicate decision or wrong latency');
  }
  byDecision.set(order.decision_seq, order);
}

// A fixed schedule for the published dev tape. The wire is owned by the
// byte-identical kit shim; every no-trade minute still receives its reply.
await runBars({
  onHello(state) {
    const asset = state.symbols.get('CBBTC');
    if (!asset || asset.price_scale !== 5 || asset.qty_scale !== 8
        || state.hello.capital.quote_units !== '1000000000'
        || state.hello.fees.fee_bps !== 4 || state.hello.fees.slippage_bps !== 2) {
      throw new Error('Schedule requires the kit cbBTC/USDC market');
    }
  },
  onBatch(state, batch): OrderInput[] {
    if (batch.fills.some(fill => fill.status !== 'filled')) {
      throw new Error(`Scheduled order rejected at batch ${batch.seq}`);
    }
    const order = byDecision.get(batch.seq);
    if (!order) return [];
    const common = {
      symbol: 'CBBTC',
      client_id: `v3-${batch.seq}-${order.side}`,
      max_slippage_bps: order.max_slippage_bps,
    };
    if (order.side === 'buy') {
      if (BigInt(order.notional_quote_units!) > state.cash) throw new Error('Unfunded schedule buy');
      return [{ ...common, side: 'buy', notional_quote_units: order.notional_quote_units! }];
    }
    if (BigInt(order.qty!) > (state.positions.get('CBBTC')?.qty ?? 0n)) {
      throw new Error('Schedule sell exceeds inventory');
    }
    return [{ ...common, side: 'sell', qty: order.qty! }];
  },
  onDone(state) {
    if (state.positions.size !== 0) throw new Error('Replay did not end flat');
  },
});
