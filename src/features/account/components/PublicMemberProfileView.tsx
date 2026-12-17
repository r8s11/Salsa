import { Link } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";
import { initials } from "../../../shared/utils/initials";
import MemberFriendControl from "../../../pages/MemberFriendControl";
import { MEMBERSHIP_KIND_LABELS, connectionPublicPath } from "../../workspaces/membership";
import type { ResolvedIdentity } from "../model/account";
import type { PublicMemberProfile } from "../api/publicMemberProfile";

export interface PublicMemberProfileImage {
  visible: boolean;
  url: string;
  onError: Dispatch<SetStateAction<string | null>>;
}

export interface PublicMemberProfileViewProps {
  cover: PublicMemberProfileImage;
  avatar: PublicMemberProfileImage;
  identity: ResolvedIdentity;
  tagline: string;
  member: PublicMemberProfile;
  styleLabels: string[];
  showInstagram: boolean;
  showWebsite: boolean;
}

export function PublicMemberProfileView({
  cover,
  avatar,
  identity,
  tagline,
  member,
  styleLabels,
  showInstagram,
  showWebsite,
}: PublicMemberProfileViewProps) {
  const { visible: showCover, url: coverUrl, onError: setFailedCoverUrl } = cover;
  const { visible: showAvatar, url: avatarUrl, onError: setFailedAvatarUrl } = avatar;
  return (
    <main className="profile-page public-member-profile">
      <div className="profile-cover">
        {showCover ? (
          <img
            className="profile-cover-photo"
            src={coverUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedCoverUrl(coverUrl)}
          />
        ) : null}
        <div className="profile-cover-gradient" aria-hidden="true" />
      </div>

      <div className="profile-header">
        <div className="profile-avatar-block">
          <div className="profile-avatar-wrapper">
            {showAvatar ? (
              <img
                className="profile-avatar-large profile-avatar-large--photo"
                src={avatarUrl}
                alt=""
                width={128}
                height={128}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setFailedAvatarUrl(avatarUrl)}
              />
            ) : (
              <div className="profile-avatar-large" aria-hidden="true">
                {initials(identity.name)}
              </div>
            )}
          </div>
        </div>

        <div className="profile-identity">
          <p className="public-member-profile__kicker">Member profile</p>
          <h1 className="profile-name">{identity.name}</h1>
          {identity.usernameLine && <p className="profile-username">{identity.usernameLine}</p>}
          {tagline && <p className="profile-member-since">{tagline}</p>}
        </div>
      </div>

      <MemberFriendControl username={member.username} name={identity.name} />

      {styleLabels.length > 0 && (
        <ul className="profile-style-chips" aria-label="Dance styles">
          {styleLabels.map((label) => (
            <li key={label} className="profile-style-chip">
              {label}
            </li>
          ))}
        </ul>
      )}

      {member.bio && <p className="profile-bio">{member.bio}</p>}

      {(showInstagram || showWebsite) && (
        <div className="profile-links">
          {showInstagram && (
            <a href={member.instagram ?? undefined} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
          {showWebsite && (
            <a href={member.website ?? undefined} target="_blank" rel="noopener noreferrer">
              Website
            </a>
          )}
        </div>
      )}

      {member.gallery.length > 0 && (
        <section className="profile-gallery" aria-labelledby="member-gallery-heading">
          <h2 id="member-gallery-heading" className="profile-subsection-title">
            Photos
          </h2>
          <ul className="profile-gallery-rail" aria-label="Photo gallery">
            {member.gallery.map((photo) => (
              <li key={photo.url} className="profile-gallery-item">
                <img
                  src={photo.url}
                  alt={photo.alt}
                  loading="lazy"
                  width={320}
                  height={240}
                  referrerPolicy="no-referrer"
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {member.connections.length > 0 && (
        <section className="profile-connections" aria-labelledby="member-connections-heading">
          <h2 id="member-connections-heading" className="profile-subsection-title">
            Professional pages
          </h2>
          <ul className="profile-connection-list">
            {member.connections.map((connection) => (
              <li key={`${connection.kind}:${connection.slug}`}>
                <Link
                  to={connectionPublicPath(connection.kind, connection.slug)}
                  className="profile-connection"
                >
                  {connection.imageUrl ? (
                    <img
                      src={connection.imageUrl}
                      alt=""
                      width={40}
                      height={40}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                  <span className="profile-connection__text">
                    <span className="profile-connection__name">{connection.name}</span>
                    <span className="profile-connection__kind">
                      {connection.kind === "organizer"
                        ? "Organizer"
                        : MEMBERSHIP_KIND_LABELS[connection.kind]}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {member.activity && (
        <section className="profile-numbers" aria-labelledby="member-activity-heading">
          <h2 id="member-activity-heading" className="profile-subsection-title">
            Activity
          </h2>
          <div className="profile-stats-bar">
            <div className="profile-stat">
              <span className="profile-stat-num">{member.activity.eventsHosted}</span>
              <span className="profile-stat-label">Events Hosted</span>
            </div>
          </div>
        </section>
      )}

      <p className="public-member-profile__footer">
        <Link to="/calendar">Browse events on Salsa Segura</Link>
      </p>
    </main>
  );
}
