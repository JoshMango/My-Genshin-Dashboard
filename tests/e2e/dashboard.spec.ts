import { expect, test, type Page } from "@playwright/test";
import { slots, type Character } from "../../lib/model";

test("reviews a GOOD upload, plans owned builds and keeps guidance local by default", async ({
  page,
}) => {
  await stubCatalog(page);
  await page.goto("/");
  await page.getByRole("dialog").getByText("Upload GOOD file").click();
  await page
    .locator(".good-import input[type=file]")
    .setInputFiles("public/demo.good.json");
  await expect(page.getByText("Review GOOD snapshot")).toBeVisible();
  await page.getByText("Confirm import").click();
  await page.getByText(/Plan builds & Abyss teams/).click();
  await page.reload();
  await page.getByRole("button", { name: "Plan owned builds" }).click();
  await expect(
    page.getByText("Recommended builds", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".plan-side .plan-member")).toHaveCount(4);
  await page.getByText("Compare stats & targets").first().click();
  await expect(page.getByRole("columnheader", { name: "Aim" })).toBeVisible();
  await page.getByLabel("Ask about this plan").fill("energy recharge");
  await expect(page.getByText(/If bursts miss/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask AI" })).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
});

const avatar = (
  id: number,
  element: string,
  hash: number,
  dex: string,
  quality = "QUALITY_ORANGE",
) => ({
  [id]: {
    Element: element,
    NameTextMapHash: hash,
    SideIconName: `/ui/UI_AvatarIcon_Side_${dex}.png`,
    QualityType: quality,
    WeaponType: "WEAPON_SWORD_ONE_HAND",
    SkillOrder: [11, 12, 13],
    Skills: {},
    Consts: [],
    BaseProps: { "1": 1000, "4": 400, "20": 0.05, "22": 0.5 },
  },
});
const data: Record<string, unknown> = {
  "avatars.json": {
    ...avatar(10000002, "Ice", 1, "Ayaka"),
    ...avatar(10000003, "Wind", 2, "Qin"),
    ...avatar(10000032, "Fire", 3, "Bennett"),
    ...avatar(10000073, "Grass", 6, "Nahida"),
    ...avatar(10000025, "Water", 7, "Xingqiu"),
    ...avatar(10000065, "Electric", 8, "Shinobu", "QUALITY_PURPLE"),
  },
  "weapons.json": {
    11513: {
      Rarity: 5,
      WeaponType: 1,
      Icon: "UI_EquipIcon_Sword_Regalis",
      NameTextMapHash: 12,
      BaseProps: { 4: 44.3358, 22: 0.192 },
      PropGrowCurves: { 4: 1304, 22: 2301 },
      BasePromote: [0, 31.1, 62.2, 93.4, 124.5, 155.6, 186.7],
    },
    11101: {
      Rarity: 1,
      WeaponType: 1,
      Icon: "UI_EquipIcon_Sword_Blunt",
      NameTextMapHash: 13,
      BaseProps: { 4: 23.245 },
      PropGrowCurves: {},
      BasePromote: [0],
    },
  },
  "relics.json": {
    Items: {
      1: {
        Rarity: 5,
        EquipType: 0,
        Icon: "/ui/UI_RelicIcon_14001_4.png",
        SetId: 14001,
      },
    },
    Sets: { 14001: { Name: "4", AddProps: {} } },
  },
  "locs.json": {
    en: {
      "1": "Kamisato Ayaka",
      "2": "Jean",
      "3": "Bennett",
      "4": "Blizzard Strayer",
      "5": "Snowswept Memory",
      "6": "Nahida",
      "7": "Xingqiu",
      "8": "Kuki Shinobu",
      "9": "Favonius Sword",
      "10": "Favonius Codex",
      "11": "Mistsplitter Reforged",
    },
  },
  "namecards.json": { 210166: { Icon: "/ui/UI_NameCardPic_Linette_P.jpg" } },
  "pfps.json": { 4500: { IconPath: "/ui/UI_AvatarIcon_Shenhe_Circle.png" } },
  "affixes.json": {},
  "curves.json": {
    1304: Array(90).fill(8.01),
    2301: Array(90).fill(4.594),
  },
  "relic_levels.json": {},
  "characters/kamisatoayaka.json": {
    title: "Frostflake Heron",
    description: "An Inazuman swordswoman from the Kamisato Clan.",
  },
  "talents/kamisatoayaka.json": {
    passive1: { name: "First ascension passive" },
    passive2: { name: "Fourth ascension passive" },
    passive3: { name: "Utility passive" },
    passive4: {
      name: "Additional passive",
      description: "An extra passive effect.",
    },
  },
  "mistsplitterreforged.json": {
    effectName: "Mistsplitter's Edge",
    r1: { description: "Gain a 12% Elemental DMG Bonus." },
  },
  "artifacts/goldentroupe.json": {
    effect2Pc: "Increases Elemental Skill DMG by 20%.",
    effect4Pc: "Increases Elemental Skill DMG by 25%.",
  },
};

async function stubCatalog(page: Page) {
  await page.route("https://raw.githubusercontent.com/**", async (route) => {
    const parts = new URL(route.request().url()).pathname.split("/");
    const file = parts.at(-1) ?? "";
    await route.fulfill({
      json: data[parts.slice(-2).join("/")] ?? data[file] ?? {},
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.route("https://enka.network/ui/**", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=",
        "base64",
      ),
    }),
  );
}

test("imports a showcase, navigates character tabs, saves a team, and calculates a worker estimate", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await stubCatalog(page);
  await page.route("**/api/enka/618285856", (route) =>
    route.fulfill({
      json: {
        ttl: 60,
        playerInfo: {
          nickname: "Traveler Example",
          level: 60,
          signature: "See you in Teyvat.",
          namecardId: 210166,
          profilePicture: { id: 4500 },
        },
        avatarInfoList: [
          {
            avatarId: 10000002,
            propMap: { "4001": { val: "90" } },
            fightPropMap: { "2001": 2200, "20": 0.7, "22": 1.5 },
            skillLevelMap: { "11": 8, "12": 8, "13": 9 },
            equipList: [
              {
                itemId: 11509,
                weapon: {
                  level: 90,
                  promoteLevel: 6,
                  affixMap: { "111509": 0 },
                },
                flat: {
                  nameTextMapHash: "11",
                  rankLevel: 5,
                  icon: "UI_EquipIcon_Sword_Narukami",
                  weaponStats: [
                    { appendPropId: "FIGHT_PROP_BASE_ATTACK", statValue: 674 },
                    {
                      appendPropId: "FIGHT_PROP_CRITICAL_HURT",
                      statValue: 44.1,
                    },
                  ],
                },
              },
              {
                itemId: 1,
                reliquary: { level: 21 },
                flat: {
                  nameTextMapHash: "5",
                  setNameTextMapHash: "4",
                  rankLevel: 5,
                  equipType: "EQUIP_BRACER",
                  icon: "UI_RelicIcon_14001_4",
                  reliquaryMainstat: {
                    mainPropId: "FIGHT_PROP_HP",
                    statValue: 4780,
                  },
                  reliquarySubstats: [
                    { appendPropId: "FIGHT_PROP_CRITICAL", statValue: 9.3 },
                  ],
                },
              },
            ],
          },
          {
            avatarId: 10000003,
            propMap: { "4001": { val: "91" } },
            fightPropMap: { "2001": 1150 },
          },
        ],
      },
    }),
  );
  await page.goto("/");
  const links = page.getByRole("navigation", { name: "Profile links" });
  await expect(links).toHaveCount(0);
  const welcome = page.getByRole("dialog").filter({
    has: page.getByRole("button", { name: "Got it", exact: true }),
  });
  await expect(welcome).toBeVisible();
  await expect(welcome.getByRole("button", { name: "Got it" })).toBeFocused();
  await welcome.getByRole("button", { name: "Upload GOOD file" }).click();
  await expect(welcome).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "What is a GOOD file?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Inventory Kamera" }),
  ).toHaveAttribute("href", /Inventory_Kamera/);
  await expect(
    page.getByRole("button", { name: "Upload GOOD file" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Enka UID" }).click();
  await page.getByLabel("Genshin UID").fill("618285856");
  await page.getByRole("button", { name: "Search Account" }).click();
  await expect(page.getByText("Traveler Example")).toBeVisible();
  const namecard = page.locator(".hero-namecard");
  await expect(namecard).toBeVisible();
  await expect(namecard).toHaveAttribute(
    "src",
    "https://enka.network/ui/UI_NameCardPic_Linette_P.jpg",
  );
  await expect(namecard).toHaveCSS("mask-image", /^linear-gradient/);
  await expect(
    page.getByRole("img", { name: "Account profile avatar" }),
  ).toHaveAttribute(
    "src",
    "https://enka.network/ui/UI_AvatarIcon_Shenhe_Circle.png",
  );
  await expect(page.getByText("Bio: See you in Teyvat.")).toBeVisible();
  await expect(
    links.getByRole("link", { name: "Leaderboards on Akasha.cv" }),
  ).toHaveAttribute("href", "https://akasha.cv/profile/618285856");
  await expect(
    links.getByRole("link", { name: "View public characters on Enka" }),
  ).toHaveAttribute("href", "https://enka.network/u/618285856/");
  if (
    await page.evaluate(
      () => matchMedia("(hover: hover) and (pointer: fine)").matches,
    )
  ) {
    const enka = links.getByRole("link", {
      name: "View public characters on Enka",
    });
    await enka.hover();
    await expect(enka).toHaveCSS("translate", "0px -3px");
  }
  const ayaka = page.getByRole("button", { name: /Kamisato Ayaka/ });
  const baseLevel = ayaka.getByText("Lv. 90", { exact: true });
  await expect(baseLevel).toBeVisible();
  await expect(baseLevel).not.toHaveAttribute("data-high-level", "");
  const highLevel = page
    .getByRole("button", { name: /Jean.*Showcase/ })
    .getByText("Lv. 91", { exact: true });
  await expect(highLevel).toHaveCSS("color", "rgb(243, 201, 118)");
  const ayakaCard = page.locator(".character-card").filter({ has: ayaka });
  const rosterWeapon = ayakaCard.locator(".roster-weapon");
  await expect(
    rosterWeapon.getByRole("img", { name: "Mistsplitter Reforged" }),
  ).toBeVisible();
  await expect(rosterWeapon).toHaveAttribute("data-rarity", "5");
  await expect(
    ayakaCard
      .locator(".roster-artifact-icons")
      .getByRole("img", { name: "Blizzard Strayer Flower" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      rosterWeapon.evaluate(
        (tile) => getComputedStyle(tile, "::before").animationName,
      ),
    )
    .toBe("weapon-gold-drift");
  await expect(
    ayaka.getByRole("img", { name: "5-star rarity" }).locator("svg"),
  ).toHaveCount(5);
  await ayaka.click();
  await expect(
    page
      .getByRole("dialog", { name: /Kamisato Ayaka/ })
      .getByRole("heading", { name: "Kamisato Ayaka", exact: true }),
  ).toBeVisible();
  const drawer = page.getByRole("dialog", { name: /Kamisato Ayaka/ });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByRole("heading", { name: "About Kamisato Ayaka" }),
  ).toBeVisible();
  await expect(
    drawer.getByText("An Inazuman swordswoman from the Kamisato Clan."),
  ).toBeVisible();
  await expect(
    drawer
      .locator(".detail-identity")
      .getByRole("img", { name: "5-star rarity" })
      .locator("svg"),
  ).toHaveCount(5);
  const art = drawer.getByRole("img", { name: "Kamisato Ayaka splash art" });
  await expect(art).toHaveAttribute("src", /UI_Gacha_AvatarImg_Ayaka\.png$/);
  await expect(drawer.locator(".drawer-art")).toHaveAttribute(
    "data-rarity",
    "5",
  );
  expect(
    await drawer.evaluate((element) => {
      const art = element.querySelector(".drawer-art")?.getBoundingClientRect();
      const details = element
        .querySelector('[role="tablist"]')
        ?.getBoundingClientRect();
      if (!art || !details) return false;
      return matchMedia("(min-width: 50rem) and (min-height: 30rem)").matches
        ? art.right < details.left
        : art.bottom < details.top;
    }),
  ).toBe(true);
  await expect(art).toHaveCSS("animation-name", "character-art-float");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(art).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const weapon = drawer.getByRole("button", { name: /Mistsplitter Reforged/ });
  const weaponGlow = () =>
    weapon.evaluate(
      (element) => getComputedStyle(element, "::before").animationName,
    );
  await expect.poll(weaponGlow).toBe("weapon-gold-drift");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(weaponGlow).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(
    weapon.getByRole("img", { name: "5-star rarity" }).locator("svg"),
  ).toHaveCount(5);
  await expect(weapon.locator("img")).toHaveAttribute(
    "src",
    /UI_EquipIcon_Sword_Narukami\.png$/,
  );
  const passive = drawer.getByText("Gain a 12% Elemental DMG Bonus.");
  await expect(passive).toBeHidden();
  if (
    await page.evaluate(
      () => matchMedia("(hover: hover) and (pointer: fine)").matches,
    )
  ) {
    await weapon.hover();
  } else {
    await weapon.tap();
  }
  await expect(passive).toBeVisible();
  const weaponStats = drawer.locator(".weapon-passive .weapon-stats");
  await expect(weaponStats.locator("dt")).toHaveText(["Base ATK", "CRIT DMG"]);
  await expect(weaponStats.locator("dd")).toHaveText(["674", "44.1%"]);
  await weapon.press("Escape");
  await expect(passive).toBeHidden();
  await expect(drawer).toBeVisible();
  await expect(page.locator(".combat-stat[data-essential] dt")).toHaveText([
    "ATKEssential",
    "CRIT RateEssential",
    "CRIT DMGEssential",
  ]);
  const stats = page.getByRole("tab", { name: "Details / Stats" });
  await stats.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Artifacts" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Flower" })).toBeVisible();
  const flower = page
    .locator(".artifact-grid article")
    .filter({ has: page.getByRole("heading", { name: "Flower" }) });
  await expect(flower.getByText("Snowswept Memory")).toBeVisible();
  await expect(flower.getByText("9.3%")).toBeVisible();
  await expect(
    flower.getByRole("img", { name: "5-star rarity" }).locator("svg"),
  ).toHaveCount(5);
  await expect(flower.locator("img")).toHaveAttribute(
    "src",
    /UI_RelicIcon_14001_4/,
  );
  await page.getByRole("tab", { name: "Talents" }).click();
  await expect(page.getByText("Elemental Burst · Lv. 9")).toBeVisible();
  await expect(drawer.locator(".passive-talents details")).toHaveCount(4);
  await drawer.getByText("Additional passive", { exact: true }).click();
  await expect(drawer.getByText("An extra passive effect.")).toBeVisible();

  const buildDetails = drawer.getByRole("region", { name: "Build details" });
  const portrait = drawer.locator(".drawer-portrait");
  const closeDetails = drawer.getByRole("button", { name: "Close details" });
  if (
    await page.evaluate(
      () => matchMedia("(min-width: 50rem) and (min-height: 30rem)").matches,
    )
  ) {
    await buildDetails.evaluate((element) => {
      element.scrollTop = 0;
    });
    const [portraitTop, toolbarTop] = await Promise.all([
      portrait.evaluate((element) => element.getBoundingClientRect().top),
      closeDetails.evaluate((element) => element.getBoundingClientRect().top),
    ]);
    await buildDetails.hover();
    await page.mouse.wheel(0, 300);
    await expect
      .poll(() => buildDetails.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    const detailsScroll = await buildDetails.evaluate(
      (element) => element.scrollTop,
    );
    await portrait.hover();
    await page.mouse.wheel(0, 300);
    expect(await buildDetails.evaluate((element) => element.scrollTop)).toBe(
      detailsScroll,
    );
    expect(await drawer.evaluate((element) => element.scrollTop)).toBe(0);
    expect(
      await portrait.evaluate((element) => element.getBoundingClientRect().top),
    ).toBeCloseTo(portraitTop);
    expect(
      await closeDetails.evaluate(
        (element) => element.getBoundingClientRect().top,
      ),
    ).toBeCloseTo(toolbarTop);
  } else {
    await drawer.evaluate((element) => {
      element.scrollTop = 0;
    });
    const top = await portrait.evaluate(
      (element) => element.getBoundingClientRect().top,
    );
    await drawer.evaluate((element) => {
      element.scrollTop = 300;
    });
    expect(
      await portrait.evaluate((element) => element.getBoundingClientRect().top),
    ).toBeLessThan(top);
    expect(await buildDetails.evaluate((element) => element.scrollTop)).toBe(0);
  }
  await drawer.getByRole("button", { name: "Edit build" }).click();
  await expect(
    buildDetails.getByRole("heading", { name: "Edit build" }),
  ).toBeInViewport();
  await expect(
    buildDetails.getByRole("button", { name: "Compare this build" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close details" }).click();
  await page.getByRole("link", { name: "Teams", exact: true }).click();
  await page.getByRole("button", { name: "Choose slot 1" }).click();
  await page.getByRole("button", { name: /Kamisato Ayaka/ }).click();
  await expect(
    page.getByRole("heading", { name: "Slot recommendations" }),
  ).toBeVisible();
  await page.getByLabel("Team name").fill("Freeze test");
  await page.getByRole("button", { name: "Save team" }).click();
  await expect(page.getByText("Saved Freeze test.")).toBeVisible();
  await page.getByRole("link", { name: "Compare", exact: true }).click();
  await expect(page.getByText(/estimated DPS/).first()).toBeVisible();
  const dps = page.getByRole("progressbar", {
    name: "Baseline estimated team DPS",
  });
  await expect(dps).toBeVisible();
  expect(Number(await dps.getAttribute("value"))).toBeGreaterThan(0);
  await page
    .getByRole("combobox", { name: "Slot 2", exact: true })
    .selectOption("10000003");
  await expect(
    page.getByRole("progressbar", { name: "Jean damage share" }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("combobox", { name: "Baseline team" })
    .selectOption({ label: "Freeze test" });
  await expect(
    page
      .getByRole("progressbar", { name: "Kamisato Ayaka damage share" })
      .first(),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("recovers missing weapon stats on saved showcase builds without a UID refresh", async ({
  page,
}) => {
  await stubCatalog(page);
  await page.addInitScript(() => {
    const saved = {
      source: "showcase",
      rarity: 5,
      level: 90,
      ascension: 6,
      constellation: 0,
      talents: [],
      constellations: [],
      stats: {},
      base: {},
      artifacts: [],
    };
    localStorage.setItem(
      "genshin.roster.v1",
      JSON.stringify({
        manual: [],
        imported: [],
        profile: {
          uid: "618285856",
          characters: [
            {
              ...saved,
              id: "10000089",
              name: "Furina",
              weapon: {
                id: "11513",
                name: "Splendor of Tranquil Waters",
                rarity: 5,
                level: 90,
                ascension: 6,
                refinement: 1,
                stats: [],
              },
            },
            {
              ...saved,
              id: "10000002",
              name: "Kamisato Ayaka",
              weapon: {
                id: "11101",
                name: "Dull Blade",
                rarity: 1,
                level: 1,
                ascension: 0,
                refinement: 1,
                stats: [],
              },
            },
          ],
        },
      }),
    );
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Got it" }).click();

  for (const [character, weapon, labels, values] of [
    [
      "Furina",
      "Splendor of Tranquil Waters",
      ["Base ATK", "CRIT DMG"],
      ["542", "88.2%"],
    ],
    ["Kamisato Ayaka", "Dull Blade", ["Base ATK"], ["23"]],
  ] as const) {
    await page.getByRole("button", { name: new RegExp(character) }).click();
    const trigger = page.getByRole("button", { name: new RegExp(weapon) });
    if (await page.evaluate(() => matchMedia("(hover: hover)").matches)) {
      await trigger.hover();
    } else {
      await trigger.tap();
    }
    const stats = page.locator(".weapon-passive .weapon-stats");
    await expect(stats.locator("dt")).toHaveText([...labels]);
    await expect(stats.locator("dd")).toHaveText([...values]);
    await page.getByRole("button", { name: "Close details" }).click();
  }
});

test("highlights active artifact sets in the character header", async ({
  page,
}) => {
  await stubCatalog(page);
  const golden = "Golden Troupe";
  const instructor = "Instructor";
  const berserker = "Berserker";
  const adventurer = "Adventurer";
  const setRarities: Record<string, number> = {
    [golden]: 5,
    [instructor]: 4,
    [berserker]: 3,
    [adventurer]: 2,
  };
  const mixed = [
    "Blizzard Strayer",
    "Noblesse Oblige",
    "Gladiator's Finale",
    "Emblem of Severed Fate",
  ];
  const builds = [
    {
      id: "10000089",
      name: "Furina",
      equipped: [golden, golden, golden, golden, mixed[0]],
      active: [golden],
    },
    {
      id: "10000003",
      name: "Jean",
      equipped: [golden, golden, instructor, instructor, mixed[0]],
      active: [golden, instructor],
    },
    {
      id: "10000032",
      name: "Bennett",
      equipped: [berserker, berserker, adventurer, adventurer, mixed[0]],
      active: [berserker, adventurer],
    },
    { id: "10000002", name: "Kamisato Ayaka", equipped: mixed, active: [] },
  ];
  const characters: Character[] = builds.map(({ id, name, equipped }) => ({
    id,
    name,
    rarity: 5,
    level: 90,
    ascension: 6,
    constellation: 0,
    source: "showcase",
    stats: {},
    base: {},
    talents: [],
    constellations: [],
    artifacts: equipped.map((setName, i) => ({
      id: `${id}-${i}`,
      setName,
      slot: slots[i],
      rarity: setRarities[setName] ?? 5,
      level: 20,
      icon: `https://enka.network/ui/UI_RelicIcon_${setName === golden ? 15032 : 15017}_${i + 1}.png`,
      main: { key: "hp", value: 4780 },
      substats: [],
    })),
  }));
  await page.addInitScript((characters) => {
    localStorage.setItem(
      "genshin.roster.v1",
      JSON.stringify({
        manual: [],
        imported: [],
        profile: { uid: "618285856", characters },
      }),
    );
  }, characters);
  await page.goto("/");
  await page.getByRole("button", { name: "Got it" }).click();

  for (const { name, active } of builds) {
    await page.getByRole("button", { name: new RegExp(name) }).click();
    const summary = page.locator(".equipped-set-summary");
    await expect(summary).toHaveCount(0);
    await page.getByRole("tab", { name: "Artifacts" }).click();
    const panel = page.getByRole("tabpanel", { name: "Artifacts" });
    const bonuses = panel.locator(".set-bonuses");
    await expect(summary.locator("strong")).toHaveText(active);
    await expect(summary.locator("img")).toHaveCount(active.length);
    const icons = summary.locator(".equipped-set-icon");
    for (const [index, setName] of active.entries()) {
      const rarity = setRarities[setName];
      const icon = icons.nth(index);
      await expect(icon).toHaveAttribute("data-rarity", String(rarity));
      const glow = () =>
        icon.evaluate((element) => {
          const style = getComputedStyle(element, "::before");
          return {
            animation: style.animationName,
            gradient: style.backgroundImage,
          };
        });
      const glowColors: Record<number, string> = {
        5: "244, 200, 117",
        4: "182, 139, 230",
        3: "121, 183, 232",
      };
      const normal = await glow();
      expect(normal.animation).toBe(
        rarity === 5 ? "weapon-gold-drift" : "none",
      );
      expect(normal.gradient).toContain(glowColors[rarity] ?? "none");

      if (rarity === 5) {
        if (
          await page.evaluate(
            () => matchMedia("(hover: hover) and (pointer: fine)").matches,
          )
        ) {
          await icon.hover();
          await expect(icon.locator("img")).toHaveCSS(
            "animation-name",
            "character-art-float",
          );
        }
        await page.emulateMedia({ reducedMotion: "reduce" });
        await expect
          .poll(glow)
          .toEqual({ animation: "none", gradient: normal.gradient });
        await expect(icon.locator("img")).toHaveCSS("animation-name", "none");
        await page.emulateMedia({ reducedMotion: "no-preference" });
      }
    }
    await expect(bonuses.getByText("2-piece active")).toHaveCount(
      active.length,
    );
    await expect(bonuses.getByText("4-piece active")).toHaveCount(
      name === "Furina" ? 1 : 0,
    );
    if (name === "Furina") {
      await expect(
        bonuses.getByText("Increases Elemental Skill DMG by 25%."),
      ).toBeVisible();
    }
    if (active.length === 2) {
      await expect(summary).toHaveAttribute("data-split", "true");
      const [first, second] = await summary
        .locator("img")
        .evaluateAll((icons) =>
          icons.map((icon) => icon.getBoundingClientRect().toJSON()),
        );
      expect(second.left).toBeGreaterThan(first.left);
      expect(second.left).toBeLessThan(first.right);
    }
    if (active.length === 0) await expect(summary).toHaveCount(0);
    await page.getByRole("button", { name: "Close details" }).click();
  }
});

test("handles empty and rate-limited showcases, and persists accessible themes", async ({
  page,
}) => {
  await stubCatalog(page);
  await page.route("**/api/enka/618285856", (route) =>
    route.fulfill({ json: { ttl: 30, playerInfo: { nickname: "Empty" } } }),
  );
  await page.route("**/api/enka/618285857", (route) =>
    route.fulfill({
      status: 429,
      json: { message: "Enka is busy. Wait a minute before trying again." },
    }),
  );
  await page.goto("/");
  const ripple = () =>
    page
      .locator(".hero-orbit")
      .evaluate((orbit) => getComputedStyle(orbit, "::before").animationName);
  await expect.poll(ripple).toBe("roster-ripple");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(ripple).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog").filter({
      has: page.getByRole("button", { name: "Got it", exact: true }),
    }),
  ).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Character roster" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Enka UID" })).toBeFocused();
  await page.getByLabel("Genshin UID").fill("618285856");
  await page.getByRole("button", { name: "Search Account" }).click();
  await expect(page.getByText("No public showcase builds")).toBeVisible();
  await page.getByLabel("Genshin UID").fill("618285857");
  await page.getByRole("button", { name: "Search Account" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Enka is busy" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Background").selectOption("Liyue");
  await page.getByLabel("Animations").uncheck();
  await page.reload();
  await expect(page.getByLabel("Background")).toHaveValue("Liyue");
  await expect(page.getByLabel("Animations")).not.toBeChecked();
  await expect(page.getByRole("link", { name: "Privacy" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  await page.getByRole("link", { name: "Roster", exact: true }).click();
  await expect.poll(ripple).toBe("none");
});

function sampleGlb() {
  const vertices = Buffer.alloc(36);
  [-1, -1, 0, 1, -1, 0, 0, 1, 0].forEach((value, index) =>
    vertices.writeFloatLE(value, index * 4),
  );
  const json = JSON.stringify({
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: vertices.length }],
    bufferViews: [{ buffer: 0, byteLength: vertices.length, target: 34962 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [-1, -1, 0],
        max: [1, 1, 0],
      },
    ],
  });
  const padded = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4));
  const header = Buffer.alloc(20);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + padded.length + vertices.length, 8);
  header.writeUInt32LE(padded.length, 12);
  header.write("JSON", 16);
  const binary = Buffer.alloc(8);
  binary.writeUInt32LE(vertices.length);
  binary.write("BIN", 4);
  return Buffer.concat([header, padded, binary, vertices]);
}

test("opens, remembers, and removes a character's local 3D model", async ({
  page,
}, testInfo) => {
  await stubCatalog(page);
  await page.route("**/api/enka/618285856", (route) =>
    route.fulfill({
      json: {
        playerInfo: { nickname: "Example" },
        avatarInfoList: [{ avatarId: 10000002 }],
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Got it" }).click();
  await page.getByLabel("Genshin UID").fill("618285856");
  await page.getByRole("button", { name: "Search Account" }).click();
  await page.getByRole("button", { name: /Kamisato Ayaka/ }).waitFor();
  await page.goto("/character/10000002");
  await page.getByLabel("Load 3D model").setInputFiles({
    name: "bad.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.from("bad model"),
  });
  await expect(page.getByText("Choose a GLB model file.")).toBeVisible();
  await page.getByLabel("Load 3D model").setInputFiles({
    name: "example.glb",
    mimeType: "model/gltf-binary",
    buffer: sampleGlb(),
  });
  const viewer = page.locator("model-viewer");
  await expect(viewer).toHaveAttribute("camera-controls", "");
  await expect
    .poll(() =>
      viewer.evaluate(
        (element) => (element as HTMLElement & { loaded: boolean }).loaded,
      ),
    )
    .toBe(true);
  if (testInfo.project.name === "desktop") {
    const orbit = () =>
      viewer.evaluate(
        (element) =>
          (
            element as HTMLElement & { getCameraOrbit: () => { theta: number } }
          ).getCameraOrbit().theta,
      );
    const initial = await orbit();
    await viewer.scrollIntoViewIfNeeded();
    const box = (await viewer.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2, {
      steps: 12,
    });
    await page.mouse.up();
    await expect
      .poll(async () => Math.abs((await orbit()) - initial))
      .toBeGreaterThan(0.1);
  }
  await page.getByRole("button", { name: "Splash art" }).click();
  await expect(page.getByRole("img", { name: "Kamisato Ayaka" })).toBeVisible();
  await page.getByRole("tab", { name: "Artifacts" }).click();
  await page.getByRole("tab", { name: "Details / Stats" }).click();
  await expect(viewer).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Remove model" }).click();
  await expect(viewer).toHaveCount(0);
  await expect(page.getByText("Local model removed.")).toBeVisible();
});

test("keeps shared page content inside the device with landscape gutters", async ({
  page,
}) => {
  await stubCatalog(page);
  for (const size of [
    { width: 320, height: 740 },
    { width: 844, height: 390 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(size);
    for (const path of [
      "/",
      "/teams",
      "/compare",
      "/settings",
      "/about",
      "/privacy",
    ]) {
      await page.goto(path);
      const layout = await page.locator("main").evaluate((main) => {
        const box = main.getBoundingClientRect();
        return {
          left: box.left,
          right: window.innerWidth - box.right,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(layout.overflow, path).toBeLessThanOrEqual(0);
      if (size.width > size.height) {
        expect(layout.left, path).toBeGreaterThanOrEqual(16);
        expect(layout.right, path).toBeGreaterThanOrEqual(16);
      }
    }
  }
});

test("discovers a Hyperbloom team from the owned roster and sends it to Compare", async ({
  page,
}) => {
  await stubCatalog(page);
  await page.route("**/api/enka/618285856", (route) =>
    route.fulfill({
      json: {
        playerInfo: { nickname: "Discovery example" },
        avatarInfoList: [10000073, 10000025, 10000065, 10000032].map(
          (avatarId) => ({
            avatarId,
            propMap: { "4001": { val: "90" } },
            fightPropMap: { "2001": 1600, "28": 150 },
            equipList: [
              {
                itemId: avatarId === 10000073 ? 14401 : 11401,
                weapon: { level: 90, promoteLevel: 6 },
                flat: {
                  nameTextMapHash: avatarId === 10000073 ? "10" : "9",
                  rankLevel: 4,
                },
              },
            ],
          }),
        ),
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Got it" }).click();
  await page.getByLabel("Genshin UID").fill("618285856");
  await page.getByRole("button", { name: "Search Account" }).click();
  await expect(
    page.getByRole("link", { name: "Leaderboards on Akasha.cv" }),
  ).toHaveAttribute("href", "https://akasha.cv/profile/618285856");
  await page.reload();
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(
    page.getByRole("button", { name: /Nahida.*Showcase/ }),
  ).toBeVisible();
  const shinobu = page.getByRole("button", { name: /Kuki Shinobu.*Showcase/ });
  await expect(
    shinobu.getByRole("img", { name: "4-star rarity" }).locator("svg"),
  ).toHaveCount(4);
  await shinobu.click();
  const shinobuDrawer = page.getByRole("dialog", { name: /Kuki Shinobu/ });
  await expect(
    shinobuDrawer
      .locator(".detail-identity")
      .getByRole("img", { name: "4-star rarity" })
      .locator("svg"),
  ).toHaveCount(4);
  await shinobuDrawer.getByRole("button", { name: "Close details" }).click();
  await page.getByRole("link", { name: "Teams", exact: true }).click();
  await page.getByRole("link", { name: "Discover", exact: true }).click();
  await expect(
    page
      .getByRole("combobox", { name: "Must include" })
      .locator('option[value="10000065"]'),
  ).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Playstyle" })
    .selectOption("Reaction team");
  await page
    .getByRole("combobox", { name: "Reaction", exact: true })
    .selectOption("Hyperbloom");
  await page
    .getByRole("combobox", { name: "Must include" })
    .selectOption("10000065");
  await page.getByRole("button", { name: "Find teams" }).click();
  await expect(
    page.getByText("1 valid combinations scored.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("Supports Hyperbloom", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save team" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved Nahida" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Simulate", exact: true }).click();
  await expect(page).toHaveURL(/\/compare\?simulate=1$/);
  await expect(
    page
      .getByRole("progressbar", { name: "Kuki Shinobu damage share" })
      .first(),
  ).toBeVisible();
  await expect(page.getByText(/simulated team DPS/)).toBeVisible({
    timeout: 45_000,
  });
  await expect(
    page.getByText(/^[1-9][\d,]* simulated team DPS$/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Teams", exact: true }).click();
  await page.getByRole("link", { name: "Open in Compare" }).click();
  await expect(page).toHaveURL(/\/compare\?team=/);
  await expect(
    page.getByRole("combobox", { name: "Baseline team" }),
  ).not.toHaveValue("");
});
