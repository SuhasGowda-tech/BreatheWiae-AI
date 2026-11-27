# Deployment & Production Guide — BreatheWise AI

## Recommended Hosting Options

1. **Cloud Run / Full-Stack PaaS (Recommended)**:
   - Since BreatheWise AI uses an Express Node.js backend serving both API routes and built static React assets (`server.ts`), containerized deployment on **Google Cloud Run**, **Render**, **Railway**, or **Fly.io** is ideal.
2. **Static Frontend + Serverless Backend**:
   - Alternatively, deploy the Vite frontend to Vercel/Netlify and migrate API routes to serverless functions, ensuring environment variables are securely configured.

## Environment Variables

Configure the following secrets in your production deployment environment:
- `GEMINI_API_KEY`: Google Gemini API key for AI assistant and planner features.
- `APP_URL`: Production URL of your deployed application.
- `VITE_GOOGLE_MAPS_API_KEY`: Browser API key restricted to your deployment domain for Google Maps and Places.
- `OPENAQ_API_KEY` (Optional): Server-side ground station lookup key.

## Build & Start Commands

- **Build**: `npm run build`
- **Start**: `npm start` (runs `node server.ts`)
