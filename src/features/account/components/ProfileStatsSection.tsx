import { Link } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";

/** Which audience's view of the activity numbers is on screen. */
export type StatsAudience = "you" | "everyone";

export interface ProfileStatsSectionProps {
  statsVisibilityNote: "Only you can see these" | "Events Hosted shows on your public profile";
  statsAudience: StatsAudience;
  setStatsAudience: Dispatch<SetStateAction<StatsAudience>>;
  statsVisible: boolean;
  stats: { eventsHosted: number; pendingSubmissions: number; total: number };
  previewingEveryone: boolean;
}

export function ProfileStatsSection({
  statsVisibilityNote,
  statsAudience,
  setStatsAudience,
  statsVisible,
  stats,
  previewingEveryone,
}: ProfileStatsSectionProps) {
  return (
    <section className="profile-numbers" aria-labelledby="profile-numbers-heading">
      <div className="profile-numbers-head">
        <h2 id="profile-numbers-heading" className="profile-subsection-title">
          Your numbers
        </h2>
        <div className="profile-numbers-controls">
          <span className="profile-numbers-note">{statsVisibilityNote}</span>
          <div className="profile-audience-toggle" role="group" aria-label="Preview numbers as">
            {(["you", "everyone"] as const).map((audience) => (
              <button
                key={audience}
                type="button"
                className={
                  statsAudience === audience
                    ? "profile-audience-btn profile-audience-btn--active"
                    : "profile-audience-btn"
                }
                aria-pressed={statsAudience === audience}
                onClick={() => setStatsAudience(audience)}
              >
                {audience === "you" ? "You" : "Everyone"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {statsVisible ? (
        <div className="profile-stats-bar">
          <div className="profile-stat">
            <span className="profile-stat-num">{stats.eventsHosted}</span>
            <span className="profile-stat-label">Events Hosted</span>
          </div>
          {!previewingEveryone && (
            <>
              <div className="profile-stat">
                <span className="profile-stat-num">{stats.pendingSubmissions}</span>
                <span className="profile-stat-label">Pending</span>
              </div>
              <div className="profile-stat">
                <span className="profile-stat-num">{stats.total}</span>
                <span className="profile-stat-label">Total Submissions</span>
              </div>
            </>
          )}
        </div>
      ) : (
        <p className="profile-numbers-hidden">
          Visitors don't see your numbers. Change this under Privacy in{" "}
          <Link to="/profile/edit">profile settings</Link>.
        </p>
      )}
    </section>
  );
}
