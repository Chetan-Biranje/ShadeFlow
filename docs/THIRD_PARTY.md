# Dependency review

This preview ships source and a dependency lockfile. It contains no bundled third-party packages, browser binaries, or container images.

Reviewed the license expressions of all resolved entries in the lockfile, including optional platform packages. The manifest declares MIT, Apache-2.0, ISC, BSD-3-Clause, 0BSD, BlueOak-1.0.0, CC-BY-4.0, MPL-2.0, and LGPL-3.0-or-later, including combined expressions. Notable entries include caniuse-lite (CC-BY-4.0), Lightning CSS (MPL-2.0), and optional sharp/libvips variants (including LGPL-3.0-or-later). Apache 2.0 applies to ShadeFlow's own source.

Before publishing a binary, container or browser bundle, inventory the exact files shipped, verify upstream license texts and notices, and satisfy component-specific obligations. The lockfile review does not establish binary redistribution compliance.
