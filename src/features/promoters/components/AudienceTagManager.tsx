import { useState, type FormEvent } from "react";

export interface AudienceTag {
  id: string;
  name: string;
  color?: string;
  /** The parent's supplied usage count; never computed here. */
  usageCount?: number;
}

export interface TagPermissions {
  create?: boolean;
  rename?: boolean;
  assign?: boolean;
  remove?: boolean;
}

export interface AudienceTagManagerProps {
  tags: AudienceTag[];
  permissions?: TagPermissions;
  onCreate?: (name: string) => void;
  onRename?: (id: string, name: string) => void;
  onAssign?: (id: string) => void;
  onRemove?: (id: string) => void;
}

export function AudienceTagManager({ tags, permissions = {}, onCreate, onRename, onAssign, onRemove }: AudienceTagManagerProps) {
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<AudienceTag | null>(null);
  const create = (e: FormEvent) => {
    e.preventDefault();
    if (newName.trim()) {
      onCreate?.(newName.trim());
      setNewName("");
    }
  };
  return (
    <section aria-label="Audience tags">
      <h2>Tags</h2>
      {permissions.create && onCreate && (
        <form onSubmit={create}>
          <label htmlFor="new-tag">New tag name</label>
          <input id="new-tag" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" disabled={!newName.trim()}>
            Create tag
          </button>
        </form>
      )}
      {tags.length === 0 ? (
        <p>No tags yet.</p>
      ) : (
        <ul>
          {tags.map((tag) => (
            <li key={tag.id}>
              <>
                <span style={tag.color ? { borderLeft: `3px solid ${tag.color}` } : undefined}>{tag.name}</span>{" "}
                <span>{tag.usageCount != null ? `${tag.usageCount} contact${tag.usageCount === 1 ? "" : "s"}` : "Usage not counted"}</span>
              </>
              {permissions.rename && onRename && renaming?.id === tag.id ? (
                <>
                  <label htmlFor={`rename-${tag.id}`}>New name for {tag.name}</label>
                  <input id={`rename-${tag.id}`} value={renaming.name} onChange={(e) => setRenaming({ id: tag.id, name: e.target.value })} />
                  <button type="button" disabled={!renaming.name.trim()} onClick={() => { onRename(tag.id, renaming.name.trim()); setRenaming(null); }}>
                    Save name
                  </button>
                  <button type="button" onClick={() => setRenaming(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  {permissions.rename && onRename && (
                    <button type="button" onClick={() => setRenaming({ id: tag.id, name: tag.name })}>
                      Rename {tag.name}
                    </button>
                  )}
                </>
              )}
              {permissions.assign && onAssign && (
                <button type="button" onClick={() => onAssign(tag.id)}>
                  Assign {tag.name}
                </button>
              )}
              {permissions.remove && onRemove && (
                <button type="button" onClick={() => setRemoving(tag)}>
                  Remove {tag.name}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <div role="alertdialog" aria-label={`Confirm removing ${removing.name}`}>
          <p>Remove the tag {removing.name}?</p>
          {removing.usageCount != null && removing.usageCount > 0 && <p>{removing.usageCount} contact{removing.usageCount === 1 ? " is" : "s are"} tagged with it. They stay your contacts; only the tag goes.</p>}
          <p>The change is saved by the server.</p>
          <button type="button" onClick={() => { onRemove?.(removing.id); setRemoving(null); }}>
            Yes, remove tag
          </button>
          <button type="button" onClick={() => setRemoving(null)}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
export default AudienceTagManager;
