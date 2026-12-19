
describe("Cookie options", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  function loadCookieOptions() {
    let cookieOptions: typeof import("../../src/common/utils/cookie-option").cookieOptions;

    jest.isolateModules(() => {
      cookieOptions =
        require("../../src/common/utils/cookie-option").cookieOptions;
    });

    return cookieOptions!;
  }

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    jest.resetModules();
  });

  it("should use secure cookies and sameSite none in production", () => {
    process.env.NODE_ENV = "production";

    const options = loadCookieOptions();

    expect(options).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "none",
    });
  });

  it("should use non-secure cookies and sameSite strict outside production", () => {
    process.env.NODE_ENV = "test";

    const options = loadCookieOptions();

    expect(options).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "strict",
    });
  });
});
