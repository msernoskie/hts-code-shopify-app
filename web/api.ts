// Sets up the API client for interacting with your backend.
// For your API reference, visit: https://docs.gadget.dev/api/ms-hts-app
import { Client } from "@gadget-client/ms-hts-app";

export const api = new Client({ environment: window.gadgetConfig.environment });
