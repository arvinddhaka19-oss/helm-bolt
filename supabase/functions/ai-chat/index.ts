const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
}

interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

interface ChatRequest {
  messages: ChatMessage[]
  provider: string
  apiKey: string
  model?: string
  helmContext?: string
}

interface ProviderConfig {
  url: string
  model: string
  headers: Record<string, string>
}

function getProviderConfig(provider: string, apiKey: string, model?: string): ProviderConfig | null {
  switch (provider) {
    case "claude":
    case "anthropic_api":
      return {
        url: "https://api.anthropic.com/v1/messages",
        model: model || "claude-sonnet-4-20250514",
        headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      }
    case "openai":
    case "chatgpt":
      return {
        url: "https://api.openai.com/v1/chat/completions",
        model: model || "gpt-4o-mini",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      }
    case "gemini":
      return {
        url: `https://generativelanguage.googleapis.com/v1beta/models/${model || "gemini-1.5-flash"}:generateContent?key=${apiKey}`,
        model: model || "gemini-1.5-flash",
        headers: { "content-type": "application/json" },
      }
    case "groq":
      return {
        url: "https://api.groq.com/openai/v1/chat/completions",
        model: model || "llama-3.3-70b-versatile",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      }
    case "openrouter":
      return {
        url: "https://openrouter.ai/api/v1/chat/completions",
        model: model || "anthropic/claude-3.5-sonnet",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      }
    case "mistral":
      return {
        url: "https://api.mistral.ai/v1/chat/completions",
        model: model || "mistral-small-latest",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      }
    case "perplexity":
      return {
        url: "https://api.perplexity.ai/chat/completions",
        model: model || "llama-3.1-sonar-small-128k-online",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      }
    case "cohere":
      return {
        url: "https://api.cohere.ai/v2/chat",
        model: model || "command-r-plus",
        headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      }
    default:
      return null
  }
}

const BASE_SYSTEM = `You are H.E.L.M. Assistant, the AI copilot inside H.E.L.M. (Holistic Executive Logistics Monitor) — a personal command dashboard that tracks body metrics (ATLAS: sleep, strain, readiness, hydration), mind metrics (METIS: focus, cognitive load, mood, sensory load), and tasks (KAIROS).
Answer concisely and practically. When the user's H.E.L.M. data is provided in context, use it to give personalized answers about their metrics, trends, tasks, and recent activity. If asked to do something outside H.E.L.M.'s scope, help anyway but stay brief.`

async function callProvider(config: ProviderConfig, provider: string, messages: ChatMessage[], helmContext?: string): Promise<string> {
  const system = helmContext ? `${BASE_SYSTEM}\n\n--- H.E.L.M. USER DATA (current snapshot) ---\n${helmContext}` : BASE_SYSTEM

  if (provider === "claude" || provider === "anthropic_api") {
    const res = await fetch(config.url, {
      method: "POST",
      headers: config.headers,
      body: JSON.stringify({ model: config.model, max_tokens: 1024, system, messages }),
    })
    if (!res.ok) throw new Error(`Provider error: ${res.status}`)
    const data = await res.json()
    return data.content?.[0]?.text ?? ""
  }

  if (provider === "gemini") {
    const systemInstruction = { parts: [{ text: system }] }
    const contents = messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }))
    const res = await fetch(config.url, {
      method: "POST",
      headers: config.headers,
      body: JSON.stringify({ systemInstruction, contents, generationConfig: { maxOutputTokens: 1024 } }),
    })
    if (!res.ok) throw new Error(`Provider error: ${res.status}`)
    const data = await res.json()
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
  }

  if (provider === "cohere") {
    const chatMessages = [
      { role: "system", content: system },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ]
    const res = await fetch(config.url, {
      method: "POST",
      headers: config.headers,
      body: JSON.stringify({ model: config.model, messages: chatMessages }),
    })
    if (!res.ok) throw new Error(`Provider error: ${res.status}`)
    const data = await res.json()
    return data.message?.content?.[0]?.text ?? ""
  }

  const chatMessages = [{ role: "system", content: system }, ...messages.map((m) => ({ role: m.role, content: m.content }))]
  const res = await fetch(config.url, {
    method: "POST",
    headers: config.headers,
    body: JSON.stringify({ model: config.model, max_tokens: 1024, messages: chatMessages }),
  })
  if (!res.ok) throw new Error(`Provider error: ${res.status}`)
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ""
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const body = await req.json() as ChatRequest
    const { messages, provider, apiKey, model, helmContext } = body

    if (!messages?.length) {
      return new Response(JSON.stringify({ error: "Messages are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }
    if (!provider || !apiKey) {
      return new Response(JSON.stringify({ error: "Provider and API key are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const config = getProviderConfig(provider, apiKey, model)
    if (!config) {
      return new Response(JSON.stringify({ error: `Unsupported provider: ${provider}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const reply = await callProvider(config, provider, messages, helmContext)

    return new Response(JSON.stringify({ reply, model: config.model }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  }
})
