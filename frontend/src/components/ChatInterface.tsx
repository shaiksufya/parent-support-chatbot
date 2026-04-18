import { useState, useRef, useEffect } from 'react'

interface Message {
  id: string
  role: 'user' | 'bot'
  content: string
  type?: string
}

const CHAT_SESSION_KEY = 'parent_chatbot_session'

function getOrCreateSessionId(): string {
  try {
    let id = sessionStorage.getItem(CHAT_SESSION_KEY)
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
          })
      sessionStorage.setItem(CHAT_SESSION_KEY, id)
    }
    return id
  } catch {
    return 'session-' + Date.now() + '-' + Math.random().toString(36).slice(2)
  }
}

const GREETING = "Hello! Welcome to the Parent Support Chatbot. I can help you check attendance, marks, CGPA, fee details, and academic updates. What would you like to check today?"

interface ChatInterfaceProps {
  apiBase: string
}

export default function ChatInterface({ apiBase }: ChatInterfaceProps) {
  const [chatSessionId, setChatSessionId] = useState(getOrCreateSessionId)
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'bot', content: GREETING }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  useEffect(() => { scrollToBottom() }, [messages])

  const sendMessage = async (text?: string) => {
    const msg = (text || input).trim()
    if (!msg || loading) return

    setInput('')
    setMessages(prev => [...prev, { id: Date.now().toString(), role: 'user', content: msg }])
    setLoading(true)

    try {
      const res = await fetch(`${apiBase}/chatbot/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, chatSessionId })
      })
      const data = await res.json().catch(() => ({}))
      let replyContent: string
      if (res.ok) {
        replyContent = data.reply || data.message || 'What would you like to check? Try: attendance, marks, CGPA, or fee status.'
      } else if (res.status === 401) {
        sessionStorage.removeItem(CHAT_SESSION_KEY)
        setChatSessionId(typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'session-' + Date.now())
        replyContent = data.message || 'Session expired or unauthorized. Please start a new conversation by sending a message above.'
      } else {
        replyContent = data.message || 'Unable to connect. Please ensure the backend is running (e.g. on port 3001).'
      }

      if (data.type === 'logout') {
        sessionStorage.removeItem(CHAT_SESSION_KEY)
        setChatSessionId(crypto.randomUUID())
        setMessages([{ id: '1', role: 'bot', content: GREETING }])
        setLoading(false)
        return
      }

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        content: replyContent,
        type: data.type
      }])
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        content: 'Connection error. Please try again.',
        type: 'error'
      }])
    } finally {
      setLoading(false)
    }
  }

  const quickActions = [
    'I want to check my child\'s attendance',
    'Show marks',
    'Check fee status',
    'Show CGPA',
    'Upcoming exams',
    'Faculty contacts'
  ]

  const formatContent = (content: string) => {
    const formatLine = (text: string) => {
      const parts: (string | JSX.Element)[] = []
      let rest = text
      let key = 0
      while (rest.length) {
        const boldStart = rest.indexOf('**')
        if (boldStart === -1) {
          if (rest) parts.push(rest)
          break
        }
        if (boldStart > 0) parts.push(rest.slice(0, boldStart))
        const boldEnd = rest.indexOf('**', boldStart + 2)
        if (boldEnd === -1) {
          parts.push(rest.slice(boldStart))
          break
        }
        parts.push(<strong key={key++}>{rest.slice(boldStart + 2, boldEnd)}</strong>)
        rest = rest.slice(boldEnd + 2)
      }
      return parts
    }
    return content.split('\n').map((line, i) => {
      if (line.startsWith('• ')) {
        return <div key={i} style={{ marginLeft: 16, marginBottom: 4 }}>• {formatLine(line.slice(2))}</div>
      }
      if (line.startsWith('_') && line.endsWith('_')) {
        return <em key={i} style={{ color: 'var(--text-muted)' }}>{line.slice(1, -1)}</em>
      }
      return <div key={i} style={{ marginBottom: 4 }}>{formatLine(line)}</div>
    })
  }

  return (
    <div className="chat-layout">
      <header className="chat-header">
        <h1>Parent Support Chatbot</h1>
        <p className="chat-subtitle">Your child's academic information at your fingertips</p>
      </header>

      <div className="chat-main">
        <div className="messages">
          {messages.map(m => (
            <div key={m.id} className={`message ${m.role}`}>
              <div className="message-avatar">
                {m.role === 'user' ? '👤' : '🤖'}
              </div>
              <div className="message-content">
                {m.role === 'bot' ? formatContent(m.content) : m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="message bot">
              <div className="message-avatar">🤖</div>
              <div className="message-content typing">
                <span></span><span></span><span></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="quick-actions">
          {quickActions.map(q => (
            <button key={q} onClick={() => sendMessage(q)} className="quick-btn">
              {q}
            </button>
          ))}
        </div>

        <div className="input-area">
          <input
            type="text"
            placeholder="Type your message... (e.g. Show attendance, Check fees)"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            disabled={loading}
          />
          <button onClick={() => sendMessage()} disabled={loading} className="send-btn">
            Send
          </button>
        </div>
      </div>

      <style>{`
        @keyframes typing {
          0%, 60%, 100% { opacity: 0.3; }
          30% { opacity: 1; }
        }
        .chat-layout {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: var(--bg-primary);
        }
        .chat-header {
          padding: 20px 24px;
          background: var(--bg-secondary);
          border-bottom: 1px solid var(--border);
          text-align: center;
        }
        .chat-header h1 {
          font-family: var(--font-display);
          font-size: 1.35rem;
          margin-bottom: 4px;
        }
        .chat-subtitle {
          font-size: 0.85rem;
          color: var(--text-muted);
        }
        .chat-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          max-width: 800px;
          width: 100%;
          margin: 0 auto;
          padding: 24px;
        }
        .messages {
          flex: 1;
          overflow-y: auto;
          padding-bottom: 16px;
        }
        .message {
          display: flex;
          gap: 12px;
          margin-bottom: 20px;
        }
        .message.user { flex-direction: row-reverse; }
        .message-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: var(--bg-tertiary);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          flex-shrink: 0;
        }
        .message.user .message-avatar { background: var(--accent-muted); }
        .message-content {
          max-width: 75%;
          padding: 14px 18px;
          border-radius: var(--radius);
          background: var(--bg-secondary);
          border: 1px solid var(--border);
          line-height: 1.6;
          font-size: 0.95rem;
        }
        .message.user .message-content {
          background: var(--accent);
          border-color: var(--accent);
          color: white;
        }
        .message-content strong { display: inline; }
        .typing span {
          display: inline-block;
          width: 6px;
          height: 6px;
          background: var(--text-muted);
          border-radius: 50%;
          margin: 0 2px;
          animation: typing 1.4s infinite;
        }
        .typing span:nth-child(2) { animation-delay: 0.2s; }
        .typing span:nth-child(3) { animation-delay: 0.4s; }
        .quick-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 16px;
        }
        .quick-btn {
          padding: 8px 14px;
          background: var(--bg-tertiary);
          color: var(--text-secondary);
          border: 1px solid var(--border);
          border-radius: 20px;
          font-size: 0.8rem;
        }
        .quick-btn:hover {
          background: var(--accent-muted);
          color: var(--accent);
          border-color: var(--accent);
        }
        .input-area {
          display: flex;
          gap: 12px;
        }
        .input-area input {
          flex: 1;
          padding: 14px 18px;
          background: var(--bg-secondary);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          color: var(--text-primary);
          font-size: 1rem;
        }
        .input-area input:focus {
          outline: none;
          border-color: var(--accent);
        }
        .send-btn {
          padding: 14px 24px;
          background: var(--accent);
          color: white;
          border: none;
          border-radius: var(--radius);
          font-weight: 600;
        }
        .send-btn:hover:not(:disabled) {
          background: var(--accent-hover);
        }
        .send-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}
