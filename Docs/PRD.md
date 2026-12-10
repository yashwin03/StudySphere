# AI Student Knowledge Network (ASKN)

## Product Requirements Document (PRD)

**Version:** 1.1
**Status:** Planning Phase
**Project Type:** AI-Powered Student Knowledge Ecosystem

---

# 1. Project Vision

The **AI Student Knowledge Network (ASKN)** is a community-driven platform where students can discover, organize, share, and learn from educational resources contributed by other students.

Unlike traditional Learning Management Systems (LMS), ASKN is built **for students, by students**. It combines community knowledge with AI to make studying faster, more organized, and more personalized.

The long-term vision is to become the **central knowledge hub for students**, combining the best aspects of GitHub, Reddit, Google Drive, and AI assistants into a single platform.

---

# 2. Problem Statement

Students face several common challenges during their academic journey:

* Study materials are scattered across WhatsApp, Telegram, Google Drive, Discord, email, and local storage.
* Valuable notes and previous year papers are often lost after a semester ends.
* Finding high-quality resources before exams is difficult.
* Duplicate files waste storage and make searching harder.
* Students spend more time searching than studying.
* Existing platforms rarely provide AI-powered organization and learning assistance.

ASKN aims to solve these problems by providing a centralized, intelligent knowledge platform.

---

# 3. Goals

## Primary Goals

* Build a centralized repository for academic resources.
* Organize resources by University → College → Branch → Semester → Subject.
* Allow students from different colleges and universities to discover useful resources.
* Encourage students to contribute quality educational content.
* Improve learning using AI-powered features.
* Generate reusable AI prompts so students can continue learning using external AI assistants such as ChatGPT, Claude, Gemini, or Perplexity without uploading the resource again.

## Secondary Goals

* Build contributor reputation.
* Recommend personalized resources.
* Reduce duplicate uploads.
* Improve exam preparation.
* Encourage collaborative learning.

---

# 4. Target Users

## Initial Target Audience

* Undergraduate Students

## Future Expansion

* Competitive Exam Aspirants (GATE, CAT, UPSC, Banking, Placement Preparation, etc.)
* Postgraduate Students
* Diploma Students
* Research Scholars

---

# 5. Academic Hierarchy

Every resource belongs to:

University

↓

College

↓

Branch

↓

Semester

↓

Subject

This structure enables both college-specific and cross-college resource discovery.

---

# 6. User Personas

## Student

Needs:

* Upload notes
* Download resources
* Find previous year papers
* Bookmark useful materials
* Prepare for examinations
* Generate AI prompts
* Create study collections

---

## Contributor

Needs:

* Upload quality study materials
* Build reputation
* Help juniors
* Receive recognition through community engagement

---

## Power User (Future)

Needs:

* Curate collections
* Moderate content
* Review resources
* Guide other students

---

# 7. User Journey

New User

↓

Create Account

↓

Select University

↓

Select College

↓

Select Branch

↓

Select Semester

↓

Choose Subjects

↓

Browse Resources

↓

Bookmark Resources

↓

Upload Resources

↓

Receive AI-powered recommendations

↓

Generate AI study prompts

---

# 8. Core Features (MVP)

## Authentication

* User Registration
* Login
* JWT Authentication
* Logout
* Secure Password Hashing

---

## User Profiles

* Profile Picture
* Bio
* University
* College
* Branch
* Semester
* Contribution Statistics

---

## Resource Management

Supported Uploads

* PDF
* DOCX
* PPT/PPTX
* Images

Metadata

* Subject
* Semester
* Tags
* Description

---

## Browsing

* Subject Pages
* Trending Resources
* Latest Uploads
* Most Downloaded
* Most Liked

---

## Search

* Keyword Search
* Subject Search
* Tag Search
* Contributor Search
* College Search

---

## Social Features

* Like
* Comment
* Bookmark
* Follow Contributors
* Share Resources

---

## Collections

Students can organize resources into collections such as:

* Mid Semester
* Final Exams
* Placement Preparation
* Operating Systems
* DBMS Revision

---

# 9. AI Features

## OCR

Extract text from:

* PDFs
* Printed documents
* Images

Support for handwritten notes will be provided where accuracy is sufficient.

---

## Semantic Search

Instead of matching only keywords, AI understands meaning.

Example:

Search:

"process synchronization"

Returns:

* Semaphore Notes
* Mutex Tutorial
* Deadlock PDF
* Operating System Lab Manual

---

## Auto Tagging

Automatically predicts:

* Subject
* Topics
* Units
* Difficulty Level

---

## Topic Extraction

Example:

Uploaded DBMS Notes

Extracted Topics:

* ER Model
* Functional Dependency
* Normalization
* SQL
* Transactions

---

## Summarization

Generate:

* Short Summary
* Detailed Summary
* Bullet Notes

---

## AI Prompt Generator

One of the platform's core differentiators.

After a resource is uploaded, ASKN analyzes it once and generates optimized prompts that users can copy into external AI assistants without uploading the document again.

Supported Prompt Types:

* Concept Explanation
* Exam Preparation
* Interview Preparation
* Assignment Assistance
* Quiz Generation
* Flashcard Generation
* Research Guidance

Supported AI Platforms:

* ChatGPT
* Claude
* Gemini
* Perplexity
* Other LLMs

Benefits:

* Saves API costs
* Works with multiple AI platforms
* Reusable prompts
* Faster learning

---

## Quiz Generation

Generate:

* Multiple Choice Questions
* True/False Questions
* Short Answer Questions

---

## Flashcards

Generate revision flashcards automatically.

---

## Duplicate Detection

Use embeddings to detect duplicate or nearly identical uploads before storing them.

---

## Recommendation System

Recommend:

* Similar Resources
* Related Subjects
* Relevant Notes
* Contributors to Follow

---

## Knowledge Graph

Visualize relationships between concepts.

Example:

DBMS

↓

Normalization

↓

Functional Dependency

↓

BCNF

↓

Transactions

↓

Concurrency Control

---

## Personalized Study Planner

Generate:

* Daily Plans
* Weekly Plans
* Exam Revision Plans

Based on:

* Semester
* Subjects
* Saved Resources
* Study Goals

---

# 10. Resource Quality Score (Future)

Each uploaded resource will receive a quality score based on:

* AI Analysis
* User Ratings
* Bookmarks
* Downloads
* Contributor Reputation
* Metadata Completeness
* Duplicate Detection

This helps students quickly identify high-quality learning materials.

---

# 11. Non-Functional Requirements

## Performance

* Fast search
* Responsive interface
* Efficient uploads

## Scalability

* Millions of resources
* Thousands of concurrent users

## Security

* JWT Authentication
* Password Hashing
* Secure File Upload
* Role-Based Authorization

## Reliability

* Automatic Backups
* Logging
* Error Handling

---

# 12. Technology Stack

## Frontend

* React
* Tailwind CSS

## Backend

* FastAPI
* Python

## Database

* PostgreSQL

## AI

* PyTorch
* Hugging Face Transformers
* Sentence Transformers
* Scikit-learn

## Vector Database

* FAISS (Initial)
* ChromaDB (Future Evaluation)

## OCR

* EasyOCR

## Authentication

* JWT

## Version Control

* Git
* GitHub

## Deployment (Future)

* Docker
* Nginx
* GitHub Actions
* Cloud Virtual Machine

---

# 13. High-Level System Architecture

```text
React Frontend
        │
        ▼
FastAPI Backend
        │
 ┌──────┴──────────────┐
 │                     │
 ▼                     ▼
PostgreSQL         AI Services
 │                  │
 │                  ├── OCR
 │                  ├── Embeddings
 │                  ├── Semantic Search
 │                  ├── Prompt Generator
 │                  ├── Summarization
 │                  ├── Quiz Generator
 │                  └── Recommendations
 │
 ▼
File Storage
 │
 ▼
Vector Database (FAISS)
```

---

# 14. Success Metrics

## Product

* Registered Users
* Weekly Active Users
* Returning Users

## Content

* Resources Uploaded
* Downloads
* Bookmarks
* Shares

## AI

* Search Accuracy
* Duplicate Detection Accuracy
* Summary Quality
* Prompt Generation Quality
* Prompt Copy Rate

## Community

* Comments
* Likes
* Followers
* Contributor Growth

---

# 15. Risks

## Technical

* Large storage requirements
* OCR accuracy
* AI inference latency
* Duplicate detection scalability

## Product

* Low-quality uploads
* Spam
* Copyright concerns
* Slow community growth

## Mitigation

* AI-assisted moderation
* Resource reporting
* Contributor reputation
* Metadata validation
* Duplicate detection

---

# 16. Development Roadmap

## Phase 1

* Product Planning
* Repository Setup
* Project Structure

## Phase 2

* Database Design
* Backend APIs
* Authentication

## Phase 3

* Frontend Development
* Resource Upload
* Resource Management

## Phase 4

* Search
* AI Integration
* Recommendation System

## Phase 5

* Testing
* Deployment
* Performance Optimization

---

# 17. Future Enhancements

* Mobile Application
* Browser Extension
* AI Tutor
* Collaborative Study Rooms
* Gamification
* Achievement Badges
* Offline Study Mode
* Calendar Integration
* Learning Analytics
* Smart Revision Assistant

---

# 18. Project Success Statement

The AI Student Knowledge Network aims to become the leading AI-powered academic platform where students can build, discover, organize, and learn from a continuously growing knowledge ecosystem created by students, enhanced by AI, and accessible across universities and colleges.
