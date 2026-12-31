# Naoise Irwin

Personal site for [naoiseirwin.com](https://naoiseirwin.com), built with Jekyll for GitHub Pages.

Writings lives at `/writing/`. The nav label is Writings. Blog posts are Markdown files in `posts/` and are listed newest first on the home page and at the top of Writings. Older pieces stay in `_posts/` under Past posts. Projects are listed at `/projects/`. The two articles from the previous WordPress site keep their permalinks (`/2021/04/19/the-promise-of-parabolic-dish-csp-technology/` and `/2022/09/06/peace-through-solar-power/`). Posts from the Proto blog use the same dated URL shape and are labeled Proto on that index.

## Blog posts

Add a Markdown file in `posts/`. The file name becomes the URL (`posts/my-note.md` is published at `/posts/my-note/`).

```yaml
---
title: "Post title"
date: 2026-12-31 09:00:00 +0000
summary: "One sentence shown under the title in the list."
---

The post body is Markdown.
```

Optional chart images are PNG files in the same `posts/` folder:

```markdown
![What the chart shows](/posts/my-chart.png)
```

`title`, `date`, and `summary` are the fields the list uses. `posts/sample-post.md` is a labelled placeholder so the section is not empty. Delete it when a real post is added. If `posts/` has no posts, the home page and Writings say "No posts yet."

## Local preview

Uses the `github-pages` gem so the build matches GitHub Pages.

```bash
bundle install
bundle exec jekyll serve
```

Open [http://127.0.0.1:4000/](http://127.0.0.1:4000/) and [http://127.0.0.1:4000/writing/](http://127.0.0.1:4000/writing/). `bundle exec jekyll build` writes the static site to `_site/` without starting a server.

GitHub Pages publishes the default branch only. A pull request does not change the live site. Previewing the pull request on its own URL would need a new workflow or another host.

## Tesla Fleet API key

This repository still hosts the public key for [Tesla-GrokBot-Connector](https://github.com/naoiseirwin/Tesla-Grokbot-Connector). No private key is stored here.

- Public key: `/.well-known/appspecific/com.tesla.3p.public-key.pem`
- OAuth callback fallback: `/tesla/callback.html`

`.well-known/` is listed under `include` in `_config.yml` because Jekyll skips dot-directories otherwise. Do not add a `.nojekyll` file; GitHub Pages would then publish the source files without building the site.
