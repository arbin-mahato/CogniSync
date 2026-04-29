/**
 * Parse assistant responses in XML format
 * Format:
 * <querycontext>search context</querycontext>
 * <response>text without doc</response>
 * <response docId="id" scroll="phrase">text with doc and scroll</response>
 */

export interface ParsedResponseItem {
  content: string;
  docId?: string;
  scroll?: string; // Optional scroll anchor phrase
}

export interface ParsedResponse {
  queryContext?: string;
  responses: ParsedResponseItem[];
}

/**
 * Extract query context from response
 */
function extractQueryContext(content: string): string | undefined {
  const match = content.match(/<querycontext>(.*?)<\/querycontext>/);
  return match ? match[1].trim() : undefined;
}

/**
 * Extract all response tags from content
 */
export function extractResponseTags(content: string): ParsedResponseItem[] {
  const responses: ParsedResponseItem[] = [];
  
  // Match <response> tags with optional docId and scroll attributes
  // Pattern: <response [docId="..."] [scroll="..."]>...</response>
  const tagRegex = /<response([^>]*)>([\s\S]*?)<\/response>/g;
  
  let match;
  while ((match = tagRegex.exec(content)) !== null) {
    const attributes = match[1]; // e.g. ' docId="abc" scroll="xyz"'
    const responseContent = match[2].trim();
    
    // Extract docId
    const docIdMatch = attributes.match(/docId="([^"]*)"/);
    const docId = docIdMatch ? docIdMatch[1] : undefined;
    
    // Extract scroll
    const scrollMatch = attributes.match(/scroll="([^"]*)"/);
    const scroll = scrollMatch ? scrollMatch[1] : undefined;
    
    responses.push({
      content: responseContent,
      ...(docId && { docId }),
      ...(scroll && { scroll }),
    });
  }
  
  return responses;
}

/**
 * Parse full assistant response
 * Handles both XML-formatted responses and plain text fallback
 */
export function parseAssistantResponse(content: string): ParsedResponse {
  const responses = extractResponseTags(content);
  
  // If no <response> tags found, treat entire content as a single response (plain text fallback)
  if (responses.length === 0 && content.trim()) {
    return {
      queryContext: extractQueryContext(content),
      responses: [{
        content: content,
      }],
    };
  }
  
  return {
    queryContext: extractQueryContext(content),
    responses,
  };
}

/**
 * Check if content has response tags
 */
export function hasResponseTags(content: string): boolean {
  return /<response/.test(content);
}
