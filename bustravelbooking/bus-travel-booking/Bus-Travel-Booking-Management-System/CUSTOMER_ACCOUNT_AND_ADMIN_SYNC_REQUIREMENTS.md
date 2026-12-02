# Customer Accounts, My Bookings and Admin Synchronization

This document records the requested next-stage changes for this project. The existing Admin Dashboard is to be RETAINED.

## Required customer workflow
1. Customer registration (name, email, mobile, password) and customer login/logout.
2. Persist customer accounts in MySQL with unique email and securely hashed passwords.
3. Associate every new `ticket_bookings` record with the authenticated customer account. Existing records must remain intact and may be backfilled by matching their email to a registered customer only when the match is unambiguous.
4. My Bookings must query only the authenticated customer's bookings. Do not use PNR/mobile/email verification as an ownership mechanism.
5. Edit, cancel and delete actions must derive the customer identity from the server-side session and enforce ownership in backend service methods.
6. After a successful edit, return the updated booking and refresh the My Bookings list immediately.

## Admin workflow (retain existing admin portal)
1. Keep the existing Admin Login, Dashboard, Bus Management, Booking Records and Reports pages.
2. Admin Reports must query the same `ticket_bookings` records used by My Bookings; do not create a duplicate booking table.
3. Customer edits/cancellations/deletions must therefore appear in Admin Reports on the next refresh. Prefer soft cancellation/history preservation over physical deletion where the existing cancellation/refund workflow requires it.
4. Admin-only APIs must remain protected by the existing admin authentication interceptor. Customer APIs must require customer authentication and must not expose all-bookings data.

## Data consistency
- Use transactions for booking edits and cancellations.
- Lock the relevant bus/seat records while changing reservations.
- Validate seat availability before committing an edit.
- Release only seats belonging to the affected booking; avoid decrementing aggregate seat counts blindly.
- Keep booking status, passenger records, seat records and total amount consistent.

## Acceptance tests
- Register and log in as two different customers.
- Book tickets for both customers.
- Verify each customer sees only their own bookings.
- Edit/cancel a booking as one customer and verify the other customer cannot access it by changing the URL or PNR.
- Verify the admin Reports page shows the same updated booking data.
- Verify admin-only endpoints reject customer sessions.
- Verify seat availability after edit/cancel and preserve existing records.

**Implementation status:** This file is a requirements record only. It does not claim that customer account authentication or customer-to-booking ownership has already been implemented.
