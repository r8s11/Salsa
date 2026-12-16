import { Link } from "react-router-dom";
import type { SyntheticEvent } from "react";
import { FlyerPagerControls } from "./event-modal/FlyerPager";
import type { FlyerPagerState } from "./event-modal/useFlyerPager";

export interface EventCoverGalleryProps {
  coverIsTall: boolean;
  flyerPager: FlyerPagerState;
  handleCoverLoad: (loaded: SyntheticEvent<HTMLImageElement, Event>) => void;
}

export function EventCoverGallery({
  coverIsTall,
  flyerPager,
  handleCoverLoad,
}: EventCoverGalleryProps) {
  return (
    <div
      className={`event-page__cover${coverIsTall ? " event-page__cover--atmospheric" : ""}`}
      {...(flyerPager.count > 1 && {
        role: "group",
        "aria-roledescription": "carousel",
        "aria-label": "Event cover",
        tabIndex: 0,
        onKeyDown: flyerPager.onKeyDown,
      })}
    >
      <div className="event-page__cover-art" />
      <div
        className="event-page__cover-backdrop"
        aria-hidden="true"
        style={{ backgroundImage: `url("${flyerPager.url}")` }}
      />
      <div className="event-page__cover-stage">
        <img
          className="event-page__cover-img"
          src={flyerPager.url}
          alt=""
          loading="eager"
          fetchPriority="high"
          width={400}
          height={500}
          onLoad={handleCoverLoad}
          onError={flyerPager.onImageError}
        />
      </div>
      <div className="event-page__cover-bar">
        <Link to="/calendar" className="event-page__back">
          ← The calendar
        </Link>
        {flyerPager.count > 1 && (
          <div className="event-page__cover-flyers">
            <FlyerPagerControls pager={flyerPager} />
          </div>
        )}
      </div>
    </div>
  );
}
