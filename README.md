<div align="center">
  <img src="frontend/public/talfynailogo.png" alt="Talfyn AI Logo" width="180" style="border-radius: 20px; box-shadow: 0 4px 14px rgba(0,0,0,0.15); margin-bottom: 25px;" />
  
  <h1>✨ Talfyn AI ✨</h1>
  <h3>The Next-Generation Autonomous Financial Operations Platform</h3>

  <p align="center">
    Empowering modern finance teams with advanced <b>Machine Learning</b>, <b>OCR</b>, and <b>Multi-Agent Architectures</b> to achieve zero-touch accounting and real-time fraud detection.
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
    <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" />
    <img src="https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" />
    <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" />
    <img src="https://img.shields.io/badge/scikit_learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white" />
    <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" />
  </p>
</div>

<br/>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li><a href="#-problem-statement">Problem Statement</a></li>
    <li><a href="#-the-solution">The Solution</a></li>
    <li><a href="#-core-features--modules">Core Features & Modules</a></li>
    <li><a href="#-business-workflow">Business Workflow</a></li>
    <li><a href="#-system-architecture">System Architecture</a></li>
    <li><a href="#-technology-stack">Technology Stack</a></li>
    <li><a href="#-setup--installation">Setup & Installation</a></li>
    <li><a href="#-about-the-creators">About the Creators</a></li>
  </ol>
</details>

---

## 🎯 Problem Statement
In today's fast-paced corporate environment, finance departments face enormous bottlenecks. Traditional financial operations—ranging from expense report approvals to vendor invoice processing and bank reconciliation—rely heavily on manual data entry and human oversight. 

**This reliance on legacy processes leads to:**
- 📉 **Operational Inefficiency**: Accountants waste countless hours matching receipts to ledger entries.
- 💸 **Financial Leakage**: Duplicate invoices, fraudulent claims, and out-of-policy expenses slip through the cracks.
- ⏳ **Delayed Reporting**: Month-end closing takes weeks instead of days, preventing real-time financial visibility.

---

## 💡 The Solution
**Talfyn AI** disrupts legacy financial systems by introducing a fully autonomous, Multi-Agent AI ecosystem. It acts as a digital accounting team that works 24/7.

By harnessing the power of **Optical Character Recognition (OCR)**, **Natural Language Processing (NLP)**, and fine-tuned **Support Vector Machine (SVM)** classifiers, Talfyn AI is capable of instantly reading physical invoices, semantically evaluating human-written company policies, detecting subtle anomalies to prevent fraud, and reconciling raw bank feeds down to the exact database ledger entry.

---

## 🚀 Core Features & Modules

### 1. 🤖 Multi-Agent Processing Engine
Talfyn AI operates using specialized autonomous agents that handle distinct financial verticals:
- **Invoice Agent**: Dynamically extracts Vendor, Amount, and Dates from unstructured PDFs and Images.
- **Expense Agent**: Evaluates employee submissions against complex, abstract company policies.
- **Fraud Agent**: Monitors all general ledger activity to detect duplicate submissions and anomalous spending patterns.
- **Reconciliation Agent**: Bridges the gap between the bank and the books using semantic vector matching.

### 2. 🧠 Semantic Policy Evaluation (NLP)
Unlike traditional systems that rely on rigid regex or hard-coded rules, Talfyn AI understands the *context* of expenses. We trained a custom Scikit-Learn SVM Model that categorizes abstract company policies (e.g., *"meals are capped at $20"*) using **TF-IDF Vectorization** to accurately approve or reject employee claims.

### 3. 🏦 Automated Bank Reconciliation
Say goodbye to manual line-matching. When raw bank feeds are imported (e.g., `ACH TRANSFER - AMZN - REF#9382`), Talfyn AI calculates the **Cosine Similarity** between the bank description and your existing database ledgers to automatically match transactions with their respective invoices with a high degree of confidence.

### 4. 📊 Super Admin Dashboard
A robust, visually stunning dashboard providing real-time analytics, financial health metrics, team management, and complete audit trails of every AI decision made.

---

## 🔄 Business Workflow

The following diagram illustrates the autonomous lifecycle of a financial document within the Talfyn AI ecosystem:

```mermaid
graph TD
    %% Define Styles
    classDef user fill:#4F46E5,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold
    classDef engine fill:#10B981,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold
    classDef ai fill:#F59E0B,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold
    classDef database fill:#3B82F6,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold
    classDef action fill:#EF4444,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold

    %% Nodes
    User[👤 Employee / Vendor]:::user -->|Submits Document| Ingest(Document Ingestion Service):::engine
    Ingest -->|PDF / Image| OCR{OCR & PyPDF Reader}:::engine
    OCR --> Extraction[NLP Data Extraction]:::engine
    
    Extraction --> AI{Multi-Agent Evaluation Hub}:::ai
    
    AI -->|Expense Verification| PolicySVM[SVM Policy Classifier]:::ai
    AI -->|Fraud Checking| Fraud[Anomaly Detection Agent]:::ai
    AI -->|Bank Sync| Recon[Ledger Reconciliation Agent]:::ai
    
    PolicySVM -->|Policy Violation| Reject[🚨 Flag for Human Review]:::action
    Fraud -->|Fraud Detected| Reject
    
    PolicySVM -->|Passed| GL[(General Ledger DB)]:::database
    Fraud -->|Safe| GL
    Recon -->|Matched| GL
    
    GL --> Dashboard((📈 Analytics Dashboard)):::database
```

---

## 🏗️ System Architecture

Talfyn AI follows a decoupled, **Microservice-inspired Architecture** for maximum scalability and performance separation between UI rendering, database management, and heavy mathematical computations.

1. **The Client Interface (React.js)**: A sleek, highly responsive frontend utilizing custom glassmorphism design systems and real-time state management.
2. **The Core Gateway (Node.js & Express)**: Handles User Authentication (JWT), RESTful API routing, and direct interaction with the NoSQL Database.
3. **The ML Inference Engine (Python & FastAPI)**: Operating on port 8001, this dedicated engine handles the heavy lifting—running Tesseract OCR, PyPDF2 extraction, and all Scikit-Learn predictions (TF-IDF, SVM, Cosine Similarity) without blocking the main Node thread.

---

## 🛠️ Technology Stack

| Domain | Technologies Used |
| :--- | :--- |
| **Frontend** | React.js (Vite), Lucide React Icons, Vanilla CSS |
| **Backend API** | Node.js, Express.js, JWT Auth, Multer (File Uploads) |
| **Database** | MongoDB (Atlas), Mongoose ODM |
| **Machine Learning** | Python 3, FastAPI, Uvicorn, Scikit-Learn, NumPy, Joblib |
| **Document Processing**| PyPDF2, PyTesseract (OCR), Pillow (Image Processing) |

---

## ⚙️ Setup & Installation

Follow these steps to run Talfyn AI locally on your machine.

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [Python](https://www.python.org/) (v3.9 or higher)
- [MongoDB Atlas](https://www.mongodb.com/) Account (or local instance)

### 2. Clone the Repository
```bash
git clone https://github.com/nareshdharmaraj/talfynai.git
cd talfynai
```

### 3. Environment Configuration
Create a `.env` file in the root directory and add your MongoDB connection string:
```env
MONGODB_URL=mongodb+srv://<your_username>:<your_password>@cluster.mongodb.net/?appName=talfynai
```

### 4. Booting the Application (Windows)
We have provided an automated batch script that will install all dependencies and launch all three microservices (Frontend, Backend, ML Engine) simultaneously:
```bash
# Double click or run in terminal
start.bat
```
*Note: The ML Engine will be hosted on `http://localhost:8001`, the Node Server on `http://localhost:8000`, and the React App on `http://localhost:5173`.*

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
