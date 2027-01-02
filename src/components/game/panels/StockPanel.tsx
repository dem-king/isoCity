'use client';

import { ChevronDown, Package, Truck } from 'lucide-react';
import type { GameState } from '@/types/game';
import { TICK_MINUTES } from '@/games/isocity/config/realism';
import { siteTile } from '@/games/isocity/freeBuildings';
import { getShopInventory, isDeliveryHour, REORDER_LEVEL, SKU, stockStatus } from '@/games/isocity/inventory';
import { buildingName } from '@/lib/zh';
import { formatMoney } from '@/lib/money';

interface StockPanelProps {
  state: GameState;
  x: number;
  y: number;
  compact?: boolean;
}

export function StockPanel({ state, x, y, compact = false }: StockPanelProps) {
  const shop = getShopInventory(state, x, y);
  const building = siteTile(state.grid, x, y)?.building;
  if (!shop || !building) return null;
  const { items, order } = shop;
  const closed = building.onFire || building.abandoned;
  const status = stockStatus(shop);
  const empty = items.filter(item => !item.quantity).length;
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  const capacity = items.reduce((sum, item) => sum + item.capacity, 0);
  const incoming = order?.lines.reduce((sum, line) => sum + line.quantity, 0);
  const source = order?.sourceType === 'import' ? '城外'
    : order?.sourceType === 'container_port' ? '集装箱港' : order && buildingName(order.sourceType);
  const label = closed ? '暂停营业' : status === 'soldOut' ? '全部售罄'
    : empty ? `${empty} 种售罄` : order ? '补货在途' : status === 'reorder' ? '待补货' : '有货';
  const tone = closed || empty ? 'text-rose-300' : order ? 'text-sky-300'
    : status === 'reorder' ? 'text-amber-300' : 'text-emerald-300';
  const needsStock = !closed && !order && status !== 'available';

  return (
    <details key={`${x},${y}:${shop.range}`} open={!compact} data-city-ui="store-inventory"
      className="group col-span-full min-w-0 rounded-md border border-teal-400/25 bg-teal-500/[0.07] px-2 text-xs tabular-nums">
      <summary className={`flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium hover:text-teal-100 focus-visible:outline-2 focus-visible:outline-teal-300 [&::-webkit-details-marker]:hidden ${compact ? 'min-h-11' : 'min-h-9'}`}>
        <Package size={14} aria-hidden="true" className="shrink-0 text-teal-300" />
        <span>商品库存</span>
        <span className="font-mono">{units}<span className="text-muted-foreground">/{capacity}</span></span>
        <span className={`ml-auto ${tone}`}>{label}</span>
        {order && <Truck size={14} aria-label="补货在途" className="shrink-0 text-sky-300" />}
        <ChevronDown size={14} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-2 pb-2.5">
        {order && (
          <div className="border-l-2 border-sky-300/70 pl-2 leading-5 text-sky-200">
            <div className="flex flex-wrap justify-between gap-x-1">
              <span>{source}发货 · {incoming} 件</span>
              <span>在途 {Math.max(0, state.tick - order.departTick) * TICK_MINUTES} 分钟</span>
            </div>
            <ul className="flex flex-wrap gap-x-2 text-[11px] leading-4 text-slate-300">
              {order.lines.map(line => <li key={line.sku}>{SKU[line.sku].name} ×{line.quantity}</li>)}
            </ul>
          </div>
        )}
        {needsStock && (
          <p className="leading-5 text-amber-200">
            {state.realism?.features?.traffic === false ? '交通模拟已关闭，无法配送。'
              : !isDeliveryHour(state.hour) ? '等待发车，每日 5–11 时和 13–17 时配送。'
              : '正在等待配送。请确认道路连通仓库、工厂、港口或城外。'}
          </p>
        )}
        <table className="w-full text-right">
          <caption className="sr-only">商品价格、现货数量、容量和累计销量</caption>
          <thead className="text-[11px] text-slate-300">
            <tr className="border-b border-teal-200/15 [&>th]:pb-1 [&>th]:font-normal">
              <th scope="col" className="text-left">商品</th>
              <th scope="col">单价</th>
              <th scope="col">现货/容量</th>
              <th scope="col">已售</th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ sku, quantity, capacity, sold }) => {
              const low = quantity <= capacity * REORDER_LEVEL;
              return (
                <tr key={sku} className="[&>td]:pt-1.5">
                  <th scope="row" className="pt-1.5 text-left font-normal">{SKU[sku].name}</th>
                  <td>{formatMoney(SKU[sku].price)}</td>
                  <td className={!quantity ? 'text-rose-300' : low ? 'text-amber-300' : 'text-emerald-300'}>
                    {quantity ? `${quantity}/${capacity}` : '售罄'}
                  </td>
                  <td>{sold}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <dl className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-dashed border-teal-200/20 pt-2 text-[11px]">
          {[
            ['销售额', formatMoney(shop.revenue)],
            ['毛利', formatMoney(shop.revenue - shop.costOfGoods)],
            ['销售成本', formatMoney(shop.costOfGoods)],
            ['补货支出', formatMoney(shop.purchaseCost)],
            ['换购', `${shop.substitutions} 次`],
            ['缺货流失', `${shop.lostSales} 次`],
          ].map(([label, amount]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-1">
              <dt className="text-slate-300">{label}</dt>
              <dd className="break-all">{amount}</dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}
