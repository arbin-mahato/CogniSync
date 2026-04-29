/**
 * Core outline-related actions
 * Pure business logic for Outline document operations
 */

import { listOutlineDocuments as fetchOutlineDocuments, getOutlineDocument as fetchOutlineDocument, resolveAttachmentUrl } from '@/lib/backend/outlineQueries';
import { OutlineDocument, DocumentContent } from '../types';
import config from '@/lib/backend/config';

/**
 * List all documents from Outline
 * Returns document summaries without full content
 */
export async function listOutlineDocuments(): Promise<OutlineDocument[]> {
  const summaries = await fetchOutlineDocuments();

  return summaries.map((summary) => ({
    id: summary.id,
    title: summary.title,
    updatedAt: summary.updatedAt,
    contentSize: summary.contentSize,
  }));
}

/**
 * Extract unique attachment IDs from markdown content
 * Finds all /api/attachments.redirect?id=XXX patterns
 */
function extractAttachmentIds(content: string): string[] {
  const attachmentRegex = /\/api\/attachments\.redirect\?id=([a-f0-9\-]+)/g;
  const ids: string[] = [];
  const seenIds = new Set<string>();
  
  let match;
  while ((match = attachmentRegex.exec(content)) !== null) {
    const id = match[1];
    if (!seenIds.has(id)) {
      ids.push(id);
      seenIds.add(id);
    }
  }
  
  return ids;
}

/**
 * Detect if a URL points to a video file
 */
function isVideoUrl(url: string): boolean {
  const videoExtensions = ['mp4', 'mov', 'webm', 'avi', 'mkv', 'flv', 'wmv', 'm4v'];
  const lowerUrl = url.toLowerCase();
  return videoExtensions.some(ext => lowerUrl.includes(`.${ext}`));
}

/**
 * Convert a video link to an HTML video element with title
 * Markdown format: [Video description](/url/to/video.mp4)
 * Convert to: <p><em>Video description</em></p><video src="/url/to/video.mp4" controls style="max-width: 100%; border-radius: 0.5rem; margin: 1rem 0;"></video>
 */
function markdownLinkToHtmlVideo(markdownLink: string, videoUrl: string): string {
  // Extract alt text from markdown link [alt](url)
  const altMatch = markdownLink.match(/\[([^\]]*)\]/);
  const altText = altMatch ? altMatch[1] : 'Video';
  
  return `<p><em>${altText}</em></p><video src="${videoUrl}" controls style="max-width: 100%; border-radius: 0.5rem; margin: 1rem 0;"></video>`;
}

/**
 * Transform relative URLs in markdown content to absolute URLs
 * For attachments: resolves them to signed URLs via Outline API
 * For videos: converts to HTML video elements
 * For other relative URLs: prepends base URL
 */
async function transformRelativeUrls(content: string, baseUrl: string): Promise<string> {
  if (!content) {
    return content;
  }

  // Step 1: Extract and resolve all unique attachment IDs
  const attachmentIds = extractAttachmentIds(content);
  const attachmentUrlMap = new Map<string, string>();
  const videoUrlMap = new Map<string, boolean>();
  
  if (attachmentIds.length > 0) {
    try {
      // Resolve all attachments concurrently
      const resolvedUrls = await Promise.all(
        attachmentIds.map(id => {
          try {
            return resolveAttachmentUrl(id);
          } catch (err) {
            // If one fails, return null so we can fall back to original
            console.warn(`Failed to resolve attachment ${id}:`, err);
            return null;
          }
        })
      );
      
      // Build map of id -> resolved URL (only for successful resolutions)
      // Also track which ones are videos
      attachmentIds.forEach((id, index) => {
        const resolvedUrl = resolvedUrls[index];
        if (resolvedUrl) {
          attachmentUrlMap.set(id, resolvedUrl);
          videoUrlMap.set(id, isVideoUrl(resolvedUrl));
        }
      });
    } catch (error) {
      console.error('Error resolving attachment URLs:', error);
      // Fall back to original URLs if resolution fails
    }
  }

  // Step 2: Replace attachment URLs - handle videos separately from images
  let result = content;
  
  // First pass: Replace video links with HTML video elements
  // Look for markdown links to video attachments: [text](/api/attachments.redirect?id=xxx)
  const videoLinkRegex = /\[([^\]]*)\]\(\/api\/attachments\.redirect\?id=([a-f0-9\-]+)\)/g;
  result = result.replace(videoLinkRegex, (match, alt, id) => {
    const resolvedUrl = attachmentUrlMap.get(id);
    if (resolvedUrl && videoUrlMap.get(id)) {
      // This is a video - convert to HTML video element
      return markdownLinkToHtmlVideo(match, resolvedUrl);
    }
    // Not a video, return original
    return match;
  });

  // Second pass: Replace remaining attachment URLs (images and non-markdown videos)
  const attachmentRegex = /\/api\/attachments\.redirect\?id=([a-f0-9\-]+)/g;
  result = result.replace(attachmentRegex, (match, id) => {
    const resolvedUrl = attachmentUrlMap.get(id);
    return resolvedUrl || match; // Use resolved URL if available, otherwise keep original
  });

  // Step 3: Replace other relative URLs with absolute URLs
  if (baseUrl) {
    const markdownImageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    
    result = result.replace(markdownImageRegex, (match, alt, url) => {
      // Check if URL is relative (starts with /) and not an attachment
      // Also check if it's not already an absolute URL
      if (url.startsWith('/') && !url.startsWith('//') && !url.includes('attachments')) {
        // Only prepend base URL if it doesn't already start with it
        if (!url.startsWith(baseUrl)) {
          const absoluteUrl = `${baseUrl}${url}`;
          return `![${alt}](${absoluteUrl})`;
        }
      }
      // Already absolute, attachment (already handled), or protocol-relative
      return match;
    });
  }

  return result;
}

/**
 * Get a specific Outline document with full content
 * Transforms relative URLs to absolute/resolved URLs
 */
export async function getOutlineDocument(documentId: string): Promise<DocumentContent | null> {
  const document = await fetchOutlineDocument(documentId);

  if (!document) {
    return null;
  }

  // Transform relative URLs to absolute URLs and resolve attachments
  const transformedContent = await transformRelativeUrls(document.text, config.outline.baseUrl);

  return {
    id: document.id,
    title: document.title,
    content: transformedContent,
    metadata: {
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    },
  };
}
