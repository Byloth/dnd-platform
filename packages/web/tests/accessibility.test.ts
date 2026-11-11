/**
 * Every screen of the site so far, in both languages, through axe and the keyboard check
 * (docs/phase-1/07-testing-accessibility-performance.md): the characters page, a character's sheet with its
 * explanation drawer open, the packages page and the site's bar and footer. The accessible tree of the sheet is
 * asserted on its key elements.
 */

import "fake-indexeddb/auto";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { flushPromises } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { parse } from "yaml";
import { afterEach, describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";

import type { Character } from "@byloth/dnd-platform-engine";

import NavigationBar from "@/components/globals/NavigationBar.vue";
import SiteFooter from "@/components/globals/SiteFooter.vue";
import SheetView from "@/components/sheet/SheetView.vue";
import type { Language } from "@/stores/preferences";
import CharactersPage from "@/pages/index.vue";
import CharacterPage from "@/pages/characters/[id]/index.vue";
import PackagesPage from "@/pages/packages/index.vue";
import WizardPage from "@/pages/characters/new.vue";
import PrivacyPage from "@/pages/privacy.vue";
import RoadmapPage from "@/pages/roadmap.vue";
import SettingsPage from "@/pages/settings.vue";
import CreditsPage from "@/pages/credits.vue";
import ConsentBanner from "@/components/globals/ConsentBanner.vue";
import EditPage from "@/pages/characters/[id]/edit.vue";
import CompendiumPage from "@/pages/compendium/index.vue";
import ChangelogPage from "@/pages/changelog/[id].vue";
import UpdateNotice from "@/components/sheet/UpdateNotice.vue";
import CompendiumKindPage from "@/pages/compendium/[kind]/index.vue";
import CompendiumEntryPage from "@/pages/compendium/[kind]/[id].vue";

import { accessibleTree, expectKeyboardOperable, expectNoAxeViolations } from "./accessibility";
import { clearBrowserStorage, ROOT, serveDemoCharacters, serveSite, SRD, waitFor } from "./helpers";

serveSite();
serveDemoCharacters(["cleric-l5", "monk-l20"]);

const LANGUAGES: readonly Language[] = ["en", "it"];

let _mounted: VueWrapper | undefined;

async function render(component: Parameters<typeof mountSuspended>[0], options: Record<string, unknown> = {})
{
    _mounted = await mountSuspended(component, { ...options, attachTo: document.body });
    await flushPromises();

    return _mounted;
}

async function speak(language: Language): Promise<void>
{
    usePreferencesStore().language = language;
    await useNuxtApp().$i18n.setLocale(language);
}

async function expectAccessible(wrapper: VueWrapper): Promise<void>
{
    await expectNoAxeViolations(wrapper);
    expectKeyboardOperable(wrapper);
}

function character(name: string): Character
{
    return parse(readFileSync(resolve(ROOT, "fixtures", "characters", name, "character.yaml"), "utf8")) as Character;
}

afterEach(async () =>
{
    _mounted?.unmount();
    _mounted = undefined;
    document.body.innerHTML = "";

    localStorage.clear();
    usePreferencesStore().$patch({ language: "en", helpLevel: "newcomer" });
    usePreferencesStore().sheets = {};
    useContentStore().reset();
    await useNuxtApp().$i18n.setLocale("en");
    await clearBrowserStorage();
});

describe.each(LANGUAGES)("accessibility, in %s", (language) =>
{
    it("the characters page", async () =>
    {
        await speak(language);
        await expectAccessible(await render(CharactersPage));
    });

    it.each(["fixture-cleric-l5", "fixture-monk-l20"])("the sheet page of %s", async (id) =>
    {
        await speak(language);
        await expectAccessible(await render(CharacterPage, { route: `/characters/${id}` }));
    });

    // Three help levels of the heaviest sheet, twice through axe: slow when the hooks run everything at once.
    it("the level 20 caster's sheet with the explanation drawer open, at every help level", async () =>
    {
        await speak(language);
        for (const helpLevel of ["newcomer", "regular", "expert"] as const)
        {
            const c = character("perf-caster-l20");
            const composed = useEngine().sheet(c, [SRD], { language: language, helpLevel: helpLevel });
            const wrapper = await render(SheetView, {
                props: { character: c, composed: composed, helpLevel: helpLevel, language: language }
            });
            await expectAccessible(wrapper);

            await wrapper.find(".value-tile").trigger("click");
            await flushPromises();
            expect(wrapper.find(".provenance-drawer").exists()).toBe(true);
            await expectAccessible(wrapper);

            wrapper.unmount();
            document.body.innerHTML = "";
        }
        _mounted = undefined;

    }, 20_000);

    // Slow when the hooks run everything at once: it timed out there twice.
    it("the packages page", async () =>
    {
        await speak(language);
        await expectAccessible(await render(PackagesPage));

    }, 20_000);

    it("the update alert and the changelog page", async () =>
    {
        await speak(language);
        const check = {
            updates: [
                { id: "srd51", from: "0.6.0", to: "0.7.1", compared: true, changelog: true },
                { id: "homebrew.byloth", from: "0.1.0", to: "0.2.0", compared: false, changelog: false }
            ],
            changes: Array.from({ length: 10 }, (_, i) =>
                ({ section: "Combat", label: `Value ${i}`, before: "1", after: "2" }))
        };
        await expectAccessible(await render(UpdateNotice, { props: { check: check, name: (id: string) => id } }));
        _mounted?.unmount();
        document.body.innerHTML = "";

        await expectAccessible(await render(ChangelogPage, { route: "/changelog/srd51?from=0.6.0" }));
    });

    it("the export dialog on a sheet, and the import dialog on the characters page", async () =>
    {
        await speak(language);
        const sheet = await render(CharacterPage, { route: "/characters/fixture-cleric-l5" });
        const exportButton = sheet.findAll(".sheet-view__actions button").find((b) => /Export|Esporta/.test(b.text()));
        (exportButton!.element as HTMLElement).click();
        await waitFor(async () =>
        {
            await flushPromises();
            expect(document.querySelector("dialog[open]")).not.toBeNull();
        });
        await expectAccessible(sheet);
        _mounted?.unmount();
        document.body.innerHTML = "";

        const { useCharacterFiles } = await import("@/composables/character-files");
        const files = useCharacterFiles();
        const cleric = (await useCharacters().get("fixture-cleric-l5"))!.character;
        const text = JSON.stringify(await files.exportDocument(cleric));
        const page = await render(CharactersPage);
        await page.find(".file-picker").trigger("drop", {
            dataTransfer: { types: ["Files"], files: [new File([text], "cleric.dnd.json")] }
        });
        await waitFor(async () =>
        {
            await flushPromises();
            expect(document.querySelector("dialog[open]")).not.toBeNull();
        });
        await expectAccessible(page);

    }, 20_000);

    it("the compendium's front page, with its sections and with a search", async () =>
    {
        await speak(language);
        await expectAccessible(await render(CompendiumPage, { route: "/compendium" }));
        _mounted?.unmount();
        document.body.innerHTML = "";

        const searching = await render(CompendiumPage, { route: "/compendium?q=fire" });
        await waitFor(async () =>
        {
            await flushPromises();
            expect(searching.findAll(".compendium-home__group").length).toBeGreaterThan(1);
        });
        await expectAccessible(searching);
    });

    it.each(["/compendium/spells?level=3", "/compendium/creatures?type=dragon", "/compendium/items?magic=yes"])(
        "the compendium's list %s, with its filters", async (route) =>
        {
            await speak(language);
            await expectAccessible(await render(CompendiumKindPage, { route: route }));
        }
    );

    it.each([
        "/compendium/spells/srd51.spell.fireball",
        "/compendium/items/srd51.item.explorers-pack",
        "/compendium/creatures/srd51-creatures.creature.adult-red-dragon",
        "/compendium/conditions/srd51.condition.exhaustion"
    ])("the compendium's entry %s", async (route) =>
    {
        await speak(language);
        await expectAccessible(await render(CompendiumEntryPage, { route: route }));
    });

    it("the creation wizard's steps 0-4, as a newcomer and as a regular player", async () =>
    {
        await speak(language);
        for (const helpLevel of ["newcomer", "regular"] as const)
        {
            usePreferencesStore().helpLevel = helpLevel;
            await useWizardStore().discard();
            await useWizardStore().start();
            useWizardStore().chooseArchetype("srd51.archetype.open-hand-wanderer");
            for (const step of ["content", "concept", "species", "class", "background", "abilities", "equipment"])
            {
                const wrapper = await render(WizardPage, { route: `/characters/new?step=${step}` });
                for (let i = 0; (i < 50) && !wrapper.find(".wizard-step").exists(); i += 1)
                {
                    await new Promise((done) => setTimeout(done, 10));
                    await flushPromises();
                }
                expect(wrapper.find(".wizard-step").exists(), step).toBe(true);
                await expectAccessible(wrapper);

                wrapper.unmount();
                document.body.innerHTML = "";
            }
        }
        _mounted = undefined;
        await useWizardStore().discard();
    });

    it("the creation wizard's step 5 with each method", async () =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype("srd51.archetype.open-hand-wanderer");
        for (const method of ["point-buy", "roll"] as const)
        {
            useWizardStore().chooseMethod(method);
            if (method === "roll") { useWizardStore().setRolls([14, 9, 17, 12, 11, 15]); }
            const wrapper = await render(WizardPage, { route: "/characters/new?step=abilities" });
            for (let i = 0; (i < 50) && !wrapper.find(".step-abilities").exists(); i += 1)
            {
                await new Promise((done) => setTimeout(done, 10));
                await flushPromises();
            }
            await expectAccessible(wrapper);

            wrapper.unmount();
            document.body.innerHTML = "";
        }
        _mounted = undefined;
        await useWizardStore().discard();
    });

    it.each([
        ["evoker", "spells"], ["far-strider", "class"], ["silver-tongue", "class"], ["raging-defender", "background"]
    ])("the creation wizard's choices for the %s, in its %s step", async (archetype, step) =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype(`srd51.archetype.${archetype}`);
        const wrapper = await render(WizardPage, { route: `/characters/new?step=${step}` });
        for (let i = 0; (i < 50) && !wrapper.find(".step-choice-groups").exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.find(".choice-group").exists()).toBe(true);
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it("the creation wizard's details panel and the (i) of a game word (doc 14, second round)", async () =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype("srd51.archetype.open-hand-wanderer");
        const wrapper = await render(WizardPage, { route: "/characters/new?step=class" });
        for (let i = 0; (i < 50) && !wrapper.find(".wizard-page__detail h2").exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.find(".wizard-page__detail h2").exists()).toBe(true);
        await expectAccessible(wrapper);

        (wrapper.find(".wizard-page__detail .term-info").element as HTMLElement).click();
        await flushPromises();
        expect(document.querySelector("dialog.sheet-dialog[open]")).not.toBeNull();
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it("the creation wizard's custom background (doc 14)", async () =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype(null);
        useWizardStore().chooseCustomBackground({ name: "Monster hunter" });
        const wrapper = await render(WizardPage, { route: "/characters/new?step=background" });
        for (let i = 0; (i < 50) && !wrapper.find(".custom-background").exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.findAll(".custom-background .choice-group").length).toBe(4);
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it.each(["sword-and-shield", "evoker", "steadfast-healer"])("the wizard's step 7 for the %s", async (archetype) =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype(`srd51.archetype.${archetype}`);
        const wrapper = await render(WizardPage, { route: "/characters/new?step=equipment" });
        for (let i = 0; (i < 50) && !wrapper.find(".step-equipment").exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.find(".step-equipment__group").exists()).toBe(true);
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it.each(["personality", "review"])("the wizard's step %s for the steadfast healer", async (step) =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype("srd51.archetype.steadfast-healer");
        const wrapper = await render(WizardPage, { route: `/characters/new?step=${step}` });
        for (let i = 0; (i < 50) && !wrapper.find(`.step-${step}`).exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.find(`.step-${step}`).exists()).toBe(true);
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it.each(["class", "abilities", "equipment"])("the wizard's step %s, editing a stored character", async (step) =>
    {
        await speak(language);
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype("srd51.archetype.steadfast-healer");
        useWizardStore().setName("Brother Alric");
        const id = await useWizardStore().finish();
        const wrapper = await render(EditPage, { route: `/characters/${id}/edit?step=${step}` });
        for (let i = 0; (i < 50) && !wrapper.find(".wizard-step").exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.find(".wizard-step").exists()).toBe(true);
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it("the expert's single-page wizard", async () =>
    {
        await speak(language);
        usePreferencesStore().helpLevel = "expert";
        await useWizardStore().discard();
        await useWizardStore().start();
        useWizardStore().chooseArchetype("srd51.archetype.steadfast-healer");
        const wrapper = await render(WizardPage, { route: "/characters/new" });
        for (let i = 0; (i < 50) && !wrapper.find("#step-review .step-review").exists(); i += 1)
        {
            await new Promise((done) => setTimeout(done, 10));
            await flushPromises();
        }
        expect(wrapper.findAll(".wizard-page__section").length).toBe(8);
        await expectAccessible(wrapper);
        await useWizardStore().discard();
    });

    it("a stored character's sheet, with its edit links", async () =>
    {
        await speak(language);
        await useBrowserStorage().characters.put({ ...character("cleric-l5"), id: "character-mine" });
        const wrapper = await render(CharacterPage, { route: "/characters/character-mine" });
        expect(wrapper.find(".section-block__change").exists()).toBe(true);
        await expectAccessible(wrapper);
    });

    it("the confirmation before deleting a character", async () =>
    {
        await speak(language);
        await useBrowserStorage().characters.put({ ...character("cleric-l5"), id: "character-mine" });
        const wrapper = await render(CharacterPage, { route: "/characters/character-mine" });
        wrapper.find<HTMLButtonElement>(".sheet-view__actions .button--danger").element.click();
        await flushPromises();
        expect(wrapper.find(".confirm-dialog").exists()).toBe(true);
        await expectAccessible(wrapper);
    });

    it("the usage statistics banner and the privacy page", async () =>
    {
        await speak(language);
        useConsentStore().reset();
        await expectAccessible(await render(ConsentBanner));
        _mounted?.unmount();
        await expectAccessible(await render(PrivacyPage));
    });

    const INFO_PAGES = [["roadmap", RoadmapPage], ["credits", CreditsPage], ["settings", SettingsPage]] as const;
    it.each(INFO_PAGES)("the %s page", async (_name, page) =>
    {
        await speak(language);
        const wrapper = await render(page);
        await flushPromises();
        await expectAccessible(wrapper);
    });

    it("the navigation bar and the footer", async () =>
    {
        await speak(language);
        await expectAccessible(await render(NavigationBar));
        _mounted!.unmount();
        await expectAccessible(await render(SiteFooter));
    });
});

describe("the document", () =>
{
    it("speaks the interface language", async () =>
    {
        await speak("it");
        expect(document.documentElement.lang).toBe("it");
        await speak("en");
        expect(document.documentElement.lang).toBe("en");
    });
});

describe("the sheet's accessible tree", () =>
{
    it("names its sections and values, and starts from the character's name", async () =>
    {
        const wrapper = await render(CharacterPage, { route: "/characters/fixture-cleric-l5" });
        const tree = accessibleTree(wrapper);

        expect(tree.find((n) => n.role === "heading")).toEqual({ role: "heading", name: "Stone Lantern" });
        expect(tree.filter((n) => n.role === "region").length).toBeGreaterThan(3);
        expect(tree.filter((n) => n.role === "region").every((n) => n.name.length > 0)).toBe(true);
        expect(tree).toContainEqual({ role: "button", name: "Armor Class, 18" });
        expect(tree.filter((n) => n.role === "button").every((n) => n.name.length > 0)).toBe(true);
    });
});
