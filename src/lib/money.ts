// 无限金币（资金）工具
//
// 用一个足够大的哨兵值表示「无限」，存档结构、多人同步、导出/分享都不需要改格式：
// - 新建城市 / 读取存档时，把资金固定为 INFINITE_MONEY
// - 扣费、入账统一走 spendMoney / receiveMoney，无限模式下余额保持不变
// - 是否付得起走 canAffordMoney，无限模式下恒为 true
// - 展示走 formatMoney / moneyShort，输出 $∞

export const INFINITE_MONEY = 999_999_999_999;

/** 是否处于无限金币状态（余额达到或超过哨兵值） */
export function isInfiniteMoney(money: number): boolean {
  return money >= INFINITE_MONEY;
}

/** 扣费：无限模式下不扣钱 */
export function spendMoney(money: number, cost: number): number {
  return isInfiniteMoney(money) ? money : money - cost;
}

/** 入账：无限模式下余额保持不变 */
export function receiveMoney(money: number, amount: number): number {
  return isInfiniteMoney(money) ? money : money + amount;
}

/** 是否付得起：无限模式下永远付得起 */
export function canAffordMoney(money: number, cost: number): boolean {
  return isInfiniteMoney(money) || money >= cost;
}

/** 金额展示：$1,234 或 $∞（可传入其他货币符号，如 ¥） */
export function formatMoney(money: number, symbol = '$'): string {
  return isInfiniteMoney(money) ? `${symbol}∞` : `${symbol}${money.toLocaleString()}`;
}
