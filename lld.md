# Low-Level Design : CogniSync Backend

| Doc Type | System design |
| ----- | :---- |
| Assigned person | [Abraham Jeron](mailto:abraham.jeron@kalvium.community) |
| Author | [Rohan Singh Jaglan](mailto:rohan.singh.s64@kalvium.community) |
| Date | 3 Oct 2025 |
| Review Status | [Anil Gulecha](mailto:anil@kalvium.community) Reviewed by Revcom   Overall approved. One quick suggestion \- I recommend using [next.js](http://next.js) as it’ll make implementation easy. |
| This document outlines the low-level design for the backend system of the CogniSync Assistant. The primary goal is to create a robust and scalable service that can receive document data from an Outline wiki ,process and store this data as vector embeddings in a PostgreSQL database, and expose an API for performing Retrieval Augmented Generation (RAG) to answer user queries. |  |

##   1\. Technology Stack

* Runtime**:** Bun  
* Database**:** PostgreSQL with pgvector extension (AWS RDS with client-provided credentials).  
* Vector Embeddings**:** Google Gemini Embedding Model  
* LLM Framework**:** LangChain.js  
* LLM(Chat Model): Google Gemini 2.5 Flash  
* ORM**:** Prisma

## 2\. Service Interfaces & Implementation Logic (CLI)

### The service is operated through a suite of CLI commands.  3.1. Data Synchronization: `bun run bot.js sync-outline`

* Purpose: To perform an intelligent, full synchronization between the Outline wiki and our database. It handles creating new documents, updating existing ones, and removing ones that have been deleted in Outline.  
* Implementation Deep Dive:  
  1. Fetch All Document Metadata from Outline:  
     * Make a `POST` request to the Outline API endpoint: `documents.list`.

*Note-\> All code block examples are taken from get outline documentation,*

```json
curl https://app.getoutline.com/api/documents.list \
  --request POST \
  --header 'Content-Type: application/json' \
  --header 'Authorization: Bearer YOUR_SECRET_TOKEN' \
  --data '{
  "offset": 0,
  "limit": 25,
  "sort": "updatedAt",
  "direction": "DESC",
  "collectionId": "",
  "userId": "",
  "backlinkDocumentId": "",
  "parentDocumentId": "",
  "template": true
}'
```

* This returns an array of document objects, each containing metadata like `id, title`, and `updatedAt`.

```json
{
  "data": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "collectionId": "123e4567-e89b-12d3-a456-426614174000",
      "title": "🎉 Welcome to Acme Inc",
      "fullWidth": true,
      "emoji": "🎉",
      "text": "…",
      "urlId": "hDYep1TPAM",
      "collaborators": [
        {
          "name": "Jane Doe",
          "avatarUrl": "https://example.com",
          "email": "hello@example.com",
          "role": "admin",
          "isSuspended": true,
          "lastActiveAt": "2025-10-06T10:46:50.222Z",
          "createdAt": "2025-10-06T10:46:50.222Z"
        }
      ],
      "pinned": true,
      "template": true,
      "templateId": "123e4567-e89b-12d3-a456-426614174000",
      "revision": 1,
      "createdAt": "2025-10-06T10:46:50.222Z",
      "createdBy": {
        "name": "Jane Doe",
        "avatarUrl": "https://example.com",
        "email": "hello@example.com",
        "role": "admin",
        "isSuspended": true,
        "lastActiveAt": "2025-10-06T10:46:50.222Z",
        "createdAt": "2025-10-06T10:46:50.222Z"
      },
      "updatedAt": "2025-10-06T10:46:50.222Z",
      "updatedBy": {
        "name": "Jane Doe",
        "avatarUrl": "https://example.com",
        "email": "hello@example.com",
        "role": "admin",
        "isSuspended": true,
        "lastActiveAt": "2025-10-06T10:46:50.222Z",
        "createdAt": "2025-10-06T10:46:50.222Z"
      },
      "publishedAt": null,
      "archivedAt": "2025-10-06T10:46:50.222Z",
      "deletedAt": null
    }
  ],
  "policies": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "abilities": {
        "read": true,
        "update": true,
        "delete": false
      }
    }
  ],
  "pagination": {
    "offset": 0,
    "limit": 25
  }
}
```

  2. Fetch All Document IDs from Our Database:  
     * Execute a Prisma query: `prisma.document.findMany({ select: { outlineDocId: true, documentUpdatedAt:true} }).`  
     * Store this list of existing documents in memory for quick lookups.  
  3. Process Creates and Updates:  
     * Iterate through the list of documents fetched from Outline.  
     * For each Outline document, check if its `id` exists in our list of DB documents.  
       * If it does not exist (Create): This is a new document.  
         * Call the documents.info endpoint with the `id` to get its full markdown text.  
         * Generate an embedding from the text.  
         * Note: Apply the `active` flag business rule (content \> 100 chars).  
         * Execute `prisma.document.create(...)` to insert the new record.  
       * If it exists (Check for Update):  
         * Compare the `updatedAt` timestamp from Outline with the `documentUpdatedAt` from our database.  
         * If the Outline timestamp is newer, fetch the document's new content using `documents.info`, re-generate the embedding, and execute `prisma.document.update(...)`.  
         * *Note-\>Embeddings are re-generated only when document text changes*  
         * Note: Apply the `active` flag business rule (content \> 100 chars).  
         * If timestamps match, do nothing.  
  4. Process Deletes:  
     * After the create/update loop, we identify documents that have been deleted from Outline.  
     * Compare the list of all IDs from Outline with the list of all IDs in our database.  
     * Any `outlineDocId` in our database that was not in the `documents.list` response is an orphan record.  
     * Action:Instead of deleting records, perform a soft delete by marking them as inactive.  
       \-Execute:

```json
await prisma.document.updateMany({
  where: { outlineDocId: { in: orphanIds } },
  data: { deleted: true },
})
```

     Schema Update: Added a deleted: Boolean @default(false) field in the  Document model to support soft deletes.

### 3.2. Manual Document Fetch: `bun run bot.js —-fetch-doc “some-doc-id”`

* Purpose: A utility command to fetch and store a single, specific document from Outline on demand.  
* Execution Logic:  
  1. Parse the `id` from the command line, which should be a valid Outline document ID.  
  2. Make a `POST` request to the Outline `documents.info` endpoint, providing the ID.

```json
curl https://app.getoutline.com/api/documents.info \
  --request POST \
  --header 'Content-Type: application/json' \
  --header 'Authorization: Bearer YOUR_SECRET_TOKEN' \
  --data '{
  "id": "",
  "shareId": ""
}'

```

  3. If the document is found, Outline returns its full content (`text`) and metadata (`title, updatedAt`, etc.).

```json
{
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "collectionId": "123e4567-e89b-12d3-a456-426614174000",
    "title": "🎉 Welcome to Acme Inc",
    "fullWidth": true,
    "emoji": "🎉",
    "text": "…",
    "urlId": "hDYep1TPAM",
    "collaborators": [
      {
        "id": "123e4567-e89b-12d3-a456-426614174000",
        "name": "Jane Doe",
        "avatarUrl": "https://example.com",
        "email": "hello@example.com",
        "role": "admin",
        "isSuspended": true,
        "lastActiveAt": "2025-10-06T10:46:50.222Z",
        "createdAt": "2025-10-06T10:46:50.222Z"
      }
    ],
    "pinned": true,
    "template": true,
    "templateId": "123e4567-e89b-12d3-a456-426614174000",
    "revision": 1,
    "createdAt": "2025-10-06T10:46:50.222Z",
    "createdBy": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "Jane Doe",
      "avatarUrl": "https://example.com",
      "email": "hello@example.com",
      "role": "admin",
      "isSuspended": true,
      "lastActiveAt": "2025-10-06T10:46:50.222Z",
      "createdAt": "2025-10-06T10:46:50.222Z"
    },
    "updatedAt": "2025-10-06T10:46:50.222Z",
    "updatedBy": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "Jane Doe",
      "avatarUrl": "https://example.com",
      "email": "hello@example.com",
      "role": "admin",
      "isSuspended": true,
      "lastActiveAt": "2025-10-06T10:46:50.222Z",
      "createdAt": "2025-10-06T10:46:50.222Z"
    },
    "publishedAt": null,
    "archivedAt": "2025-10-06T10:46:50.222Z",
    "deletedAt": null
  },
  "policies": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "abilities": {
        "read": true,
        "update": true,
        "delete": false
      }
    }
  ]
}
```

  4. Print the fetched markdown content to the console as a success confirmation.

### 3.3. Conversational Query:  *Below are three proposed approaches for handling conversational queries.*  ***Important Note**: We will proceed with **Approach 3.3.1 (CLI Approach)** for the initial implementation due to its straightforward nature. The other two approaches are documented here for consideration in future development as the system evolves.*  *The two main strategies for future state management are:*

1. ***Frontend-Managed State:** The client application (e.g., a web browser) would be responsible for maintaining the conversation history.*  
2. ***Backend-Managed State**: The server and database would handle the storage and retrieval of the conversation history.*

### *A decision on which future approach to adopt will be made after the initial CLI implementation is complete.*

### 

### *Note \-\> All ChatMessage will be stored in AWS RDS(Postgres Sql)*  3.3.1. CLI Approach`:`

```
bun run bot.js -—query “...”
```

* Purpose: The primary interface for testing the conversational RAG capabilities of the service. It simulates a stateful chat session using a local `conversation.json` file. *\[Example in 3.3.3\]*  
* Execution Logic \[For CLI, testing\]:  
  1. The command reads a local `conversation.json` file to load the existing message history.  
  2. It appends the new user query from the `--query` argument to the message list.  
  3. It performs the RAG process: it generates an embedding for the latest query, runs a vector search to find the best source `Document`, and retrieves its content.  
  4. It constructs a prompt for the Gemini Chat Model, providing the entire conversation history plus the newly retrieved document as context.  
  5. It appends the LLM's response to the message list.  
  6. Finally, it overwrites the `conversation.json` file with the complete, updated conversation history.  
* *NOTE-\> CLI uses a local conversation.json to simulate Backend-Managed State for early testing.*

3.3.2. **Frontend-Managed State**

* Frontend: Keeps conversation state itself (in `sessionStorage` / local JSON).  
* Flow:  
  1. User query → sent to backend with sessionId (if available).  
  2. Backend → predicts response (stateless).  
  3. Frontend → appends both user query \+ backend response into local JSON.

### 3.3.3**. Backend-Managed State (Main Purpose)**

Backend is the **source of truth** in this method.

#### **Step 1\.** New Session

* Frontend: Sends query with `sessionId: null`.  
* Backend:  
  * Creates new `ChatSession` row → generates unique `sessionId`.  
  * Saves two `ChatMessage` rows (user \+ assistant).   
  * Sample [conversation.js](http://conversation.js):

```json
{
  "messages": [
    {
      "role": "user",
      "content": "What is your refund policy?",
          },
    {
      "role": "assistant",
      "answer": "Refunds are available within 30 days.",
      "sourceDoc": {
        "id": "doc_12345",
	  "docName":"xyz"
              }
    },
    {
      "role": "user",
      "query": "Can I get it in cash?",
      "sourceDoc": {
        "id": "doc_67890",
        "content": "All refunds are processed via the original payment method."
      }
    },
    {
      "role": "assistant",
      "content": "Refunds are processed to your original payment method.",
      "sourceDoc": {
        "id": "doc_67890",
        "content": "All refunds are processed via the original payment method."
      }
    }
  ]
}

```

  * Returns `{ answer, doc, sessionId }`.  
* Frontend: Stores `sessionId` in browser storage.

  #### **Step 2\. Continuing Session**

* Frontend: Sends query with existing `sessionId`.  
* Backend:  
  * Looks up chat history via `ChatSession` \+ `ChatMessage`.  
  * Runs RAG with history context.  
  * Saves two new `ChatMessage` rows (user \+ assistant).  
  * Returns `{ answer, doc, sessionId }`.  
* Frontend: Keeps reusing the same `sessionId` until cleared.

  #### **Step 3\. Closing Session**

* If frontend clears storage (tab close or logout): sessionId lost → new session starts next time. Once a session is lost then no retrieval.  
  Note: To delete stored sessions or messages, we need to explicitly clear them from the database. If deletion is required, refer to the methods described in Section 5\.

3\. Database Schema

We will use Prisma ORM for schema management and migrations. Documents will not be chunked; the entire document from Outline will be converted into a single vector and stored.

Drawsql Diagram:  
Link-[https://drawsql.app/teams/kalviumlabs-1/diagrams/updateddiagram](https://drawsql.app/teams/kalviumlabs-1/diagrams/updateddiagram)

![][image1]

Note-\> We were not able to give the data and time in the table for createdAt , updatedAt, right now in the table it’s timestamp.

Database Connection:  
The system will connect to AWS RDS using credentials shared with the Kalvium Labs team.

## **4\. Enhanced Architecture:** *Note: While the current implementation is CLI-focused, the core logic and database schema are designed for a production-ready, stateful API.*

* API Endpoint: `POST /api/chat`  
* Backend Responsibility: The backend will be the source of truth. It will receive a `query` and `sessionId`, retrieve the conversation history from the `ChatSession` and `ChatMessage` tables, perform the RAG process, save the new messages back to the database, and return the response.  
* Frontend Responsibility: A future frontend would only need to manage the `sessionId` and render the conversation based on API responses.

* *NOTE \-\>Session management is implicit in CLI mode; for API mode, sessionId will be managed internally and returned by backend when persisted to DB.*

Request JSON (new session case): 

```json
{
  "messages": [
    { "role": "user", "content": "What is your refund policy?" },
    { "role": "assistant", "content": "Refunds are available within 30 days." },
    { "role": "user", "content": "Can I get it in cash?" }
  ]
}
```

Response JSON (new session created):

```json
{
  "messages": [
    {
      "role": "user",
      "content": "What is your refund policy?",
      "sourceDoc": {
        "id": "doc_12345",
        "content": "Our refund policy allows refunds within 30 days of purchase."
      }
    },
    {
      "role": "assistant",
      "content": "Refunds are available within 30 days.",
      "sourceDoc": {
        "id": "doc_12345",
        "content": "Our refund policy allows refunds within 30 days of purchase."
      }
    },
    {
      "role": "user",
      "content": "Can I get it in cash?",
      "sourceDoc": {
        "id": "doc_67890",
        "content": "All refunds are processed via the original payment method."
      }
    },
    {
      "role": "assistant",
      "content": "Refunds are processed to your original payment method.",
      "sourceDoc": {
        "id": "doc_67890",
        "content": "All refunds are processed via the original payment method."
      }
    }
  ]
}
```

### Proposed Addition: JWT Token Verification (API Mode): 4.1 Authentication & Token Verification: Purpose:

* ### Ensure that only authorized clients can access API endpoints.

* ### Uses JWT tokens for stateless, secure verification.

### Flow:

1. ### Frontend:

   * ### Stores token (e.g., after login) in memory or localStorage.

   * ### Sends token in the Authorization header as Bearer \<token\> in all API requests.

2. Backend:  
   * A middleware verifyToken intercepts incoming requests.  
   * Reads token from header: Authorization: Bearer \<token\>.  
   * Verifies token using jwt.verify(token, JWT\_SECRET) (for now, a dummy secret can be used for testing).  
   * On success: attaches decoded token info to req.user.  
   * On failure: returns HTTP 401/403 error.

Example Middleware Logic (Node.js \+ Express):

```json
import jwt from 'jsonwebtoken';

export const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ message: 'No token provided' });

  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Invalid token format' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dummysecret');
    req.user = decoded;
    next();
  } catch (err) {
    console.error('JWT Error:', err);
    return res.status(403).json({ message: 'Token is invalid or expired' });
  }
};

```

### Integration with API Routes:

Apply verifyToken middleware to all protected endpoints, e.g., /api/chat:

```json
router.post('/chat', verifyToken, async (req, res) => {
//
});
```

Benefits:

* Ready for future upgrade to real user login flow.

Notes:

* Currently uses a dummy token for testing CLI → API transition.

* We will use process.env.JWT\_SECRET a environment-provided secret.  
* This design allows frontend to remain lightweight while backend ensures session and token integrity.

### **5\. Chat Storage Solutions:** **Note \-\>**This is for mvp only. We recommend going with PostgreSQL Table Additional 

1. **Stateless frontend, stateful backend \[***Going with this for MVP as per Revcom’s suggestion***\]**  
   * Frontend does not keep full history in `sessionStorage`.  
   * Only stores `sessionId`.  
   * On `/api/chat`, backend pulls full history from DB and returns updated conversation.  
   * When frontend clears storage (like tab close), `sessionId` is lost → user naturally starts a new session next time.  
     a) Pros:  
   * Lightweight & Fast  
   * Predictable State Reset \- When the tab closes or storage clears, session naturally resets — ideal for MVP simplicity.

                b)Cons:

   1) Backend-Dependent UX \-Every new chat message needs a server round-trip to retrieve the full updated history.

2. **PostgreSQL Table Additional**

@REVCOM should we keep the chat history or keep it? Please clarify.

2) **If we want to delete**  
   1) Add a dedicated column (e.g., `expires_at`) to `ChatSession` or `ChatMessage` tables.  
   2) Tracks when a session or message should expire.  
   3) Pros:  
      1) Storage Control \- Prevents DB from growing indefinitely as chats accumulate.  
   4) Cons:  
      1)  If the old chats disappear then it’s hard for users to revisit past interactions.  
3) **If we don't want to delete**   
   1) Don’t set expiry.