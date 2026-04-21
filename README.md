# ft_transcendence_2025

New ft_transcendence project (42) – real time web application, chat, with frontend with React, backend with Fastify, websockets, and Redis for sessions in Docker containers.

---

## 💬 ft_transcendence : The Innovative Chat Platform

This project has been created as part of the 42 curriculum by `kcisse`, `drhaouha`, `<login3>`, and `<login4>`.

---

## Table of Contents

- [ft\_transcendence\_2025](#ft_transcendence_2025)
  - [💬 ft\_transcendence : The Innovative Chat Platform](#-ft_transcendence--the-innovative-chat-platform)
  - [Table of Contents](#table-of-contents)
  - [1. 📝 Project Description](#1--project-description)
  - [2. 🚀 Execution Instructions](#2--execution-instructions)
    - [Prerequisites](#prerequisites)
    - [Configuration (.env)](#configuration-env)
    - [Project Startup](#project-startup)
  - [3. 👥 Team Information and Organization](#3--team-information-and-organization)
    - [Team Roles (4 Members)](#team-roles-4-members)
    - [Work Organization](#work-organization)
  - [4. 💻 Technical Stack and Justification](#4--technical-stack-and-justification)
  - [5. 🗄️ Database Schema](#5-️-database-schema)
  - [6. ✅ List of Implemented Features](#6--list-of-implemented-features)
  - [7. 🌟 Chosen Modules and Justification](#7--chosen-modules-and-justification)
    - [Web Modules (7 points total):](#web-modules-7-points-total)
    - [User Management \& Security Modules (8 points total):](#user-management--security-modules-8-points-total)
    - [UX / Data Modules (2 points total):](#ux--data-modules-2-points-total)
    - [Custom Module: Redis Caching (2 points - Major)](#custom-module-redis-caching-2-points---major)
      - [7.1 Justification for Major Custom Module: Redis Caching (2 points)](#71-justification-for-major-custom-module-redis-caching-2-points)
  - [8. 👤 Detailed Individual Contributions](#8--detailed-individual-contributions)
  - [9. 📚 Resources and AI Usage](#9--resources-and-ai-usage)
    - [Technical References](#technical-references)
    - [Use of AI](#use-of-ai)
  - [10. 🔨 Usefull commands](#10--usefull-commands)

---


## 1. 📝 Project Description

**Goal:**  
[ft_trancendence] is an innovative real-time communication platform designed to provide an enriched, secure, and compliance-driven chat experience.  
Our core focus is on a robust micro-service architecture (Fastify API/WS, React) and the implementation of advanced cybersecurity (2FA, API Key) and compliance (GDPR) features, ensuring both performance and user trust.

**Key Features:**
- Secure Authentication (JWT, OAuth 42, and 2FA)
- Real-time Chat (WebSockets) with presence status and relationship lists managed by Redis
- Compliance (GDPR): right to be forgotten and data portability
- Distributed Architecture and Public API secured by key

---

## 2. 🚀 Execution Instructions

**This project is containerized and runs with a single command.**

### Prerequisites
- Docker and Docker Compose (version 3.8 or higher)

### Configuration (.env)
Create an `.env` file at the root of the project based on the provided `env.example` file.  
You will need to fill in:
- `REDIS_PASSWORD`
- `JWT_SECRET`
- `OAUTH_CLIENT_ID` and `OAUTH_CLIENT_SECRET` (42)
- `2FA_SECRET_KEY` (for QR code generation)

### Project Startup

**Bash**
```bash
# 1. Build images and start containers
docker-compose up --build -d
```

**Access the application:**  
The application is accessible via Nginx.  
Open your browser at: https://localhost (or the configured 443 port).

---

## 3. 👥 Team Information and Organization

### Team Roles (4 Members)
- `<login1>` (Product Owner / Developer): Defining User Stories, feature validation, Frontend Core, and GDPR implementation.
- `<login2>` (Project Manager / Developer): Sprint organization, blocker management, DevOps (Docker, Nginx), Accessibility/i18n (Multi-language Support).
- `<login3>` (Technical Lead / Developer): Architecture, WebSockets, Authentication (Passport/JWT/OAuth 42), and 2FA.
- `<login4>` (Developer): Redis Module (Cache/Presence), Public API with key management, Advanced Search features.

### Work Organization
- **Methodology:** Scrum-inspired approach with clear sprints.
- **Work Distribution:** Tasks were systematically distributed to ensure balanced contribution across Frontend, Fastify Backend, and Infrastructure services. The Git history confirms a wide distribution of commits.

---

## 4. 💻 Technical Stack and Justification

- **Backend (API/WS):** Fastify  
  *Ultra-fast Node.js framework for high-performance REST APIs and seamless integration with Socket.IO.*

- **Database:** SQLite  
  *File-based database chosen for simplicity in the development environment and immediate compatibility with Prisma.*

- **ORM:** Prisma  
  *Manages the schema, migrations, and provides a clean, type-safe abstraction over SQLite.*

- **Cache/Session:** Redis  
  *Custom Module for managing distributed sessions, presence status, and shared relationship lists between services.*

- **Security/Auth:** Passport.js/JWT  
  *Industry standard for secure session management, JWT implementation, and integration of OAuth 42 and 2FA.*

- **Web Server:** Nginx  
  *Essential Reverse Proxy for handling HTTPS, routing to both backend services, and WebSocket termination.*

---

## 5. 🗄️ Database Schema

Our SQLite schema (defined in `prisma/schema.prisma`) includes tables for complex relationships and specific fields for advanced modules.

- **User:** User information, authentication, and security settings. Includes fields like `twoFactorSecret`, `is2faEnabled`, and `dateOfDeletionRequest` (GDPR).
- **Friendship:** Manages friendship requests and accepted relationships. Fields include `userA_id` (FK), `userB_id` (FK), and `status`.
- **Ban:** Stores records of users who have blocked/been blocked. Fields include `blocker_id` (FK), `blocked_id` (FK), and `reason`.
- **UserApiKey:** Manages secure keys for Public API access. Fields include `keyHash`, `revokedAt`, and `userId`.
- **Message:** Persistent chat history. Includes `sender_id` (FK), `recipient_id` (FK), and `fullTextSearchIndex` (for advanced search).

---

## 6. ✅ List of Implemented Features

- **Authentication & 2FA:** Login/SignUp, OAuth 42, and Two-Factor Authentication (2FA).  
  *Contributor(s):* `<login3>`

- **Chat & Friends:** 1:1 Messaging, presence status (Redis), friend lists, and ban management.  
  *Contributor(s):* `<login3>`, `<login1>`

- **Advanced Search:** High-performance search engine for filtering users and chat history (full-text search).  
  *Contributor(s):* `<login4>`

- **GDPR Compliance:** Right to be forgotten (scheduled erasure), data portability (JSON export).  
  *Contributor(s):* `<login1>`

- **Public API:** External REST access point for public data, secured by a personal API key.  
  *Contributor(s):* `<login4>`

- **Multi-Language Support (i18n):** User interface supports multiple languages to improve accessibility.  
  *Contributor(s):* `<login2>`

---

## 7. 🌟 Chosen Modules and Justification

This project implements numerous modules, demonstrating high technical complexity.

### Web Modules (7 points total):
- **Use frameworks (2 pts):** React and Fastify.
- **Real-time features (2 pts):** WebSocket service for chat and presence (Socket.IO).
- **Allow users to interact (2 pts):** Chat, Profiles, Friend System.
- **Use an ORM (1 pt):** Prisma for reliable SQLite schema management.

### User Management & Security Modules (8 points total):
- **Standard user management (2 pts):** Complete profile management, user relationships, online status.
- **Remote authentication (1 pt):** OAuth 2.0 (42) via Passport.js.
- **Two-Factor Authentication (2FA) (2 pts - Major):** Crucial user security using TOTP cryptographic libraries.
- **GDPR Compliance (1 pt):** Implementation of access and erasure rights.
- **Public API with Secure Key (1 pt):** Implementation of an API Key system (Hashed) for secure REST access.

### UX / Data Modules (2 points total):
- **Advanced chat features (1 pt):** User blocking functionality, chat history persistence.
- **Advanced Research (1 pt):** Sophisticated DB queries for full-text search and complex filtering.
- **Support for Multiple Languages (1 pt):** Using an internationalization library (i18n) for the frontend.

### Custom Module: Redis Caching (2 points - Major)
**TOTAL:** 19 points

#### 7.1 Justification for Major Custom Module: Redis Caching (2 points)

**Title:** Distributed Caching System and State Management (Redis)

- **Why this module?**  
  For a distributed real-time application, state (isOnline, relations, sessions) cannot be reliably managed in the RAM of each service. Using Redis addresses this critical architectural challenge.

- **Technical Challenges Addressed:**  
  Redis acts as the single source of truth for volatile state, eliminating the latency of repeated SQLite DB queries and ensuring instant, consistent presence status across all users.

- **Value Added (Major Status):**  
  Optimizes the performance of the WebSocket service, allowing it to serve a large number of connections without excessively straining the DB.

---

## 8. 👤 Detailed Individual Contributions

- **<login1>:**
  - *Key Features:* GDPR logic (right to erasure, data portability), Frontend Profile components, API REST Friend/Ban CRUD.
  - *Challenges Overcome:* Implementing DB transactions to ensure complete data erasure for GDPR compliance.

- **<login2>:**
  - *Key Features:* DevOps (`docker-compose.yml`, Nginx configuration for WS/HTTPS), i18n implementation (translation files, language selector).
  - *Challenges Overcome:* Configuring the Nginx reverse proxy for seamless WebSocket and HTTPS handling.

- **<login3>:**
  - *Key Features:* 2FA logic (TOTP code generation, verification), Authentication (Passport/JWT, OAuth 42), WebSockets (Socket.IO server, security middleware).
  - *Challenges Overcome:* Integrating 2FA into the authentication flow and securing the socket access via JWT validation.

- **<login4>:**
  - *Key Features:* Redis Module (Cache/Presence), Public API (key-secured routes, hashing), Advanced Search (Full-Text Search implementation).
  - *Challenges Overcome:* Designing the Redis data model for caching ban lists (using Set commands) and implementing the secure API key workflow.

---

## 9. 📚 Resources and AI Usage

### Technical References
- Official Fastify.js Documentation
- Official Passport.js Documentation (OAuth, JWT Strategies)
- Official Prisma Documentation (SQLite ORM)
- 2FA: speakeasy or equivalent TOTP library.

### Use of AI
AI (Gemini) was used responsibly and ethically for:
- **Design Tasks:** Structuring the README.md and validating architectural choices for advanced modules (e.g., API Key approach, GDPR implications).
- **Repetitive Tasks:** Generating boilerplate code for Docker configurations and initial Fastify server setup.

All code produced is the result of the team's understanding, verification, and testing.


## 10. 🔨 Usefull commands

**Command to enter container with bash and root user:**
docker exec -it -u root frontend bash

**Command to rebuild container:**
docker compose -f srcs/docker-compose.yml build --no-cache frontend

**Command to launch container:**
docker compose -f srcs/docker-compose.yml up -d frontend

**Command to run container (when container restart indefinitly):**
docker run -it --rm --entrypoint /bin/bash backend:latest 

**Print real user:**
id www-data

**Chande user:**
su -s /bin/bash www-data




