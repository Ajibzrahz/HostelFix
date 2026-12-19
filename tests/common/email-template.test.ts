
import { verificationEmailTemplate } from "../../src/common/utils/email-template";

describe("verificationEmailTemplate", () => {
  it("should generate a verification email with the user's name", () => {
    const result = verificationEmailTemplate(
      "Raheem",
      "https://hostelfix.com/verify?token=abc",
    );

    expect(result.subject).toBe("Verify your account");
    expect(result.html).toContain("Hello Raheem,");
    expect(result.html).toContain(
      'href="https://hostelfix.com/verify?token=abc"',
    );
    expect(result.html).toContain("Verify Account");
  });

  it("should use 'there' when the user's name is empty", () => {
    const result = verificationEmailTemplate(
      "",
      "https://hostelfix.com/verify?token=abc",
    );

    expect(result.html).toContain("Hello there,");
  });

  it("should escape HTML characters in the name and verification link", () => {
    const result = verificationEmailTemplate(
      `<script>alert("xss")</script>`,
      `https://hostelfix.com/verify?name=O'Brien&status=<pending>`,
    );

    expect(result.html).toContain(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;",
    );
    expect(result.html).toContain(
      "O&#39;Brien&amp;status=&lt;pending&gt;",
    );
    expect(result.html).not.toContain("<script>");
  });
});
