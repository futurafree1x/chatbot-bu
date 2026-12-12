# Lighthouse (NFR-8)

**Measured:** 12 December 2026, on a local production build, as the app is not deployed:
- `npm run build -w client`, then `vite preview`, with the real server running for the greeting;
- Lighthouse 13.8.0 on its default **mobile** profile: an emulated mid-range phone, a simulated slow 4G connection and a slowed-down processor;
- Microsoft Edge 159 (Chromium) in headless mode;
- three runs.

The full report of the median run is `lighthouse-mobile.html`.

| Run | Performance | Accessibility | Best Practices | SEO | LCP | FCP | Total Blocking Time | CLS |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | 99 | 100 | 100 | 83 | 2.1 s | 0.8 s | 60 ms | 0 |
| 2 (median, report kept) | 99 | 100 | 100 | 83 | 2.1 s | 0.8 s | 30 ms | 0 |
| 3 | 99 | 100 | 100 | 83 | 2.1 s | 1.5 s | 50 ms | 0 |

**NFR-8:** met. The target is a Performance score of at least 90 and LCP of at most 2.5 s; every run scored 99, with LCP at 2.1 s.

**Not counted:** SEO lost points for two things that don't apply to an app that isn't deployed:
- **No meta description:** the page has no one-line description for search engines.
- **No valid robots.txt:** the preview server answers every unknown path with the app itself, `robots.txt` included.

Lighthouse's experimental "agentic browsing" category is not part of any requirement.
