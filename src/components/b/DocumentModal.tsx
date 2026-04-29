"use client";

import React, { useEffect, useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { sendIframeMessage, isInIframe } from '@/lib/iframeMessaging';
import { fetchAndProcessDocumentAction } from './actions';

// Configuration constants
const SCROLL_HIGHLIGHT_ANIMATION_DURATION = 1500;
const SCROLL_HIGHLIGHT_DELAY = 100;
const MAX_IMAGE_LOAD_WAIT = 5000; // Maximum 5 seconds to wait for images

// CSS for the flash highlight effect
const flashStyle = `
  @keyframes scrollFlash {
    0% {
      background-color: transparent;
    }
    10% {
      background-color: rgba(255, 0, 0, 0.15);
    }
    100% {
      background-color: transparent;
    }
  }
  
  .scroll-highlight {
    animation: scrollFlash 1.5s ease-out;
  }
`;

interface DocumentModalProps {
  documentId: string;
  scrollToPhrase?: string; // Optional phrase to scroll to
  onClose: () => void;
}

interface DocumentData {
  id: string;
  title: string;
  content: string;
}

export default function DocumentModal({ documentId, scrollToPhrase, onClose }: DocumentModalProps) {
  const [document, setDocument] = useState<DocumentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imagesLoading, setImagesLoading] = useState(false);
  const contentRef = React.useRef<HTMLDivElement>(null);

  // Note: Content is already processed server-side, no additional processing needed
  const content = useMemo(() => {
    return document?.content || '';
  }, [document?.content]);

  useEffect(() => {
    async function fetchDocument() {
      try {
        // Extract parent document ID if this is a chunk (contains #)
        const parentDocId = documentId.includes('#') 
          ? documentId.split('#')[0] 
          : documentId;

        // Use unified server action that returns fully processed content
        // Single API call that includes:
        // - URL resolution for all attachments
        // - Video detection and conversion to HTML video elements
        // - Markdown cleanup
        const response = await fetchAndProcessDocumentAction(parentDocId);
        
        if (!response.success || !response.data) {
          throw new Error('Failed to fetch document via server action');
        }

        const data = response.data as { document?: DocumentData } | DocumentData;
        if ('document' in data && data.document) {
          setDocument(data.document);
        } else {
          setDocument(data as DocumentData);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load document';
        console.error('❌ Document error:', errorMessage);
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    }

    fetchDocument();
  }, [documentId]);

  // Close on ESC key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  // Scroll to phrase when document loads
  useEffect(() => {
    if (document && scrollToPhrase && contentRef.current) {
      const contentElement = contentRef.current;
      
      // Function to wait for all images to load
      const waitForImages = (): Promise<void> => {
        if (!contentElement) return Promise.resolve();
        
        const images = Array.from(contentElement.querySelectorAll('img'));
        
        // If no images, resolve immediately
        if (images.length === 0) return Promise.resolve();
        
        // Set loading state
        setImagesLoading(true);
        
        // Wait for all images to load (or fail)
        const imagePromises = images.map(img => {
          return new Promise<void>((resolve) => {
            if (img.complete) {
              resolve();
            } else {
              img.addEventListener('load', () => resolve());
              img.addEventListener('error', () => resolve()); // Resolve even on error
            }
          });
        });
        
        return Promise.all(imagePromises).then(() => {
          setImagesLoading(false);
        });
      };
      
      // Function to perform the scroll
      const performScroll = () => {
        if (!contentElement) return;

        // Find and highlight the phrase in the document
        let found = false;
        
        // First, try to find using textContent of all elements
        const walker = window.document.createTreeWalker(
          contentElement,
          NodeFilter.SHOW_ELEMENT,
          null
        );

        let node: Element | null;
        let targetElement: Element | null = null;

        while ((node = walker.nextNode() as Element | null)) {
          // Check if this element or any of its children contain the phrase
          if (node.textContent && node.textContent.includes(scrollToPhrase)) {
            // Traverse down to find the deepest element containing the phrase
            targetElement = node;
            while (targetElement) {
              const deeperChild = Array.from(targetElement.children).find(
                (child: Element) => child.textContent?.includes(scrollToPhrase)
              ) as Element | undefined;
              if (deeperChild) {
                targetElement = deeperChild;
              } else {
                break;
              }
            }
            
            found = true;
            break;
          }
        }

        if (found && targetElement) {
          // Apply flash highlight to the target element
          targetElement.classList.add('scroll-highlight');
          
          // Remove the highlight after animation completes
          setTimeout(() => {
            targetElement?.classList.remove('scroll-highlight');
          }, SCROLL_HIGHLIGHT_ANIMATION_DURATION);
          
          // Use scrollIntoView for more reliable scrolling, especially for table elements
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          console.warn(`Scroll phrase not found: "${scrollToPhrase}"`);
        }
      };
      
      // Small delay to ensure DOM is fully rendered, then wait for images
      setTimeout(async () => {
        if (!contentElement) return;
        
        // Wait for all images to load with a maximum timeout
        const imageLoadPromise = waitForImages();
        const timeoutPromise = new Promise<void>((resolve) => {
          setTimeout(() => {
            setImagesLoading(false);
            resolve();
          }, MAX_IMAGE_LOAD_WAIT);
        });
        
        // Race between image loading and timeout
        await Promise.race([imageLoadPromise, timeoutPromise]);
        
        // Perform the scroll
        performScroll();
      }, SCROLL_HIGHLIGHT_DELAY);
    }
  }, [document, scrollToPhrase]);

  // Send maximize message when document modal opens, restore on close
  useEffect(() => {
    if (isInIframe()) {
      console.log('📄 Document modal opened, sending maximizeForDoc');
      sendIframeMessage('maximizeForDoc');
    }

    return () => {
      if (isInIframe()) {
        console.log('📄 Document modal closed, sending minimizeForDoc');
        sendIframeMessage('minimizeForDoc');
      }
    };
  }, []);

  return (
    <>
      <style>{flashStyle}</style>
      <div className="fixed inset-0 z-50 overflow-hidden bg-black bg-opacity-50 flex items-center justify-center">
      <div
        className="bg-white w-full h-full overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <h2 className="text-xl font-semibold text-gray-900 truncate">
              {loading ? 'Loading...' : document?.title || 'Document'}
            </h2>
            {imagesLoading && !loading && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-red-500"></div>
                <span>Rendering..</span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors p-1 flex-shrink-0"
            aria-label="Close modal"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content - Fixed scrollable area */}
        <div ref={contentRef} className="flex-1 overflow-auto px-6 py-8">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
              <span className="ml-3 text-gray-600">Loading document...</span>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
              <p className="font-medium">Error loading document</p>
              <p className="text-sm mt-1">{error}</p>
            </div>
          )}

          {document && !loading && (
            <div className="prose prose-sm max-w-none prose-headings:text-black prose-p:text-gray-700 prose-a:text-[#FF0000] prose-strong:text-black prose-code:text-[#FF0000] prose-code:bg-gray-100 prose-code:rounded prose-code:px-2 prose-code:py-1">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
              >
                {content}
              </ReactMarkdown>
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
}
