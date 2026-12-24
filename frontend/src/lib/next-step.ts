/**
 * The sentence under "Next step" on an order, keyed by what the main button does: a status the order
 * can move to, or "delivery" for sending it out. Wording stays short and says why, not just what.
 */
export const ORDER_NEXT_STEP_TEXT: Record<string, string> = {
  CONFIRMED: "Check the items and the price with the customer. After that you can send it for delivery.",
  PROCESSING: "Start packing the items for this order.",
  READY_FOR_DELIVERY: "Packing is done. Mark it ready so it can go out.",
  OUT_FOR_DELIVERY: "Hand it to the rider or courier and mark it out.",
  DELIVERED: "Mark it delivered once the customer has it. If they pay on delivery, record the payment next.",
  delivery: "Choose how it goes out and add the delivery address.",
};
