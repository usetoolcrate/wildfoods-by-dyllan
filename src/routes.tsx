import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router";
import { PublicLandingPage } from "@/pages/PublicLandingPage";
import { StoryPage } from "@/pages/site/StoryPage";
import { FarmToTablePage } from "@/pages/site/FarmToTablePage";
import { PrivateChefPage } from "@/pages/site/PrivateChefPage";
import { LearnPage } from "@/pages/site/LearnPage";
import { RecipesPage } from "@/pages/site/RecipesPage";
import { ShopPage } from "@/pages/site/ShopPage";
import { ContactPage } from "@/pages/site/ContactPage";
import { AdminRecipesPage } from "@/pages/site/AdminRecipesPage";
import { QuestionsPage } from "@/pages/site/QuestionsPage";
import { AdminQuestionsPage } from "@/pages/site/AdminQuestionsPage";
import { AdminTicketsPage } from "@/pages/site/AdminTicketsPage";
import { AdminReportsPage } from "@/pages/site/AdminReportsPage";
import { AdminHomePage, AdminInquiriesPage, AdminPlatesPage, AdminReviewsPage } from "@/pages/site/AdminContentPages";
import { TicketPage, TicketThanksPage } from "@/pages/site/TicketPages";
import { GiftPage, GiftThanksPage } from "@/pages/site/GiftPages";
import { WishListPage } from "@/pages/site/WishListPage";

// The walkthroughs are the only page that needs the demo player, so they load on their own.
const AdminHowPage = lazy(() => import("@/pages/site/AdminHowPage").then((m) => ({ default: m.AdminHowPage })));

function PublicShell() {
  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}

export function PublicAppRoutes() {
  return (
    <Routes>
      <Route element={<PublicShell />}>
        <Route path="/" element={<PublicLandingPage />} />
        <Route path="/story" element={<StoryPage />} />
        <Route path="/farm-to-table" element={<FarmToTablePage />} />
        <Route path="/dine-with-us" element={<Navigate to="/farm-to-table" replace />} />
        <Route path="/private-chef" element={<PrivateChefPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/recipes" element={<RecipesPage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/admin/recipes" element={<AdminRecipesPage />} />
        <Route path="/questions" element={<QuestionsPage />} />
        <Route path="/preview" element={<Navigate to="/" replace />} />
        <Route path="/admin/questions" element={<AdminQuestionsPage />} />
        <Route path="/admin" element={<AdminHomePage />} />
        <Route path="/admin/inquiries" element={<AdminInquiriesPage />} />
        <Route path="/admin/plates" element={<AdminPlatesPage />} />
        <Route path="/admin/reviews" element={<AdminReviewsPage />} />
        <Route path="/admin/tickets" element={<AdminTicketsPage />} />
        <Route path="/admin/reports" element={<AdminReportsPage />} />
        <Route
          path="/admin/how"
          element={
            <Suspense fallback={null}>
              <AdminHowPage />
            </Suspense>
          }
        />
        <Route path="/tickets/thanks" element={<TicketThanksPage />} />
        <Route path="/tickets/:slug" element={<TicketPage />} />
        <Route path="/gift-certificates" element={<GiftPage />} />
        <Route path="/gift-certificates/thanks" element={<GiftThanksPage />} />
        <Route path="/wish-list" element={<WishListPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
