export interface OrderLineItemProps {
  name: string;
  quantity: number;
  /** Unit price, supplied by the parent. */
  unitPrice?: number;
  /** Line total, supplied by the parent; never computed here. */
  lineTotal?: number;
  currency?: string;
  description?: string;
  ticketType?: string;
  variant?: "regular" | "compact";
  onRemove?: () => void;
  onEdit?: () => void;
}

export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function OrderLineItem({
  name,
  quantity,
  unitPrice,
  lineTotal,
  currency = "USD",
  description,
  ticketType,
  variant = "regular",
  onRemove,
  onEdit,
}: OrderLineItemProps) {
  return (
    <li data-variant={variant}>
      <p title={name}>{name}</p>
      {(ticketType || description) && <p>{ticketType ?? description}</p>}
      <p>
        {quantity} × {unitPrice !== undefined ? formatMoney(unitPrice, currency) : "—"}
      </p>
      {lineTotal !== undefined && <p>Line total: {formatMoney(lineTotal, currency)}</p>}
      {(onEdit || onRemove) && (
        <div role="group" aria-label={`${name} actions`}>
          {onEdit && (
            <button type="button" onClick={onEdit}>
              Edit
            </button>
          )}
          {onRemove && (
            <button type="button" onClick={onRemove}>
              Remove
            </button>
          )}
        </div>
      )}
    </li>
  );
}
export default OrderLineItem;
