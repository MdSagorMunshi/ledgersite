# LEDGER Site

Static website for the LEDGER Android app.

## Structure

- `index.html`: homepage and latest release callout
- `about.html`: product overview and philosophy
- `usage.html`: workflow and screenshots
- `versions.html`: latest release plus archive
- `version.html`: single release page driven by `?tag=...`
- `js/config.js`: repository and site configuration
- `js/releases.js`: GitHub Releases loader and renderer
- `RELEASE_CHECKLIST.md`: admin checklist for future app releases

## How version updates work

The website fetches version data from GitHub Releases for:

- owner: `MdSagorMunshi`
- repo: `Ledger`

That means:

1. Publish a new GitHub Release in the app repository.
2. Upload the APK assets.
3. Write the release notes there.
4. The site will surface the latest version and archive automatically.

No hardcoded version list is required in the site code.

## GitHub Control

The site is controlled through GitHub in two ways:

1. App versions come from GitHub Releases in the main `Ledger` repository.
2. Site layout and content live in this separate site repository.

That means you usually only need to publish a new app release on GitHub for the versions
section to update automatically.

## Optional best practice

For future releases, keep publishing professional release notes with:

- version summary
- APK asset list
- SHA-256 checksums
- install guidance

The version page renders release notes from GitHub, so anything you include there will
be visible on the website automatically.

## Local preview

From this folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
