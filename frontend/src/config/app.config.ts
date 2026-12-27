export const appConfig = Object.freeze({
  appName: import.meta.env.VITE_APP_NAME || "Twiggy Genie",

  appVersion: import.meta.env.VITE_APP_VERSION || "1.0.0",

  apiBaseUrl: (
    import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
  ).replace(/\/+$/, ""),

  apiTimeout: 30000,

  chatTimeout: 150000,

  currency: "INR",

  locale: "en-IN",

  highValueOrderThreshold: 2000,
});
