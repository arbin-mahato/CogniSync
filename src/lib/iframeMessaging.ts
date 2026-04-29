type IframeMessage = 'maximize' | 'minimize' | 'close' | 'maximizeForDoc' | 'minimizeForDoc';

/**
 * Send a message to parent window if running in an iframe
 * Parent listens for 'cognisync-bot-resize' event and manages iframe size
 */
export function sendIframeMessage(message: IframeMessage): void {
  // Only send if in iframe
  if (window.parent === window) {
    console.log(`⚠️ [iframe] Not in iframe, message not sent: ${message}`);
    return;
  }

  try {
    console.log(`📤 [iframe] Sending message to parent: ${message}`);
    window.parent.postMessage(
      {
        type: 'cognisync-bot-resize',
        action: message,
        timestamp: Date.now(),
      },
      '*' // In production, specify the parent origin
    );
  } catch (error) {
    console.error(`❌ [iframe] Failed to send message:`, error);
  }
}

/**
 * Check if code is running inside an iframe
 */
export function isInIframe(): boolean {
  try {
    return window.parent !== window && window.top !== window;
  } catch {
    return false;
  }
}
