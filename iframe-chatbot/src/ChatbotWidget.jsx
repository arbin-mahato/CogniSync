import React, { useEffect, useState } from 'react';

const ChatbotWidget = ({ token, botBaseUrl = 'http://localhost:3001' }) => {
  const [iframeState, setIframeState] = useState('minimized');
  const [previousState, setPreviousState] = useState(null);

  useEffect(() => {
    const handleMessage = (event) => {
      // Verify message is from our chatbot
      if (event.data.type !== 'cognisync-bot-resize') return;

      const { action } = event.data;
      console.log('📨 Widget action received:', action);

      switch (action) {
        case 'maximize':
          console.log('➕ Widget maximized');
          setIframeState('maximized');
          break;
        case 'minimize':
          console.log('➖ Widget minimized');
          setIframeState('minimized');
          break;
        case 'close':
          console.log('❌ Widget closed');
          setIframeState('hidden');
          break;
        case 'maximizeForDoc':
          setPreviousState(iframeState);
          setIframeState('maximized');
          console.log('📄 Maximized for document (saved state:', iframeState, ')');
          break;
        case 'minimizeForDoc':
          if (previousState) {
            setIframeState(previousState);
            console.log('📄 Restored state:', previousState);
            setPreviousState(null);
          }
          break;
        default:
          console.log('❓ Unknown action:', action);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [iframeState, previousState]);

  // Get iframe styles based on state
  const getIframeStyles = () => {
    switch (iframeState) {
      case 'maximized':
        return {
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          zIndex: 9999,
          borderRadius: 0,
        };
      case 'minimized':
        return {
          position: 'fixed',
          bottom: '1rem',
          right: '1rem',
          width: '24rem',
          height: '32rem',
          border: '1px solid #e5e7eb',
          borderRadius: '0.5rem',
          zIndex: 9999,
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          backgroundColor: 'white',
        };
      case 'hidden':
      default:
        return { display: 'none' };
    }
  };

  const chatbotUrl = `${botBaseUrl}/b/${token}`;

  return (
    <>
      {/* Show floating button when widget is hidden */}
      {iframeState === 'hidden' && (
        <button
          onClick={() => setIframeState('minimized')}
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            right: '1.5rem',
            width: '3.5rem',
            height: '3.5rem',
            backgroundColor: 'white',
            border: '2px solid #3b82f6',
            borderRadius: '50%',
            zIndex: 9998,
            cursor: 'pointer',
            fontSize: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            transition: 'all 0.3s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#eff6ff';
            e.currentTarget.style.transform = 'scale(1.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'white';
            e.currentTarget.style.transform = 'scale(1)';
          }}
          aria-label="Open CogniSync Chatbot"
        >
          💬
        </button>
      )}

      {/* Iframe - always rendered, shown/hidden via CSS */}
      <iframe
        src={chatbotUrl}
        title="CogniSync Chatbot"
        style={getIframeStyles()}
        allow="microphone; camera; clipboard-read; clipboard-write"
      />
    </>
  );
};

export default ChatbotWidget;
