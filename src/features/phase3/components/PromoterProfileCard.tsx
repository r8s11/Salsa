export interface PromoterProfileCardProps { [key: string]: unknown; }

export function PromoterProfileCard(props: PromoterProfileCardProps = {}) {
  return <div data-component="PromoterProfileCard">{String((props as {label?:unknown}).label ?? "PromoterProfileCard")}</div>;
}

export default PromoterProfileCard;
