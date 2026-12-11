

<img width="854" height="568" alt="image1" src="https://github.com/user-attachments/assets/74237142-1c17-4634-8f5b-8196459207ce" />


# Firefox-AutoHashtags-X

This Firefox extension adds your required hashtags to X drafts as you write. Settings are stored in the Firefox profile.

## Install temporarily in Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select either the extension ZIP or `manifest.json` in this folder.
3. Open the **Extensions** menu in the Firefox toolbar and click **Firefox-AutoHashtags-X**. You can also open the extension's **Preferences** tab under `about:addons`.
4. Enter your hashtags in **Required hashtags**, for example `#b3d #blender #bforartists`, and click **Save**. Reload X if it was already open when you loaded the extension.

Firefox removes temporary add-ons when it restarts. Permanent installation in standard Firefox requires an add-on signed by Mozilla.

## How it works

- The extension appends missing hashtags after a brief pause in typing. Hashtags already in the draft are recognized regardless of capitalization. A longer hashtag or a URL fragment does not satisfy the requirement.
- If you click **Post** before insertion finishes, the extension adds the missing hashtags and lets you review the draft before trying again.
- The settings accept any number of hashtags. X enforces the character limit for your account.
- The extension checks recognized post, reply, and quote composers. It displays English text on X in either English or French.

The `vendor` folder contains the `extractHashtagsWithIndices` function from [twitter-text 3.1.0](https://github.com/twitter/twitter-text/tree/v3.1.0), bundled for Firefox with its runtime dependencies. The build uses Firefox's native JavaScript features in place of legacy polyfills. Licenses are in `vendor/LICENSES.txt`.

## License

Firefox-AutoHashtags-X is licensed under the GNU General Public License, version 3 only (`GPL-3.0-only`). See [LICENSE](LICENSE).

The bundled third-party components keep their original licenses. See [vendor/LICENSES.txt](vendor/LICENSES.txt) for the Apache 2.0 and MIT license texts and copyright notices.
