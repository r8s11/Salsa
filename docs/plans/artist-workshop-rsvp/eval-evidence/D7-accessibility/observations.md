# Accessibility observations

Actual local application, fictional fixture sessions. Evidence is in `../D7-phone/` and `../D4-states/`.

- Public, artist author and private roster document widths matched 390px and 320px viewports. Phone captures use 390×844 and 320×740.
- Public text inputs measured 52.39px high; radio label targets 44.39px; submit 48px.
- Roster buttons initially measured 40px because `.admin-shell .admin-btn` won the cascade. The scoped artist rule now computes to 44px; both phone widths were measured again. Roster Contacted/Confirmed labels measured 44px.
- Author responsibility labels measured 87–177px high at phone widths, wrapping without clipping or horizontal overflow.
- Actual keyboard order: Name → Email → selected Undecided radio → submit. Responsibility controls responded independently to Space, with Tab moving between labels.
- Invalid Name and Email each received focus. Saved public results focused the saved heading. Removal confirmation initially focused Cancel; no second signup dialog was introduced.
- Browser accessibility output exposes labeled Name/Email textboxes, a Dance role group, three named radios with Undecided selected, and individually labeled responsibility checkboxes. The public page has one main landmark after correcting the nested-main defect.
- Public and roster loading states were captured while real responses were paused and subsequently released. Public loading uses `role=status`; row errors and validation messages use alerts.

Not verified: audible output in VoiceOver or another native screen reader; complete native screen-reader traversal; a true browser 200% text-zoom pass. Browser accessibility-tree evidence is not a substitute for those checks. D7 remains unrecorded rather than claiming complete manual acceptance.
