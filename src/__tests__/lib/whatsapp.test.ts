import { describe, expect, it } from "vitest";

import { whatsappNumber, whatsappOrderUrl } from "@/lib/whatsapp";

describe("whatsappNumber", () => {
  it("turns Kenyan local numbers into the international form", () => {
    expect(whatsappNumber("0706 832 535")).toBe("254706832535");
    expect(whatsappNumber("0112-345-678")).toBe("254112345678");
    expect(whatsappNumber("706832535")).toBe("254706832535");
  });
  it("keeps numbers already in international form", () => {
    expect(whatsappNumber("+254 706 832535")).toBe("254706832535");
    expect(whatsappNumber("254706832535")).toBe("254706832535");
  });
  it("returns null for an empty or too-short number", () => {
    expect(whatsappNumber("")).toBeNull();
    expect(whatsappNumber(undefined)).toBeNull();
    expect(whatsappNumber("12345")).toBeNull();
  });
});

describe("whatsappOrderUrl", () => {
  it("prefills the product name, price and link", () => {
    const url = whatsappOrderUrl({
      phone: "0706832535",
      productName: "Steel Kettle 2L",
      priceLabel: "KES 1,200",
      productUrl: "https://alphachinamarket.co.ke/catalog/ACM-1",
    })!;
    expect(url.startsWith("https://wa.me/254706832535?text=")).toBe(true);
    const text = decodeURIComponent(url.split("?text=")[1]!);
    expect(text).toContain("Steel Kettle 2L");
    expect(text).toContain("KES 1,200");
    expect(text).toContain("https://alphachinamarket.co.ke/catalog/ACM-1");
  });
  it("is null without a usable phone", () => {
    expect(
      whatsappOrderUrl({ phone: "", productName: "x", priceLabel: "KES 1", productUrl: "u" }),
    ).toBeNull();
  });
});
