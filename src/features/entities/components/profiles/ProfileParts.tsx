import { ENTITY_LABELS, entityHref, type PublicEntityRef } from "../../model";
import ChipList from "@/components/profile/ChipList";
import RowList from "@/components/profile/RowList";

export const PAST_LIMIT = 6;

/** Related items grouped by kind; dance styles are chips, as on the school page. */
export function RelatedGroups({ related }: { related: PublicEntityRef[] }) {
  const kinds = [...new Set(related.map((item) => item.kind))];
  return (
    <>
      {kinds.map((kind) => {
        const items = related.filter((item) => item.kind === kind);
        return (
          <div key={kind} className="pf-page__group">
            <h3 className="pf-page__group-title">{ENTITY_LABELS[kind]}</h3>
            {kind === "style" ? (
              <ChipList
                items={items.map((item) => ({ id: item.id, label: item.name, to: entityHref(item) }))}
                label={ENTITY_LABELS[kind]}
              />
            ) : (
              <RowList
                dense
                items={items.map((item) => ({
                  id: `${item.kind}:${item.id}`,
                  href: entityHref(item),
                  title: item.name,
                  meta: ENTITY_LABELS[item.kind],
                  when: "",
                  dot: "muted",
                }))}
              />
            )}
          </div>
        );
      })}
    </>
  );
}
