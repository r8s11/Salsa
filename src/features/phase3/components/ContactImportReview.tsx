export interface ContactImportReviewProps { [key: string]: unknown; }

export function ContactImportReview(props: ContactImportReviewProps = {}) {
  return <div data-component="ContactImportReview">{String((props as {label?:unknown}).label ?? "ContactImportReview")}</div>;
}

export default ContactImportReview;
