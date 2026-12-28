import { compileMDX } from 'next-mdx-remote/rsc'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import { Link } from '@/i18n/navigation'

/** A section of the text: its anchor and its heading. */
export interface Heading {
  id:   string
  text: string
}

/* The few parts of the HTML tree the plugin below touches. */
interface Node {
  type:        string
  tagName?:    string
  value?:      string
  properties?: Record<string, unknown>
  children?:   Node[]
}

const textOf = (n: Node): string => (n.type === 'text' ? n.value ?? '' : (n.children ?? []).map(textOf).join(''))

/** An anchor from a heading, in its own alphabet: "Чем отличается логотип" → "чем-отличается-логотип". */
const anchor = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'section'

/**
 * Runs after the sanitizer, which would prefix the anchors.
 *   - `# …` becomes a second-level heading: the page has its H1 already.
 *   - Second-level headings get anchors and are listed for the contents.
 *   - A table gets a box of its own to scroll in: on a phone a wide one
 *     would otherwise stretch the page.
 */
function rehypeArticle(headings: Heading[]) {
  const used = new Map<string, number>()
  const walk = (node: Node): void => {
    node.children = (node.children ?? []).map((child) => {
      if (child.tagName === 'h1') child.tagName = 'h2'
      if (child.tagName === 'h2') {
        const text = textOf(child).trim()
        const base = anchor(text)
        const n = used.get(base) ?? 0
        used.set(base, n + 1)
        const id = n ? `${base}-${n + 1}` : base
        child.properties = { ...child.properties, id }
        headings.push({ id, text })
      }
      walk(child)
      return child.tagName === 'table'
        ? { type: 'element', tagName: 'div', properties: { className: ['prose-table'], tabIndex: 0 }, children: [child] }
        : child
    })
  }
  return () => (tree: unknown) => walk(tree as Node)
}

/** An address on this site opens in the reader's language, without a reload. */
function ArticleLink({ href = '', children }: { href?: string; children?: React.ReactNode }) {
  if (/^\/(?!\/)/.test(href)) {
    return <Link href={href.replace(/^\/(en|ru|uz)(?=\/|$)/, '') || '/'}>{children}</Link>
  }
  return <a href={href} {...(/^https?:/.test(href) ? { rel: 'noopener' } : {})}>{children}</a>
}

/**
 * Safe Markdown renderer for text written in the admin.
 *
 * Hardening:
 *   - `format: 'md'` parses input as plain Markdown only — disables
 *     MDX JSX/expressions, so an admin cannot smuggle live React
 *     components or `<script>` tags through markdown.
 *   - `rehype-sanitize` strips disallowed HTML tags / attributes from
 *     the resulting tree (uses GitHub's allowlist by default).
 *   - `remark-gfm` enables tables, autolinks, strikethrough, task lists.
 *   - The compile is wrapped in try/catch so a single malformed post can
 *     never crash the route with a 500. On failure the raw text is
 *     rendered (React-escaped) so the page still opens and the author
 *     can see what to fix; the error is logged (captured by Sentry).
 */
export async function renderArticle(source: string): Promise<{ content: React.ReactNode; headings: Heading[] }> {
  if (!source.trim()) return { content: null, headings: [] }

  const headings: Heading[] = []
  try {
    const { content } = await compileMDX({
      source,
      components: { a: ArticleLink },
      options: {
        parseFrontmatter: false,
        mdxOptions: {
          format: 'md',
          remarkPlugins: [remarkGfm],
          rehypePlugins: [rehypeSanitize, rehypeArticle(headings)],
        },
      },
    })
    return { content, headings }
  } catch (err) {
    console.error('[article] failed to render markdown — falling back to plain text', err)
    return { content: <div className="whitespace-pre-wrap break-words">{source}</div>, headings: [] }
  }
}
