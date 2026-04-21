# Changelog

# ft_transcendence_2026 – Fastify Backend

## 📅 Daily Progress Report

### ✅ Major Changes

### Added
- **Frontend Modernization**: Replaced legacy frontend with a new React 18 application using Vite 7, Tailwind CSS v4, and Material UI.
- **State Management**: Implemented `zustand` for centralized frontend state management.
- **New Frontend Infrastructure**:
    - Added a dedicated Nginx service for serving the frontend in production.
    - Created a Fastify-based production server (server.js) for the frontend build.
    - Implemented multi-stage Docker builds for both Backend and Frontend to optimize image size and security.
- **New Features**:
    - Added real-time "online members" count in the chat room header.
    - Implemented friendship management features (add, revoke, block/unblock) in the user interface.
    - Added a FRONTEND_PORT variable in the Makefile to manage development and production environments more easily.
- **Development Workflow**: Added ./srcs/requirements/frontend/app/.env to .gitignore.

### Changed
- **Infrastructure**: 
    - Updated docker-compose.yml with health checks and volume persistence for the frontend.
    - Simplified production migrations in entrypoint.sh by removing the redundant --silent flag while keeping output redirection.
    - Set the bonus profile by default when running make dev to automatically include services like Adminer.
- **Dependencies**: Major update of backend and frontend libraries, including fastify, react, and various UI toolkits.

### Removed
- **Redundancy**: Stripped numerous unused platform-specific optional dependencies (esbuild) from package-lock.json to reduce bloat.
---

## 👨‍💻 Author

Project realized by Driss Haouhaou (and team 42).
