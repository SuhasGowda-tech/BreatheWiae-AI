# Architecture Documentation — BreatheWise AI

## System Overview

BreatheWise AI is architected as a robust full-stack web application combining a high-performance React 19 single-page frontend with an Express Node.js backend. It interfaces with authorized environmental data providers (Open-Meteo / Copernicus CAMS atmospheric model) and Google Gemini AI models.

```mermaid
graph TD
    subgraph Client [React 19 SPA (Vite + Tailwind v4 + Recharts)]
        LP[Landing Page & Onboarding]
        DB[Overview Dashboard & India Map]
        PL[AI Daily Planner & Simulator]
        TR[Trend Intelligence & Reports]
        PR[User Preferences & Local Storage]
    end

    subgraph Server [Express Node.js Backend Server]
        API[/api/air-quality & /api/health]
        AI[/api/compare-insights, /api/prediction-explain, /api/alert-explain, /api/assistant/chat]
        SEC[Security Headers, CORS & Rate Limiter]
    end

    subgraph External [External APIs & Services]
        CAMS[Open-Meteo / Copernicus CAMS API]
        GMaps[Google Maps Platform & Places API]
        Gemini[Google Gemini @google/genai SDK]
    end

    LP --> DB
    DB --> SEC
    PL --> SEC
    TR --> SEC
    PR --> Client
    SEC --> API
    SEC --> AI
    API --> CAMS
    DB --> GMaps
    AI --> Gemini
```

## Architectural Design Principles

1. **Separation of Concerns**: Pure statistical models (`predictionEngine.ts`, `analyticsEngine.ts`, `alertEngine.ts`, `cpcbAqi.ts`) are decoupled from React view components.
2. **Data Integrity & Provenance**: Strict guardrails ensure simulated demo data is never mixed with live verified CAMS atmospheric model outputs.
3. **Resilience & Fallbacks**: Automatic fallback to labeled demo datasets when upstream APIs are unreachable or quotas are reached.
4. **Security by Default**: Server-side proxy routing for all external API keys (`GEMINI_API_KEY`), strict same-origin CORS, sliding window rate limiting, and sanitized error responses.
