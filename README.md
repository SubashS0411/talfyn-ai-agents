<div align="center">
  <img src="frontend/public/talfynailogo.png" alt="Talfyn AI Logo" width="180" style="border-radius: 20px; box-shadow: 0 4px 14px rgba(0,0,0,0.15); margin-bottom: 25px;" />
  
  <h1>✨ Talfyn AI ✨</h1>
  <h3>The Next-Generation Autonomous Financial Operations Platform</h3>

  <p align="center">
    Empowering modern finance teams with advanced <b>Machine Learning</b>, <b>OCR</b>, and an <b>On-Device Local LLM Architecture</b> to achieve zero-touch accounting and real-time fraud detection.
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
    <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" />
    <img src="https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" />
    <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" />
    <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" />
    <img src="https://img.shields.io/badge/Ollama-000000?style=for-the-badge&logo=ollama&logoColor=white" />
  </p>
</div>

<br/>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li><a href="#-problem-statement">Problem Statement</a></li>
    <li><a href="#-the-solution">The Solution</a></li>
    <li><a href="#-core-features--modules">Core Features & Modules</a></li>
    <li><a href="#-system-architecture">System Architecture</a></li>
    <li><a href="#-security-and-privacy">Security and Privacy</a></li>
    <li><a href="#-api-endpoints">API Endpoints</a></li>
    <li><a href="#-setup--installation">Setup & Installation</a></li>
    <li><a href="#-about-the-creators">About the Creators</a></li>
  </ol>
</details>

---

## 🎯 Problem Statement
In today's fast-paced corporate environment, finance departments face enormous bottlenecks. Traditional financial operations—ranging from expense report approvals to vendor invoice processing and bank reconciliation—rely heavily on manual data entry and human oversight. 

---

## 💡 The Solution
**Talfyn AI** disrupts legacy financial systems by introducing a fully autonomous, Multi-Agent AI ecosystem. It acts as a digital accounting team that works 24/7.

By harnessing the power of **Optical Character Recognition (OCR)**, **Local Large Language Models (LLMs)**, and fine-tuned **Support Vector Machine (SVM)** classifiers, Talfyn AI is capable of instantly reading physical invoices, semantically evaluating human-written company policies, detecting subtle anomalies to prevent fraud, and reconciling raw bank feeds down to the exact database ledger entry.

---

## 🚀 Core Features & Modules

### 1. 🤖 Multi-Agent ML Processing Engine
Talfyn AI operates using specialized autonomous ML agents that handle distinct financial verticals deterministically:
- **Invoice Agent**: Extracts Vendor, Amount, and Dates from unstructured PDFs using PyTesseract/PyPDF2.
- **Expense Agent**: Evaluates employee submissions against complex policies using a fine-tuned SVM Classifier.
- **Fraud Agent**: Monitors all general ledger activity to detect anomalies using an Isolation Forest.
- **Reconciliation Agent**: Reconciles bank feeds to ledgers using TF-IDF and Cosine Similarity.

### 2. 🧠 Local LLM Intelligence Layer (Qwen3)
We utilize a local, privacy-first implementation of **Qwen3 (4B parameters)** via Ollama to provide human-readable intelligence on top of the deterministic ML decisions.
- Explains why an expense was rejected.
- Explains why a transaction was flagged as high-risk.
- Enhances raw OCR text into structured JSON.
- Provides a natural-language finance assistant for querying data.

**Crucial Safety Boundary:** The LLM *never* overrides deterministic ML decisions. It acts purely as an explanation and structured extraction layer.

---

## 🏗️ System Architecture

Talfyn AI follows a decoupled, Microservice-inspired Architecture:

1. **Client Interface (React.js)**: Highly responsive frontend utilizing custom glassmorphism design.
2. **Core Gateway (Node.js & Express)**: Handles User Authentication, API routing, and NoSQL DB.
3. **ML Inference Engine (FastAPI)**: Handles OCR, SVM, Isolation Forest, and TF-IDF.
4. **Local Intelligence (Ollama)**: Houses the `talfyn-qwen` model for localized LLM inference.

```mermaid
graph TD
    classDef engine fill:#10B981,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold
    classDef ai fill:#F59E0B,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold

    Node[Node.js Backend] --> Fast[FastAPI ML Engine]
    
    Fast --> SVM[SVM Policy Classifier]:::engine
    Fast --> IF[Isolation Forest Fraud]:::engine
    Fast --> TF[TF-IDF Reconciliation]:::engine
    Fast --> OCR[Tesseract OCR]:::engine
    
    SVM --> LLM[Local Qwen3 via Ollama]:::ai
    IF --> LLM
    TF --> LLM
    OCR --> LLM
    
    LLM --> Out[Explanation / Validation / JSON]
```

---

## 🔒 Security and Privacy

**Zero-Data-Leak Guarantee:** 
Talfyn AI is built for strict financial compliance. 
- **NO third-party LLM APIs** (like OpenAI, Anthropic, or Gemini) are used.
- All LLM inference is performed **locally on-device** using Ollama.
- Financial data never leaves the host machine.
- If Ollama is offline, the system degrades gracefully—the core ML engines (SVM, Isolation Forest, TF-IDF) continue making authoritative financial decisions without explanations.

---

## 📡 API Endpoints

The FastAPI Engine (Port 8001) exposes the following core intelligence routes:

### 1. Expense Policy Evaluation
**`POST /api/analyze/policy/explain`**
Evaluates an expense and provides an AI explanation.
*Request:* `{"category": "lunch", "amount": 4500, "policies": ["meal limit is 500"]}`
*Response:*
```json
{
  "decision": "REJECTED",
  "violations": ["Amount ₹4500 exceeds NLP-extracted limit of ₹500"],
  "explanation": "Your lunch expense of ₹4500 was rejected because it exceeds the company's meal allowance limit of ₹500."
}
```

### 2. Fraud Detection
**`POST /api/analyze/risk/explain`**
Detects anomalies via Isolation Forest and explains them via LLM.
*Response:*
```json
{
  "risk_level": "high",
  "findings": [{"title": "Anomalous Amount", "description": "Amount deviates from historical average."}],
  "explanation": "This transaction was flagged as high risk because the amount is significantly larger than typical historical payments to this vendor."
}
```

### 3. Bank Reconciliation
**`POST /api/reconcile/explain`**
Matches bank transactions to ledger entries via TF-IDF Cosine Similarity.
*Response:*
```json
{
  "matches": [{
    "confidence": 0.94,
    "explanation": "Transaction matched with 94% confidence based on description similarity and exact amount match."
  }]
}
```

### 4. Invoice Extraction
**`POST /api/extract/invoice/llm`**
Combines deterministic OCR with LLM JSON structuring.
*Response:*
```json
{
  "vendor_name": "ABC Tech",
  "total_amount": 1500.50,
  "currency": "INR",
  "extraction_method": "ocr+llm"
}
```

### 5. Finance Assistant
**`POST /api/assistant`**
On-device Q&A restricted to financial context only.

---

## ⚙️ Setup & Installation

### 1. Prerequisites
- Node.js (v18+)
- Python (v3.9+)
- MongoDB Atlas Account (or local instance)
- **Ollama** installed on your system (for local LLM capabilities)

### 2. Local LLM Setup (Ollama)
Install Ollama from [ollama.com](https://ollama.com). Once installed, build the custom `talfyn-qwen` model:
```bash
# Pull the base model
ollama pull qwen2.5-coder:3b

# Build the custom model using the provided Modelfile
ollama create talfyn-qwen -f Modelfile
```

### 3. Environment Configuration
Create a `.env` file in the root directory:
```env
MONGODB_URL=mongodb+srv://<user>:<pass>@cluster.mongodb.net/?appName=talfynai
PORT=8000
JWT_SECRET=your_super_secret_jwt_key_here

# Local Ollama Configuration
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=talfyn-qwen
OLLAMA_NUM_CTX=4096
OLLAMA_NUM_PREDICT=512
```

### 4. Booting the Application
We have provided an automated batch script that will install all dependencies and launch all three microservices simultaneously:
```bash
start.bat
```
*Note: ML Engine runs on `localhost:8001`, Node Server on `localhost:8000`, React App on `localhost:5173`.*

---

## 🎓 About the Creators

This platform was developed as a Final Year Capstone Project for the **Department of Artificial Intelligence and Data Science** during the academic year **2026 - 2027**.

<table align="center">
  <tr>
    <td align="center"><b>👨‍💻 Naresh D</b><br>Register No: 927623bad067</td>
    <td align="center"><b>👨‍💻 Ruthuvarshan E</b><br>Register No: 927623bad093</td>
    <td align="center"><b>👨‍💻 Subash S</b><br>Register No: 927623bad109</td>
  </tr>
</table>

### 👨‍🏫 Project Guidance
This research and development was conducted under the esteemed guidance of:
**Mr. M Jagannath**  
*Professor, Department of Artificial Intelligence and Data Science*

---
<p align="center">
  <i>Built with ❤️ by the Talfyn AI Team</i>
</p>
