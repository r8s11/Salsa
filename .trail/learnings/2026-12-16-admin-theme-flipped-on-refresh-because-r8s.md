---
title: Admin theme flipped on refresh because only the layout owns the shell attribute
author: R8S
date: 2026-12-16
branch: main
id: l-fe75576f
scope: repo
status: active
src: agent
touches:
  - index.html
  - src/components/forms/AddressAutocomplete.test.tsx
  - src/components/forms/AddressAutocomplete.tsx
  - src/components/layout/public/Header.css
  - src/components/layout/public/Header.test.tsx
  - src/components/layout/public/Header.tsx
  - src/components/layout/public/HeaderAccountMenu.tsx
  - src/components/layout/public/HeaderMobileCitySection.tsx
  - src/contexts/ThemeContext.tsx
  - src/features/admin/entities/pages/AdminEntityPages.css
---

## Decided
AdminLayout applies effectiveTheme to its own shell in a layout effect on mount and on change, because the shell element only exists once AdminLayout renders. ThemeProvider no longer touches the DOM, because a provider-side querySelector races shell mount. The index.html pendingAdminTheme inline script and its AdminLayout reader were removed, because the layout effect applies the same resolved value pre-paint and the pending dataset had no other reader.

## Tried and ruled out
Keeping the data-theme write in ThemeProvider's passive effect failed because it runs only when effectiveTheme changes: SPA entry to /admin mounted the shell unthemed (CSS default), while a full refresh applied the pending value, so the desk theme appeared to change on every refresh.

## Watch out
Any new .admin-shell consumer must get data-theme from AdminLayout's layout effect, not a provider-side querySelector, because the shell does not exist when a parent passive effect first runs. Theme changes still flow setTheme -> provider state -> AdminLayout layout effect -> MutationObserver syncs the theme-color meta.

In the code: src/layouts/AdminLayout.tsx (useLayoutEffect on effectiveTheme), src/contexts/ThemeContext.tsx (no DOM effect), index.html (pending script removed). Regression coverage: AdminLayout.test.tsx asserts the shell carries data-theme="light" on mount.
