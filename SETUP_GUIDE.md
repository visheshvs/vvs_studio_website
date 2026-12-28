# Studio MVP - Setup Guide

## ✅ What's Been Built

Your Studio MVP is complete and running! Here's what you have:

### Working Features

1. **Studio Homepage** (`/`)
   - A 3D room to scroll through, a still picture of it, and a plain site
   - Minimal invitational copy

2. **Journal List** (`/journal`)
   - Paginated view (10 entries per page)
   - Clean chronological layout
   - 4 sample entries included

3. **Journal Entry View** (`/journal/[slug]`)
   - Full MDX rendering support
   - Generous reading margins
   - Beautiful typography

4. **CMS-Ready Architecture**
   - Clean abstraction layer in `lib/journal.ts`
   - Easy to swap for any CMS later

## 🎨 Customization Instructions

### 1. The home page room

The room, its pictures and where each link lies are described in the [README](README.md#the-studio-room). The links' places are worked out from the 3D room, so there are no positions to set by hand.

### 2. Add Journal Entries

You can add two types of journal entries:

#### Option A: Local MDX Entries (Full Content on Your Site)

Create new `.mdx` files in `content/journal/` for content hosted directly on your site:

```mdx
---
title: "Your Entry Title"
date: "2024-12-17"
excerpt: "Brief preview text"
---

Your content here with full **markdown** support.

## Headings work

- Lists work
- Images work (see below)

![Alt text](/images/journal/your-image.jpg)
```

When clicked, these entries display the full content on your site at `/journal/[slug]`.

#### Option B: External Links (Link to Substack or Other Sites)

To feature posts from Substack or other platforms, create "stub" MDX files that link externally:

```mdx
---
title: "Your Substack Post Title"
date: "2024-12-17"
excerpt: "Brief preview that appears in the journal list"
externalLink: "https://yourname.substack.com/p/your-post-slug"
image: "/images/previews/your-post-slug.jpg" # optional: a wide picture (16:9)
---

This body content won't be displayed since clicking opens the external link.
You can leave this empty or add notes for yourself.
```

When clicked, these entries:
- Display a "Read on Substack ↗" badge in the journal list
- Open the external URL in a new tab
- Keep users aware they're leaving your site

**Use Case**: Perfect for private Substacks or linking to posts on other platforms while maintaining a unified journal view.

See `content/journal/example-substack-post.mdx` for a complete template.

### 3. Add Images to Journal Entries

1. Place images in `public/images/journal/`
2. Reference them in MDX: `![Description](/images/journal/filename.jpg)`

### 4. Replace the Studio Image

1. Replace `public/images/studio/studio.png` with your own photo
2. For multiple images or layered effects, edit `app/page.tsx`

### 5. Customize Colors

Edit `app/tokens.css`. Every colour of the pages is there once, by day and by evening, and the bars and
panels of the 3D room use the same ones. Each section's own colour is the line with its name, such as
`[data-tint='music']`.

### 6. Customize Typography

Fonts are configured in `app/layout.tsx`:

```tsx
const lora = Lora({        // Serif font for content
  subsets: ['latin'],
  variable: '--font-lora',
});

const inter = Inter({      // Sans-serif for UI
  subsets: ['latin'],
  variable: '--font-inter',
});
```

Browse fonts at [Google Fonts](https://fonts.google.com/) and replace as needed.

## 🚀 Deployment

### Build for Production

```bash
npm run build
npm start
```

### Deploy to Vercel (Recommended)

1. Push to GitHub
2. Import to Vercel
3. Deploy (zero configuration needed)

### Deploy to Netlify

1. Build command: `npm run build`
2. Publish directory: `.next`
3. Use Next.js runtime

## 📝 Next Steps

### Remove Sample Content

When ready to add your own journal entries:

```bash
rm content/journal/on-beginnings.mdx
rm content/journal/material-notes.mdx
rm content/journal/in-the-margins.mdx
rm content/journal/slow-systems.mdx
```

### Future Extensions

The architecture supports adding:

- **Photo Books**: Create `app/books/` and `content/books/`
- **Mixtapes**: Create `app/mixtapes/` and `content/mixtapes/`
- **Admin Interface**: Add authentication and form-based authoring
- **CMS Integration**: Replace functions in `lib/journal.ts` with API calls

The abstraction layer ensures components don't need to change.

## 🐛 Troubleshooting

### Dev server not starting?

```bash
rm -rf .next
npm run dev
```

### TypeScript errors?

```bash
rm -rf node_modules .next
npm install
```

### Images not loading?

Ensure they're in `public/images/` and referenced without `/public/` in the path:
- ✅ `/images/journal/photo.jpg`
- ❌ `/public/images/journal/photo.jpg`

## 📚 Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [MDX Documentation](https://mdxjs.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Vercel Deployment](https://vercel.com/docs)

---

**Your Studio is ready!** Visit http://localhost:3000 to explore it.

