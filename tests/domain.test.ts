import { describe, expect, it } from "vitest";
import { priceFor, formatMoney } from "@/domain/pricing";
import { checkNameLocal, cleanName, hasProfanity, pronKey } from "@/domain/names";
import { achievementClipKey, enabledSantas, nameLine } from "@/domain/catalog";
import { countryFromHeader, countryFromTimezone, editionForCountry } from "@/domain/geo";

describe("pricing", () => {
  it("charges first kid + extras", () => {
    expect(priceFor("us", 1).amount).toBe(299);
    expect(priceFor("us", 3).amount).toBe(299 + 2 * 199);
    expect(priceFor("br", 2).amount).toBe(1990 + 990);
  });
  it("formats money", () => {
    expect(formatMoney(299, "usd")).toContain("2.99");
    expect(formatMoney(1990, "brl")).toContain("19,90");
  });
  it("Brazil gets BRL", () => {
    expect(editionForCountry("BR")).toBe("br");
    expect(editionForCountry("US")).toBe("us");
    expect(editionForCountry(null)).toBe("us");
  });
  it("detects Brazil from Cloudflare header or time zone", () => {
    expect(countryFromHeader("br")).toBe("BR");
    expect(countryFromHeader("XX")).toBeNull();
    expect(countryFromHeader("T1")).toBeNull();
    expect(countryFromTimezone("America/Sao_Paulo")).toBe("BR");
    expect(countryFromTimezone("America/Manaus")).toBe("BR");
    expect(countryFromTimezone("America/New_York")).toBe("ZZ");
    expect(countryFromTimezone("America/Argentina/Buenos_Aires")).toBe("ZZ");
    expect(editionForCountry(countryFromTimezone("America/Recife"))).toBe("br");
  });
});

describe("names", () => {
  it("accepts real names incl. accents and hyphens", () => {
    for (const n of ["Sofia", "José", "Ana-Clara", "Maël", "O'Brien", "Thaís", "Dick", "Concha"]) expect(checkNameLocal(n).ok, n).toBe(true);
  });
  it("cleans and capitalizes", () => {
    expect(cleanName("  sofia  ")).toBe("Sofia");
  });
  it("rejects bad shapes", () => {
    for (const n of ["", "123", "<script>", "a".repeat(31), "Иван"]) expect(checkNameLocal(n).ok, n).toBe(false);
  });
  it("catches profanity and leetspeak", () => {
    for (const n of ["shit", "sh1t", "fuuuck", "caralho", "puta", "mierda"]) expect(hasProfanity(n), n).toBe(true);
    for (const n of ["Sofia", "Matteo", "Scunthorpe"]) expect(hasProfanity(n), n).toBe(false);
  });
  it("pronunciation key ignores case/space/accents consistently", () => {
    expect(pronKey("Sofia")).toBe(pronKey(" sofia "));
  });
});

describe("catalog", () => {
  it("gendered achievement clips", () => {
    expect(achievementClipKey("wonderful", "pt", "f")).toBe("ach_wonderful_f");
    expect(achievementClipKey("bike", "pt", "f")).toBe("ach_bike");
    expect(achievementClipKey("wonderful", "en", "f")).toBe("ach_wonderful");
  });
  it("name line repeats the name three times", () => {
    expect(nameLine("en", "Sofia").match(/Sofia/g)?.length).toBe(3);
  });
  it("enabled santas from env", () => {
    process.env.SANTAS_ENABLED = "white,black,nope";
    expect(enabledSantas()).toEqual(["white", "black"]);
    delete process.env.SANTAS_ENABLED;
    expect(enabledSantas()).toEqual(["white"]);
  });
});
