/**
 * The free website build (`npm run build:web`): no server, one project kept in the visitor's
 * browser. Everything else, including Docker, is the full self-hosted app.
 */
export const WEB = process.env.NEXT_PUBLIC_WEB === "1";
