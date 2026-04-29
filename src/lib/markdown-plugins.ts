import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';

/**
 * Transform a URL from relative to absolute
 */
function transformUrl(url: string): string {
  if (!url) return url;
  
  // Handle attachment redirect URLs
  if (url.includes('/api/attachments.redirect')) {
    const match = url.match(/id=([^&]+)/);
    if (match) {
      return `/api/proxy-attachment?id=${match[1]}`;
    }
  }
  
  // Handle uploads paths
  if (url.startsWith('/uploads/')) {
    return `${process.env.OUTLINE_BASE_URL}${url}`;
  }
  
  return url;
}

/**
 * Simple URL transformer plugin using rehype
 */
function rehypeTransformUrls() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (tree: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visit(tree, (node: any) => {
      // Handle image src
      if (node.tagName === 'img' && node.properties?.src) {
        node.properties.src = transformUrl(node.properties.src);
      }
      
      // Handle links href
      if (node.tagName === 'a' && node.properties?.href) {
        node.properties.href = transformUrl(node.properties.href);
      }
      
      // Handle media tags
      if ((node.tagName === 'video' || node.tagName === 'audio' || 
           node.tagName === 'source') && node.properties?.src) {
        node.properties.src = transformUrl(node.properties.src);
      }
    });
  };
}

/**
 * Remark plugin to remove stray backslashes that Outline adds
 */
function remarkCleanupEscapesPlugin() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (tree: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visit(tree, 'text', (node: any) => {
      if (node.value) {
        // Remove standalone backslashes (with optional whitespace)
        // This handles patterns like:
        // - "text \ " 
        // - just a line with "\"
        // - "\\" patterns
        node.value = node.value
          .replace(/\s*\\+\s*$/gm, '')  // Remove trailing backslashes at end of line
          .replace(/^\s*\\+\s*$/gm, '')  // Remove lines that are just backslashes
          .replace(/\s+\\\s+/g, ' ');    // Replace " \ " with single space
      }
    });
    
    // Also clean up paragraph nodes that might have accumulated stray backslashes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visit(tree, 'paragraph', (node: any) => {
      if (node.children && node.children.length > 0) {
        // Remove paragraphs that are just whitespace/backslashes
        const text = node.children
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((child: any) => child.value || '')
          .join('')
          .trim()
          .replace(/\\+/g, '');
        
        if (!text) {
          node.children = [];
        }
      }
    });
  };
}



/**
 * Simple helper to convert step lines into separate paragraphs by adding line breaks
 * This ensures **Step N:** patterns render as separate blocks
 */
function preprocessSteps(markdown: string): string {
  if (!markdown) return '';

  // Add blank line before each "**Step N:**" pattern to separate them
  // This ensures each step renders as its own block
  return markdown.replace(/(\n)(\*\*Step \d+:\*\*)/g, '\n\n$2');
}


/**
 * Process markdown content with a simplified pipeline
 */
export async function processMarkdown(content: string): Promise<string> {
  // Basic preprocessing
  let processed = content || '';
  
  // Handle newlines in JSON-stringified content
  if (processed.includes('\\n')) {
    processed = processed.replace(/\\n/g, '\n');
  }
  
  // Process with remark/rehype
  const result = await remark()
    .use(remarkGfm)                // GitHub Flavored Markdown support
    .use(remarkCleanupEscapesPlugin) // Remove stray backslashes
    .use(remarkRehype, { allowDangerousHtml: true }) // Convert to HTML
    .use(rehypeRaw)                // Parse HTML in markdown
    .use(rehypeSanitize)          // Sanitize HTML
    .use(rehypeTransformUrls)     // Transform URLs
    .use(rehypeStringify)         // Convert to string
    .process(processed);
    
  return result.toString();
}

/**
 * Simplified preprocessor for markdown
 * Main function to use in components
 */
export function preprocessMarkdown(markdown: string): string {
  if (!markdown) return '';
  
  let processed = markdown;
  
  // Handle JSON-stringified content
  if (processed.includes('\\n')) {
    processed = processed.replace(/\\n/g, '\n');
  }
  
  // Remove stray backslashes that Outline adds to markdown
  // Remove standalone backslashes (with optional whitespace)
  processed = processed
    .replace(/\s*\\+\s*$/gm, '')  // Remove trailing backslashes at end of line
    .replace(/^\s*\\+\s*$/gm, '')  // Remove lines that are just backslashes
    .replace(/\s+\\\s+/g, ' ');    // Replace " \ " with single space
  
  // Separate steps into independent paragraphs by adding line breaks before each step
  processed = preprocessSteps(processed);
  
  // Clean up multiple consecutive line breaks
  processed = processed.replace(/\n\n\n+/g, '\n\n');
  
  return processed;
}

// Re-export the plugins that are used in your components
export const remarkTransformUrls = () => () => {}; // Stub for compatibility
export const remarkNormalizeLists = () => () => {}; // Stub for compatibility
export const remarkCleanupEscapes = () => () => {}; // Stub for compatibility
