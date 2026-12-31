# SEIRA Go-Live Guide (`Seira-V4` + `RAG` + `KV Cache`)

## What is already done
- **Frontend UI + Voice:** `SEIRA` branding, animated `seira-avatar.gif`, Agent → Angel intro, short welcome, Tamil/IN humanized voice, mic + hands-free Voice mode, Super Admin **SEIRA Admin** tab.
- **Trained Model:** `Seira-V4` (**34/35 = 97.1%**, `5.88s` avg) in `jarvis/qlora/adapter/`.
- **Supabase SQL:** All 3 SQL files (`001`, `002`, `003`) applied.
- **Live RAG Vectors:** **51 chunks** embedded with **Gemini `gemini-embedding-001` (1536 dims)** and stored in `public.jarvis_rag_chunks`.

## Remaining external steps (manual — requires your account logins)
1. **Rotate leaked keys (2 min):**
   - Delete & recreate your Gemini API key at https://aistudio.google.com/apikey.
   - Delete & recreate your Supabase secret key in **Settings → API Keys**.
2. **Upload `Seira-V4` to Hugging Face (personal Gmail):**
   - Create private repo `saieliteindia/Seira-V4` (license: `apache-2.0`).
   - Upload the **6 files inside** `jarvis/qlora/adapter/`.
3. **Start `Seira-V4` + Prefix KV Cache server on RunPod / GPU host:**
   - Run `bash jarvis/qlora/vllm_deploy.sh` with `HF_TOKEN` set.
   - Copy the public endpoint URL: `https://YOUR_SERVER/v1/chat/completions`.
4. **Configure Vercel Environment Variables:**
   - Copy every variable name from `.env.example` into **Vercel → Settings → Environment Variables** (use your **new rotated keys**!).
5. **Deploy to GitHub → Vercel:**
   - Initialize/push `education-main/` (large `.safetensors` weights are ignored by `.gitignore`).
   - Vercel builds `frontend/` and connects `/api/jarvis` → Supabase pgvector RAG → `Seira-V4` vLLM (Prefix KV Cache) → SEIRA Voice Assistant!
