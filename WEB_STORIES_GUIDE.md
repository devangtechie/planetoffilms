# Planet of Films — Web Stories Training Guide

A step-by-step guide for editors, authors, and social media managers to create, customize, publish, and verify **Google Web Stories** directly from the Planet of Films Admin Panel.

---

## 1. Open Web Stories Studio

1. Open `/admin` (`https://planet-of-films.vercel.app/admin`) and sign in with your **Admin** or **Editor** account.
2. Click **Web Stories** in the left sidebar.
3. The studio has **3 views**:
   - **Dashboard**: View, search, edit, preview, or delete all existing stories.
   - **Explore Templates (70 Templates)**: Browse `9` Planet of Films cinema templates and `61` official Google/WordPress Web Story templates.
   - **Visual Story Editor**: Create or edit slides in a live `9:16` vertical mobile canvas.

---

## 2. Create a New Web Story

### Option A — Start from a Template (Recommended)
1. Click **Explore Templates**.
2. Filter by category or search (e.g. *Cinema*, *Review*, *Listicle*, *Guide*).
3. Click any template card to load its pre-built multi-slide layout directly into the **Visual Story Editor**.

### Option B — Start from Scratch
1. From **Dashboard**, click **Create New Story**.
2. Enter the **Story Title** (keep it crisp and punchy, ideally under `60` characters).
3. Verify the **Slug** (auto-generated lowercase hyphenated URL, e.g. `/web-stories/top-5-oscars-contenders-2026`).

---

## 3. Customize Slides in the Visual Editor

Each slide appears in a vertical `9:16` portrait format (`720x1280` aspect ratio):

1. **Images & Media**
   - Upload JPG/JPEG (including uppercase `.JPG`), PNG, WEBP, GIF, or SVG images via the **Upload / Media Library** picker.
   - Avoid CMYK print JPEGs (convert to **RGB / sRGB** before uploading). If an invalid or CMYK file is selected, the uploader shows a clear error message.
   - Set a clear **Poster Portrait Image** for the story card on `/` and `/web-stories`.
2. **Layout Modes**
   - **Full Bleed**: Background image covers the full `9:16` canvas with an adjustable dark gradient overlay for readable text.
   - **Framed Top**: Places the image in an editorial upper frame over a solid background color with clean text below.
3. **Typography, Colors & Alignment**
   - Set **Kicker** (short uppercase label), **Heading**, and **Body Text**.
   - Pick **Background Color**, **Heading Color**, **Body Color**, **Font Family**, **Font Size**, and **Text Alignment** (`left`, `center`, `right`, `justify`).
   - Adjust **Auto-Advance Duration** (`3`–`20` seconds per slide).
4. **Call-to-Action (CTA) Button**
   - Add a **CTA Label** (e.g. `Read Full Review`) and **CTA URL** (e.g. `/features/your-article-slug`).
   - Note: Per Google AMP Web Stories rules, CTA buttons are rendered on **slide 2 and onward** in the AMP version (keep slide 1 as a clean visual cover).
5. **Add / Reorder / Remove Slides**
   - Aim for **5–10 slides** per story for strong completion rates and Google Discover visibility.

---

## 4. Publish & Verify Your Story

1. Set status to **Published** and click **Save / Publish Story**.
2. Open the live story list: `/web-stories`
3. Open your single story URL: `/web-stories/{slug}`
   - **Mobile**: Swipe left/right to move between slides, tap left/right edges, or swipe down to close.
   - **Desktop**: Click left/right arrow zones or use keyboard `←` / `→` arrows and `Esc` to close.
   - Use the **Pause/Play** button in the top-right corner of the player anytime.
4. Open the **AMP HTML version**: `/api/web-stories/{slug}/amp`
   - Built with `<amp-story standalone>`, `<style amp-custom>` (no forbidden inline `style` attributes), and absolute canonical/media URLs.
   - To double-check with Google's official validator, paste the AMP URL into `https://search.google.com/test/amp` or the AMP Web Story Validator tool.
5. Check the sitemap: `/web-stories-sitemap.xml` automatically updates whenever stories are published.

---

## 5. Best Practices Checklist

- Keep slide text concise (`10–25` words per slide).
- Use high-resolution vertical (`9:16`) RGB images (avoid heavily cropped landscape shots with faces cut off).
- Include clear contrast between text and background/overlay.
- Avoid putting important text in the top `10%` (progress bar & controls) or very bottom `10%` (CTA button area).
- Always link the final slide's CTA back to a full Planet of Films article, review, or `/calendar` page.

---

## 6. Quick Troubleshooting

- **Image upload rejected:** Verify the file is a valid RGB JPG/JPEG, PNG, WEBP, or GIF and not corrupted or CMYK print-encoded.
- **Story not appearing on `/web-stories`:** Confirm its status is set to **Published** (not Draft) and refresh the page.
- **Need to edit an existing story:** Open `/admin` → **Web Stories** → **Dashboard**, click **Edit**, update slides, and save again.
