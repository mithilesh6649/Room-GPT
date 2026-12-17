# Room GPT

An AI that only knows the people in this room. Attendees scan a QR code and fill a short
form, and their profiles go into a vector database. On the big screen you ask
questions like *"Is room mein kisko React aata hai?"* and the AI answers with real names
from the room. A plain LLM can't do this, because it has never seen this data.

Built with **LangChain.js**, **Gemini** and **Pinecone**, on **Next.js**, deployable to **Vercel**.

| Page | Who uses it |
|---|---|
| `/` | Attendees, on their phones (opened from the QR code) |
| `/stage` | Projector, while people join: big QR code and the live name wall |
| `/ask` | Projector, Q&A: RAG on/off switch, answers, and every step of the search |
| `/learn` | Projector, explainer: the RAG steps and a live similarity playground |

Click any name tag (on `/stage` or `/ask`) to see that person's full 768-number vector.

After joining, each phone shows **"People most like you"**: the 3 closest profiles by vector
search (no LLM call). On `/ask`, the switch has four modes: **RAG on**, **RAG off**,
**Compare both**, and **Agent + tools**, where the LLM decides which tools to call
(`search_people`, `count_people_by`, `filter_people`) and every call is shown on screen.
`/learn` also has a **chunking visualizer** with chunk size and overlap sliders.

## Which workshop topic lives where

| Topic | File |
|---|---|
| LLM, temperature | `lib/ai.js` |
| Embedding model, 768-dimension embeddings | `lib/ai.js` |
| Documents and metadata | `lib/profile.js` |
| Chunking (`RecursiveCharacterTextSplitter`) | `lib/event.js` (splits `data/event.md`) |
| Vector DB, upsert, namespace, Top-K | `lib/store.js` |
| Similarity search, retriever | `lib/store.js` → `search()` |
| RAG: retrieval, augmentation, generation | `lib/rag.js` |
| System prompt, prompt template, chain (`prompt.pipe(model)`) | `lib/rag.js` |
| Hallucination, compared side by side with a plain LLM | `lib/rag.js` → `askWithoutData()` |
| Prompt-injection safety (attendee text is data, not instructions) | `lib/rag.js` system prompt |
| Tokens | Shown under every answer on `/ask` |
| Chunking, live (size and overlap sliders) | `app/api/chunk/route.js`, `/learn` |
| Tool calling, AI agent (`createAgent`, `tool`) | `lib/agent.js` |

## Run it on your computer

```bash
npm install
cp .env.example .env.local     # then put your GOOGLE_API_KEY in it
npm run setup                  # chunks + embeds data/event.md
npm run seed                   # optional: 12 made-up attendees for rehearsal
npm run dev                    # open http://localhost:3000/stage
```

Without `PINECONE_API_KEY`, vectors are saved in `.data/room-gpt.json`. That is fine for
practice, but phones can't reach `localhost`, so for the live session deploy to Vercel.

## Deploy to Vercel

1. Create a free Pinecone account at <https://app.pinecone.io> and copy the API key.
2. Add `PINECONE_API_KEY=...` to `.env.local`, then run `npm run setup` once.
   This creates the `room-gpt` index (768 dimensions, cosine) and loads the event notes.
3. Push this folder to GitHub. `.gitignore` already keeps `.env.local` and `kye` out.
4. On <https://vercel.com/new>, import the repo and add these environment variables:
   `GOOGLE_API_KEY` and `PINECONE_API_KEY`.
5. Deploy, then open `https://<your-app>.vercel.app/stage`. The QR code points at the deployed site.

## Before the session

- Optional: put the real agenda, venue and wifi details in `data/event.md` and run
  `npm run setup` again, so questions like "Lunch kab hai?" work. The sample text in that file
  is a placeholder; don't load it as-is.
- Rehearse with `npm run seed`, then remove the demo people with `npm run reset -- --demo`.
- After the session, delete everyone's data with `npm run reset`.

## Stage flow (about 10 minutes)

1. **`/stage`: show the QR code.** Give people 2 minutes to join and watch the name wall fill up.
   Click one name tag: "this is what the AI sees for you, 768 numbers."
2. **`/learn`: open the similarity playground.** Compare "React developer" with "Frontend engineer"
   and "I love cricket". Similar meaning gets a higher score. This is all search is doing.
3. **`/ask`: set the switch to RAG off** and ask "Is room mein kisko React aata hai?".
   The LLM has no idea who is here, and it may guess.
4. **Switch to RAG on** and ask again: real names, and they light up on the wall.
   Then use *Compare both* to show the two answers side by side.
5. **Walk down "How the answer was found"**: the question's vector → every person ranked by
   cosine similarity, with the Top-K cut line → the exact prompt the LLM received → the answer.
6. **Move the Top-K slider** down to 2 and ask "Pune se kaun aaya hai?" again. People below the
   cut line never reach the LLM, so they get missed. That is the retrieval trade-off.
7. **Ask for a team.** The LLM combines several retrieved profiles into one answer.
8. **Switch to Agent + tools** and ask "Which city has the most people, and who knows Laravel?".
   RAG can't count the whole room (it only sees Top-K). The agent calls `count_people_by` and
   `filter_people` itself, and each tool call and its result appear on screen.
9. **Back on `/learn`, drag the chunking sliders** to show how a long document is cut before embedding.

## Limits to know

- Gemini's free tier limits requests per minute. Joining uses 1 embedding call per person;
  each question uses 1 embedding + 1 or 2 LLM calls.
- Questions about *everyone* ("most common hobby?") only see the Top-K matches, not the
  whole room. Raise Top-K, or use this as a teaching moment about retrieval.
- `/stage` has no login. Anyone with the URL can ask questions, which spends your Gemini quota.
