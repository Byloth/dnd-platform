/**
 * The creation wizard's page (docs/phase-1/04-character-creation.md): an archetype and "Next" alone reach the
 * background with its recommendations chosen; the reasons follow the help level; the steps are reachable from
 * the dots in any order; Back and Next in a bar fixed at the bottom, the new step's heading focused after a move;
 * a stored draft is offered back; both languages without a raw key.
 */

import "fake-indexeddb/auto";

import { join } from "node:path";

import { flushPromises } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";

import WizardPage from "@/pages/characters/new.vue";
import EditPage from "@/pages/characters/[id]/edit.vue";

import { byName } from "./accessibility";
import { clearBrowserStorage, FIXTURES, serveSite, zipOf } from "./helpers";

serveSite();

const MONK = "srd51.archetype.open-hand-wanderer";

let _mounted: VueWrapper | undefined;

async function open(step?: string, transitions = false): Promise<VueWrapper>
{
    _mounted = await mountSuspended(WizardPage, {
        route: step ? `/characters/new?step=${step}` : "/characters/new",
        attachTo: document.body,
        // The test utils stub <Transition> unless asked: the focus after a move waits for the real one.
        ...(transitions ? { global: { stubs: { transition: false } } } : {})
    });
    await until(() => _mounted!.find(".wizard-step, .wizard-page__resume").exists());

    return _mounted;
}

/** Waits for the page's asynchronous loading (the site's packages, the stored draft). */
async function until(ready: () => boolean): Promise<void>
{
    for (let i = 0; (i < 200) && !ready(); i += 1)
    {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

async function settle(): Promise<void>
{
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

async function next(wrapper: VueWrapper): Promise<void>
{
    byName(wrapper, useNuxtApp().$i18n.t("wizard.next"))!.click();
    await settle();
}

beforeEach(async () =>
{
    useContentStore().reset();
    await useWizardStore().discard();
});
afterEach(async () =>
{
    _mounted?.unmount();
    _mounted = undefined;
    document.body.innerHTML = "";
    usePreferencesStore().$patch({ language: "en", helpLevel: "newcomer" });
    await useNuxtApp().$i18n.setLocale("en");
    await clearBrowserStorage();
});

describe("the creation wizard", () =>
{
    it("reaches the background with an archetype and Next alone", async () =>
    {
        const wrapper = await open();
        expect(wrapper.find("h1").text()).toBe("Concept");
        // One question first (doc 14, point 1): the ideas come with "A sketched character".
        expect(wrapper.find(`input[value="${MONK}"]`).exists()).toBe(false);
        await wrapper.find("input[value='sketched']").setValue(true);
        await settle();
        const monk = wrapper.find<HTMLInputElement>(`input[value="${MONK}"]`);
        await monk.setValue(true);
        await settle();

        await next(wrapper);
        expect(wrapper.find("h1").text()).toBe("Species");
        expect(wrapper.find<HTMLInputElement>("input[value='srd51.species.dwarf']").element.checked).toBe(true);
        expect(wrapper.find<HTMLInputElement>("input[value='srd51.species.dwarf.hill-dwarf']").element.checked)
            .toBe(true);

        await next(wrapper);
        expect(wrapper.find("h1").text()).toBe("Class");
        const card = wrapper.find(".choice-card--checked");
        expect(card.text()).toContain("Monk");
        expect(card.text()).toContain("Recommended");
        // The reason is the details panel's (doc 14, second round).
        expect(wrapper.find(".wizard-page__detail").text()).toContain("Monks fight with their hands and feet");
        expect(card.text()).toContain("Primary abilities: Dexterity, Wisdom");

        await next(wrapper);
        expect(wrapper.find("h1").text()).toBe("Background");
        expect(useWizardStore().character?.choices.background).toBe("srd51.background.acolyte");
        await until(() => useRoute().query["step"] === "background");
        expect(useRoute().query["step"]).toBe("background");
    });

    it("shows a species' stats on its card, the rest in the details panel, and folds the list once chosen", async () =>
    {
        await useWizardStore().start();
        useWizardStore().chooseArchetype(null);
        const wrapper = await open("species", true);
        await settle();

        const dwarf = () => wrapper.findAll(".choice-card")
            .find((c) => c.find(".choice-card__title").text() === "Dwarf")!;
        expect(dwarf().findAll(".choice-card__stat")
            .map((s) => s.text()))
            .toEqual(["+2 Constitution", "Darkvision 60 ft", "Speed 25 ft"]);
        // The rest is the details panel's once chosen, with an (i) beside each game word.
        expect(dwarf().find(".choice-card__details")
            .exists()).toBe(false);
        expect(wrapper.find(".wizard-page__detail").text()).toContain("Choose an option");

        await wrapper.find("input[value='srd51.species.dwarf']").setValue(true);
        await until(() => document.activeElement?.textContent?.trim() === "Subspecies");
        const panel = wrapper.find(".wizard-page__detail");
        expect(panel.find("h2").text()).toBe("Dwarf");
        expect(panel.text()).toContain("Dwarven Resilience");
        expect(byName(wrapper, "What is Darkvision 60 ft?")).toBeDefined();
        expect(wrapper.find("fieldset.wizard-options").findAll(".choice-card").length).toBe(1);
        expect(document.activeElement?.textContent?.trim()).toBe("Subspecies");

        byName(wrapper, "Change: Species")!.click();
        await settle();
        expect(wrapper.find("fieldset.wizard-options").findAll(".choice-card").length)
            .toBeGreaterThan(1);
        byName(wrapper, "Keep this choice: Species")!.click();
        await settle();
        expect(wrapper.find("fieldset.wizard-options").findAll(".choice-card").length).toBe(1);

        // The expert's dense list never folds.
        usePreferencesStore().helpLevel = "expert";
        await settle();
        expect(wrapper.find("fieldset.wizard-options").findAll(".choice-card").length)
            .toBeGreaterThan(1);
    });

    it("shows the reason in the details panel, explains a game word behind its (i), the expert dense", async () =>
    {
        await useWizardStore().start();
        useWizardStore().chooseArchetype(MONK);
        const wrapper = await open("class");
        await settle();
        const panel = () => wrapper.find(".wizard-page__detail");

        expect(wrapper.find(".choice-card--checked").text()).not.toContain("Monks fight");
        expect(panel().text()).toContain("Monks fight");
        expect(panel().find("h2")
            .text()).toBe("Monk");

        byName(wrapper, "What is Hit Die?")!.click();
        await settle();
        const dialog = document.querySelector("dialog.sheet-dialog[open]");
        expect(dialog?.querySelector("h2")?.textContent?.trim()).toBe("Hit Dice");
        expect(dialog?.textContent).toContain("on a short rest");

        usePreferencesStore().helpLevel = "expert";
        await settle();
        expect(wrapper.find(".choice-card--checked").text()).not.toContain("Recommended");
        expect(wrapper.find(".wizard-step__purpose").exists()).toBe(false);
    });

    it("opens an option's details with Choose on a narrow screen, instead of choosing at once", async () =>
    {
        interface Viewport { setViewport: (size: { width: number, height: number }) => void }
        const window_ = window as unknown as { happyDOM?: Viewport };
        window_.happyDOM?.setViewport({ width: 400, height: 800 });
        try
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(null);
            const wrapper = await open("species");
            await settle();
            expect(wrapper.find(".wizard-page__detail").exists()).toBe(false);

            const label = wrapper.findAll(".choice-card")
                .find((c) => c.find(".choice-card__title").text() === "Dwarf")!
                .find("label");
            const tap = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 });
            (label.element as HTMLElement).dispatchEvent(tap);
            await settle();
            expect(useWizardStore().character?.choices.species).toBeUndefined();
            const sheet = document.querySelector("dialog.sheet-dialog[open]");
            expect(sheet?.querySelector("h2")?.textContent?.trim()).toBe("Dwarf");

            byName(document.body, "Choose")!.click();
            await settle();
            expect(useWizardStore().character?.choices.species).toBe("srd51.species.dwarf");
        }
        finally { window_.happyDOM?.setViewport({ width: 1024, height: 768 }); }
    });

    it("moves to any step from its dot, and says which steps are done", async () =>
    {
        const wrapper = await open();
        byName(wrapper, "4. Background")!.click();
        await until(() => wrapper.find("h1").text() === "Background");

        expect(wrapper.find("h1").text()).toBe("Background");
        expect(byName(wrapper, "1. Concept")).toBeDefined();
        expect(wrapper.find("[aria-current='step']").text()).toContain("4");

        byName(wrapper, "7. Personality")!.click();
        await until(() => wrapper.find(".step-personality").exists());
        expect(wrapper.find(".step-personality").exists()).toBe(true);
        expect(byName(wrapper, "7. Personality, done")).toBeUndefined();
    });

    it("offers a stored draft back, and starts again when asked", async () =>
    {
        await useWizardStore().start();
        useWizardStore().chooseArchetype(MONK);
        useWizardStore().goTo("class");
        await useWizardStore().save();
        useWizardStore().$patch({ character: undefined });

        const wrapper = await open();
        expect(wrapper.find("h1").text()).toBe("You have a character in progress");

        byName(wrapper, "Resume")!.click();
        await until(() => wrapper.find(".wizard-step").exists());
        expect(wrapper.find("h1").text()).toBe("Class");

        _mounted!.unmount();
        useWizardStore().$patch({ character: undefined });
        const again = await open();
        byName(again, "Start again")!.click();
        await until(() => again.find(".wizard-step").exists());
        expect(again.find("h1").text()).toBe("Concept");
        expect(useWizardStore().character?.choices).toEqual({});
    });

    it("speaks Italian without a raw key", async () =>
    {
        usePreferencesStore().language = "it";
        await useNuxtApp().$i18n.setLocale("it");
        const wrapper = await open("class");

        expect(wrapper.find("h1").text()).toBe("Classe");
        expect(wrapper.text()).toContain("Caratteristiche primarie");
        expect(wrapper.text()).not.toMatch(/wizard\.|terms\.|sheet\.[a-z]/);
    });

    describe("the bar and the moves between steps", () =>
    {
        it("keeps Back and Next in one bar fixed at the bottom, with the step count for a phone", async () =>
        {
            const wrapper = await open("species");
            await settle();

            // That it stays on screen (position: sticky) is checked in a browser: the tests have no stylesheet.
            const bar = wrapper.find(".wizard-step__footer");
            expect(bar.findAll("button").map((b) => b.text())).toEqual(["Back", "Next"]);
            expect(bar.find(".wizard-step__count").text()).toBe("Step 2 of 8");
            expect(document.documentElement.classList.contains("wizard-bar")).toBe(true);
        });

        it("moves the focus to the new step's heading after Next", async () =>
        {
            const wrapper = await open("species", true);
            await settle();

            await next(wrapper);
            await until(() => document.activeElement?.id === "wizard-step-title");
            expect(document.activeElement?.textContent?.trim()).toBe("Class");
            expect(wrapper.find(".wizard-step__count").text()).toBe("Step 3 of 8");
        });
    });

    describe("a package removed under a choice (docs/phase-1/10-wizard-integrity.md, point 10)", () =>
    {
        const FELINE = "homebrew.byloth.species.feline";

        async function withFeline(species: boolean): Promise<void>
        {
            await useContentStore().loadFiles([zipOf(join(FIXTURES, "homebrew-feline"), "homebrew-feline")]);
            const wizard = useWizardStore();
            await wizard.start();
            wizard.chooseArchetype(null);
            await wizard.choosePackages([{ id: "homebrew.byloth", version: "0.1.0" }]);
            if (species) { wizard.chooseSpecies(FELINE); }
        }
        const feline = (wrapper: VueWrapper) => wrapper.find<HTMLInputElement>("input[value='homebrew.byloth']");

        it("removes a package the draft does not use at once", async () =>
        {
            await withFeline(false);
            const wrapper = await open("content");
            await settle();

            await feline(wrapper).setValue(false);
            await settle();
            expect(wrapper.find(".reset-notice").exists()).toBe(false);
            expect(useWizardStore().character?.packages.map((p) => p.id)).toEqual(["srd51"]);
        });

        it("asks first when the draft uses it, and keeps everything when the player says so", async () =>
        {
            await withFeline(true);
            const wrapper = await open("content");
            await settle();

            await feline(wrapper).setValue(false);
            await settle();
            const notice = wrapper.find(".reset-notice");
            expect(notice.text()).toContain("Removing this package resets some choices");
            expect(notice.text()).toContain("Species: Feline");
            expect(useWizardStore().character?.packages.map((p) => p.id)).toContain("homebrew.byloth");

            byName(wrapper, "Keep the package")!.click();
            await settle();
            expect(wrapper.find(".reset-notice").exists()).toBe(false);
            expect(feline(wrapper).element.checked).toBe(true);
            expect(useWizardStore().character?.choices.species).toBe(FELINE);
        });

        it("removes it and resets the species when confirmed; the step is to choose again", async () =>
        {
            await withFeline(true);
            const wrapper = await open("content");
            await settle();

            await feline(wrapper).setValue(false);
            await settle();
            byName(wrapper, "Remove it and reset them")!.click();
            await until(() => useWizardStore().character?.packages.length === 1);

            expect(useWizardStore().character?.choices.species).toBeUndefined();
            expect(stepDone("species")).toBe(false);
        });

        it("names on its step a chosen species that is not loaded, in the review", async () =>
        {
            await withFeline(true);
            // As after the package was removed from the packages page, where no confirmation ran.
            await useWizardStore().choosePackages([]);
            const wrapper = await open("review");
            await settle();

            const issues = wrapper.findAll(".step-review__issue-text").map((i) => i.text());
            expect(issues).toContain("Species: the one chosen is not loaded here; choose again.");
            expect(issues).not.toContain("Species: this step is not done yet.");
            expect(issues).not.toContain("Some content this character uses is not loaded here.");
        });

        it("names the package a stored character needs and this browser lacks", async () =>
        {
            const wizard = useWizardStore();
            await wizard.start();
            const id = "character-needs-a-book";
            await useBrowserStorage().characters.put({
                ...wizard.character!,
                id: id,
                name: "Needs a Book",
                packages: [...wizard.character!.packages, { id: "phb99", version: "1.0.0" }]
            });
            await wizard.discard();

            _mounted = await mountSuspended(EditPage, { route: `/characters/${id}/edit`, attachTo: document.body });
            await until(() => _mounted!.find("[role='alert']").exists());

            expect(_mounted.find("[role='alert']").text())
                .toContain("This character uses content that is not installed here: the package phb99.");
        });
    });

    describe("step 5, ability scores", () =>
    {
        async function abilities(): Promise<VueWrapper>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(MONK);

            return open("abilities");
        }

        const row = (wrapper: VueWrapper, name: string) =>
            wrapper.findAll(".step-abilities__row").find((r) => r.find("th").text()
                .startsWith(name))!;
        const total = (wrapper: VueWrapper, name: string): string =>
            row(wrapper, name).find(".step-abilities__total")
                .text()
                .replace(/\s+/g, " ");

        it("shows the dealt array with the species bonuses and the totals", async () =>
        {
            const wrapper = await abilities();

            expect(wrapper.find("h1").text()).toBe("Ability scores");
            expect(row(wrapper, "Dexterity").find("select").element.value).toBe("15");
            expect(row(wrapper, "Dexterity").text()).toContain("primary ability");
            expect(total(wrapper, "Constitution")).toBe("15 (+2)");
            expect(row(wrapper, "Constitution").find(".step-abilities__bonus")
                .text()).toBe("+2");
        });

        it("swaps two scores from one menu", async () =>
        {
            const wrapper = await abilities();
            await row(wrapper, "Strength").find("select")
                .setValue("15");
            await settle();

            expect(row(wrapper, "Strength").find("select").element.value).toBe("15");
            expect(row(wrapper, "Dexterity").find("select").element.value).toBe("12");
        });

        it("buys with points and says how many are left", async () =>
        {
            const wrapper = await abilities();
            await wrapper.find("input[value='point-buy']").setValue(true);
            await settle();

            expect(wrapper.find(".step-abilities__points").text()).toBe("Points left: 0 of 27");
            byName(wrapper, "Lower Dexterity")!.click();
            await settle();
            expect(wrapper.find(".step-abilities__points").text()).toBe("Points left: 2 of 27");
            expect(total(wrapper, "Dexterity")).toBe("14 (+2)");
        });

        it("assigns a point-buy spread as recommended, within the budget (doc 14, point 5)", async () =>
        {
            const wrapper = await abilities();
            await wrapper.find("input[value='point-buy']").setValue(true);
            await settle();
            byName(wrapper, "Lower Dexterity")!.click();
            byName(wrapper, "Lower Wisdom")!.click();
            await settle();
            expect(wrapper.find(".step-abilities__points").text()).not.toBe("Points left: 0 of 27");

            byName(wrapper, "Assign as recommended")!.click();
            await settle();
            expect(wrapper.find(".step-abilities__points").text()).toBe("Points left: 0 of 27");
            expect(total(wrapper, "Dexterity")).toBe("15 (+2)");
        });

        it("keeps \"Assign as recommended\" off until the six rolls are valid, and says why", async () =>
        {
            const wrapper = await abilities();
            await wrapper.find("input[value='roll']").setValue(true);
            await settle();

            const deal = wrapper.find<HTMLButtonElement>(".step-abilities__deal");
            expect(deal.element.disabled).toBe(true);
            expect(deal.attributes("aria-describedby")).toBe("deal-needs-rolls");
            expect(wrapper.find("#deal-needs-rolls").text()).toBe("Type or roll all six scores first.");

            byName(wrapper, "Roll for me")!.click();
            await settle();
            expect(wrapper.find<HTMLButtonElement>(".step-abilities__deal").element.disabled).toBe(false);
            expect(wrapper.find("#deal-needs-rolls").exists()).toBe(false);
        });

        it("places six typed rolls, highest in the recommended order", async () =>
        {
            const wrapper = await abilities();
            await wrapper.find("input[value='roll']").setValue(true);
            await settle();
            const inputs = wrapper.findAll(".step-abilities__roll-input");
            for (const [i, value] of ["14", "9", "17", "12", "11", "15"].entries())
            {
                await inputs[i]!.setValue(value);
                await inputs[i]!.trigger("change");
            }
            await settle();

            expect(row(wrapper, "Dexterity").find("select").element.value).toBe("17");
            expect(row(wrapper, "Wisdom").find("select").element.value).toBe("15");
        });

        it("rolls the six scores for the player, shows the dice, and places them", async () =>
        {
            const wrapper = await abilities();
            await wrapper.find("input[value='roll']").setValue(true);
            await settle();
            byName(wrapper, "Roll for me")!.click();
            await settle();

            const inputs = wrapper.findAll<HTMLInputElement>(".step-abilities__roll-input");
            const rolled = inputs.map((input) => Number(input.element.value));
            expect(rolled.every((v) => (v >= 3) && (v <= 18))).toBe(true);

            const dice = wrapper.findAll(".roll-dice");
            expect(dice.length).toBe(6);
            for (const [i, roll] of dice.entries())
            {
                const faces = roll.findAll(".roll-dice__die").map((d) => Number(d.text()));
                expect(faces.length).toBe(4);
                expect(roll.findAll(".roll-dice__die--dropped").length).toBe(1);
                expect(faces.reduce((a, b) => a + b, 0) - Math.min(...faces)).toBe(rolled[i]);
                expect(roll.text()).toMatch(/Dice \d, \d, \d, \d, the \d dropped/);
            }
            expect(row(wrapper, "Dexterity").find("select").element.value).toBe(String(Math.max(...rolled)));
            expect(byName(wrapper, "Roll again")).toBeDefined();

            // A typed roll is the player's own: its dice go, the others stay.
            await inputs[0]!.setValue(rolled[0] === 18 ? "3" : String(rolled[0]! + 1));
            await inputs[0]!.trigger("change");
            await settle();
            expect(wrapper.findAll(".roll-dice").length).toBe(5);
        });

        it("keeps adjustments closed for a newcomer, open for an expert, and adds them to the total", async () =>
        {
            const wrapper = await abilities();
            const details = (): HTMLDetailsElement =>
                wrapper.find<HTMLDetailsElement>(".step-abilities__adjustments").element;
            expect(details().open).toBe(false);

            usePreferencesStore().helpLevel = "expert";
            await settle();
            expect(details().open).toBe(true);

            const strength = wrapper.findAll(".step-abilities__adjust")
                .find((a) => a.text().startsWith("Strength"))!.find("input");
            await strength.setValue("2");
            await strength.trigger("change");
            await settle();
            expect(total(wrapper, "Strength")).toBe("14 (+2)");
        });

        it("speaks Italian", async () =>
        {
            usePreferencesStore().language = "it";
            await useNuxtApp().$i18n.setLocale("it");
            const wrapper = await abilities();

            expect(wrapper.find("h1").text()).toBe("Caratteristiche");
            expect(wrapper.text()).toContain("Serie standard");
            expect(wrapper.text()).not.toMatch(/wizard\.|sheet\.[a-z]/);
        });
    });

    describe("choices where they are made, and the Spells step (doc 14, point 6)", () =>
    {
        async function choices(archetype: string, step: string): Promise<VueWrapper>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(`srd51.archetype.${archetype}`);

            return open(step);
        }

        const group = (wrapper: VueWrapper, eyebrow: string, title: string) =>
            wrapper.findAll(".choice-group").find((g) => g.find(".choice-group__eyebrow").text() === eyebrow &&
                g.find(".choice-group__title").text() === title)!;

        it("asks the Acolyte's two languages in Background, and holds the others once both are chosen", async () =>
        {
            const wrapper = await choices("raging-defender", "background");
            const languages = group(wrapper, "Acolyte", "Languages");
            expect(languages.find(".choice-group__progress").text()).toBe("Choose 2 · 0 of 2 chosen");

            await languages.find("input[value='dwarvish']").setValue(true);
            await languages.find("input[value='giant']").setValue(true);
            await settle();

            const after = group(wrapper, "Acolyte", "Languages");
            expect(after.find(".choice-group__progress").text()).toBe("Choose 2 · 2 of 2 chosen");
            expect(after.find<HTMLInputElement>("input[value='goblin']").element.disabled).toBe(true);
            expect(after.text()).toContain("remove one to choose another");
            expect(useWizardStore().character?.choices.answers?.["srd51.background.acolyte#languages"])
                .toEqual(["dwarvish", "giant"]);
        });

        it("searches an evoker's cantrips in Spells, and names the fighter's fighting styles in Class", async () =>
        {
            const wrapper = await choices("evoker", "spells");
            expect(wrapper.find("h1").text()).toBe("Spells");
            const cantrips = group(wrapper, "Wizard", "Cantrips");
            await cantrips.find("input[type='search']").setValue("fire");
            await settle();
            expect(group(wrapper, "Wizard", "Cantrips").findAll(".choice-card__title")
                .map((c) => c.text()))
                .toEqual(["Fire Bolt"]);

            wrapper.unmount();
            _mounted = undefined;
            const fighter = await choices("sword-and-shield", "class");
            const styles = group(fighter, "Fighter", "Fighting Style");
            expect(styles.text()).toContain("Defense");
            expect(styles.text()).toContain("While you are wearing armor");
            expect(group(fighter, "Fighter", "Skills")).toBeDefined();
        });

        it("builds a background of the player's own by the SRD's rule, and the sheet names it (doc 14)", async () =>
        {
            const wrapper = await choices("sword-and-shield", "background");
            // The idea chose the Acolyte: its list is folded until "Change".
            byName(wrapper, "Change: Background")!.click();
            await settle();
            await wrapper.find("input[value='custom']").setValue(true);
            await settle();
            expect(useWizardStore().character?.choices.background).toBeUndefined();
            expect(stepDone("background")).toBe(false);

            await wrapper.find(".custom-background__input").setValue("Monster hunter");
            const part = (title: string) => group(wrapper, "Custom background", title);
            await part("Skills").find("input[value='survival']")
                .setValue(true);
            await part("Skills").find("input[value='investigation']")
                .setValue(true);
            await part("Tools or languages").find("input[value='language:giant']")
                .setValue(true);
            await part("Tools or languages").find("input[value='language:elvish']")
                .setValue(true);
            await part("Feature").find("input[value='srd51.feature.acolyte.shelter-of-the-faithful']")
                .setValue(true);
            await part("Equipment").find("input[value='srd51.background.acolyte']")
                .setValue(true);
            await settle();

            expect(useWizardStore().character?.choices.customBackground).toEqual({
                name: "Monster hunter",
                skills: ["survival", "investigation"],
                tools: [],
                languages: ["giant", "elvish"],
                feature: "srd51.feature.acolyte.shelter-of-the-faithful",
                equipment: "srd51.background.acolyte"
            });
            expect(stepDone("background")).toBe(true);

            const sheet = useEngine().sheet(useWizardStore().character!, useWizardStore().sources, { language: "en" })
                .sheet;
            expect(sheet.proficiencies.filter((p) => p.type === "skill").map((p) => p.item))
                .toEqual(expect.arrayContaining(["survival", "investigation"]));
            expect(sheet.warnings.filter((w) => w.code === "W_UNANSWERED_CHOICE" && w.path?.includes("custom")))
                .toEqual([]);
        });

        it("offers Spells to a caster only, and Other choices only when something is left for it", async () =>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype("srd51.archetype.sword-and-shield");
            expect(useWizardStore().steps).not.toContain("spells");
            expect(useWizardStore().steps).not.toContain("choices");

            useWizardStore().chooseArchetype("srd51.archetype.evoker");
            expect(useWizardStore().steps).toContain("spells");
        });

        it("links a chosen spell to the compendium in a new tab, from the details panel", async () =>
        {
            const wrapper = await choices("evoker", "spells");
            const card = group(wrapper, "Wizard", "Cantrips").findAll(".choice-card")
                .find((c) => c.find(".choice-card__title").text() === "Fire Bolt")!;
            expect(card.find(".choice-card__compendium").exists()).toBe(false);
            await card.find("input").setValue(true);
            await settle();

            const panel = wrapper.find(".wizard-page__detail");
            expect(panel.find("h2").text()).toBe("Fire Bolt");
            const link = panel.find(".compendium-link");
            expect(link.text()).toContain("Read in the compendium");
            expect(link.attributes("href")).toMatch(/\/compendium\/spells\/srd51\.spell\.fire-bolt$/);
            expect(link.attributes("target")).toBe("_blank");
        });

        it("marks the step done once every choice in it is answered", async () =>
        {
            const wrapper = await choices("oathbound-champion", "background");
            expect(stepDone("background")).toBe(false);

            const languages = group(wrapper, "Acolyte", "Languages");
            await languages.find("input[value='dwarvish']").setValue(true);
            await languages.find("input[value='giant']").setValue(true);
            await settle();

            expect(stepDone("background")).toBe(true);
            expect(byName(wrapper, "4. Background, done")).toBeDefined();
        });

        it("speaks Italian", async () =>
        {
            usePreferencesStore().language = "it";
            await useNuxtApp().$i18n.setLocale("it");
            const wrapper = await choices("evoker", "spells");

            expect(wrapper.find("h1").text()).toBe("Incantesimi");
            expect(wrapper.text()).toContain("Scegline 3");
            expect(wrapper.text()).toContain("Invocazione");
            expect(wrapper.text()).not.toMatch(/wizard\.|sheet\.[a-z]/);
        });
    });

    describe("step 7, equipment", () =>
    {
        async function equipment(archetype: string): Promise<VueWrapper>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(`srd51.archetype.${archetype}`);

            return open("equipment");
        }

        it("offers the class's options, a holy symbol to pick and the pack's contents", async () =>
        {
            const wrapper = await equipment("steadfast-healer");

            expect(wrapper.find("h1").text()).toBe("Equipment");
            expect(wrapper.text()).toContain("A holy symbol");
            const symbols = wrapper.findAll(".step-equipment__row select").at(-1)!;
            expect(symbols.findAll("option").map((o) => o.text())).toEqual(["Amulet", "Emblem", "Reliquary"]);
            expect(wrapper.text()).toContain("Priest's Pack:");
            expect(wrapper.text()).toContain("10 × Candle");
        });

        it("fills the coins with the suggestion and moves it when an item is removed", async () =>
        {
            const wrapper = await equipment("sword-and-shield");
            await settle();

            expect(useWizardStore().character?.state.currency).toEqual({ gold: 15 });
            expect(wrapper.find(".step-equipment__suggested").text()).toBe("Suggested: 15 gp");

            byName(wrapper, "Remove Pouch")!.click();
            await settle();
            expect(wrapper.find(".step-equipment__suggested").text()).toBe("Suggested: 15 gp, 5 sp");
            byName(wrapper, "Use the suggestion")!.click();
            await settle();
            expect(useWizardStore().character?.state.currency).toEqual({ gold: 15, silver: 5 });
            expect(stepDone("equipment")).toBe(true);
        });

        it("links the shop's items to the compendium in a new tab", async () =>
        {
            const wrapper = await equipment("sword-and-shield");
            await wrapper.find(".step-equipment__search input").setValue("dagg");
            await settle();
            const link = wrapper.find("a.step-equipment__row-name");

            expect(link.attributes("href")).toMatch(/\/compendium\/items\/srd51\.item\.dagger$/);
            expect(link.attributes("target")).toBe("_blank");
        });

        it("adds an item from the shop and lets it be unequipped", async () =>
        {
            const wrapper = await equipment("sword-and-shield");
            await wrapper.find(".step-equipment__search input").setValue("dagg");
            await settle();
            byName(wrapper, "Add Dagger")!.click();
            await settle();

            expect(useWizardStore().equipment.added).toEqual([{ item: "srd51.item.dagger", quantity: 1 }]);
            const toggle = wrapper.findAll(".step-equipment__equip")
                .find((l) => l.text().includes("Chain mail"))!.find("input");
            await toggle.setValue(false);
            await settle();
            const carried = useWizardStore().character?.choices.equipment ?? [];
            expect(carried.find((e) => e.item === "srd51.item.chain-mail")?.equipped).toBe(false);
        });

        it("speaks Italian", async () =>
        {
            usePreferencesStore().language = "it";
            await useNuxtApp().$i18n.setLocale("it");
            const wrapper = await equipment("sword-and-shield");
            await settle();

            expect(wrapper.find("h1").text()).toBe("Equipaggiamento");
            expect(wrapper.text()).toContain("Un'arma da guerra a scelta");
            expect(wrapper.find(".step-equipment__suggested").text()).toBe("Suggerite: 15 mo");
            expect(wrapper.text()).not.toMatch(/wizard\.|sheet\.[a-z]/);
        });
    });

    describe("step 8, personality", () =>
    {
        it("fills a field from the background's suggestions, and adds a line with a second one", async () =>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype("srd51.archetype.steadfast-healer");
            const wrapper = await open("personality");

            expect(wrapper.find("h1").text()).toBe("Personality");
            const optimist = "Nothing can shake my optimistic attitude.";
            byName(wrapper, `Use for Personality traits: ${optimist}`)!.click();
            await settle();
            const charity = "Charity. I always try to help those in need, no matter what the personal cost. (Good)";
            byName(wrapper, `Use for Ideals: ${charity}`)!.click();
            await settle();

            const personality = useWizardStore().character?.choices.personality;
            expect(personality?.traits).toEqual({ en: optimist });
            expect(personality?.ideals).toEqual({ en: charity });
            expect(byName(wrapper, `Use for Personality traits: ${optimist}`)!.hasAttribute("disabled")).toBe(true);

            const quoter = "I quote (or misquote) sacred texts and proverbs in almost every situation.";
            byName(wrapper, `Use for Personality traits: ${quoter}`)!.click();
            await settle();
            expect(useWizardStore().character?.choices.personality?.traits?.["en"]?.split("\n")).toHaveLength(2);
        });

        it("names the ruleset's alignments and says what the chosen one means", async () =>
        {
            await useWizardStore().start();
            const wrapper = await open("personality");

            const menu = wrapper.find(".step-personality__section select");
            expect(menu.findAll("option").map((o) => o.text())).toContain("Chaotic Good");
            await menu.setValue("neutral");
            await settle();

            expect(useWizardStore().character?.choices.alignment).toBe("neutral");
            expect(wrapper.text()).toContain("Neutral (N) is the alignment of those who prefer to steer clear");
            expect(stepDone("personality")).toBe(false);
            await wrapper.find(".step-personality__section input").setValue("Mira");
            await settle();
            expect(stepDone("personality")).toBe(true);
        });

        it("speaks Italian", async () =>
        {
            usePreferencesStore().language = "it";
            await useNuxtApp().$i18n.setLocale("it");
            await useWizardStore().start();
            useWizardStore().chooseArchetype("srd51.archetype.steadfast-healer");
            const wrapper = await open("personality");

            expect(wrapper.find("h1").text()).toBe("Personalità");
            expect(wrapper.text()).toContain("Suggerimenti dal tuo background");
            expect(wrapper.text()).not.toMatch(/wizard\.|sheet\.[a-z]/);
        });
    });

    describe("step 9, review", () =>
    {
        it("lists what is still open with the step that fixes it, and saves only with a name", async () =>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(null);
            const wrapper = await open("review");
            await settle();

            expect(wrapper.find("h1").text()).toBe("Review");
            const issues = wrapper.findAll(".step-review__issue-text").map((i) => i.text());
            expect(issues[0]).toBe("Your character has no name yet.");
            expect(issues).toContain("Species: this step is not done yet.");
            expect(wrapper.find(".sheet-view h2.sheet-view__name").exists()).toBe(true);
            expect(wrapper.find(".sheet-view .warning-list").exists()).toBe(false);
            expect(byName(wrapper, "Save the character")!.hasAttribute("disabled")).toBe(true);

            byName(wrapper, "Go to Species")!.click();
            await settle();
            expect(wrapper.find("h1").text()).toBe("Species");
        });

        it("names an open choice by where it comes from", async () =>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(null);
            useWizardStore().chooseClass("srd51.class.cleric");
            const wrapper = await open("review");
            await settle();

            expect(wrapper.findAll(".step-review__issue-text").map((i) => i.text()))
                .toContain("Cleric, Skills: 2 more to choose.");
        });

        it("stores the character and opens its sheet", async () =>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype("srd51.archetype.steadfast-healer");
            useWizardStore().setName("Brother Alric");
            const wrapper = await open("review");
            await settle();

            byName(wrapper, "Save the character")!.click();
            await until(() => useRouter().currentRoute.value.name === "characters-id");

            const stored = await useBrowserStorage().characters.list();
            expect(stored.map((c) => c.name)).toEqual(["Brother Alric"]);
            expect(useRouter().currentRoute.value.params["id"]).toBe(stored[0]!.id);
            expect(await useWizardStore().stored()).toBeUndefined();
        });

        it("speaks Italian", async () =>
        {
            usePreferencesStore().language = "it";
            await useNuxtApp().$i18n.setLocale("it");
            await useWizardStore().start();
            useWizardStore().chooseArchetype(null);
            const wrapper = await open("review");
            await settle();

            expect(wrapper.find("h1").text()).toBe("Riepilogo");
            expect(wrapper.text()).toContain("Il tuo personaggio non ha ancora un nome.");
            expect(wrapper.text()).not.toMatch(/wizard\.|sheet\.[a-z]/);
        });
    });

    describe("editing a stored character, and the steps that serve it", () =>
    {
        async function healer(): Promise<string>
        {
            const wizard = useWizardStore();
            await wizard.start();
            wizard.chooseArchetype("srd51.archetype.steadfast-healer");
            wizard.setName("Brother Alric");

            return (await wizard.finish())!;
        }

        async function edit(id: string, step: string): Promise<VueWrapper>
        {
            _mounted = await mountSuspended(EditPage, {
                route: `/characters/${id}/edit?step=${step}`,
                attachTo: document.body
            });
            await until(() => _mounted!.find(".wizard-step, .wizard-page__resume").exists());
            await settle();

            return _mounted;
        }

        it("chooses the subclass with the class, and step 6 no longer asks it", async () =>
        {
            await useWizardStore().start();
            useWizardStore().chooseArchetype(null);
            useWizardStore().chooseClass("srd51.class.cleric");
            const wrapper = await open("class");
            await settle();

            const domain = wrapper.find(".step-class__subclass");
            expect(domain.find(".choice-group__title").text()).toBe("Subclass");
            await domain.find("input[value='srd51.subclass.cleric.life-domain']").setValue(true);
            await settle();
            expect(useWizardStore().character?.choices.classes?.[0]?.subclass)
                .toBe("srd51.subclass.cleric.life-domain");
            // The cleric's skills are asked below the domain (doc 14): the step is done once they are too.
            expect(stepDone("class")).toBe(false);
            const skills = choicesOfStep("class").find((c) => c.choice === "skills")!;
            useWizardStore().answer(skills.key, skills.options.slice(0, skills.count), skills.of);
            expect(stepDone("class")).toBe(true);
        });

        it("opens at the asked step without the concept step, and saves the changes in place", async () =>
        {
            const id = await healer();
            const wrapper = await edit(id, "personality");

            expect(wrapper.find("h1").text()).toBe("Personality");
            expect(wrapper.findAll(".wizard-step-list__name").map((n) => n.text())).not.toContain("Concept");
            await wrapper.find(".step-personality select").setValue("neutral-good");
            await settle();
            byName(wrapper, "Next")!.click();
            await settle();
            byName(wrapper, "Save the changes")!.click();
            await until(() => useRouter().currentRoute.value.name === "characters-id");

            const stored = await useBrowserStorage().characters.list();
            expect(stored).toHaveLength(1);
            expect(stored[0]?.choices.alignment).toBe("neutral-good");
        });

        it("names the answers a class change would forget, and keeps the class when asked", async () =>
        {
            const id = await healer();
            const wrapper = await edit(id, "class");

            // The cleric chooses a domain at level 1: the list is folded to the class until "Change".
            expect(wrapper.find("input[value='srd51.class.fighter']").exists()).toBe(false);
            byName(wrapper, "Change: Class")!.click();
            await settle();
            await wrapper.find("input[value='srd51.class.fighter']").setValue(true);
            await settle();
            expect(wrapper.find(".reset-notice").text()).toContain("Cleric, Skills");
            expect(useWizardStore().character?.choices.classes?.[0]?.class).toBe("srd51.class.cleric");

            byName(wrapper, "Keep what I have")!.click();
            await settle();
            expect(wrapper.find(".reset-notice").exists()).toBe(false);
            expect(wrapper.find<HTMLInputElement>("input[value='srd51.class.cleric']").element.checked).toBe(true);

            await wrapper.find("input[value='srd51.class.fighter']").setValue(true);
            await settle();
            byName(wrapper, "Change and reset them")!.click();
            await settle();
            expect(useWizardStore().character?.choices.classes?.[0]?.class).toBe("srd51.class.fighter");
        });

        it("keeps the owned items, and starts again from the class's equipment when asked", async () =>
        {
            const id = await healer();
            const wrapper = await edit(id, "equipment");

            expect(wrapper.find("#equipment-kept").text()).toBe("Your equipment");
            expect(wrapper.find("#equipment-class").exists()).toBe(false);
            byName(wrapper, "Remove Mace")!.click();
            await settle();
            const owns = (item: string): boolean =>
                useWizardStore().character?.choices.equipment?.some((e) => e.item === item) ?? false;
            expect(owns("srd51.item.mace")).toBe(false);

            byName(wrapper, "Choose the starting equipment again")!.click();
            await settle();
            expect(wrapper.find("#equipment-class").exists()).toBe(true);
            expect(owns("srd51.item.mace")).toBe(true);
        });

        it("shows typed scores as six fields", async () =>
        {
            const id = await healer();
            const doc = await useBrowserStorage().characters.get(id);
            const base = { str: 11, dex: 17, con: 14, int: 8, wis: 15, cha: 8 };
            await useBrowserStorage().characters.put({
                ...doc!,
                choices: { ...doc!.choices, abilityScores: { method: "manual", base: base } }
            });
            const wrapper = await edit(id, "abilities");

            const dex = wrapper.find<HTMLInputElement>("#score-dex");
            expect(dex.element.value).toBe("17");
            await dex.setValue("18");
            await dex.trigger("change");
            await settle();
            expect(useWizardStore().character?.choices.abilityScores)
                .toMatchObject({ method: "manual", base: { dex: 18 } });
        });
    });

    describe("the expert's single page", () =>
    {
        beforeEach(() => { usePreferencesStore().helpLevel = "expert"; });

        it("shows every step but the concept at once, dense and without copy, and saves from the bottom", async () =>
        {
            const wrapper = await open();
            await settle();

            expect(wrapper.find("h1").text()).toBe("New character");
            expect(wrapper.findAll(".wizard-page__section").map((s) => s.attributes("id"))).toEqual([
                "step-species", "step-class", "step-background", "step-abilities", "step-equipment",
                "step-personality", "step-review"
            ]);
            expect(wrapper.find(".wizard-stepper").exists()).toBe(false);
            expect(byName(wrapper, "Next")).toBeUndefined();
            expect(wrapper.find(".wizard-step__footer").exists()).toBe(false);
            expect(wrapper.find(".wizard-step__purpose").exists()).toBe(false);
            expect(wrapper.find(".choice-card--dense").exists()).toBe(true);
            expect(wrapper.find("#step-abilities").text()).toContain("Typed");

            await wrapper.find("#step-class input[value='srd51.class.fighter']").setValue(true);
            await wrapper.find("#step-personality .step-personality__input").setValue("Vex");
            await settle();
            byName(wrapper, "Save the character")!.click();
            await until(() => useRouter().currentRoute.value.name === "characters-id");

            expect((await useBrowserStorage().characters.list()).map((c) => c.name)).toEqual(["Vex"]);
        });

        it("moves between sections from the list of steps", async () =>
        {
            const wrapper = await open("equipment");
            await settle();

            expect(useWizardStore().step).toBe("equipment");
            await wrapper.findAll(".wizard-step-list__step").find((b) => b.text().includes("Class"))!.trigger("click");
            await until(() => useRouter().currentRoute.value.query["step"] === "class");
            expect(useWizardStore().step).toBe("class");
            expect(useRouter().currentRoute.value.query["step"]).toBe("class");
        });

        it("keeps untyped coins on the suggestion as the class and background change", async () =>
        {
            await open();
            await settle();
            const wizard = useWizardStore();

            wizard.chooseBackground("srd51.background.acolyte");
            await settle();
            expect(wizard.character?.state.currency).toEqual({ gold: 15 });

            wizard.setCoins({ gold: 3 });
            wizard.chooseClass("srd51.class.fighter");
            await settle();
            expect(wizard.character?.state.currency).toEqual({ gold: 3 });
        });
    });
});
