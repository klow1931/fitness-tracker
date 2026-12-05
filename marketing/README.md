# Loadnote marketing homepage

This is a standalone static build for the marketing domain. Deploy the contents of this directory, not the repository root, to the existing Loadnote Cloudflare Pages marketing project after review. Keep the workout app on its existing GitHub Pages origin. The example does not use accounts, cookies, storage, analytics, external script/font dependencies, or writes to any network endpoint. It illustrates evidence and conservative decision-making with one fictional bench set; it does not execute the workout app's decision engine or transfer example data to the real app.

Preview locally from this directory with a loopback static server, e.g. `python3 -m http.server --bind 127.0.0.1 8080`. Product links use the approved workout app, privacy, and support URLs. Browser regression: `npm run test:browser -- tests/browser/marketing-demo.spec.js` from the repository root.
