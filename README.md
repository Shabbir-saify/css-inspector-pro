# CSS Inspector Pro

A small Chrome extension. Click anything on a page and it shows you that element's CSS as JSON, ready to copy.

![The panel with the CSS of a button](screenshot.png)

Move the mouse around and it outlines whatever is under the cursor. Click, and a panel opens with the tag, id, classes, size, position and CSS of that element. Chrome keeps more than 400 CSS properties for every element, so the panel skips the ones that are still at the browser default.

## Install

It isn't in the Chrome Web Store, so you have to load it yourself:

1. Download or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this folder.

## How to use it

1. Open a website and click the extension icon.
2. Click the element you want to look at.
3. Hit **Copy JSON** if you want to keep it. `Esc` closes the panel.
4. When you're done, press `Esc` again or click the icon to turn it off.

## How it works

It's plain JavaScript on Manifest V3. No libraries, no build step.

`popup.js` runs when you click the icon and puts `content.js` into the page. `content.js` does the rest: the outline, reading the CSS and the panel.

- To find out which values are defaults, it creates an empty element of the same type, compares the two and keeps only what's different.
- The outline and the panel live in a Shadow DOM, so the page's own CSS can't break them. Turning it off removes everything it added.
- Ids, class names and CSS values come from the page, so they're escaped first. A page can't slip its own HTML into the panel.

## Privacy

It asks for two permissions, `activeTab` and `scripting`. It can't read a page until you click the icon, and it doesn't send anything anywhere.

## What it can't do

- Work on pages that Chrome blocks for extensions, like `chrome://` pages and the Web Store.
- Tell you which CSS rule a value came from. You get the final value, like `16px`.
- Leave out `:hover` styles. Your mouse is on the element when you click, so they're included.
- Look inside iframes or web components.
- Copy on plain `http` sites. Browsers only allow that on `https` and `localhost`.
