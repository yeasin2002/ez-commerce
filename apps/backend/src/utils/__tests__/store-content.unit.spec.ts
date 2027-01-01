import path from "path";
import {
  STORE_CONTENT_DEFAULTS,
  STORE_CONTENT_SECTIONS,
  storeContentSchemas,
  withDefaults,
} from "../store-content";

const { store_details, hero, faq } = STORE_CONTENT_DEFAULTS;

describe("store content", () => {
  it("has the same defaults as the storefront", () => {
    const file = path.resolve(__dirname, "../../../../storefront/src/config/store-content.ts");
    expect(require(file).STORE_CONTENT_DEFAULTS).toEqual(STORE_CONTENT_DEFAULTS);
  });

  it.each(STORE_CONTENT_SECTIONS)("accepts its own defaults for %s", (section) => {
    expect(storeContentSchemas[section].parse(STORE_CONTENT_DEFAULTS[section])).toEqual(
      STORE_CONTENT_DEFAULTS[section]
    );
  });

  it.each(["/shop", "/", "/shop?sort=new", "https://example.com/sale"])("allows %s", (link) => {
    expect(storeContentSchemas.hero.safeParse({ ...hero, button_link: link }).success).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    " JavaScript:alert(1)",
    "data:text/html,x",
    "http://example.com",
    "//example.com",
    "/\\example.com",
    "https://",
    "shop",
    "/bd/shop",
    "/bd",
    "",
  ])("refuses the link %j", (link) => {
    expect(storeContentSchemas.hero.safeParse({ ...hero, button_link: link }).success).toBe(false);
  });

  it("needs a real profile for a social link", () => {
    const parse = (facebook_url: string) =>
      storeContentSchemas.store_details.safeParse({ ...store_details, facebook_url }).success;
    expect(parse("")).toBe(true);
    expect(parse("https://facebook.com/mystore")).toBe(true);
    expect(parse("https://facebook.com")).toBe(false);
    expect(parse("https://facebook.com/")).toBe(false);
    expect(parse("javascript:alert(1)//x")).toBe(false);
  });

  it("needs both the text and the link of a second button", () => {
    const result = storeContentSchemas.hero.safeParse({ ...hero, second_button_link: "" });
    expect(result.error!.issues[0].path).toEqual(["second_button_link"]);
    expect(
      storeContentSchemas.hero.safeParse({
        ...hero,
        second_button_link: "",
        second_button_label: "",
      }).success
    ).toBe(true);
  });

  it("fills in missing fields and replaces broken sections", () => {
    const content = withDefaults([
      { key: "hero", value: { title: "Hello" } },
      { key: "faq", value: { items: "broken" } },
      { key: "unknown", value: {} },
    ]);
    expect(content).toEqual({ ...STORE_CONTENT_DEFAULTS, hero: { ...hero, title: "Hello" }, faq });
  });
});
