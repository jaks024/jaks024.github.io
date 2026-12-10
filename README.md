# jacksony.me

Personal site of Jackson Ye, built with Next.js as a static export.

- Edit content in `src/content.ts`.
- Run locally: `npm install`, then `npm run dev`.
- Deploy: push to `master`. The GitHub Actions workflow in `.github/workflows/deploy.yml` builds the site into `out/` and publishes it to GitHub Pages.
- The custom domain is set by `public/CNAME`.
