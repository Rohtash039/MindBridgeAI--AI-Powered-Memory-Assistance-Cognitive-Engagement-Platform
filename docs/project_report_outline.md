# Academic Project Report Outline — DementiaCareAI

**Title:** DementiaCareAI: AI-Based Cognitive Gaming and Memory Assistance Platform for Elderly Dementia Patients in North Eastern Region (NER)

1. **Chapter 1: Introduction**
   - 1.1 Background & Problem Context in North Eastern Region (NER)
   - 1.2 Motivation for Non-Clinical Cognitive Engagement & Caregiver-Verified Reminiscence
   - 1.3 Objectives & Non-Clinical Scope Disclaimer
2. **Chapter 2: Literature Review & Technical Foundations**
   - 2.1 Large Language Models (LLMs) vs. Agentic AI Systems
   - 2.2 Stateful Multi-Agent Orchestration with LangGraph
   - 2.3 Retrieval-Augmented Generation (RAG) & Vector Databases
   - 2.4 Regional Accessibility & Multilingual Initiatives (Bhashini / AI4Bharat)
3. **Chapter 3: System Architecture & Design**
   - 3.1 Multi-Agent Supervisor Architecture (Supervisor + 4 Specialized Agents)
   - 3.2 Shared Graph State, Conditional Routing & Error Recovery
   - 3.3 Authorized Tool-Calling Architecture & Least-Privilege Boundaries
   - 3.4 Caregiver-Approved RAG Pipeline & MongoDB Atlas Vector Search
   - 3.5 Database Schema, Argon2id Hashing & AES-256-GCM Encryption
4. **Chapter 4: Implementation**
   - 4.1 FastAPI Backend & PyMongo `AsyncMongoClient`
   - 4.2 LangGraph Graph Definition, Nodes, Tools & Checkpointing
   - 4.3 Provider Abstraction (Google Gemini, OpenAI, Local Mock Fallback)
   - 4.4 React Elderly-Friendly UI, 4 Interactive Cognitive Games & Caregiver Studio
   - 4.5 Voice Support (Web Speech API) & EN/HI + NER Multilingual Architecture
5. **Chapter 5: Testing, Security Verification & Agentic Evaluation**
   - 5.1 Unit & Integration Tests (Pytest & Vitest)
   - 5.2 Authorization, Isolation & Anti-Hallucination Verification
   - 5.3 Multi-Agent LangGraph vs. Single-LLM Baseline Comparison
6. **Chapter 6: Conclusion, Limitations & Future Work**
   - 6.1 Summary of Achievements
   - 6.2 Current Limitations (External LLM/Atlas Credentials, Planned NER Speech APIs)
   - 6.3 Future Work: Live Bhashini/AI4Bharat Integration for Assamese, Manipuri, Bodo, Khasi, Garo & Mizo
