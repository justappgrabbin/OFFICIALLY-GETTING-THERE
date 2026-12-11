export interface OrderLine {
  sku: string;
  unitPriceCents: number;
  quantity: number;
}

export interface PricedOrder {
  orderId: string;
  subtotalDollars: number;
  discountDollars: number;
  taxDollars: number;
  totalDollars: number;
  lineCount: number;
}
