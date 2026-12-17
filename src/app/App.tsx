import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import HomePage from "../pages/HomePage";
import EventsParamRoute from "../pages/EventsParamRoute";
import ScrollToTop from "../components/layout/ScrollToTop";
import AppErrorBoundary from "../components/layout/AppErrorBoundary";

// Lazy-loaded pages for better initial bundle size
const AboutPage = lazy(() => import("../pages/AboutPage"));
const DanceProfessionalsPage = lazy(() => import("../pages/DanceProfessionalsPage"));
const ContactPage = lazy(() => import("../pages/ContactPage"));
const PrivacyPage = lazy(() => import("../pages/PrivacyPage"));
const DataDeletionPage = lazy(() => import("../pages/DataDeletionPage"));
const CommunityVoicePage = lazy(() => import("../pages/CommunityVoicePage"));
const CommunityLanguagePage = lazy(() => import("../pages/CommunityLanguagePage"));
const PracticeTrackerPage = lazy(() => import("../pages/PracticeTrackerPage"));
const PressPage = lazy(() => import("../pages/PressPage"));
const HelpIndexPage = lazy(() => import("../features/help/pages/HelpIndexPage"));
const HelpGuidePage = lazy(() => import("../features/help/pages/HelpGuidePage"));
const CalendarPage = lazy(() => import("../pages/CalendarPage"));
const SubmitEventPage = lazy(() => import("../pages/SubmitEventPage"));
// Explicit route-level lazy loading keeps non-critical shop pages out of the entry bundle.
const ShopPage = lazy(() => import("../features/shopify/pages/ShopPage"));
const ProductPage = lazy(() => import("../features/shopify/pages/ProductPage"));
const CollectionPage = lazy(() => import("../features/shopify/pages/CollectionPage"));
const FoundersPage = lazy(() => import("../features/founder/pages/FoundersPage"));
const FoundersAcceptPage = lazy(() => import("../features/founder/pages/FoundersAcceptPage"));
const FoundersWelcomePage = lazy(() => import("../features/founder/pages/FoundersWelcomePage"));
const ShortEventLinkPage = lazy(() => import("../pages/ShortEventLinkPage"));
const ClassesNearMePage = lazy(() => import("../pages/ClassesNearMePage"));
const ItineraryPage = lazy(() => import("../features/itineraries/pages/ItineraryPage"));
const PublicEntityPage = lazy(() => import("../pages/PublicEntityPage"));
const PublicMemberProfilePage = lazy(() => import("../pages/PublicMemberProfilePage"));
const EntityDirectoryPage = lazy(() => import("../features/entities/components/directory/EntityDirectoryPage"));
const AdminEntityDirectoryPage = lazy(
  () => import("../features/admin/entities/pages/AdminEntityDirectoryPage")
);
const AdminEntityDetailPage = lazy(
  () => import("../features/admin/entities/pages/AdminEntityDetailPage")
);
const Lessons = lazy(() => import("../pages/Lessons"));
const Instructors = lazy(() => import("../pages/Instructors"));
const Djs = lazy(() => import("../pages/Djs"));
const Schools = lazy(() => import("../pages/Schools/Schools"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"));
const AdminFounderRequestsPage = lazy(() => import("../features/admin/pages/AdminFounderRequestsPage"));
const AdminFounderRequestDetailPage = lazy(
  () => import("../features/admin/pages/AdminFounderRequestDetailPage")
);
const SignInPage = lazy(() => import("../pages/auth/SignInPage"));
const AccessInvitePage = lazy(() => import("../features/access-invites/pages/AccessInvitePage"));
const AuthCallback = lazy(() => import("../features/auth/pages/AuthCallback"));
const ConfirmSignupPage = lazy(() => import("../features/auth/pages/ConfirmSignupPage"));
const InviteActivationPage = lazy(() => import("../features/auth/pages/InviteActivationPage"));
const AdminLayout = lazy(() => import("../layouts/AdminLayout"));
const AdminOverviewPage = lazy(() => import("../features/admin/pages/AdminOverviewPage"));
const AdminEventsPage = lazy(() => import("../features/admin/pages/AdminEventsPage"));
const AdminUsersPage = lazy(() => import("../features/admin/pages/AdminUsersPage"));
const AdminUserDetailPage = lazy(() => import("../features/admin/pages/AdminUserDetailPage"));
const AdminOrganizerRequestsPage = lazy(() => import("../features/admin/pages/AdminOrganizerRequestsPage"));
const AdminOrganizerRequestDetailPage = lazy(
  () => import("../features/admin/pages/AdminOrganizerRequestDetailPage")
);
const AdminVenuesPage = lazy(() => import("../features/admin/pages/AdminVenuesPage"));
const AdminVenueDetailPage = lazy(() => import("../features/admin/pages/AdminVenueDetailPage"));
const AdminVenueCreatePage = lazy(() => import("../features/admin/pages/AdminVenueCreatePage"));
const AdminTagsPage = lazy(() => import("../features/admin/pages/AdminTagsPage"));
const AdminTaxonomyNewPage = lazy(() => import("../features/admin/pages/AdminTaxonomyNewPage"));
const AdminTaxonomyDetailPage = lazy(() => import("../features/admin/pages/AdminTaxonomyDetailPage"));
const AdminImportEventsPage = lazy(() => import("../features/admin/pages/AdminImportEventsPage"));
const AdminSubmissionsPage = lazy(() => import("../features/admin/pages/AdminSubmissionsPage"));
const AdminSubmissionDetailPage = lazy(() => import("../features/admin/pages/AdminSubmissionDetailPage"));
const AdminSettingsPage = lazy(() => import("../features/admin/pages/AdminSettingsPage"));
const AdminGeographyPage = lazy(() => import("../features/admin/geography/pages/AdminGeographyPage"));
const AdminActivityPage = lazy(() => import("../features/admin/pages/AdminActivityPage"));
const AdminActivityDetailPage = lazy(() => import("../features/admin/pages/AdminActivityDetailPage"));
const AdminAnalyticsPage = lazy(() => import("../features/admin/pages/AdminAnalyticsPage"));
const AdminItinerariesPage = lazy(() => import("../features/admin/pages/AdminItinerariesPage"));
const AdminItineraryEditorPage = lazy(() => import("../features/admin/pages/AdminItineraryEditorPage"));
const AdminItineraryPreviewPage = lazy(() => import("../features/admin/pages/AdminItineraryPreviewPage"));
const ProfilePage = lazy(() => import("../pages/account/ProfilePage"));
const ProfileEditPage = lazy(() => import("../pages/account/ProfileEditPage"));
const AccountPage = lazy(() => import("../pages/account/AccountPage"));
const MyClaimsPage = lazy(() => import("../features/workspaces/pages/MyClaimsPage"));
const HostMyEventsPage = lazy(() => import("../pages/host/HostMyEventsPage"));
const HostCreateEventPage = lazy(() => import("../pages/host/HostCreateEventPage"));
const HostEditEventPage = lazy(() => import("../pages/host/HostEditEventPage"));
const HostDashboard = lazy(() => import("../features/host/components/HostDashboard"));
const HostEventDetailPage = lazy(() => import("../pages/host/HostEventDetailPage"));
const HostAttendeeListPage = lazy(() => import("../pages/host/HostAttendeeListPage"));
const HostAttendeeEditPage = lazy(() => import("../pages/host/HostAttendeeEditPage"));
const HostCheckInPage = lazy(() => import("../pages/host/HostCheckInPage"));
const HostTicketTypesPage = lazy(() => import("../pages/host/HostTicketTypesPage"));
const HostEventImportPage = lazy(() => import("../pages/host/HostEventImportPage"));
const BulkFlyerImportPage = lazy(() => import("../features/flyer-import/BulkFlyerImportPage"));
const HostOrganizationPage = lazy(() => import("../pages/host/HostOrganizationPage"));
const UserEventEditPage = lazy(() => import("../pages/UserEventEditPage"));
const OnboardingPage = lazy(() => import("../pages/account/OnboardingPage"));
const AdminEntityClaimsPage = lazy(() => import("../features/admin/pages/AdminEntityClaimsPage"));
const AdminContentReportsPage = lazy(() => import("../features/admin/pages/AdminContentReportsPage"));
const AdminListingRequestsPage = lazy(() => import("../features/admin/pages/AdminListingRequestsPage"));
const RequestListingPage = lazy(() => import("../features/listingRequests/pages/RequestListingPage"));
const EntityWorkspaceOverviewPage = lazy(() => import("../features/workspaces/pages/EntityWorkspaceOverviewPage"));
const EntityWorkspaceProfilePage = lazy(() => import("../features/workspaces/pages/EntityWorkspaceProfilePage"));
const EntityWorkspaceTeamPage = lazy(() => import("../features/workspaces/pages/EntityWorkspaceTeamPage"));
const SeriesWorkspaceOverviewPage = lazy(() => import("../features/workspaces/pages/SeriesWorkspaceOverviewPage"));
const SeriesWorkspaceTeamPage = lazy(() => import("../features/workspaces/pages/SeriesWorkspaceTeamPage"));
const EntityWorkspaceRequestsPage = lazy(() => import("../features/workspaces/pages/EntityWorkspaceRequestsPage"));
const SchoolTimetablePage = lazy(() => import("../features/workspaces/pages/SchoolTimetablePage"));
const SchoolRosterPage = lazy(() => import("../features/workspaces/pages/SchoolRosterPage"));
const SchoolPrivatesPage = lazy(() => import("../features/workspaces/pages/SchoolPrivatesPage"));
const SchoolPricesPage = lazy(() => import("../features/workspaces/pages/SchoolPricesPage"));
const DjResidenciesPage = lazy(() => import("../features/workspaces/pages/DjResidenciesPage"));
const DjBookingsPage = lazy(() => import("../features/workspaces/pages/DjBookingsPage"));
const DjGuestbookPage = lazy(() => import("../features/workspaces/pages/DjGuestbookPage"));
const DjStatsPage = lazy(() => import("../features/workspaces/pages/DjStatsPage"));
const ArtistEventsPage = lazy(() => import("../features/artist-rsvp/pages/ArtistEventsPage"));
const ArtistEventEditorPage = lazy(() => import("../features/artist-rsvp/pages/ArtistEventEditorPage"));
const ArtistRsvpRosterPage = lazy(() => import("../features/artist-rsvp/pages/ArtistRsvpRosterPage"));
const PublicArtistRsvpPage = lazy(() => import("../features/artist-rsvp/pages/PublicArtistRsvpPage"));
const PublicRegistrationPage = lazy(() => import("../features/registration/pages/PublicRegistrationPage"));
const GuestInquiryAccessPage = lazy(
  () => import("../features/instructor-inquiries/pages/GuestInquiryAccessPage")
);
const GuestInquiryPage = lazy(() => import("../features/instructor-inquiries/pages/GuestInquiryPage"));
const MyInquiriesPage = lazy(() => import("../features/instructor-inquiries/pages/MyInquiriesPage"));
const MyInquiryPage = lazy(() => import("../features/instructor-inquiries/pages/MyInquiryPage"));
const AssignedInquiryPage = lazy(() => import("../features/instructor-inquiries/pages/AssignedInquiryPage"));
const InstructorInquiriesPage = lazy(() => import("../features/instructor-inquiries/pages/InstructorInquiriesPage"));
const InstructorInquiryPage = lazy(() => import("../features/instructor-inquiries/pages/InstructorInquiryPage"));
const InstructorProfessionalPage = lazy(() => import("../features/workspaces/pages/InstructorProfessionalPage"));
const InstructorStatsPage = lazy(() => import("../features/workspaces/pages/InstructorStatsPage"));
const SavedInstructorsPage = lazy(() => import("../features/instructor-saves/pages/SavedInstructorsPage"));
import RequireAuth from "../features/auth/components/RequireAuth";
import RequireAdmin from "../features/auth/components/RequireAdmin";
import { MANAGED_KINDS, WORKSPACE_SEGMENTS } from "../features/workspaces/model";
import RequireReviewer from "../features/auth/components/RequireReviewer";
import RequireOrganizer from "../features/auth/components/RequireOrganizer";
import RequireOnboarding from "../features/auth/components/RequireOnboarding";

function App() {
  return (
    <Router>
      <ScrollToTop />
      <AppErrorBoundary>
        <Suspense fallback={<div className="page-loading">Loading...</div>}>
          <Routes>
            <Route path="/signin" element={<SignInPage />} />
            <Route path="/access/:token" element={<AccessInvitePage />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/auth/confirm" element={<ConfirmSignupPage />} />
            <Route path="/auth/invite" element={<InviteActivationPage />} />
            <Route path="/founders" element={<FoundersPage />} />
            <Route path="/founders/accept" element={<FoundersAcceptPage />} />
            <Route path="/founders/welcome" element={<FoundersWelcomePage />} />
            <Route
              path="/admin"
              element={
                <RequireReviewer>
                  <AdminLayout />
                </RequireReviewer>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="events" element={<AdminEventsPage />} />
              <Route path="events/import" element={<AdminImportEventsPage />} />
              <Route
                path="events/import-flyers"
                element={
                  <RequireAdmin>
                    <BulkFlyerImportPage mode="admin" />
                  </RequireAdmin>
                }
              />
              <Route path="submissions" element={<AdminSubmissionsPage />} />
              <Route path="submissions/:id" element={<AdminSubmissionDetailPage />} />
              <Route path="itineraries" element={<AdminItinerariesPage />} />
              <Route path="itineraries/new" element={<AdminItineraryEditorPage />} />
              <Route path="itineraries/:id" element={<AdminItineraryEditorPage />} />
              <Route path="itineraries/:id/preview" element={<AdminItineraryPreviewPage />} />
              <Route path="tags" element={<AdminTagsPage />} />
              <Route path="tags/new" element={<AdminTaxonomyNewPage />} />
              <Route path="tags/:id" element={<AdminTaxonomyDetailPage />} />
              <Route
                path="users"
                element={
                  <RequireAdmin>
                    <AdminUsersPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="users/:id"
                element={
                  <RequireAdmin>
                    <AdminUserDetailPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="organizer-requests"
                element={
                  <RequireAdmin>
                    <AdminOrganizerRequestsPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="organizer-requests/:id"
                element={
                  <RequireAdmin>
                    <AdminOrganizerRequestDetailPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="founder-requests"
                element={
                  <RequireReviewer>
                    <AdminFounderRequestsPage />
                  </RequireReviewer>
                }
              />
              <Route
                path="founder-requests/:id"
                element={
                  <RequireReviewer>
                    <AdminFounderRequestDetailPage />
                  </RequireReviewer>
                }
              />
              <Route
                path="venues"
                element={
                  <RequireAdmin>
                    <AdminVenuesPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="venues/new"
                element={
                  <RequireAdmin>
                    <AdminVenueCreatePage />
                  </RequireAdmin>
                }
              />
              <Route
                path="venues/:id"
                element={
                  <RequireAdmin>
                    <AdminVenueDetailPage />
                  </RequireAdmin>
                }
              />
              {(["series", "organizer", "school", "instructor", "dj"] as const).map((kind) => {
                const path = kind === "series" ? "series" : `${kind}s`;
                return (
                  <Route key={kind}>
                    <Route path={path} element={<RequireAdmin><AdminEntityDirectoryPage kind={kind} /></RequireAdmin>} />
                    <Route path={`${path}/new`} element={<RequireAdmin><AdminEntityDetailPage kind={kind} mode="create" /></RequireAdmin>} />
                    <Route path={`${path}/:id`} element={<RequireAdmin><AdminEntityDetailPage kind={kind} /></RequireAdmin>} />
                  </Route>
                );
              })}
              <Route
                path="geography"
                element={
                  <RequireAdmin>
                    <AdminGeographyPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="settings"
                element={
                  <RequireAdmin>
                    <AdminSettingsPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="activity"
                element={
                  <RequireAdmin>
                    <AdminActivityPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="activity/:id"
                element={
                  <RequireAdmin>
                    <AdminActivityDetailPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="analytics"
                element={
                  <RequireAdmin>
                    <AdminAnalyticsPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="requests"
                element={
                  <RequireAdmin>
                    <AdminListingRequestsPage />
                  </RequireAdmin>
                }
              />
              <Route
                path="claims"
                element={
                  <RequireAdmin>
                    <AdminEntityClaimsPage />
                  </RequireAdmin>
                }
              />
              <Route path="reports" element={<RequireAdmin><AdminContentReportsPage /></RequireAdmin>} />
            </Route>
            <Route
              path="/host"
              element={
                <RequireOrganizer>
                  <AdminLayout />
                </RequireOrganizer>
              }
            >
              <Route index element={<HostDashboard />} />
              <Route path="events" element={<HostMyEventsPage />} />
              <Route path="events/import" element={<HostEventImportPage />} />
              <Route path="events/import-flyers" element={<BulkFlyerImportPage mode="host" />} />
              <Route path="events/new" element={<HostCreateEventPage />} />
              <Route path="organization" element={<HostOrganizationPage />} />
              <Route path="events/:eventId" element={<HostEventDetailPage />} />
              <Route path="events/:eventId/edit" element={<HostEditEventPage />} />
              <Route path="events/:eventId/attendees" element={<HostAttendeeListPage />} />
              <Route
                path="events/:eventId/attendees/:attendeeId/edit"
                element={<HostAttendeeEditPage />}
              />
              <Route path="events/:eventId/check-in" element={<HostCheckInPage />} />
              <Route path="events/:eventId/tickets" element={<HostTicketTypesPage />} />
              {MANAGED_KINDS.map((kind) => (
                <Route key={kind} path={`${WORKSPACE_SEGMENTS[kind]}/:id`}>
                  <Route index element={<EntityWorkspaceOverviewPage kind={kind} />} />
                  <Route path="profile" element={<EntityWorkspaceProfilePage kind={kind} />} />
                  <Route path="requests" element={<EntityWorkspaceRequestsPage kind={kind} />} />
                  <Route path="team" element={<EntityWorkspaceTeamPage kind={kind} />} />
                </Route>
              ))}
              <Route path="series/:id">
                <Route index element={<SeriesWorkspaceOverviewPage />} />
                <Route path="team" element={<SeriesWorkspaceTeamPage />} />
              </Route>
              <Route path="schools/:id/timetable" element={<SchoolTimetablePage />} />
              <Route path="schools/:id/privates" element={<SchoolPrivatesPage />} />
              <Route path="schools/:id/prices" element={<SchoolPricesPage />} />
              <Route path="schools/:id/roster" element={<SchoolRosterPage kind="school" />} />
              <Route path="instructors/:id/schools" element={<SchoolRosterPage kind="instructor" />} />
              <Route path="djs/:id/residencies" element={<DjResidenciesPage />} />
              <Route path="djs/:id/bookings" element={<DjBookingsPage />} />
              <Route path="djs/:id/guestbook" element={<DjGuestbookPage />} />
              <Route path="djs/:id/stats" element={<DjStatsPage />} />
              <Route path="instructors/:id/professional" element={<InstructorProfessionalPage />} />
              <Route path="instructors/:id/stats" element={<InstructorStatsPage />} />
              <Route path="instructors/:id/events" element={<ArtistEventsPage />} />
              <Route path="instructors/:id/events/new" element={<ArtistEventEditorPage />} />
              <Route path="instructors/:id/events/:eventId" element={<ArtistEventEditorPage />} />
              <Route path="instructors/:id/events/:eventId/rsvps" element={<ArtistRsvpRosterPage />} />
              <Route path="instructors/:id/inquiries" element={<InstructorInquiriesPage />} />
              <Route path="instructors/:id/inquiries/:inquiryId" element={<InstructorInquiryPage />} />
            </Route>
            <Route
              path="/onboarding"
              element={
                <RequireAuth>
                  <OnboardingPage />
                </RequireAuth>
              }
            />
            <Route path="/" element={<MainLayout />}>
              <Route index element={<HomePage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="dance-professionals" element={<DanceProfessionalsPage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="privacy" element={<PrivacyPage />} />
              <Route path="data-deletion" element={<DataDeletionPage />} />
              <Route path="community-voice" element={<CommunityVoicePage />} />
              <Route path="community-language" element={<CommunityLanguagePage />} />
              <Route path="practice-tracker" element={<PracticeTrackerPage />} />
              <Route path="press" element={<PressPage />} />
              <Route path="help" element={<HelpIndexPage />} />
              <Route path="help/:slug" element={<HelpGuidePage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="submit" element={<SubmitEventPage />} />
              <Route
                path="request-listing"
                element={
                  <RequireAuth>
                    <RequestListingPage />
                  </RequireAuth>
                }
              />
              <Route path="shop" element={<ShopPage />} />
              <Route path="shop/products/:handle" element={<ProductPage />} />
              <Route path="shop/:collection" element={<CollectionPage />} />
              <Route path="events/:id" element={<EventsParamRoute />} />
              <Route path="events/:id/rsvp" element={<PublicArtistRsvpPage />} />
              <Route path="events/:id/register" element={<PublicRegistrationPage />} />
              <Route path="events/:id/classes" element={<ClassesNearMePage />} />
              <Route path="e/:code" element={<ShortEventLinkPage />} />
              <Route path="itineraries/:city/:weekStart" element={<ItineraryPage />} />
              <Route path="v/:slug" element={<PublicEntityPage kind="venue" />} />
              <Route path="o/:slug" element={<PublicEntityPage kind="organizer" />} />
              <Route path="i/:slug" element={<PublicEntityPage kind="instructor" />} />
              <Route path="a/:slug" element={<PublicEntityPage kind="artist" />} />
              <Route path="dj/:slug" element={<PublicEntityPage kind="dj" />} />
              <Route path="s/:slug" element={<PublicEntityPage kind="school" />} />
              <Route path="u/:username" element={<PublicMemberProfilePage />} />
              <Route path="discover" element={<EntityDirectoryPage />} />
              <Route path="series" element={<EntityDirectoryPage kind="series" />} />
              <Route path="organizers" element={<EntityDirectoryPage kind="organizer" />} />
              <Route path="artists" element={<EntityDirectoryPage kind="artist" />} />
              <Route path="venues" element={<EntityDirectoryPage kind="venue" />} />
              <Route path="cities" element={<EntityDirectoryPage kind="city" />} />
              <Route path="styles" element={<EntityDirectoryPage kind="style" />} />
              <Route path="series/:slug" element={<PublicEntityPage kind="series" />} />
              <Route path="cities/:slug" element={<PublicEntityPage kind="city" />} />
              <Route path="styles/:slug" element={<PublicEntityPage kind="style" />} />
              <Route
                path="profile"
                element={
                  <RequireAuth>
                    <RequireOnboarding>
                      <ProfilePage />
                    </RequireOnboarding>
                  </RequireAuth>
                }
              />
              <Route
                path="profile/edit"
                element={
                  <RequireAuth>
                    <RequireOnboarding>
                      <ProfileEditPage />
                    </RequireOnboarding>
                  </RequireAuth>
                }
              />
              <Route
                path="account"
                element={
                  <RequireAuth>
                    <RequireOnboarding>
                      <AccountPage />
                    </RequireOnboarding>
                  </RequireAuth>
                }
              />
              <Route path="account/claims" element={<RequireAuth><RequireOnboarding><MyClaimsPage /></RequireOnboarding></RequireAuth>} />
              <Route path="account/inquiries" element={<RequireAuth><RequireOnboarding><MyInquiriesPage /></RequireOnboarding></RequireAuth>} />
              <Route path="account/inquiries/:inquiryId" element={<RequireAuth><RequireOnboarding><MyInquiryPage /></RequireOnboarding></RequireAuth>} />
              <Route path="account/assigned-inquiries/:inquiryId" element={<RequireAuth><RequireOnboarding><AssignedInquiryPage /></RequireOnboarding></RequireAuth>} />
              <Route path="account/saved" element={<RequireAuth><RequireOnboarding><SavedInstructorsPage /></RequireOnboarding></RequireAuth>} />
              <Route path="inquiries/open" element={<GuestInquiryAccessPage />} />
              <Route path="inquiries/:inquiryId" element={<GuestInquiryPage />} />
              <Route
                path="profile/edit/:eventId"
                element={
                  <RequireAuth>
                    <RequireOnboarding>
                      <UserEventEditPage />
                    </RequireOnboarding>
                  </RequireAuth>
                }
              />
              <Route path="lessons" element={<Lessons />} />
              <Route path="instructors" element={<Instructors />} />
              <Route path="djs" element={<Djs />} />
              <Route path="schools" element={<Schools />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </AppErrorBoundary>
    </Router>
  );
}

export default App;
