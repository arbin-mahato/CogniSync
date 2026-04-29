# CogniSync Chatbot – RAG-Powered Knowledge Assistant

A production-ready, retrieval-augmented generation (RAG) chatbot that integrates with CogniSync to provide intelligent, document-grounded responses. The bot synchronizes documents from Outline wiki, generates embeddings, and answers user queries with context from your knowledge base.

---

## 📋 Table of Contents

1. [Application Purpose](#application-purpose)
2. [Deployment Instructions](#deployment-instructions)
3. [Integration Guide](#integration-guide)
4. [Environment Variables](#environment-variables)
5. [Architecture](#architecture)

---

## 🎯 Application Purpose

The CogniSync Chatbot is an intelligent, context-aware assistant that:

- **Retrieves Knowledge** from Outline wiki using semantic search and vector embeddings
- **Generates Accurate Responses** grounded in your documentation (no hallucinations)
- **Integrates Seamlessly** into CogniSync via embedded iframe with JWT authentication
- **Scales Efficiently** with PostgreSQL + pgvector for embeddings and LLM-powered query optimization

**Key Features:**
- 🔍 **RAG Pipeline**: Query optimization → Vector search → LLM response generation
- 📚 **Automatic Sync**: Keeps your knowledge base updated with Outline documents
- 🔐 **Secure**: JWT token-based authentication for iframe embedding
- 📊 **Monitoring**: Health checks, session logging, and admin dashboard
- 🎨 **Customizable**: Configurable LLM models, chunking strategies, and response behavior

---

## 🚀 Deployment Instructions

### Prerequisites

- **PostgreSQL 14+** with pgvector extension
- **Node.js 20+** (or Bun runtime)
- **Outline Workspace** with API access
- **LLM API Key** (Google Gemini or OpenAI)
- **Environment Variables** configured (see below)

### Step 1: Database Setup

Run Prisma migrations to initialize the database schema:

```bash
npx prisma migrate deploy
```

This creates:
- `Document` table for storing Outline documents
- `DocumentChunk` table for embeddings and semantic search
- `ChatSession` and `ChatMessage` tables for conversation history
- `Eval` table for evaluation and testing
- pgvector indexes for efficient semantic search

### Step 2: Service Setup

#### Development (Local)
```bash
npm install
npm run dev
# Runs on http://localhost:3001
```

#### Production (Docker - Recommended)

Build and run the Docker image:
```bash
# Build the image
docker build -t cognisync-chatbot .

# Run with environment variables
docker run -d \
  -p 3001:3001 \
  --env-file .env \
  --name cognisync-bot \
  cognisync-chatbot
```

Or use Docker Compose for orchestration:
```yaml
# docker-compose.yml
version: '3.8'
services:
  chatbot:
    build: .
    ports:
      - "3001:3001"
    env_file:
      - .env
    restart: unless-stopped
```

Run with:
```bash
100: docker-compose up -d
```

Verify the service is running:
```bash
105: curl http://localhost:3001/api/health
```

### Step 3: Cron Job Setup – Document Synchronization

Set up a scheduled cron job to sync documents from Outline to your database. This keeps your knowledge base up-to-date.

**Using Docker to run sync:**

Run the sync command in a Docker container:
```bash
# One-time full sync (first deployment)
docker run --rm --env-file .env cognisync-chatbot npm run bot:prod -- outline2db --full

# Incremental sync (recommended for cron)
docker run --rm --env-file .env cognisync-chatbot npm run bot:prod -- outline2db
```

**Schedule with cron (every 6 hours):**

Add this to your crontab:
```bash
0 */6 * * * docker run --rm --env-file /path/to/.env cognisync-chatbot npm run bot:prod -- outline2db >> /var/log/cognisync-sync.log 2>&1
```

**Or use your platform's scheduler:**
- **AWS Lambda**: Use EventBridge to trigger the Docker image
- **Google Cloud Functions**: Use Cloud Run + Cloud Scheduler
- **Kubernetes**: Use CronJob resource to schedule sync pods
- **ECS**: Use EventBridge + ECS Scheduled Tasks

---

## 🔗 Integration Guide

To embed the CogniSync Chatbot in your application, visit the **Integration Dashboard**:

```
http://localhost:3001/parent
```

This page provides:
- 🔑 **JWT Token Generation**: Create secure tokens for your users
- 📖 **Code Snippets**: Ready-to-use React/HTML integration examples
- 🧪 **Test Controls**: Test different scenarios and configurations
- 📡 **State Monitoring**: Watch iframe messages and state changes in real-time

### Quick Integration Example

```jsx
// React Component
import { useEffect } from 'react';

export default function ChatbotContainer() {
  useEffect(() => {
    const setupChatbot = async () => {
      try {
        // Generate JWT token from your backend
        const response = await fetch('/api/generate-token', {
          method: 'POST',
          body: JSON.stringify({ userId: '123', email: 'user@example.com' })
        });
        const { token: jwtToken } = await response.json(); // Assuming API returns { token: '...' }

        // Create iframe with JWT token
        const iframe = document.createElement('iframe');
        iframe.src = `https://your-chatbot.com/b/${jwtToken}`;
        iframe.style.cssText = `
          position: fixed;
          bottom: 1rem;
          right: 1rem;
          width: 24rem;
          height: 32rem;
          border: none;
          border-radius: 0.5rem;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
          z-index: 50;
        `;
        document.body.appendChild(iframe);
      } catch (error) {
        console.error('Failed to setup chatbot:', error);
      }
    };

    setupChatbot();
  }, []);

  return null;
}
```

👉 **For detailed integration instructions**, visit `/parent` on your deployed instance.

---

## ⚙️ Environment Variables

### Database Configuration
```bash
DATABASE_URL="postgresql://user:password@host:5432/database?sslmode=require"
```

### Outline API Configuration
```bash
OUTLINE_BASE_URL="https://your-workspace.getoutline.com"
OUTLINE_API_KEY="ol_api_xxxxx"
OUTLINE_COLLECTION_ID="xxxxx"
```

### LLM Configuration (Chat & Query Optimization)
```bash
LLM_PROVIDER="google"  # or "openai"
LLM_MODEL_NAME="gemini-2.5-flash-lite"
LLM_ENDPOINT="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
LLM_API_KEY="AIzaSy..."
```

### Embeddings Configuration
```bash
GOOGLE_API_KEY="AIzaSy..."  # For Google embeddings
EMBEDDING_MODEL="text-embedding-3-small"
EMBEDDING_DIMENSIONS="768"
```

### Chunking Strategy
```bash
CHUNKING_STRATEGY="markdown"  # "asis", "markdown", or "llm"
CHUNKING_SIZE="8000"
CHUNKING_OVERLAP="100"
CHUNKING_LLM_MIN="600"
CHUNKING_LLM_MAX="8000"
```

### Application Settings
```bash
COMPANY_NAME="CogniSync"
RESPONSE_LANGUAGE="English"
MAX_RESPONSE_WORDS="500"
RAG_HISTORY_MESSAGES="20"
RAG_COUNT="5"
RAG_CONTENT_SIZE="100000"
ACTIVE_MIN_CHARS="100"
```

### Authentication
```bash
JWT_SECRET="your-strong-random-secret-key"
ADMIN_PASSWORD="your-admin-password"
```

### Monitoring & Logging
```bash
NODE_ENV="production"
LOG_LEVEL="info"
CHAT_SESSION_LOGGER="true"  # Log chat sessions for analytics
```

See `.env.example` for a complete template.

---

## 🏗️ Architecture

### Technology Stack
- **Runtime**: Node.js 20+ / Bun
- **Framework**: Next.js 15+ (React)
- **Database**: PostgreSQL with pgvector extension
- **Vector Embeddings**: Google Gemini or OpenAI
- **LLM**: Google Gemini 2.5 Flash or OpenAI GPT-4
- **ORM**: Prisma
- **Logging**: Pino

### RAG Pipeline Flow

1. **Query Optimization** → LLM generates optimized search query from user input
2. **Vector Search** → Find similar documents using semantic embeddings
3. **Response Generation** → LLM generates answer grounded in retrieved documents
4. **Session Logging** → Track interactions for analytics and debugging

### Database Schema

**Documents**: Outline documents synced from wiki
- `Document` → Full document records
- `DocumentChunk` → Chunked content with embeddings

**Chat**: Conversation history
- `ChatSession` → Session metadata
- `ChatMessage` → Individual messages

**Utilities**: Admin & monitoring
- `SyncHistory` → Sync operation logs
- `Eval` → Evaluation & testing records

---

## 📖 Additional Resources

- **Integration Dashboard**: `/parent` – Ready-to-use code snippets and JWT generation
- **Admin Panel**: `/admin` – Manage documents, view sync history, test chat
- **Health Check**: `/api/health` – Monitor service status
- **API Documentation**: See code comments in `src/app/api/`

---

## 🔧 Common Operations

### Development
```bash
npm run dev
```

### Production (Docker)
```bash
# Build the image
docker build -t cognisync-chatbot .

# Run the container
docker run -d -p 3001:3001 --env-file .env cognisync-chatbot

# View logs
docker logs -f <container-id>

# Stop the container
docker stop <container-id>
```

### Database Operations
```bash
# Run migrations (from host or inside container)
docker run --rm --env-file .env cognisync-chatbot npx prisma migrate deploy

# Open Prisma Studio (development only)
npx prisma studio
```

### CLI Commands (for testing/admin)
```bash
# Sync documents from Outline
docker run --rm --env-file .env cognisync-chatbot npm run bot:prod -- outline2db

# List documents
docker run --rm --env-file .env cognisync-chatbot npm run bot:prod -- dblist

# Test chat
docker run --rm --env-file .env cognisync-chatbot npm run bot:prod -- chat --file conversation.json
```

---

**Questions?** Check `/parent` for integration help or review the inline code documentation.
