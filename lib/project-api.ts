/** Where projects are saved: this browser on the website, the server everywhere else. */
import { browserRequest } from "./browser-store";
import { WEB } from "./mode";

export async function projectApi(url: string, init?: RequestInit): Promise<Response> {
  if (!WEB) return fetch(url, init);
  return browserRequest(localStorage, init?.method ?? "GET", init?.body as string | undefined);
}
