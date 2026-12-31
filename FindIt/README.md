# FindIt - Lost & Found Management System
HTML, CSS and vanilla JavaScript. Data is saved in the browser's LocalStorage.

## How to run
1. Unzip the folder.
2. Open `index.html` in Chrome or Edge (or use VS Code "Live Server", recommended).
It works offline: Font Awesome icons and the Poppins font (from Google Fonts) are included in `assets/vendor`.

## Demo accounts
| Role  | Email             | Password |
|-------|-------------------|----------|
| Admin | admin@findit.com  | admin123 |
| User  | amina@findit.com  | user123  |
| User  | hassan@findit.com | user123  |

## Suggested demo
1. Log in as Amina and report an item (status: Pending).
2. Log in as Admin and approve it.
3. Log in as Hassan, open a found item and submit a claim.
4. Admin approves the claim (status: Claimed).
5. The reporter or admin marks it as Returned.

## Reset the sample data
In the browser console: `localStorage.clear(); location.reload();`

## Limitations (say this if asked)
- There is no server: data stays in one browser and is not shared between devices.
- Login, admin access control and password hashing run in the browser, so they are for demonstration only.
- Contacting a finder creates an in-app notification; no real email is sent.
- Item pictures in the sample data are illustrations, not photos.

`my-reports.html` and `notifications.html` were added to the folder structure because the page list requires them.
