export interface CampaignTemplateGalleryProps { [key: string]: unknown; }

export function CampaignTemplateGallery(props: CampaignTemplateGalleryProps = {}) {
  return <div data-component="CampaignTemplateGallery">{String((props as {label?:unknown}).label ?? "CampaignTemplateGallery")}</div>;
}

export default CampaignTemplateGallery;
