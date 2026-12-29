---
name: asari-website
description: Find public information about asari’s projects, articles, and talks with the site and its publications API.
---

# asari website

Use this skill to find public information about asari's profile, work, or publications.

1. Search the published site by sending a URL-encoded query to
   `https://asari194617.com/.well-known/search?q={query}`.
2. Open the relevant source URL with `Accept: text/markdown` to read the
   complete page. The [site index](https://asari194617.com/llms.txt) lists
   the main sections.
3. For a complete list of articles and talks, read
   `https://api.asari194617.com/v1/publications`. Use each item's `title`,
   `date`, and `url`, and cite the original Qiita or Speaker Deck page.
   The response's `updatedAt` records when the archive last refreshed.
