import { Link } from "react-router-dom";
import { Plus, Upload } from "lucide-react";
import AdminPageHeader from "../shell/AdminPageHeader";

/** The page band for the admin events list: title, description and the three entry points. */
export default function AdminEventsHeader({ onCreate }: { onCreate: () => void }) {
  return (
    <AdminPageHeader
      title="Events"
      description="Manage events appearing on the SalsaSegura calendar."
      actions={
        <>
          <Link to="/admin/events/import" className="admin-btn admin-btn--secondary">
            <Upload size={16} />
            Import Events
          </Link>
          <Link to="/admin/events/import-flyers" className="admin-btn admin-btn--secondary">
            <Upload size={16} />
            Import Flyers
          </Link>
          <button type="button" className="admin-btn admin-btn--primary" onClick={onCreate}>
            <Plus size={16} />
            Create Event
          </button>
        </>
      }
    />
  );
}
