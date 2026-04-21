# LEDGER Site Release Checklist

Use this checklist whenever you publish a new LEDGER Android release and want the website to reflect it cleanly.

## GitHub App Release

1. Create a new GitHub Release in `MdSagorMunshi/Ledger`.
2. Use a consistent tag such as `v2.0.1`.
3. Set a professional release title.
4. Upload all APK assets:
   - universal
   - arm64-v8a
   - armeabi-v7a
   - x86
   - x86_64
5. Add release notes that include:
   - release summary
   - APK asset descriptions
   - SHA-256 hashes
   - install guidance
   - a warning to verify hashes before installing from unknown sources

## Website Update Logic

No manual version list edit is required for:

- homepage latest release section
- versions archive page
- per-version page

The website reads GitHub Releases directly from:

- owner: `MdSagorMunshi`
- repo: `Ledger`

## When Site Code Must Change

Only edit the site repo if you want to change:

- layout
- branding
- copywriting
- screenshots
- repository owner/name in `js/config.js`

## Before Publishing Site Changes

1. Preview locally:

```bash
python3 -m http.server 8080
```

2. Confirm:
   - latest release loads
   - versions archive loads
   - version detail page opens
   - download buttons point to GitHub release assets
   - screenshots render on mobile and desktop

## GitHub Pages Recommendation

If hosting with GitHub Pages:

1. Push this repo.
2. Enable Pages in repository settings.
3. Use the branch root as the publishing source.
4. If you later use a custom domain, add the domain config only after the first Pages deploy is healthy.
