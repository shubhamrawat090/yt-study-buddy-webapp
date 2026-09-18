import { createApp } from "./app.js";
import { config } from "./config.js";
import { store } from "./store.js";

createApp().listen(config.port, () => {
  console.log(
    `YT Study-Buddy JS backend listening on http://localhost:${config.port} (storage: ${store.kind})`,
  );
});
