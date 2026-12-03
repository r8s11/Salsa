import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, UserRound } from "lucide-react";
import { useAuth } from "../../../../../contexts/useAuth";
import { setAuthReturnDestination } from "../../../../../lib/authReturnDestination";
import { formatEventDate } from "../../../model/format";
import {
  deleteOwnDjGuestbookComment,
  fetchDjGuestbook,
  postDjGuestbookComment,
} from "../../../api/entitiesRepo";
import type { DjGuestbookComment } from "../../../model";
import EmptyBlock from "../../../profile-kit/EmptyBlock";
import ProfileSection from "../../../profile-kit/ProfileSection";
import { ReportContent } from "./ReportContent";

const PAGE_SIZE = 20;
const MAX_BODY = 1000;

function CommentRow({ comment, canDelete, canReport, busy, onDelete }: {
  comment: DjGuestbookComment;
  canDelete: boolean;
  canReport: boolean;
  busy: boolean;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const author = comment.author.slug ? (
    <Link className="dj-guestbook__author" to={`/u/${encodeURIComponent(comment.author.slug)}`}>{comment.author.name}</Link>
  ) : (
    <span className="dj-guestbook__author dj-guestbook__author--private">{comment.author.name}</span>
  );
  return (
    <li className="dj-guestbook__comment" id={`guestbook-comment-${comment.id}`}>
      <p className="dj-guestbook__meta">
        {comment.author.image_url ? (
          <img className="dj-guestbook__avatar" src={comment.author.image_url} alt="" loading="lazy" />
        ) : (
          <span className="dj-guestbook__avatar dj-guestbook__avatar--glyph"><UserRound size={16} aria-hidden="true" /></span>
        )}
        {author}
        <time dateTime={comment.created_at}>{formatEventDate(comment.created_at, null)}</time>
      </p>
      {/* Plain text only: links stay text, no markup is rendered. */}
      <p className="dj-guestbook__body">{comment.body}</p>
      {canDelete && (
        <p className="dj-guestbook__own-actions">
          {confirming ? (
            <>
              <button type="button" className="dj-retro__button" disabled={busy} onClick={onDelete}>Delete for good</button>
              <button type="button" className="dj-retro__button" onClick={() => setConfirming(false)}>Keep</button>
            </>
          ) : (
            <button type="button" className="dj-retro__button" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>
          )}
        </p>
      )}
      {canReport && <ReportContent kind="comment" id={comment.id} />}
    </li>
  );
}

/**
 * The guestbook ("Friends Comments", design section 4): visible comments a page at a
 * time, a post form for signed-in members, and delete-own. When the owner requires
 * approval a new comment is acknowledged as pending; a blocked member gets the same
 * thanks with nothing stored, so nothing reveals the block.
 */
export function DjGuestbook({ djId, slug, name }: { djId: string; slug: string; name: string }) {
  const { user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const page = useQuery({
    queryKey: ["dj-guestbook", slug, offset, user?.id ?? "anonymous"],
    queryFn: () => fetchDjGuestbook(slug, PAGE_SIZE, offset),
    enabled: Boolean(slug),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["dj-guestbook", slug] });
  };

  const post = useMutation({
    mutationFn: () => postDjGuestbookComment(djId, body.trim()),
    onSuccess: (result) => {
      setError("");
      if (result.status === "rate_limited") {
        const minutes = Math.max(1, Math.ceil((result.retry_after ?? 600) / 60));
        setNotice("");
        setError(`You're posting fast. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`);
        return;
      }
      setBody("");
      setNotice(page.data?.requires_approval
        ? `Thanks! ${name} reviews comments before they appear.`
        : "Thanks for signing the guestbook!");
      refresh();
    },
    onError: (failure) => {
      setNotice("");
      setError(failure instanceof Error ? failure.message : "We couldn't post that. Try again.");
    },
  });

  const remove = useMutation({
    mutationFn: (commentId: string) => deleteOwnDjGuestbookComment(commentId),
    onSuccess: () => { setError(""); setNotice("Comment deleted."); refresh(); },
    onError: (failure) => {
      setNotice("");
      setError(failure instanceof Error ? failure.message : "We couldn't delete that. Try again.");
    },
  });

  if (page.isPending) return null;
  // A closed or archived guestbook returns null: the panel simply does not exist.
  if (page.isError) {
    return (
      <ProfileSection id="dj-guestbook" title="Comments">
        <p role="alert">Couldn’t load comments.</p>
        <button type="button" className="dj-retro__button" onClick={() => void page.refetch()}>Try again</button>
      </ProfileSection>
    );
  }
  if (!page.data) return null;
  const { total, items, requires_approval } = page.data;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || post.isPending) return;
    if (trimmed.length > MAX_BODY) {
      setNotice("");
      setError(`Comments are up to ${MAX_BODY} characters.`);
      return;
    }
    post.mutate();
  };

  return (
    <ProfileSection id="dj-guestbook" title="Comments" className="dj-guestbook" aside={total > 0 && <span className="pf-muted">{total} {total === 1 ? "comment" : "comments"}</span>}>
      <div className="dj-guestbook__entries" aria-busy={page.isPlaceholderData}>
        {items.length === 0 ? (
          <EmptyBlock icon={<MessageCircle size={20} />} title="No comments yet" text="Be the first to leave a note for this DJ." />
        ) : (
          <>
            <ul className="dj-guestbook__list">
              {items.map((comment) => (
                <CommentRow
                  key={comment.id}
                  comment={comment}
                  canDelete={Boolean(user && comment.mine)}
                  canReport={Boolean(user)}
                  busy={remove.isPending}
                  onDelete={() => remove.mutate(comment.id)}
                />
              ))}
            </ul>
            {total > PAGE_SIZE && (
              <nav className="dj-retro__pager" aria-label="Guestbook pages">
                <button type="button" className="dj-retro__button" disabled={offset === 0 || page.isPlaceholderData} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
                  Newer
                </button>
                <span>{offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}</span>
                <button type="button" className="dj-retro__button" disabled={offset + PAGE_SIZE >= total || page.isPlaceholderData} onClick={() => setOffset(offset + PAGE_SIZE)}>
                  Older
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      {user ? (
        <form className="dj-guestbook__form" onSubmit={submit} aria-label={`Sign ${name}'s guestbook`}>
          <label className="dj-guestbook__label" htmlFor="dj-guestbook-body">Leave a comment</label>
          <div className="dj-guestbook__form-row">
            <textarea
              id="dj-guestbook-body"
              className="dj-guestbook__input"
              value={body}
              maxLength={MAX_BODY + 1}
              rows={2}
              placeholder={requires_approval ? `Say hi to ${name} — comments appear after review.` : `Say hi to ${name}. Plain text only.`}
              onChange={(event) => { setBody(event.target.value); setError(""); }}
            />
            <button type="submit" className="dj-book__submit" disabled={post.isPending || body.trim().length === 0}>
              {post.isPending ? "Posting…" : "Post comment"}
            </button>
          </div>
          <span className="dj-guestbook__hint">{body.trim().length}/{MAX_BODY}</span>
        </form>
      ) : (
        <p className="dj-guestbook__signin">
          <Link to="/signin" state={{ from: location.pathname }} onClick={() => setAuthReturnDestination(location.pathname)}>
            Sign in
          </Link>{" "}
          to leave a comment.
        </p>
      )}

      {(notice || error) && (
        <p className={error ? "dj-guestbook__error" : "dj-guestbook__notice"} role={error ? "alert" : "status"}>{error || notice}</p>
      )}
    </ProfileSection>
  );
}
