import createMDX from '@next/mdx'
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js'

// Files named *.dev.ts(x) (the photobook Designer and its local API) exist only
// while running `npm run dev`. They are left out of the published static site.
/** @returns {import('next').NextConfig} */
const nextConfig = (dev) => ({
  ...(dev ? {} : { output: 'export' }),
  images: {
    unoptimized: true,
  },
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx', ...(dev ? ['dev.ts', 'dev.tsx'] : [])],
  experimental: {
    mdxRs: false,
  },
})

const withMDX = createMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
  },
})

export default (phase) => withMDX(nextConfig(phase === PHASE_DEVELOPMENT_SERVER))

