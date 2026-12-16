export default function CircularGalleryCloseButton({ visible, onClose }) {
  return (
    <button
      type="button"
      className="circular-gallery-close"
      data-gallery-close=""
      data-visible={visible ? "" : undefined}
      tabIndex={visible ? 0 : -1}
      aria-label="Close"
      onClick={onClose}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path
          d="M4 4l10 10M14 4L4 14"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
