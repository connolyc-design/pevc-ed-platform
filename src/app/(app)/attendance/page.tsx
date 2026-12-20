import { requireProfile } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

// Placeholder until QR check-in is built (Phase 1, step 3).
export default async function AttendancePage() {
  const profile = await requireProfile();
  return (
    <>
      <PageTitle eyebrow="Attendance" title="Attendance" />
      <Card className="max-w-xl p-6 text-sm">
        {profile.role === "member" ? (
          <p>
            At each session you’ll check in here by scanning the QR code on the projector or typing
            its code. Your attendance record will show on this page.
          </p>
        ) : (
          <p>
            Session check-in with a rotating QR code, excused absences and manual fixes come next.
            Admins will see every member’s attendance here.
          </p>
        )}
      </Card>
    </>
  );
}
