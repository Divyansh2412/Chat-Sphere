# WhatsApp Web Clone

## Overview

This is a full-stack WhatsApp Web clone built with React, TypeScript, Express, and PostgreSQL. The application provides real-time messaging capabilities with a clean, modern interface that mimics the original WhatsApp Web experience. Users can authenticate via Replit Auth, engage in direct conversations, send and receive messages in real-time through WebSocket connections, track message delivery/read status, update their profile pictures, and search for new contacts to start conversations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**: React 18 with TypeScript, built using Vite for fast development and optimized production builds. The client uses a component-based architecture with custom hooks for state management and API interactions.

**UI Components**: Extensive use of Radix UI primitives with shadcn/ui components for consistent, accessible design. Tailwind CSS provides utility-first styling with custom CSS variables for theming.

**State Management**: React Query (TanStack Query) handles server state management, caching, and synchronization. Local state is managed with React hooks, particularly for real-time features like WebSocket connections and typing indicators.

**Routing**: Wouter provides lightweight client-side routing with conditional rendering based on authentication status.

**Real-time Communication**: Custom WebSocket hook (`useSocket`) manages persistent connections for real-time messaging, typing indicators, and message status updates.

### Backend Architecture

**Server Framework**: Express.js with TypeScript provides the REST API and WebSocket server. The server uses middleware for request logging, error handling, and session management.

**Authentication**: Replit Auth integration using OpenID Connect with Passport.js strategy. Session-based authentication with PostgreSQL session storage ensures secure, persistent login state.

**WebSocket Implementation**: WebSocket server built with the `ws` library handles real-time messaging, user presence, typing indicators, and message status updates. Each connection is authenticated and mapped to user IDs.

**API Design**: RESTful endpoints for user management, conversation retrieval, and message history. WebSocket handles real-time operations while REST handles initial data loading and user management.

### Data Storage Solutions

**Primary Database**: PostgreSQL with Drizzle ORM for type-safe database operations. The database uses UUID primary keys for all entities and includes proper foreign key relationships.

**Schema Design**: Normalized schema with separate tables for users, conversations, conversation participants, messages, and sessions. Message status tracking includes created, delivered, and read timestamps.

**Session Storage**: PostgreSQL-based session storage using `connect-pg-simple` for scalable session management across server instances.

### Authentication and Authorization

**Authentication Provider**: Replit Auth with OpenID Connect provides secure, OAuth-based authentication without requiring custom user registration flows.

**Session Management**: Express sessions with PostgreSQL storage ensure secure, persistent authentication state. Sessions include HTTP-only cookies with secure flags for production.

**Authorization Patterns**: Route-level middleware (`isAuthenticated`) protects API endpoints. WebSocket connections require authentication tokens for real-time features.

**User Management**: Automatic user creation/updates from authentication provider with profile information synchronization.

### External Dependencies

**Database**: PostgreSQL database with Neon serverless driver (`@neondatabase/serverless`) for serverless-friendly connection pooling and management.

**Authentication**: Replit Auth service provides OAuth authentication with user profile information.

**UI Libraries**: 
- Radix UI primitives for accessible component foundations
- Tailwind CSS for utility-first styling
- Lucide React for consistent iconography

**Development Tools**:
- Drizzle Kit for database migrations and schema management
- ESBuild for server-side bundling
- Vite for client-side development and building

**Real-time**: WebSocket implementation using native `ws` library with custom protocol for message types and user presence.

## Recent Features Added

### Profile Management (January 2025)
- **Profile Picture Updates**: Users can update their profile pictures by providing image URLs through a dedicated settings dialog
- **Profile Settings Component**: Modal interface accessible from the sidebar with avatar preview and image URL input
- **Database Integration**: Profile image URLs are stored in the PostgreSQL users table with proper update mechanisms

### Contact Management (January 2025)  
- **User Search**: Real-time search functionality to find other users by name or email address
- **Contact Discovery**: Search results display user avatars, names, and email addresses with pagination (limited to 20 results)
- **Conversation Creation**: Direct integration to start new conversations with discovered contacts
- **Search API**: Backend endpoint with proper filtering to exclude current user from results and SQL-based text matching