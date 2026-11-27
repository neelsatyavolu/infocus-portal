import { describe, expect, it } from "vitest";
import { adminDirectoryResultUrl, toDirectoryPeople } from "@/src/server/google-directory";

describe("toDirectoryPeople", () => {
  it("takes the primary name and email, a real photo, and skips people without email", () => {
    expect(
      toDirectoryPeople({
        people: [
          {
            names: [{ displayName: "Abby E." }, { displayName: "Abby Example", metadata: { primary: true } }],
            emailAddresses: [{ value: "alias@example.edu" }, { value: "Abby@Example.edu", metadata: { primary: true } }],
            photos: [{ url: "https://example.edu/default.png", default: true }]
          },
          { names: [{ displayName: "No Email" }] },
          { names: [{ displayName: "  " }], emailAddresses: [{ value: "otto@example.edu" }], photos: [{ url: "https://example.edu/otto.png" }] },
          { emailAddresses: [{ value: "abby@example.edu" }] }
        ]
      })
    ).toEqual([
      { name: "Abby Example", email: "abby@example.edu", photoUrl: null },
      { name: null, email: "otto@example.edu", photoUrl: "https://example.edu/otto.png" }
    ]);
  });

  it("returns nothing when Google found nobody", () => {
    expect(toDirectoryPeople({})).toEqual([]);
  });
});

describe("adminDirectoryResultUrl", () => {
  it("marks success or carries the error message", () => {
    expect(new URL(adminDirectoryResultUrl()).searchParams.get("directory")).toBe("connected");
    const failed = new URL(adminDirectoryResultUrl("Nope"));
    expect(failed.searchParams.get("directory")).toBe("error");
    expect(failed.searchParams.get("directoryMessage")).toBe("Nope");
  });
});
