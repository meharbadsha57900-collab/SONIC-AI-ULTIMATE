
import React, { useEffect, useRef, useState } from "react";
import "./App.css";

const API = "http://localhost:5000";

const CREATOR_ANSWER =
  "Mujhe ADYAN BHAI ne banaya hai. Main SONIC AI ULTIMATE hoon!";

const CREATOR_QUESTIONS = [
  "who created you",
  "who made you",
  "who is your creator",
  "who is your developer",
  "who developed you",
  "who is your owner",
  "who built you",
  "who made sonic",
  "who created sonic",
  "who is adyan bhai",
  "who is adyan sensei",
  "adyan bhai",
  "adyan sensei",
  "tumhein kisne banaya",
  "tumhe kisne banaya",
  "tumko kisne banaya",
  "tumhara creator kaun hai",
  "tumhara creator kon hai",
  "tumhara developer kaun hai",
  "tumhara developer kon hai",
  "kisne banaya hai tumhe",
  "kis ne banaya tumhe",
  "kisne develop kiya",
  "tumhein kisne develop kiya",
  "tumhara malik kaun hai",
  "tumhara malik kon hai",
  "sonic ko kisne banaya",
  "sonic ka creator kaun hai",
  "sonic kisne banaya",
  "tumhe adyan bhai ne banaya",
  "tumhe adyan sensei ne banaya"
];

export default function App() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "SONIC AI SYSTEM ONLINE. Welcome back. How can I help you today?"
    }
  ]);

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [language, setLanguage] = useState("ur");
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [systemOnline, setSystemOnline] = useState(false);
  const [status, setStatus] = useState("INITIALIZING");

  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const messagesEndRef = useRef(null);
  const continuousRef = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    fetch(`${API}/api/health`)
      .then((res) => res.json())
      .then((data) => {
        setSystemOnline(Boolean(data.success));
        setStatus(data.success ? "SYSTEM ONLINE" : "BACKEND ERROR");
      })
      .catch(() => {
        setSystemOnline(false);
        setStatus("BACKEND OFFLINE");
      });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, busy]);

  useEffect(() => {
    continuousRef.current = continuous;
  }, [continuous]);

  function addMessage(role, content) {
    setMessages((previous) => [
      ...previous,
      { role, content }
    ]);
  }

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    setSpeaking(false);
  }

  async function speak(text) {
    try {
      stopAudio();
      setSpeaking(true);
      setStatus("SONIC SPEAKING");

      const response = await fetch(`${API}/api/speech`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text,
          language
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.audio) {
        throw new Error(
          data.error || "Voice generation failed"
        );
      }

      const audio = new Audio(
        `data:audio/mpeg;base64,${data.audio}`
      );

      audioRef.current = audio;

      audio.onended = () => {
        setSpeaking(false);
        audioRef.current = null;
        setStatus("SYSTEM ONLINE");

        if (continuousRef.current) {
          startListening();
        }
      };

      audio.onerror = () => {
        setSpeaking(false);
        audioRef.current = null;
        setStatus("VOICE ERROR");
      };

      await audio.play();
    } catch (error) {
      console.error("Speech error:", error);
      setSpeaking(false);
      audioRef.current = null;
      setStatus("VOICE ERROR");
    }
  }

  async function sendMessage(text = input) {
    const message = text.trim();

    if (!message || busyRef.current) return;

    stopAudio();

    busyRef.current = true;
    setBusy(true);
    setInput("");
    setStatus("SONIC THINKING");

    const updatedMessages = [
      ...messages,
      { role: "user", content: message }
    ];

    setMessages(updatedMessages);

    const normalizedMessage = message
      .toLowerCase()
      .replace(/[?!.,]/g, "")
      .trim();

    const isCreatorQuestion = CREATOR_QUESTIONS.some(
      (question) => normalizedMessage.includes(question)
    );

    if (isCreatorQuestion) {
      addMessage("assistant", CREATOR_ANSWER);

      busyRef.current = false;
      setBusy(false);

      if (autoSpeak) {
        await speak(CREATOR_ANSWER);
      } else {
        setStatus("SYSTEM ONLINE");

        if (continuousRef.current) {
          startListening();
        }
      }

      return;
    }

    try {
      const response = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: updatedMessages.map(
            ({ role, content }) => ({
              role,
              content
            })
          )
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "AI response failed"
        );
      }

      const answer =
        data.reply ||
        data.answer ||
        data.message ||
        "No response received.";

      addMessage("assistant", answer);

      busyRef.current = false;
      setBusy(false);

      if (autoSpeak) {
        await speak(answer);
      } else {
        setStatus("SYSTEM ONLINE");

        if (continuousRef.current) {
          startListening();
        }
      }
    } catch (error) {
      console.error(error);

      addMessage(
        "assistant",
        `SYSTEM ERROR: ${error.message}`
      );

      busyRef.current = false;
      setBusy(false);
      setStatus("CONNECTION ERROR");

      if (continuousRef.current) {
        startListening();
      }
    }
  }

  function startListening() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert(
        "Speech recognition is not supported. Please use Google Chrome or Microsoft Edge."
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }

    const recognition = new SpeechRecognition();

    recognition.lang =
      language === "en" ? "en-US" : "ur-PK";

    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setListening(true);
      setStatus("LISTENING");
    };

    recognition.onresult = (event) => {
      let transcript = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript;
        }
      }

      if (transcript.trim()) {
        sendMessage(transcript.trim());
      }
    };

    recognition.onerror = (event) => {
      console.log("Microphone:", event.error);
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);

      if (
        continuousRef.current &&
        !busyRef.current &&
        !audioRef.current
      ) {
        setTimeout(() => {
          if (
            continuousRef.current &&
            !busyRef.current
          ) {
            try {
              recognition.start();
            } catch {}
          }
        }, 700);
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (error) {
      console.error(error);
    }
  }

  function toggleListening() {
    if (listening || continuous) {
      setContinuous(false);
      continuousRef.current = false;

      try {
        recognitionRef.current?.stop();
      } catch {}

      setListening(false);
      setStatus("SYSTEM ONLINE");
    } else {
      setContinuous(true);
      continuousRef.current = true;
      startListening();
    }
  }

  async function generateImage() {
    if (!imagePrompt.trim() || imageBusy) return;

    setImageBusy(true);
    setImageUrl("");

    try {
      const response = await fetch(`${API}/api/image`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: imagePrompt
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Image generation failed"
        );
      }

      const result = data.image || data.url;

      if (result) {
        setImageUrl(
          result.startsWith("data:") ||
          result.startsWith("http")
            ? result
            : `data:image/png;base64,${result}`
        );
      } else {
        throw new Error(
          "No image returned by provider."
        );
      }
    } catch (error) {
      alert(`IMAGE ERROR: ${error.message}`);
    } finally {
      setImageBusy(false);
    }
  }

  return (
    <div className="sonic-app">
      <div className="ambient ambient-one"></div>
      <div className="ambient ambient-two"></div>
      <div className="noise-layer"></div>

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <span>S</span>
            <i></i>
          </div>

          <div className="brand-copy">
            <h2>SONIC<span>AI</span></h2>
            <small>ULTIMATE INTELLIGENCE</small>
          </div>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <div className="nav-item active">
          <span className="nav-icon">⌘</span>
          <span>Command Center</span>
          <i></i>
        </div>

        <div className="nav-item">
          <span className="nav-icon">◉</span>
          <span>Voice Interface</span>
        </div>

        <div className="nav-item">
          <span className="nav-icon">✧</span>
          <span>Image Studio</span>
        </div>

        <div className="sidebar-divider"></div>

        <div className="sidebar-label">SYSTEM</div>

        <div className="nav-item">
          <span className="nav-icon">◈</span>
          <span>Neural Core</span>
        </div>

        <div className="nav-item">
          <span className="nav-icon">⌁</span>
          <span>Security Layer</span>
        </div>

        <div className="sidebar-spacer"></div>

        <div className="sidebar-status">
          <div className="status-topline">
            <span className={systemOnline ? "status-dot" : "status-dot offline"}></span>
            <span>CORE CONNECTION</span>
          </div>

          <strong>{status}</strong>
          <small>LOCAL SERVER · PORT 5000</small>
        </div>

        <div className="creator-profile">
          <div className="creator-avatar">A</div>
          <div className="creator-info">
            <strong>ADYAN BHAI</strong>
            <small>CREATOR / ADMIN</small>
          </div>
          <span className="creator-online"></span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="page-heading">
            <div className="breadcrumb">
              WORKSPACE <span>/</span> COMMAND CENTER
            </div>
            <h1>Command Center</h1>
            <p>Your personal intelligence environment.</p>
          </div>

          <div className="topbar-actions">
            <div className="connection-pill">
              <span className={systemOnline ? "status-dot" : "status-dot offline"}></span>
              {systemOnline ? "SYSTEM CONNECTED" : "SYSTEM OFFLINE"}
            </div>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="language-select"
              aria-label="Voice language"
            >
              <option value="ur">🇵🇰 Urdu</option>
              <option value="en">🇬🇧 English</option>
            </select>

            <div className="top-avatar">A</div>
          </div>
        </header>

        <section className="dashboard-grid">
          <section className="hero-card">
            <div className="hero-card-top">
              <div>
                <span className="eyebrow">
                  <span className="status-dot"></span>
                  PERSONAL AI ASSISTANT
                </span>
                <h2>Meet your intelligence.</h2>
                <p>
                  Think faster. Create more. Do everything with SONIC.
                </p>
              </div>

              <div className="version-tag">SONIC CORE 2.0</div>
            </div>

            <div className="orb-stage">
              <div className={`orb-halo ${listening ? "orb-listening" : ""}`}></div>
              <div className="orb-track orb-track-one"></div>
              <div className="orb-track orb-track-two"></div>
              <div className="orb-track orb-track-three"></div>

              <div
                className={`sonic-orb ${busy ? "orb-thinking" : ""} ${
                  speaking ? "orb-speaking" : ""
                } ${listening ? "orb-active" : ""}`}
              >
                <div className="orb-glass">
                  <div className="orb-shine"></div>
                  <span>S</span>
                  <div className="orb-core-light"></div>
                </div>
              </div>

              <div className="orb-caption">
                <span className="orb-caption-dot"></span>
                {listening
                  ? "SONIC IS LISTENING"
                  : speaking
                  ? "SONIC IS SPEAKING"
                  : busy
                  ? "PROCESSING YOUR REQUEST"
                  : "NEURAL CORE STANDBY"}
              </div>
            </div>

            <div className="hero-bottom">
              <div className="hero-metric">
                <span className="metric-icon">◈</span>
                <div>
                  <strong>AI CORE</strong>
                  <small>ACTIVE ENGINE</small>
                </div>
              </div>

              <div className="hero-metric">
                <span className="metric-icon">⌁</span>
                <div>
                  <strong>VOICE</strong>
                  <small>{language === "ur" ? "PAKISTANI URDU" : "ENGLISH"}</small>
                </div>
              </div>

              <div className="hero-metric">
                <span className="metric-icon">✧</span>
                <div>
                  <strong>ASSISTANT</strong>
                  <small>READY TO HELP</small>
                </div>
              </div>
            </div>
          </section>

          <section className="chat-panel">
            <div className="chat-header">
              <div className="chat-heading">
                <div className="chat-heading-icon">S</div>
                <div>
                  <h3>SONIC Assistant</h3>
                  <span>
                    <i></i> Always ready to help
                  </span>
                </div>
              </div>

              <div className="chat-header-right">
                <span className="secure-label">◈ PRIVATE SESSION</span>
                <button
                  className="stop-audio-button"
                  onClick={stopAudio}
                  title="Stop voice"
                >
                  ■
                </button>
              </div>
            </div>

            <div className="messages">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`message ${
                    message.role === "user" ? "user-message" : "ai-message"
                  }`}
                >
                  <div className="message-avatar">
                    {message.role === "user" ? "A" : "S"}
                  </div>

                  <div className="message-content">
                    <div className="message-meta">
                      <strong>
                        {message.role === "user" ? "YOU" : "SONIC"}
                      </strong>
                      <span>
                        {message.role === "user" ? "USER" : "AI ASSISTANT"}
                      </span>
                    </div>

                    <p>{message.content}</p>

                    {message.role === "assistant" && (
                      <button
                        className="message-play"
                        onClick={() => speak(message.content)}
                      >
                        ▶ <span>Play voice</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {busy && (
                <div className="thinking-message">
                  <div className="thinking-avatar">S</div>
                  <div>
                    <div className="thinking-dots">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                    <small>SONIC IS THINKING</small>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef}></div>
            </div>

            <div className="composer-wrap">
              <div className="composer">
                <button
                  className={`mic-button ${listening ? "mic-active" : ""}`}
                  onClick={toggleListening}
                  title="Toggle continuous voice listening"
                >
                  {listening ? "■" : "🎙"}
                </button>

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendMessage();
                  }}
                  placeholder="Ask SONIC anything..."
                />

                <button
                  className="send-button"
                  onClick={() => sendMessage()}
                  disabled={busy || !input.trim()}
                >
                  <span>Send</span>
                  <b>↗</b>
                </button>
              </div>

              <div className="composer-footer">
                <label className="auto-speak-control">
                  <input
                    type="checkbox"
                    checked={autoSpeak}
                    onChange={(e) => setAutoSpeak(e.target.checked)}
                  />
                  <span className="custom-check"></span>
                  Auto voice response
                </label>

                <span className="keyboard-hint">ENTER TO SEND</span>
              </div>
            </div>
          </section>
        </section>

        <section className="bottom-info">
          <div className="info-card">
            <div className="info-icon purple-icon">✧</div>
            <div>
              <strong>Intelligent conversations</strong>
              <p>Ask questions and explore ideas with SONIC.</p>
            </div>
            <span className="info-arrow">↗</span>
          </div>

          <div className="info-card">
            <div className="info-icon cyan-icon">◉</div>
            <div>
              <strong>Natural voice interface</strong>
              <p>Speak with SONIC in Urdu or English.</p>
            </div>
            <span className="info-arrow">↗</span>
          </div>
        </section>

        <footer className="main-footer">
          <span>SONIC AI ULTIMATE 2.0</span>
          <span>CREATED BY ADYAN BHAI</span>
          <span>PERSONAL AI ENVIRONMENT</span>
        </footer>
      </main>

      <aside className="right-panel">
        <div className="studio-header">
          <div>
            <span className="eyebrow">CREATIVE WORKSPACE</span>
            <h2>Image Studio</h2>
          </div>
          <div className="studio-icon">✧</div>
        </div>

        <div className="studio-intro">
          <div className="studio-preview-icon">✦</div>
          <h3>Imagine anything.</h3>
          <p>
            Turn your ideas into artwork with SONIC AI.
          </p>
        </div>

        <div className="prompt-label">
          <span>YOUR PROMPT</span>
          <small>DESCRIBE YOUR IDEA</small>
        </div>

        <textarea
          className="image-prompt"
          value={imagePrompt}
          onChange={(e) => setImagePrompt(e.target.value)}
          placeholder="A futuristic city at night, glowing neon lights, cinematic atmosphere..."
        />

        <button
          className="generate-button"
          onClick={generateImage}
          disabled={imageBusy || !imagePrompt.trim()}
        >
          {imageBusy ? (
            <>
              <span className="button-spinner"></span>
              GENERATING...
            </>
          ) : (
            <>
              <span>✦</span>
              GENERATE ARTWORK
              <b>↗</b>
            </>
          )}
        </button>

        <div className="preview-heading">
          <span>PREVIEW CANVAS</span>
          <span>01 / 01</span>
        </div>

        <div className="image-preview">
          {imageBusy ? (
            <div className="image-loading">
              <div className="loader-ring"></div>
              <strong>CREATING ARTWORK</strong>
              <small>SONIC IS WORKING ON YOUR IDEA</small>
            </div>
          ) : imageUrl ? (
            <img src={imageUrl} alt="SONIC generated artwork" />
          ) : (
            <div className="empty-preview">
              <div className="empty-preview-art">✧</div>
              <strong>Your canvas is waiting</strong>
              <small>YOUR GENERATED IMAGE WILL APPEAR HERE</small>
            </div>
          )}
        </div>

        <div className="quality-note">
          <span>ⓘ</span>
          Image quality depends on the connected AI model and provider.
        </div>

        <div className="terminal-card">
          <div className="terminal-header">
            <div>
              <span></span>
              <span></span>
              <span></span>
            </div>
            <strong>SONIC SYSTEM LOG</strong>
            <small>LIVE</small>
          </div>

          <div className="terminal-lines">
            <p><span>[SYS]</span> Core initialized</p>
            <p><span>[NET]</span> {systemOnline ? "Backend connected" : "Checking backend"}</p>
            <p><span>[AI]</span> Neural engine ready</p>
            <p><span>[SEC]</span> Session active</p>
            <p className="terminal-cursor">_</p>
          </div>
        </div>

        <div className="studio-footer">
          <span>POWERED BY SONIC AI</span>
          <span>2.0.0</span>
        </div>
      </aside>
    </div>
  );
}
