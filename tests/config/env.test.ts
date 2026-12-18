const originalEnv = process.env;

function loadEnv() {
  let loadedEnv: typeof import("../../src/config/env").default;

  jest.isolateModules(() => {
    loadedEnv = require("../../src/config/env").default;
  });

  return loadedEnv!;
}

function setProductionEnvironment() {
  process.env.NODE_ENV = "production";
  process.env.MONGO_URI = "mongodb://localhost:27017/hostelfix";
  process.env.ACCESS_TOKEN_SECRET = "production-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "production-refresh-secret";
  process.env.CLIENT_URL = "https://hostelfix.com";
  process.env.SERVER_URL = "https://api.hostelfix.com";
  process.env.MAIL_FROM = "HostelFix <support@hostelfix.com>";
  process.env.EMAIL_PROVIDER = "mailtrap";

  process.env.MAILTRAP_HOST = "sandbox.smtp.mailtrap.io";
  process.env.MAILTRAP_USER = "test-user";
  process.env.MAILTRAP_PASS = "test-password";
}

describe("Environment configuration", () => {
  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };

    // Remove inherited values so each test controls its environment.
    delete process.env.PORT;
    delete process.env.ACCESS_TOKEN_TTL;
    delete process.env.REFRESH_TOKEN_TTL;
    delete process.env.CLIENT_URL;
    delete process.env.MAILTRAP_PORT;
    delete process.env.BREVO_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.resetModules();
  });

  describe("default values", () => {
    beforeEach(() => {
      process.env.NODE_ENV = "test";
    });

    it("should use development when NODE_ENV is missing", () => {
      delete process.env.NODE_ENV;

      expect(loadEnv().nodeEnv).toBe("development");
    });

    it("should use default port when PORT is missing", () => {
      expect(loadEnv().port).toBe(5000);
    });

    it("should convert PORT to a number", () => {
      process.env.PORT = "8000";

      expect(loadEnv().port).toBe(8000);
    });

    it("should use default token expiration values", () => {
      const env = loadEnv();

      expect(env.accessTokenTtl).toBe(900);
      expect(env.refreshTokenTtl).toBe(604800);
    });

    it("should read custom token expiration values", () => {
      process.env.ACCESS_TOKEN_TTL = "1200";
      process.env.REFRESH_TOKEN_TTL = "864000";

      const env = loadEnv();

      expect(env.accessTokenTtl).toBe(1200);
      expect(env.refreshTokenTtl).toBe(864000);
    });

    it("should use default email provider", () => {
      delete process.env.EMAIL_PROVIDER;

      expect(loadEnv().emailProvider).toBe("mailtrap");
    });

    it("should normalize the email provider", () => {
      process.env.EMAIL_PROVIDER = "  BREVO  ";

      expect(loadEnv().emailProvider).toBe("brevo");
    });

    it("should use default client and server URLs", () => {
      const env = loadEnv();

      expect(env.clientUrl).toBe("http://localhost:3000");
      expect(env.serverUrl).toBe("http://localhost:5000");
    });

    it("should use an empty refresh token secret when missing", () => {
      delete process.env.REFRESH_TOKEN_SECRET;

      expect(loadEnv().refreshTokenSecret).toBe("");
    });

    it("should use an empty mail sender when missing", () => {
      delete process.env.MAIL_FROM;

      expect(loadEnv().mailFrom).toBe("");
    });

    it("should use the default server URL when SERVER_URL is missing", () => {
      delete process.env.SERVER_URL;

      expect(loadEnv().serverUrl).toBe("http://localhost:5000");
    });
  });

  describe("production validation", () => {
    beforeEach(() => {
      setProductionEnvironment();
    });

    it("should load a valid production configuration", () => {
      const env = loadEnv();

      expect(env.nodeEnv).toBe("production");
      expect(env.emailProvider).toBe("mailtrap");
      expect(env.mongoUri).toBe("mongodb://localhost:27017/hostelfix");
    });

    it("should throw when required variables are missing", () => {
      process.env.MONGO_URI = "";
      process.env.ACCESS_TOKEN_SECRET = "";

      expect(() => loadEnv()).toThrow(
        "Missing required environment variables: MONGO_URI, ACCESS_TOKEN_SECRET",
      );
    });

    it("should reject an unsupported email provider", () => {
      process.env.EMAIL_PROVIDER = "sendgrid";

      expect(() => loadEnv()).toThrow(
        "EMAIL_PROVIDER must be either mailtrap or brevo",
      );
    });

    it("should reject incomplete Mailtrap configuration", () => {
      process.env.MAILTRAP_PASS = "";

      expect(() => loadEnv()).toThrow("Mailtrap configuration is incomplete");
    });

    it("should reject Brevo configuration without an API key", () => {
      process.env.EMAIL_PROVIDER = "brevo";
      process.env.BREVO_API_KEY = "";

      expect(() => loadEnv()).toThrow(
        "BREVO_API_KEY is required when using Brevo",
      );
    });

    it("should accept valid Brevo configuration", () => {
      process.env.EMAIL_PROVIDER = "brevo";
      process.env.BREVO_API_KEY = "test-brevo-api-key";

      const env = loadEnv();

      expect(env.emailProvider).toBe("brevo");
      expect(env.brevoApiKey).toBe("test-brevo-api-key");
    });
  });
});
