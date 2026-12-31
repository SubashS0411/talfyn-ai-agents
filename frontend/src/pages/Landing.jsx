/* Landing.jsx — Talfyn AI Landing Page (React Component) */
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

export function Landing() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  /* ---- Particle canvas ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let W, H, particles = [], raf;

    const resize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['rgba(99,102,241,', 'rgba(14,165,233,', 'rgba(6,182,212,'];
    const rand = (a, b) => a + Math.random() * (b - a);

    const init = () => {
      particles = [];
      const n = Math.min(120, Math.floor(W * H / 12000));
      for (let i = 0; i < n; i++)
        particles.push({ x: Math.random() * W, y: Math.random() * H, vx: rand(-0.22, 0.22), vy: rand(-0.22, 0.22), r: rand(1, 2.5), c: colors[Math.floor(Math.random() * 3)], a: rand(0.2, 0.7) });
    };
    init();

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const p = particles[i], q = particles[j];
          const dx = p.x - q.x, dy = p.y - q.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 130) { ctx.strokeStyle = `rgba(99,102,241,${(1 - d / 130) * 0.07})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
      }
      for (const p of particles) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = p.c + p.a + ')'; ctx.fill();
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      }
      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => { window.removeEventListener('resize', resize); cancelAnimationFrame(raf); };
  }, []);

  /* ---- Scroll reveal ---- */
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('lp-visible'); observer.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.lp-reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  /* ---- Navbar scroll ---- */
  useEffect(() => {
    const nav = document.getElementById('lp-nav');
    const handler = () => nav?.classList.toggle('lp-scrolled', window.scrollY > 40);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const barData = [42, 65, 38, 81, 55, 92, 73]; // kept same
  const barColors = ['#6366f1', '#0ea5e9', '#6366f1', '#06b6d4', '#0ea5e9', '#f59e0b', '#6366f1'];

  return (
    <div className="lp-root">
      <canvas ref={canvasRef} className="lp-canvas" />
      <div className="lp-grid-overlay" />

      {/* NAV */}
      <nav id="lp-nav" className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#" className="lp-nav-logo">
            <img src="/talfynailogo.png" alt="Talfyn AI Logo" />
            <span>Talfyn<em>AI</em></span>
          </a>
          <ul className="lp-nav-links">
            <li><a href="#lp-features">Features</a></li>
            <li><a href="#lp-agents">AI Agents</a></li>
            <li><a href="#lp-security">Security</a></li>
            <li><a href="#lp-stack">Tech Stack</a></li>
            <li><a href="#lp-team">Team</a></li>
            <li><button className="lp-nav-cta" onClick={() => navigate('/login')}>Launch App →</button></li>
          </ul>
        </div>
      </nav>

      {/* HERO */}
      <section className="lp-hero">
        <div className="lp-container">
          <div className="lp-hero-content">
            <div className="lp-hero-left">
              <div className="lp-reveal lp-hero-tag"><span className="lp-tag">Final Year Capstone · 2026–2027</span></div>
              <h1 className="lp-reveal lp-hero-title">
                Autonomous Finance,<br />
                <span className="lp-gradient-text">Powered by AI Agents</span>
              </h1>
              <p className="lp-reveal lp-hero-subtitle">
                Talfyn AI is a next-generation financial operations platform deploying specialized Multi-Agent ML for zero-touch accounting, real-time fraud detection, and on-device LLM intelligence — without sending your data to the cloud.
              </p>
              <div className="lp-reveal lp-hero-cta-group">
                <button className="lp-btn-primary" onClick={() => navigate('/login')}>⚡ Launch Platform</button>
                <a href="#lp-features" className="lp-btn-ghost">Explore Features ↓</a>
              </div>
              <div className="lp-reveal lp-hero-stats">
                <div><div className="lp-stat-val">4</div><div className="lp-stat-label">AI Agents</div></div>
                <div><div className="lp-stat-val">100%</div><div className="lp-stat-label">On-device LLM</div></div>
                <div><div className="lp-stat-val">≥94%</div><div className="lp-stat-label">Match Confidence</div></div>
                <div><div className="lp-stat-val">0</div><div className="lp-stat-label">Cloud API Calls</div></div>
              </div>
            </div>

            <div className="lp-reveal lp-hero-visual">
              <div className="lp-float-card lp-float-1">
                <div className="lp-fc-label">Fraud Flagged</div>
                <div className="lp-fc-val lp-gold">⚠ ₹84,200</div>
                <div className="lp-fc-sub">Anomaly detected · 3s ago</div>
              </div>
              <div className="lp-float-card lp-float-2">
                <div className="lp-fc-label">Reconciliation</div>
                <div className="lp-fc-val lp-teal">94% Match</div>
                <div className="lp-fc-sub">TF-IDF · Cosine Similarity</div>
              </div>
              <div className="lp-dash-card">
                <div className="lp-dash-topbar">
                  <div className="lp-dot lp-dot-r" /><div className="lp-dot lp-dot-y" /><div className="lp-dot lp-dot-g" />
                  <div className="lp-dash-url">talfyn.ai / dashboard</div>
                </div>
                <div className="lp-dash-body">
                  <div className="lp-metric-row">
                    {[['Invoices Today','127','green','↑ 12%'],['Flagged','3','red','High risk'],['Reconciled','₹2.4M','gold','94.2% match']].map(([l,v,c,s])=>(
                      <div key={l} className="lp-metric">
                        <div className="lp-metric-label">{l}</div>
                        <div className={`lp-metric-val lp-${c}`}>{v}</div>
                        <div className="lp-metric-sub">{s}</div>
                      </div>
                    ))}
                  </div>
                  <div className="lp-chart-area">
                    <div className="lp-chart-header">Expense Volume — Last 7 Days</div>
                    <div className="lp-chart-bars">
                      {barData.map((v, i) => (
                        <div key={i} className="lp-bar" style={{ height: v + '%', background: barColors[i], animationDelay: i * 100 + 'ms' }} />
                      ))}
                    </div>
                  </div>
                  <div className="lp-agent-list">
                    {[['🧾','Invoice Agent','ic-teal','ACTIVE','active'],['🛡','Fraud Agent','ic-pink','ALERT','alert'],['📊','Expense Agent','ic-blue','ACTIVE','active'],['🔄','Recon Agent','ic-gold','SYNCING','syncing']].map(([icon,name,ic,status,s])=>(
                      <div key={name} className="lp-agent-row">
                        <div className="lp-agent-name"><div className={`lp-agent-icon ${ic}`}>{icon}</div>{name}</div>
                        <div className={`lp-status-badge lp-${s}`}>{status}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="lp-marquee-section">
        <div className="lp-marquee-track">
          {['⚛ React.js','🟢 Node.js','🍃 MongoDB','🐍 Python FastAPI','🧠 Qwen3 LLM','🦙 Ollama','🔍 Tesseract OCR','📈 SVM Classifier','🌲 Isolation Forest','📐 TF-IDF Cosine','🐳 Docker','🔐 JWT Auth'].concat(['⚛ React.js','🟢 Node.js','🍃 MongoDB','🐍 Python FastAPI','🧠 Qwen3 LLM','🦙 Ollama','🔍 Tesseract OCR','📈 SVM Classifier','🌲 Isolation Forest','📐 TF-IDF Cosine','🐳 Docker','🔐 JWT Auth']).map((t,i)=>(
            <div key={i} className="lp-marquee-item">{t}</div>
          ))}
        </div>
      </div>

      {/* FEATURES */}
      <section id="lp-features" className="lp-section">
        <div className="lp-container">
          <div className="lp-reveal lp-section-header">
            <span className="lp-tag">Core Features</span>
            <h2 className="lp-section-title">One Platform. Four AI Agents.<br /><span className="lp-gradient-text">Infinite Precision.</span></h2>
            <p className="lp-section-sub">Every financial operation handled autonomously — deterministically, without human error.</p>
          </div>
          <div className="lp-bento-grid">
            {[
              {cls:'bc1', icon:'🧾', ic:'ic-teal', title:'Invoice Extraction OCR', desc:'PyTesseract & PyPDF2 extract vendor, amount, and dates from unstructured PDFs. Qwen3 LLM structures raw OCR text into clean JSON with 95%+ accuracy.'},
              {cls:'bc3', icon:'🛡️', ic:'ic-pink', title:'Fraud Detection', desc:'Isolation Forest monitors all general ledger activity and flags anomalous transactions in real-time — before they\'re processed.'},
              {cls:'bc3', icon:'📊', ic:'ic-gold', title:'Expense Policy AI', desc:'Fine-tuned SVM Classifier evaluates expense submissions against NLP-extracted company policy limits.'},
              {cls:'bc3', icon:'💬', ic:'ic-blue', title:'Finance Assistant', desc:'On-device Q&A chatbot powered by Qwen3. Answers finance queries with zero data leaving the host machine.'},
              {cls:'bc5', icon:'🧠', ic:'ic-teal', title:'Local LLM Intelligence', desc:'Qwen3 (4B params) runs on-device via Ollama. Explains rejections & anomalies — never overrides ML decisions. Pure explainability.'},
              {cls:'bc4', icon:'📡', ic:'ic-gold', title:'Microservice Architecture', desc:'React → Node.js → FastAPI → Ollama. Each service is independently scalable and Docker-containerized.'},
            ].map(({cls,icon,ic,title,desc})=>(
              <div key={title} className={`lp-reveal lp-bento-card ${cls}`}>
                <div className={`lp-bento-icon ${ic}`}>{icon}</div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="lp-section lp-dark-bg">
        <div className="lp-container">
          <div className="lp-reveal lp-section-header">
            <span className="lp-tag">How It Works</span>
            <h2 className="lp-section-title">From Raw Document to<br /><span className="lp-gradient-text">AI-Powered Decision</span></h2>
            <p className="lp-section-sub">Four automated steps, zero human bottlenecks.</p>
          </div>
          <div className="lp-timeline">
            {[['📄','Document Ingested','Invoice PDF submitted. OCR extracts all text fields deterministically.'],
              ['🤖','Agent Processes','Specialized ML agent (SVM, Isolation Forest, TF-IDF) evaluates and decides.'],
              ['🧠','LLM Explains','Qwen3 wraps the ML result in a human-readable explanation on-device.'],
              ['✅','Result Delivered','Approved, rejected, or flagged — with full audit trail and confidence score.']
            ].map(([emoji,title,desc])=>(
              <div key={title} className="lp-reveal lp-timeline-step">
                <div className="lp-step-num"><span className="lp-step-emoji">{emoji}</span></div>
                <h3 className="lp-step-title">{title}</h3>
                <p className="lp-step-desc">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AGENTS */}
      <section id="lp-agents" className="lp-section">
        <div className="lp-container">
          <div className="lp-reveal lp-section-header">
            <span className="lp-tag">AI Agents</span>
            <h2 className="lp-section-title">Meet the <span className="lp-gradient-text">Autonomous Team</span></h2>
            <p className="lp-section-sub">Four specialized agents working in parallel, each an expert in its own financial domain.</p>
          </div>
          <div className="lp-agents-grid">
            {[['🧾','ic-teal','Invoice Agent','Extracts Vendor, Amount, and Dates from unstructured PDFs using PyTesseract & PyPDF2, enriched by Qwen3 for clean JSON.','PyTesseract + OCR + LLM JSON'],
              ['📊','ic-gold','Expense Agent','Evaluates expense submissions against NLP-extracted company policies using a fine-tuned SVM classifier.','SVM Classifier + NLP Policy Parsing'],
              ['🛡️','ic-pink','Fraud Agent','Monitors all ledger activity to detect subtle anomalies using an unsupervised Isolation Forest on historical patterns.','Isolation Forest · Anomaly Detection'],
              ['🔄','ic-blue','Reconciliation Agent','Matches bank statement transactions to ledger entries using TF-IDF vectorization and Cosine Similarity.','TF-IDF + Cosine Similarity Engine'],
            ].map(([icon,ic,name,desc,model])=>(
              <div key={name} className="lp-reveal lp-agent-card">
                <div className={`lp-agent-avatar ${ic}`}>{icon}</div>
                <div>
                  <h3>{name}</h3>
                  <p>{desc}</p>
                  <span className="lp-agent-model">⚙ {model}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECURITY */}
      <section id="lp-security" className="lp-section lp-dark-bg">
        <div className="lp-container">
          <div className="lp-security-grid">
            <div className="lp-reveal">
              <span className="lp-tag" style={{marginBottom:'1rem',display:'inline-flex'}}>Security &amp; Privacy</span>
              <h2 className="lp-section-title" style={{textAlign:'left'}}>Zero-Data-Leak<br /><span className="lp-gradient-text">Guarantee</span></h2>
              <p className="lp-section-sub" style={{textAlign:'left',margin:'0 0 2rem'}}>Engineered for strict financial compliance. Every AI inference is local. Every byte stays on your machine.</p>
              <div className="lp-sec-features">
                {[['🚫','No Third-Party LLM APIs','No calls to OpenAI, Anthropic, Gemini, or any external AI service. Ever.'],
                  ['🔒','On-Device Inference Only','All LLM inference runs locally via Ollama. Financial data never traverses the internet.'],
                  ['🛡️','Graceful Offline Degradation','If Ollama is offline, the core ML engines continue making authoritative decisions autonomously.'],
                  ['🔑','JWT Authentication','Stateless, industry-standard auth with role-based access control across all microservices.'],
                ].map(([icon,title,desc])=>(
                  <div key={title} className="lp-sec-feat">
                    <div className="lp-sec-icon">{icon}</div>
                    <div><h4>{title}</h4><p>{desc}</p></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lp-reveal lp-shield-wrap">
              <div className="lp-shield-glow"><div className="lp-shield-icon">🔐</div></div>
            </div>
          </div>
        </div>
      </section>

      {/* TECH STACK */}
      <section id="lp-stack" className="lp-section">
        <div className="lp-container">
          <div className="lp-reveal lp-section-header">
            <span className="lp-tag">Tech Stack</span>
            <h2 className="lp-section-title">Built with <span className="lp-gradient-text">Best-in-Class</span> Technology</h2>
            <p className="lp-section-sub">A carefully chosen, battle-tested stack balancing intelligence, performance, and security.</p>
          </div>
          <div className="lp-tech-grid">
            {[
              ['⚛ Frontend',['React.js','Vite','React Router','Glassmorphism UI','Custom CSS Design System']],
              ['🟢 Backend',['Node.js','Express.js','MongoDB','JWT Auth','REST API']],
              ['🐍 ML Engine',['Python FastAPI','Scikit-learn SVM','Isolation Forest','TF-IDF / Cosine','PyTesseract OCR','PyPDF2']],
              ['🧠 Local AI',['Ollama','Qwen3 4B','talfyn-qwen Model','4096 ctx window']],
              ['🐳 Infrastructure',['Docker','Docker Compose','MongoDB Atlas','Multi-service Boot']],
              ['📐 Architecture',['Microservices','Multi-Agent ML','Event-Driven','Graceful Degradation','REST + FastAPI']],
            ].map(([title, badges]) => (
              <div key={title} className="lp-reveal lp-tech-group">
                <div className="lp-tech-title">{title}</div>
                <div className="lp-tech-badges">
                  {badges.map(b => <span key={b} className="lp-tech-badge">{b}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TEAM */}
      <section id="lp-team" className="lp-section lp-team-section">
        <div className="lp-container">
          <div className="lp-reveal lp-section-header">
            <span className="lp-tag">About the Creators</span>
            <h2 className="lp-section-title">Built by <span className="lp-gradient-text">AI &amp; Data Science</span> Engineers</h2>
            <p className="lp-section-sub">Final Year Capstone · Department of Artificial Intelligence and Data Science · 2026–2027</p>
          </div>
          <div className="lp-creators-grid">
            {[['Naresh D','927623BAD067'],['Ruthuvarshan E','927623BAD093'],['Subash S','927623BAD109']].map(([name,reg])=>(
              <div key={name} className="lp-reveal lp-creator-card">
                <div className="lp-creator-avatar">👨‍💻</div>
                <div className="lp-creator-name">{name}</div>
                <div className="lp-creator-reg">Reg: {reg}</div>
              </div>
            ))}
          </div>
          <div className="lp-reveal lp-guide-card">
            <div className="lp-guide-avatar">👨‍🏫</div>
            <div>
              <div className="lp-guide-label">Project Guidance</div>
              <div className="lp-guide-name">Mr. M Jagannath</div>
              <div className="lp-guide-dept">Professor · Department of AI &amp; Data Science</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="lp-section lp-cta-section">
        <div className="lp-container">
          <div className="lp-reveal lp-cta-box">
            <h2>Ready to Experience<br /><span className="lp-gradient-text">Autonomous Finance?</span></h2>
            <p>Launch Talfyn AI and watch four AI agents handle your financial operations — automatically, securely, and on-device.</p>
            <div className="lp-cta-btns">
              <button className="lp-btn-primary" onClick={() => navigate('/login')}>⚡ Launch Talfyn AI</button>
              <a href="#lp-features" className="lp-btn-ghost">📊 Explore Features</a>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div className="lp-footer-brand">
            <img src="/talfynailogo.png" alt="Talfyn AI" />
            <span>TalfynAI © 2026–2027</span>
          </div>
          <ul className="lp-footer-links">
            <li><a href="#lp-features">Features</a></li>
            <li><a href="#lp-agents">Agents</a></li>
            <li><a href="#lp-security">Security</a></li>
            <li><a href="#lp-team">Team</a></li>
          </ul>
          <div className="lp-footer-copy">Built with ❤️ by the Talfyn AI Team</div>
        </div>
      </footer>
    </div>
  );
}
