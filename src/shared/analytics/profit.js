export const DEFAULT_PROFIT_INPUTS = Object.freeze({
  cost: 0,
  adminFeePercent: 0,
  serviceFeePercent: 0,
  paymentFeePercent: 0,
  adsPercent: 0,
  fixedFee: 0,
  otherCost: 0,
});

export function calculateProfit({ price, cost, adminFeePercent, serviceFeePercent, paymentFeePercent, adsPercent, fixedFee, otherCost }) {
  if (!(price > 0)) {
    return null;
  }

  const fees = {
    admin: price * (adminFeePercent / 100),
    service: price * (serviceFeePercent / 100),
    payment: price * (paymentFeePercent / 100),
    ads: price * (adsPercent / 100),
    fixed: fixedFee,
  };

  const totalFees = Object.values(fees).reduce((total, fee) => total + fee, 0);
  const profit = price - totalFees - cost - otherCost;
  const variableShare = (adminFeePercent + serviceFeePercent + paymentFeePercent + adsPercent) / 100;

  return {
    price,
    fees,
    totalFees,
    cost,
    otherCost,
    profit,
    margin: (profit / price) * 100,
    roi: cost > 0 ? (profit / cost) * 100 : null,
    breakEvenPrice: variableShare < 1 ? (cost + fixedFee + otherCost) / (1 - variableShare) : null,
  };
}
