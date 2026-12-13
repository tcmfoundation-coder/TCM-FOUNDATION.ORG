import { ProfilePage } from "@/components/admin/profile-page";

// No page-level width here: ProfilePage already sets its own reading measure, and
// a second wrapper only re-centres a column that was meant to sit in the
// workspace.
export default function AdminProfilePage() {
  return <ProfilePage />;
}
