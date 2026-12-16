# Shikha Das Shankar

The portfolio website of Shikha Das Shankar, writer, journalist and podcast host. A static site built with Astro, published on GitHub Pages, and edited through Pages CMS so that Shikha can add writing without touching code.

- Website: https://shikhadasshankar.com/
- Editing: https://app.pagescms.org (after the one-time setup below)
- For Shikha: [docs/author-guide.md](docs/author-guide.md)
- Open questions for her: [docs/for-shikha-to-review.md](docs/for-shikha-to-review.md)

## Running it

Needs Node 22.23 or newer.

```sh
npm install
npm run dev        # local site, drafts visible, at http://localhost:4321/
npm run verify     # content check, tests, build, then a check of the built files
```

## How the content is organised

Everything Shikha can edit is a Markdown file under `src/content/`. Photographs go in `public/uploads/`.

| Folder | What it holds | How it appears |
| --- | --- | --- |
| `journal/` | Essays that live on this site | Full text, read here |
| `published/` | Articles on other websites | Headline, summary and a link out |
| `archive/` | Newspaper and magazine clippings | The clipping and a restored page at `/writing/<name>/`, all together as a newspaper front page at `/archive/` |
| `podcasts/` | Podcast episodes | Episode card, YouTube plays on click |
| `pages/` | Copy for each page, name, email, subjects | The words on the pages themselves |

All three kinds of writing share one index at `/writing/` and one address pattern, `/writing/<file-name>/`. Medium (journal, online, newspaper, magazine), form (feature, profile, essay and so on) and subject are separate fields, so a magazine profile about technology is filed as exactly that. The allowed values live in `src/lib/taxonomy.ts` and are mirrored in `.pages.yml`. A test fails if the two drift apart.

## Publishing rules

The rules are in one small module, `src/lib/policy.ts`, and are covered by `tests/policy.test.ts`.

- A piece is public only when `published: true`. Anything else is a draft and is left out of every page, list, feed, sitemap and search index. New journal pieces start as drafts.
- Journal text is always shown. Text from anywhere else is shown only when `fullTextCleared: true`.
- A clipping's scan needs `scanCleared: true`, and its photograph needs `photosCleared: true`. Each right is separate: clearing the text does not release the scan.
- The newspaper and magazine pieces are switched on for full text and for the image of the clipping or page, at the owner's request. Rights in those pages sit with the publications and photographers, so each switch can be turned off again per piece.
- Missing flags count as "no".
- Unknown dates stay unknown. Nothing fills them in.

After each build, `scripts/check-dist.mjs` reads the generated files and fails if a draft, uncleared text, an uncleared image, a private link or a broken internal link is found.

Photographs follow the same rule. After a public build, any file in `uploads/` that no published page uses is left out of the site, so a draft's photograph or an uncleared scan cannot be fetched by guessing its address.

## Draft, edit, review, publish

1. **Draft.** Shikha saves a piece in Pages CMS with "Published on the website" off. The file is committed, and the public site does not change.
2. **Edit.** Each save is a commit. Nothing is public.
3. **Review.** Every build also produces a review copy of the site with drafts included, at `/review/<key>/` below the site address. Drafts are listed first on its Writing page and render exactly as they will when published. The key is the repository secret `REVIEW_KEY`. Without the secret, no review copy is built.
4. **Publish.** She switches the flag on and saves. The next build puts the piece on the public site.

Edits to an already published piece go live on save. To rework one privately, unpublish it, review, and publish again.

### What is protected, and what is not

- **Who can publish.** Only email addresses invited in Pages CMS can sign in, by a one-time link sent to that inbox. Collaborators see the forms in `.pages.yml` and the uploads folder. They cannot edit templates, workflows or the configuration, and cannot rename or delete writing.
- **What she writes cannot run code.** Raw HTML, scripts and unsafe links in article text are stripped at build time. Uploads are limited to JPG, PNG and WebP.
- **Drafts on the public site.** None. No page, list entry, feed item, sitemap line or photograph. The build is checked for this every time and fails if anything leaks.
- **The review copy.** Unlisted, not locked. It is not linked from anywhere, is marked noindex, sends no referrer when a link is followed, and sits behind a random key of 32 characters. Anyone given the address can read it. To cut off access, change the `REVIEW_KEY` secret and re-run the workflow.
- **The repository.** This is the limit. The repository is public, because GitHub's free plan only serves Pages from public repositories. A saved draft, its photographs, every old version, and the downloadable build that contains the review copy can all be read on GitHub by someone who goes looking. To close that gap, upgrade the account to GitHub Pro and make the repository private. Nothing in the code needs to change. Until then, anything confidential should stay out of the CMS.

## Adding a clipping

Put the cropped image in `public/uploads/clippings/`, name it in the entry's `scan` field and switch `scanCleared` on. Type the article as the entry's body and switch `fullTextCleared` on. A boxed summary that ran beside the story goes in `sidebarTitle` and `sidebarPoints`. Lists and cards use a small copy of each image, made automatically at build time. Boxes that ran beside a longer story go at the end of the body, below a horizontal rule, each under a third-level heading. A piece of more than about 800 words is set in one reading column. Web addresses in a print piece are never turned into links. All of this can also be done from the Print archive form in Pages CMS.

## Private preview of print pieces

A transcription that should not be public yet belongs in `private/archive/`, which Git ignores. To see such pieces laid out as restored pages on your own machine:

```sh
npm run dev:private
```

When Shikha confirms she may republish one, move its file to `src/content/archive/` and commit it.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main`, which includes each save made in Pages CMS. It checks the content, runs the tests, builds, checks the built files, and publishes with GitHub's official Pages actions. A run can be repeated by hand from the Actions tab.

If a save breaks the build, the live site stays as it was and the failed run is visible under Actions with the reason. To undo a bad change, revert the commit on `main` (`git revert <commit>` and push, or the Revert button on GitHub) and the site rebuilds.

The site address and base path come from GitHub Pages itself, so a custom domain needs no code change.

## One-time setup for Pages CMS (Amar)

These need your own sign-in, so they have not been done.

1. Go to https://app.pagescms.org and sign in with GitHub as `amarshat`.
2. Install the Pages CMS GitHub App. Choose **Only select repositories** and pick `shikha-das-shankar` only.
3. Open the project and choose the `main` branch. You should see **Writing**, **Pages** and **Photographs** in the sidebar. If the configuration is reported as invalid, the message will point at `.pages.yml`.
4. Set the review key, if it is not set already: `gh secret set REVIEW_KEY --repo amarshat/shikha-das-shankar --body "$(openssl rand -hex 16)"`. Keep a note of the value. The review address is the site address followed by `review/<key>/`.
5. Under **Collaborators**, invite an email address of your own first and try the editor as Shikha would: save a draft journal piece, upload a photograph, read it on the review copy, publish, edit, unpublish. Check each save produces a commit and a green run under Actions, and that the draft never appears on the site. Remove the test piece afterwards (delete its file in Git).
6. Invite Shikha's email address and send her `docs/author-guide.md` and her review address.

## The contact form

Out of the box the form on the Contact page sends nothing. It opens the visitor's own email app with their note ready.

To have notes delivered to Shikha's inbox instead, she creates a form at formspree.io and sends its address, which looks like `https://formspree.io/f/abcdwxyz`. Add it to `src/content/pages/contact.md` as `formEndpoint:` and push. The form then gains an email field, posts to that address and says thank you on the page. The address is not a secret (it is in the page for anyone to see), and the build refuses anything that is not a Formspree form address. To change the line under the form, set `formNoteSend:` in the same file.

## Launch checklist

- [ ] Shikha has approved the copy listed in `docs/for-shikha-to-review.md`.
- [ ] Pages CMS has been tested end to end with a real collaborator sign-in.
- [x] Decide the web address. It is shikhadasshankar.com, set under Settings, Pages, with HTTPS enforced.
- [x] Repository variable `ALLOW_INDEXING` is `1` (Settings, Secrets and variables, Actions, Variables), so search engines may list the site and `robots.txt` points them to the sitemap. To hide the site again, delete the variable and re-run the workflow. The review copy is never listed, whatever this is set to.

## What has and has not been tested

| Check | Result |
| --- | --- |
| Site builds, 54 pages | Passed locally and in GitHub Actions |
| Content rules, Markdown safety, review address, CMS choices match the site (57 tests) | Passed locally |
| A draft with a photograph: absent from the public build, present in the review copy | Passed locally with a temporary fixture |
| Drafts, uncleared text and private links absent from the built files | Passed locally |
| Internal links and images resolve under the project base path | Passed locally |
| Layout at 1440, 390 and 320 pixels wide, no sideways scrolling | Checked by screenshot |
| `.pages.yml` against the Pages CMS documentation | Read against the docs, not loaded in the app |
| Signing in as a collaborator, saving, uploading, publishing from the CMS | Not tested, needs the app installed |
| Two entries given the same title in the CMS | Not tested. The build refuses two pieces with the same address, so nothing is silently replaced on the site |
