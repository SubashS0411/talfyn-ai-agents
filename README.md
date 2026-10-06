<div align="center">
  <img src="frontend/public/talfynailogo.png" alt="Talfyn AI Logo" width="150" style="border-radius: 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin-bottom: 20px;" />
  <br/>
  <h1>🌟 Talfyn AI 🌟</h1>
  <p><strong>Next-Generation Autonomous Financial Operations Platform</strong></p>

  <p>
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
    <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" />
    <img src="https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" />
    <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" />
    <img src="https://img.shields.io/badge/scikit_learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white" />
    <img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" />
  </p>
</div>

---

## 🎯 Problem Statement
Modern businesses struggle with highly manual, error-prone, and time-consuming financial operations. Reviewing expenses, verifying invoices, catching duplicate or fraudulent claims, and reconciling bank statements require entire teams of accountants. These legacy processes create massive operational bottlenecks, high administrative costs, and leave the company vulnerable to human error and compliance risks.

## 💡 The Solution
**Talfyn AI** transforms traditional finance departments into fully autonomous ecosystems. By leveraging Multi-Agent AI architecture and NLP Machine Learning pipelines, Talfyn AI can instantly read physical invoices via OCR, semantically evaluate company expense policies using trained SVM classifiers, flag fraudulent transactions, and automatically reconcile bank feeds—all without human intervention.

---

## 🔄 Business Flow

```mermaid
graph TD
    A[Employee / Vendor] -->|Uploads Document| B(Document Ingestion)
    B -->|Invoice / Receipt| C{OCR & PyPDF Extraction}
    C --> D[NLP Data Structuring]
    
    D --> E{Multi-Agent Evaluation}
    E -->|Expense Check| F[Policy SVM Classifier]
    E -->|Fraud Check| G[Anomaly Detection]
    E -->|Bank Check| H[Ledger Reconciliation]
    
    F -->|Violates Policy| I[Reject/Flag for Review]
    F -->|Approved| J[General Ledger]
    G -->|Fraud Detected| I
    G -->|Safe| J
    H -->|Matched| J
    
    J --> K((Dashboard & Reports))
    
    style A fill:#4F46E5,color:#fff
    style B fill:#10B981,color:#fff
    style C fill:#10B981,color:#fff
    style E fill:#F59E0B,color:#fff
    style K fill:#3B82F6,color:#fff
```

---

## ✨ Key Features & Modules
- 🤖 **Multi-Agent Architecture**: Dedicated AI agents for Invoice Processing, Expense Review, Fraud Risk, and Bank Reconciliation.
- 📄 **Smart OCR Extraction**: Dynamically reads text from PDFs and images using PyPDF2 and Tesseract OCR.
- 🧠 **Semantic Policy Engine**: Unlike traditional regex rules, Talfyn uses a trained `scikit-learn` Support Vector Machine (SVM) and TF-IDF to semantically classify expenses and evaluate them against human-written policies.
- 🏦 **Automated Bank Reconciliation**: Automatically maps chaotic bank feed descriptions to database ledger entries using Cosine Similarity.
- 📊 **Super Admin Analytics**: Fully-fledged metrics, audit trails, and financial health visualizations.
- 🛡️ **Role-Based Access Control**: Secure JWT-based authentication for Employees, Managers, and Company Admins.

---

## 🛠️ Technology Stack

### **Frontend**
- **React.js** (Vite)
- **Lucide React** (Icons)
- **Vanilla CSS** (Custom Design System, Glassmorphism)

### **Backend**
- **Node.js & Express.js** (REST API)
- **MongoDB** (NoSQL Database)
- **Mongoose** (ODM)
- **JWT** (Authentication)

### **AI / Machine Learning Engine**
- **Python 3** (FastAPI / Uvicorn Engine)
- **scikit-learn** (SVM Classifiers, TF-IDF Vectorization, Cosine Similarity)
- **PyPDF2 & PyTesseract** (Document Extraction)
- **NumPy** (Mathematical Operations)

---

## 🏗️ Architecture

Talfyn AI relies on a **Microservice-inspired** architecture:
1. **The Client (React)**: Handles the beautiful, responsive UI.
2. **The Core API (Node.js)**: Manages database logic, users, and routing.
3. **The ML Engine (Python)**: A separate dedicated FastAPI microservice that processes heavy mathematical computations, OCR, and NLP inference. The Core API communicates with the ML Engine via internal HTTP requests.

---

## 🚀 Setup Guide

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Python](https://www.python.org/) (v3.9+)
- [MongoDB](https://www.mongodb.com/) (Local or Atlas)

### 2. Installation
Clone the repository:
```bash
git clone https://github.com/nareshdharmaraj/talfynai.git
cd talfynai
```

### 3. Environment Variables
Create a `.env` file in the root directory:
```env
MONGODB_URL=mongodb+srv://<user>:<password>@cluster.mongodb.net/?appName=talfynai
```

### 4. Running the Application (Windows)
We have provided an automated startup script! Simply double-click:
```bash
start.bat
```
*(This will automatically boot up the Node.js Backend, the React Frontend, and the Python ML Engine in separate terminal windows.)*

---

## 🎓 About the Creators

This project was developed as a Final Year Project for the **Department of Artificial Intelligence and Data Science** during the academic year **2026 to 2027**.

### **Developed By:**
- 👨‍💻 **Naresh D** (Register No: 927623bad067)
- 👨‍💻 **Ruthuvarshan E** (Register No: 927623bad093)
- 👨‍💻 **Subash S** (Register No: 927623bad109)

### **Under the Guidance of:**
- 👨‍🏫 **Mr. M Jagannath**
  *(Professor, Department of Artificial Intelligence and Data Science)*
