# Third-party notices

ChatNoWhatsapp is an independent interface customization project. It is not affiliated with, endorsed by, or an official client of OpenAI, WhatsApp or Meta.

## WhatsApp appearance assets

The following graphics are used locally to reproduce the appearance explicitly requested by the user. Their public source URLs were referenced by the WhatsApp page supplied for this project. They are not fetched by the installed extension.

| Bundled file | Original source | SHA-256 |
| --- | --- | --- |
| `extension/assets/whatsapp-tab.webp` | https://static.whatsapp.net/rsrc.php/yd/r/PfkSLByWV8O.webp | `48e94afeffb29c66f5e84dc8df4ee247f838c287f87cb8960cbf67f4e8d3dd37` |
| `extension/assets/wallpaper.svg` | https://static.whatsapp.net/rsrc.php/yx/r/voSdkk88H7C.svg | `03fa80f7734829f2b455633163a38f7f4222b87c3b2473bce83f3b2784539b98` |

These third-party graphics, the WhatsApp name and related marks are **excluded from the project's MIT license**. Their ownership and applicable rights remain with their respective rights holders. No permissive redistribution license was included with the supplied reference page or the retrieved graphics; this project does not grant rights it does not hold.

## WhatsApp interface vectors

The `d`, `fill-rule` and `clip-rule` data for 20 vector designs in `extension/icons.js` are extracted from inline SVGs in the user-supplied WhatsApp references. These vector designs are also **excluded from the MIT license**; the project's original DOM renderer remains MIT licensed.

- Nineteen designs come from `(3) WhatsApp.html` inside `(3) WhatsApp.zip`: `attach`, `emoji`, `more`, `search`, `send`, `newChat`, `phone`, `video`, `chat`, `plus`, `checks`, `clock`, `media`, `status`, `channels`, `communities`, `rowMenu`, `wordmark` (`wa-wordmark`, viewBox `0 0 104 28`) and `group` (`ic-group-filled`).
- The `microphone` design comes from the earlier `(2) WhatsApp.html` reference.

Only those selected vector attributes are included. The reference documents, vendor JavaScript, contact information and private conversation content are not bundled. The source HTML SHA-256 values are `59cb1f535f52f708e4e835ae67fb290630ac11bb97cfa0ad8eedb3b859dcf196` and `dadc55855f1325779964114db8b967567681c06dbfed29636e00a0fc0e8a94b7`, respectively. No permissive license for these extracted designs was supplied.

## Original project artwork and distribution

The generated two-bubble extension icon and the generated decorative avatar atlas are original project artwork. The avatar portraits are fictional; they are not extracted contact photos.

Before public distribution, review the applicable asset permissions, brand requirements and Mozilla add-on policies. This development package and its local validation are not evidence of authorization to redistribute third-party assets or of acceptance by the Mozilla Add-ons store.

The extension's original source code and independently created extension-toolbar icon are covered by the MIT license. Saved platform HTML/CSS/JavaScript bundles, account data, personal photos and private conversations are not distributed with the project.
