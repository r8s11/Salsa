import { NavLink } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { SHOP_NAV } from "../../../features/shopify/collections";

export interface HeaderShopMenuProps {
  shopOpen: boolean;
  chooseShopDestination: () => void;
  cartCount: number;
  setCartOpen: (open: boolean) => void;
}

export function HeaderShopMenu({
  shopOpen,
  chooseShopDestination,
  cartCount,
  setCartOpen,
}: HeaderShopMenuProps) {
  return (
    <div id="shop-menu" className="shop-menu" data-open={shopOpen}>
      <ul className="shop-menu__list" aria-label="Shop collections">
        {SHOP_NAV.map((entry) => (
          <li key={entry.to}>
            <NavLink
              to={entry.to}
              end
              className="shop-menu__link"
              aria-label={entry.label}
              onClick={chooseShopDestination}
            >
              <span className="shop-menu__label">{entry.label}</span>
              <small className="shop-menu__hint">{entry.hint}</small>
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="shop-menu__divider" aria-hidden="true" />
      <button
        type="button"
        className="shop-menu__link shop-menu__cart"
        aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
        onClick={() => {
          chooseShopDestination();
          setCartOpen(true);
        }}
      >
        <ShoppingBag size={18} aria-hidden="true" />
        <span className="shop-menu__label">Cart</span>
        <small className="shop-menu__hint">
          {cartCount} {cartCount === 1 ? "item" : "items"}
        </small>
      </button>
    </div>
  );
}
