import React, { useEffect, useState } from 'react';

export default function App() {
  const botUrl = 'http://localhost:3001/b/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJEaWdpaWNhbXB1cyIsInN1YiI6InVzZXJzL2h1bWJsZWFyYmluQGdtYWlsLmNvbSIsInVraWQiOjU0ODUzMS4xNjc4OTY2NTksImVtYWlsIjoiaHVtYmxlYXJiaW5AZ21haWwuY29tIiwicGhvbmUiOiIiLCJ1c2VyVHlwZSI6ImJvdC11c2VyIiwidmVyaWZpY2F0aW9uU3RhdHVzIjoiIiwibmFtZSI6IkFyYmluIE1haGF0byIsImFkbWluUm9sZXMiOltdLCJqdGkiOiJqdGktMTc3NjY3MjE2OTg4Ni0wLjkxMTMwNTIzNzg3MDQwNTUiLCJpYXQiOjE3NzY2NzIxNjksImV4cCI6MTc3OTI2NDE2OX0.a3G_DmS8T23AnHlf7BQLfsvuGGKk1FWqnAkpOyuA-wI';
  
  const [iframeState, setIframeState] = useState('maximized');
  const [previousState, setPreviousState] = useState(null);

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data.type !== 'cognisync-bot-resize') return;

      const { action } = event.data;
      console.log('📨 Chatbot action:', action);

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
          console.log('📄 Maximized for document');
          break;
        case 'minimizeForDoc':
          if (previousState) {
            setIframeState(previousState);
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

  return (
    <>
      {/* Show floating button when hidden */}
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
          }}
          aria-label="Open Chatbot"
        >
          💬
        </button>
      )}

      {/* Iframe */}
      <iframe
        src={botUrl}
        title="CogniSync Chatbot"
        style={getIframeStyles()}
      />
    </>
  );
}
