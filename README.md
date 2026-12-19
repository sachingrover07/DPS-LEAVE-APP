# DPS LEAVE

Phone-friendly installable PWA starter for school staff leave requests.

## Included

- Mobile-first leave form with the seven school blocks
- Name, Gmail address, leave dates, and reason fields
- Date-range validation and basic offline app shell
- Installable PWA manifest and service worker
- No PAN field

## Important: preview only

The form currently does not submit or store staff information. Before real use, connect Google sign-in and a secure backend. The backend should validate the signed-in employee, save requests with access controls, and email the school inbox. Never put Gmail passwords, API keys, or service credentials in browser JavaScript or this repository.

## Recommended setup before launch

1. Create a Google Firebase project and enable Google Authentication.
2. Restrict sign-in to the school's approved employee accounts or domain, if available.
3. Add a database with rules that allow staff to create and view only their own requests, and allow authorized school admins to review them.
4. Add a server-side email function to send request notifications to `dasmeshteachers@gmail.com`; store mail credentials in the hosting provider's secret manager.
5. Publish over HTTPS, add real app icons, and test sign-in, request delivery, and phone installation before sharing with staff.

## Run locally

Serve this folder through a local web server (service workers require localhost or HTTPS). For example, from this directory run `python -m http.server 8000`, then open `http://localhost:8000`.
