# CONTRIBUTING

* Open an issue before larger work, so we can agree on it first
* Branch from `develop` (e.g. `feature/...` or `fix/...`) and open the pull request against `develop`. `develop` is protected: changes reach it only through pull requests whose CI checks pass
* Follow [CODE_STYLE.md](CODE_STYLE.md) (formatting and naming) and run `npm run check` and the tests ([test/README.md](test/README.md)) before you open the pull request (`npm run test:changed` runs the ones your change needs)
* Every pull request (and every push to `develop`) is checked by [CI](.github/workflows/ci.yml) (lint and types, unit and integration tests, an unsigned package, release notes), as far as the change needs them ([test/affected.js](test/affected.js)); the jobs run the same commands, so a failure can be reproduced locally
* A version bump in `src/manifest.json` needs its release notes in [release/amo-listing.md](release/amo-listing.md) (`### <version>` under "Release notes"); `node release/notes.js --check` checks it
