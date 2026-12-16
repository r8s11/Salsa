export default function CircularGalleryList({
  items,
  count,
  active,
  onRegisterButton,
  onFocusItem,
  onOpenItem,
}) {
  return (
    <ul className="circular-gallery-hidden" data-gallery-list="">
      {items.map((item, index) => (
        <li key={`${item.image}-${index}`}>
          <button
            type="button"
            ref={(el) => {
              onRegisterButton(index, el);
            }}
            tabIndex={index === active ? 0 : -1}
            aria-label={`${item.text || item.alt || "Image"}, ${index + 1} of ${count}`}
            aria-current={index === active ? "true" : undefined}
            onFocus={() => onFocusItem(index)}
            onClick={() => onOpenItem(index)}
          >
            {item.text || item.alt || `Image ${index + 1}`}
          </button>
        </li>
      ))}
    </ul>
  );
}
