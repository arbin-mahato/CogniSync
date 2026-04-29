# CogniSync Chatbot iframe Integration Demo

This is a demonstration React application showing how to integrate the CogniSync chatbot widget using iframe with bidirectional communication.

## What This Shows

✅ **Iframe Integration** - Embed chatbot in any React app
✅ **Bidirectional Communication** - Parent ↔ iframe communication via postMessage API
✅ **State Management** - React hooks for managing widget state
✅ **Responsive Design** - Minimize/maximize/close functionality
✅ **Production Ready** - Complete, working example

## Quick Start

### Prerequisites

- Node.js (v18+)
- CogniSync Chatbot running on http://localhost:3001
- Bot JWT token (from admin dashboard)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Update .env file with your bot token
# Edit .env and replace REACT_APP_BOT_TOKEN

# 3. Start the development server
npm start
```

The app will open at `http://localhost:3000`

## How to Get Bot Token

1. Open http://localhost:3001/admin
2. Login with: `admin` / `admin123`
3. Generate a bot link/token
4. Copy the JWT token
5. Add to `.env` file as `REACT_APP_BOT_TOKEN`

## Project Structure

```
iframe-chatbot/
├── public/
│   └── index.html
├── src/
│   ├── ChatbotWidget.jsx    # Main chatbot widget component
│   ├── App.jsx               # Main app component
│   ├── App.css               # Styling
│   └── index.jsx             # Entry point
├── .env                       # Environment variables
└── package.json              # Dependencies
```

## How It Works

### 1. ChatbotWidget Component

```jsx
<ChatbotWidget 
  token={botToken}              // JWT token for authentication
  botBaseUrl="http://localhost:3001"
/>
```

### 2. Bidirectional Communication

**Widget sends messages to parent:**
```javascript
window.parent.postMessage({
  type: 'cognisync-bot-resize',
  action: 'maximize' | 'minimize' | 'close'
})
```

**Parent listens to messages:**
```javascript
window.addEventListener('message', (event) => {
  if (event.data.type === 'cognisync-bot-resize') {
    // Handle resize action
  }
})
```

### 3. State Management

The component maintains three states:
- **maximized** - Full screen
- **minimized** - Floating widget (bottom-right)
- **hidden** - Only show button to reopen

## Features Demonstrated

### ✅ Widget Embedding
```jsx
<iframe src={`${baseUrl}/b/${token}`} />
```

### ✅ State Synchronization
```javascript
// Parent manages state
const [iframeState, setIframeState] = useState('minimized');

// Widget communicates state changes
if (action === 'maximize') {
  setIframeState('maximized');
}
```

### ✅ Event Handling
- Maximize - Widget expands to full screen
- Minimize - Widget collapses to floating bubble
- Close - Widget hides, shows reopen button

### ✅ Console Logging
All events are logged to browser console for debugging:
```
📨 Widget action received: maximize
➕ Widget maximized
➖ Widget minimized
❌ Widget closed
```

## Debugging

1. **Open Browser Console** (F12)
2. **Look for log messages** with 📨 emoji
3. **See all postMessage events** logged in real-time
4. **Check Network tab** for iframe loading

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Iframe not loading | Check .env has valid REACT_APP_BOT_TOKEN |
| Widget not responding | Check browser console for errors |
| postMessage not working | Make sure REACT_APP_BOT_BASE_URL is correct |
| Token expired | Generate new token from admin panel |

## How to Integrate Into Your Own App

### 1. Copy ChatbotWidget Component

Copy `src/ChatbotWidget.jsx` to your project

### 2. Add to Your App

```jsx
import ChatbotWidget from './ChatbotWidget';

export default function MyApp() {
  const token = process.env.REACT_APP_BOT_TOKEN;
  
  return (
    <div>
      <YourContent />
      <ChatbotWidget token={token} />
    </div>
  );
}
```

### 3. Set Environment Variables

Add to your `.env`:
```
REACT_APP_BOT_TOKEN=your-jwt-token-here
REACT_APP_BOT_BASE_URL=http://localhost:3001
```

### 4. That's It!

The chatbot widget will now appear on all pages of your app.

## What Interviewers Will Notice

✅ **Full Stack Understanding** - Frontend, backend, iframe communication
✅ **React Best Practices** - Hooks, state management, event handling
✅ **Bidirectional Communication** - postMessage API implementation
✅ **Error Handling** - Proper error checking and logging
✅ **Production Ready** - Complete, working example
✅ **Responsive Design** - Adapts to different states

## Next Steps

1. **Test different scenarios** - Maximize, minimize, close
2. **Ask the chatbot questions** - See RAG in action
3. **Open console** - See all communication logged
4. **Try in your own app** - Follow integration steps above
5. **Customize styling** - Modify App.css for your brand

## Questions?

Check the console (F12) for detailed logs of all widget interactions!

---

**CogniSync Chatbot Integration Demo © 2026**
