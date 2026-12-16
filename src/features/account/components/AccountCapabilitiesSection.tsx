import { Link } from "react-router-dom";
import AccountClaimsCard from "../../../pages/account/AccountClaimsCard";
import AccountInquiriesCard from "../../../pages/account/AccountInquiriesCard";
import SavedInstructorsCard from "../../../pages/account/SavedInstructorsCard";
import type { AccountCapabilityCard } from "../model/account";

export interface AccountCapabilitiesSectionProps {
  capabilityCards: AccountCapabilityCard[];
}

export function AccountCapabilitiesSection({ capabilityCards }: AccountCapabilitiesSectionProps) {
  return (
    <section className="account-page__capabilities" aria-labelledby="account-capabilities-heading">
      <div className="account-page__capabilities-heading">
        <span className="account-page__eyebrow">What you can do</span>
        <h2 id="account-capabilities-heading">What you can do</h2>
      </div>
      <div className="account-page__capability-grid">
        {capabilityCards.map((card) => (
          <article className="account-page__card account-page__capability-card" key={card.title}>
            <div className="account-page__capability-title-row">
              <h3>{card.title}</h3>
              <span className="account-page__availability">Available</span>
            </div>
            <p>{card.description}</p>
            <div className="account-page__capability-actions">
              {card.links.map((link) => (
                <Link
                  className={`account-page__capability-link${
                    link.primary ? " account-page__capability-link--primary" : ""
                  }`}
                  key={link.to}
                  to={link.to}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </article>
        ))}
        <AccountClaimsCard />
        <AccountInquiriesCard />
        <SavedInstructorsCard />
      </div>
    </section>
  );
}
