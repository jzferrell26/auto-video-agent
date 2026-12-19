# Licensing and media rights

## Reusing this project

The [MIT License](LICENSE) applies to the original code, documentation and synthetic example files in this repository. The package metadata uses the same [MIT identifier](https://opensource.org/license/mit).

- **When sharing source code**, keep the copyright and permission notice with copies or substantial portions of the software. The simplest way is to keep the full `LICENSE` file.
- **When distributing an installed application**, check the licenses and required notices for the dependencies, fonts, models and binaries you include. The lockfile identifies the npm packages downloaded during installation.
- **When delivering a finished video**, check the rendering tool's terms and the rights to the footage, music, logos, voices and likenesses used in the edit. This repository supplies no permissions for those materials.

## Remotion

The lockfile pins `remotion` and `@remotion/cli` to 4.0.550. Both packages ship the Remotion License. After `npm ci`, read `node_modules/remotion/LICENSE.md` and `node_modules/@remotion/cli/LICENSE.md`.

For this version, the Free License eligibility section covers individuals, for-profit organizations with up to three employees, nonprofit organizations and noncommercial evaluation. Other users need a Company License. The terms also restrict distributing a derivative of Remotion for sale or licensing. Review the installed text for the exact conditions.

The `@remotion/google-fonts` **loader** at 4.0.550 ships under MIT. See `node_modules/@remotion/google-fonts/LICENSE.md`. Each downloaded font has its own terms.

Check the [Remotion licensing guide](https://www.remotion.dev/docs/license) and the package license again when upgrading. If your use is unclear, ask Remotion or your counsel.

## Other dependencies and assets

| Component | Where to check |
| --- | --- |
| React, React DOM and Zod | MIT notices in the installed packages |
| TypeScript | Apache-2.0 and the notices in the installed compiler and platform packages |
| Vitest, its V8 coverage provider and React type definitions | MIT notices in the installed packages |
| FFmpeg and ffprobe | [FFmpeg licensing guide](https://ffmpeg.org/legal.html) and the terms of each build. Check both tools you install separately and binaries supplied by dependencies. Build options can change which terms apply. |
| Cormorant Garamond, DM Sans, Barlow and Barlow Condensed | SIL Open Font License files in the upstream font distributions |
| Optional faster-whisper | MIT for the project code. Check the terms of each model you download. |
| Node.js, Python and transitive dependencies | Installed license files and bundled third-party notices |

This overview covers the main components. Check the exact contents of any bundle you distribute.

## Optional services

- [HeyGen](https://www.heygen.com/terms) uses your account, voice and avatar. Follow the [consent and setup guide](docs/clone-video.md) before uploading audio or requesting a render. The configuration examples contain placeholder IDs.
- GoHighLevel delivery uses your account permissions and service terms. Uploads transfer files to the service even when the course remains a draft. Review the [delivery guide](docs/ghl-delivery.md) first.
