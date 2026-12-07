import CardLabel from "./CardLabel";
import ProfileCard from "./ProfileCard";
import "./DjMoodCard.css";

/** Free-text mood plus what's on the turntable. Render only when one of them is set. */
export default function DjMoodCard({ mood, playing }: { mood?: string | null; playing?: string | null }) {
  if (!mood && !playing) return null;
  return (
    <ProfileCard tight>
      {mood && (
        <div className="dj-mood__row">
          <CardLabel as="span" size="sm">
            Mood
          </CardLabel>
          <span>{mood}</span>
        </div>
      )}
      {playing && (
        <div className="dj-mood__row">
          <CardLabel as="span" size="sm">
            Playing
          </CardLabel>
          <span>{playing}</span>
        </div>
      )}
    </ProfileCard>
  );
}
