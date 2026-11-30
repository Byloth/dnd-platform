# Writing a custom package — a guide for LLM authors

Everything needed to write a content package (homebrew, a campaign's material, a translation) without reading the application's code. Written to be cheap to follow: read this page, then only the schema fragments and the example files your package needs.

**Who is right when sources disagree:** the JSON Schemas in [`packages/schema/schemas/`](../packages/schema/schemas/) decide every field name, type and allowed value; this page never lists them, it explains what they mean and how the parts fit. The validator decides whether a package is correct. If this page and a schema disagree, the schema wins and this page has a bug.

## The loop

Run everything from the repository root, after `pnpm install && pnpm build` (once). `dnd` below stands for `node packages/cli/dist/index.js`.

1. Write `package.yaml` and one YAML file per entity ([layout](#layout)).
2. `dnd validate --references <package-dir>`, fix, repeat until `0 error(s)`. This is the same check the web application runs on a loaded package: schemas, formulas, ids, and every reference resolved against `srd51`.
3. Look at the result: `dnd show <entity-id> --package <package-dir>` prints a species, class, background, spell, item, condition or creature as a player sees it; `dnd derive` computes a sheet ([testing](#testing-on-a-character)).
4. Deliver: zip the directory, or `dnd build <package-dir> --out <dir>` for a one-file JSON bundle. The application's Packages page takes either.

Cheap habits:

- **Validate early and often rather than reading schemas in full.** Errors name the file, a JSON pointer, the unexpected property or the allowed values.
- **Read one definition, not one file:** `jq -c '."$defs"."add-action"' packages/schema/schemas/effect.schema.json` (`... .properties | keys` for the field names only).
- **Copy a working example of the thing you need:** `grep -rl "kind: declare-resource" packages/content/srd51 | head -3`, then read one hit. `srd51` holds the whole SRD 5.1, so nearly every pattern exists there. Its files are generated: read them, never edit them.
- **Find ids by listing, not reading:** `ls packages/content/srd51/spells | grep fire`. A file `spells/fireball.yaml` holds `srd51.spell.fireball`.

Reading a validation error: when one effect is wrong, the validator also reports its parents (`must be string`, `must match a schema in anyOf` on the feature that holds it). Fix the deepest pointer; the others go with it.

## Layout

```
<package-dir>/
  package.yaml                      manifest (required)
  <directory>/<name>.yaml           one entity per file
  subclasses/<class>/<name>.yaml    sub-folders are free: only the top-level directory counts
  translations/<lang>/<entity-id>.yaml
```

| Directory | Entity type in the id | Schema | Small example to copy |
|---|---|---|---|
| `classes` | `class` | `class` | `packages/content/srd51/classes/fighter.yaml` (long: read the top and one level) |
| `subclasses` | `subclass` | `subclass` | `fixtures/packages/phb14-stub/subclasses/monk/way-of-shadow.yaml` |
| `species` | `species` | `species` | `fixtures/packages/homebrew-feline/species/feline.yaml` |
| `backgrounds` | `background` | `background` | `packages/content/srd51/backgrounds/acolyte.yaml` |
| `feats` | `feat` | `feat` | `packages/content/srd51/feats/grappler.yaml` |
| `features` | `feature` | `feature` | any inline feature of the examples above |
| `spells` | `spell` | `spell` | `packages/content/srd51/spells/fireball.yaml`, `haste.yaml`, `cure-wounds.yaml` |
| `spell-lists` | `spell-list` | `spell-list` | `packages/content/srd51/spell-lists/wizard.yaml` |
| `items` | `item` | `item` | `packages/content/srd51/items/longsword.yaml`, `chain-mail.yaml`, `flame-tongue.yaml`, `explorers-pack.yaml` |
| `conditions` | `condition` | `condition-entity` | `fixtures/packages/homebrew-feline/conditions/bruised-lung.yaml` |
| `rules` | `rule` | `rule` | `packages/content/srd51/rules/action.dash.yaml` |
| `tables` | `table` | `table` | `packages/content/srd51/tables/proficiency-bonus.yaml` |
| `archetypes` | `archetype` | `archetype` | `packages/content/srd51/archetypes/evoker.yaml` |
| `creatures` | `creature` | `creature` | any file of `packages/content/srd51-creatures/creatures/` |
| `patches` | `patch` | `patch` | [Changing another package's entity](#changing-another-packages-entity) |
| `translations` | — | `translation` | `fixtures/packages/homebrew-feline-it/` |

Schema `x` is the file `packages/schema/schemas/x.schema.json`; shared shapes are in `common.schema.json#/$defs/…`. The directory-to-schema mapping itself is `SCHEMA_FOR_DIRECTORY` in [`packages/schema/src/index.ts`](../packages/schema/src/index.ts). A directory outside this table is ignored with a warning. Every schema forbids unknown properties: never invent a field.

## Manifest

Schema: `package`. A complete homebrew manifest:

```yaml
formatVersion: 0
id: homebrew.yourname             # lowercase; letters, digits, "-" and "."
name: { en: "Your pack" }
version: 0.1.0                    # semver; raise it at every change you hand over
kind: extension
defaultLanguage: en
languages: [en]
visibility: public
redistributable: true
dependencies:
  - { id: srd51, version: ">=0.10.0" }
sources:
  - id: homebrew.yourname
    title: "Your pack"
    license: CC-BY-4.0
    attribution: "Homebrew by Your Name, CC-BY-4.0."
```

What the schema does not say:

- **`kind`**: `extension` adds content to a base and lists it in `dependencies` (directly or through another extension); `translation` holds only `translations/` and depends on what it translates; `base` defines a ruleset (`ruleset.yaml`, no dependencies) and is a different job from this guide: exactly one base is loaded at a time, and it is `srd51`.
- **`dependencies`**: every package whose entities you reference. The dependency must be loaded; its version range is recorded but not enforced today. Read the current version from the dependency's `package.yaml`.
- **`id`** is the prefix of every entity id of the package and must be unique among loaded packages. Loading a package with the same id replaces the stored one.
- **`sources`**: what the content is and how it is credited; the `attribution` is printed on sheets. Each entity's `source` names one of these ids.
- **Text you may not redistribute** (transcribed from a book): `redistributable: false`, which requires `visibility: private`; inside this repository such a package may only live under `private/`. Never put such text in a public package.

## Entities

Every entity has `id`, `name`, usually `text` (Markdown) and `source` (`common.schema.json#/$defs/commonEntityFields`).

- **Ids** are `<package-id>.<type>.<name>`, lowercase, with `-` inside words and `.` between segments (`homebrew.yourname.species.owlkin`). The file's top-level id must carry the package id and the type of its directory, or validation fails. Ids are global: defining one twice, in any two loaded packages, is an error.
- **Localised text** is a map by language: `name: { en: Owlkin, it: Gufide }`. For a package of your own in several languages, write them inline and list them in `languages`. Shown: the requested language, else the package's default, else any.
- **References** are plain ids. Any string shaped like an entity id, anywhere in a file, must name a loaded entity. You reference other packages' entities freely (that is how an extension extends); you never copy them.
- **Features** carry the mechanics. Wherever a `features` list appears (class and subclass levels, species, subspecies, backgrounds, feats, items) an entry is either the id of a feature in `features/`, or a whole feature written inline with its own id (`<package>.feature.<owner>.<name>` by convention). Inline is the norm; use `features/` when two entities share one.

Per type, what the schema cannot tell you:

- **Class**: `levels` is keyed by class level; a level's features are active from that level on. `tables` are per-class step tables (the row with the highest key ≤ the level applies), read in formulas as `table(<class-name>.<table>)`. `subclassLevel` and `subclassChoice` name the level and the id of the level's `of: subclass` choice. `casterWeight` (1, 0.5, 0.334, 0) feeds multiclass spell slots; spellcasting itself is a `grant-spellcasting` effect on a level-1 feature. `primaryAbilities` and `summary` are read by the creation wizard.
- **Subclass**: names its `class` by id and is found through it; nothing in the class changes. `levels` works as in a class.
- **Species**: `subspecies` are written inline, each with an id `<package>.species.<species>.<name>`. Ability score increases are `modify` effects on `ability.<a>`. To add a subspecies to another package's species, use a patch.
- **Background**: proficiencies, languages and equipment are declared fields (`common.schema.json#/$defs/proficiencyGrants`, `languageGrant`, `equipmentGrant`), consumed at creation; `personality` holds the suggested traits, ideals, bonds and flaws.
- **Feat**: `prerequisites` uses the [condition language](#conditions-when-prerequisites).
- **Spell**: `rolls` and `scaling` describe attack, save and damage; `effects` apply to the target while the spell is active; `onCast` is a list of [play effects](#play-effects). A spell is offered to a class only once it is on that class's list: add it with an `extend-spell-list` effect or a patch on the list. A new list is a `spell-lists/` entity.
- **Item**: `type` decides which other fields matter. A magic item states its own full weapon or armour properties (`baseItem` is for naming only) and puts its powers in `features`, applied while equipped and, with `attunement`, attuned. A pack lists `contents`. Variants (+1/+2/+3) are one item with an `open-choice` of `option`.
- **Condition**: `effects` apply while the condition is on the character; a levelled one uses `levels` and `cumulative`.
- **Table**: a global step table, read as `table(<table-id>)`.
- **Archetype**: a ready-made idea for a newcomer in the creation wizard. `answers` is keyed like a character's answers, `<owner-id>#<choice-id>`; `abilityPriority` is the order the standard array is dealt in, and its first ability should be among the class's `primaryAbilities`.
- **Creature**: a stat block for the compendium. Each entry's `text` is the authority; the structured fields beside it repeat the same numbers. The engine derives nothing from it. A package of creatures only is never offered at character creation.

## Mechanics

A feature (and a spell, condition, item feature, or inline option) has `effects`: a list of objects with a `kind`, an optional `when` ([condition](#conditions-when-prerequisites)) and an optional `note` (localised, shown to the player). The catalogue is closed: `effect.schema.json#/$defs/<kind>` gives each kind's fields.

| `kind` | Use it for |
|---|---|
| `modify` | Changing a derived number: a score, AC, speed, a sense, hit points, a resource's maximum. Targets: `common.schema.json#/$defs/modifyTarget`. |
| `modify-attacks` | Changing the attack rows that match a `filter` (unarmed, a property, a category, one item): ability, damage die, bonuses, magical, critical range. Never `modify` on `attack.*.bonus` for a bonus scoped to some weapons. |
| `grant-proficiency` | Skills, saves, armour, weapons, tools, languages; fixed (`items`) or picked (`choose`); `expertise`. |
| `declare-resource` | A pool with a maximum and a recharge (ki, rage, charges, uses per rest). Declared once, by the feature that introduces it. |
| `add-action` | Something the character can do: activation, `cost` in a resource or a spell slot, rolls, a save DC, play effects, a toggle. |
| `grant-spellcasting` | Slot-based casting from a spell list. |
| `grant-spells` | Specific spells, optionally paid with a resource or limited to a number of uses. |
| `extend-spell-list` | Adding spells to an existing list. |
| `roll-advantage`, `roll-disadvantage` | Advantage or disadvantage on a kind of roll; `against` holds words shown to the player, not evaluated. |
| `defense` | Resistance, immunity, vulnerability, condition immunity. |
| `open-choice` | Asking the player: a skill, a spell, a feat, or inline `options` that each carry their own `effects` (fighting styles, invocations). |
| `add-text` | A reminder in a section of the sheet, for what no other kind expresses. Write it as a sentence the player can act on, in the second person. |
| `add-section` | A sheet section of your own, filled by the `add-text` that name it. |
| `define-table` | A step table for formulas, outside a class. |

Rules of use:

- **Structure before prose.** If a kind expresses the rule, use it; the `text` stays as the book words it either way. If none does, use `add-text` (or a `note` play effect) and leave the rule in the text. Rules known to be inexpressible are listed in [21-engine-gaps.md](21-engine-gaps.md): grep it for a keyword rather than reading it.
- **`modify` precedence** on one target: `set` and `set-formula`, then `mul`, then `add`, then `min`/`max`. `add` stacks. `set-formula` replaces the base computation (an unarmoured AC). `max` and `min` both raise the value to at least the one given and never lower it: `max` for senses (darkvision 60 beside 120 gives 120), `min` for "cannot be less than".
- **Resources and costs** are linked by the resource's slug: `declare-resource` with `resource: ki`, then `cost: [{ resource: ki, amount: 1 }]` on actions. A counter with no limit is `max: unlimited`.
- **Toggles** are states the player switches (raging, a stance): `toggle: { state: <slug>, expires? }` on the action or feature, and `when: { toggled: <slug> }` on the effects that hold only meanwhile.
- **Choices**: a choice has an `id`; the character stores the answer under `<owner-entity-id>#<choice-id>`, and `when: { answer: { choice, is } }` gates effects on it. An unanswered choice is a warning on the sheet, never an error.
- **Sheet values against play.** Effects describe what is always true or true while a condition holds; they are computed into the sheet. What happens at a moment (healing on use, extra damage on a hit) is a play effect.

### Play effects

Lists named `onUse`, `onHit` (actions), `onRest`, `onTurnStart` (features), `onCast` (spells), `onUse` (items). Kinds and fields: `play-effect.schema.json#/$defs/<kind>` (`heal`, `tempHp`, `extraDamage`, `restoreResource`, `applyCondition`, `reroll`, `note`). The sheet shows them as text and play mode executes them; `note` carries anything else as a sentence shown at the moment of use.

### Conditions (`when`, `prerequisites`)

An object whose keys must all hold; `any: […]`, `all: […]` and `not: {…}` combine them. The keys are the properties of `condition.schema.json`; their names say what they test. The ones that need a word:

- `wielding` holds when at least one wielded weapon matches; `wieldingOnly` when every one does.
- `conditionActive` is for conditions (entities); `toggled` is for toggle states.
- `armorCategory: none` means no armour worn.
- Only facts of the character can be tested. A situation the application cannot know ("against undead", "if you moved 20 feet") is not a condition: use `against`, a `note`, or `add-text`.

### Formulas

A string wherever a schema says `formula`, `formulaOrNumber` or `diceOrFormula`: arithmetic (`+ - * /`, parentheses; division is real, so wrap it in `floor` or `ceil`), integers, dice (`"2d6"`, `"1d8+2"`), the variables and functions below. No conditionals: put a `when` on the effect.

- `level` (character level), `proficiencyBonus`, `hitDie`; `classLevel` alone means the level in the class that owns the feature or table; `slotLevel` only in a spell's scaling.
- `mod(dex)`, `score(str)`, `classLevel(monk)` (the class's name, not its id), `table(monk.martial-arts)` for a class table, `table(srd51.table.proficiency-bonus)` for a global one, `max(…)`, `min(…)`, `floor(x)`, `ceil(x)`, `average(1d8)`, `sum(…)`.

The closed lists are `FORMULA_VARIABLES` and `FORMULA_FUNCTIONS` in [`packages/schema/src/formula.ts`](../packages/schema/src/formula.ts); a formula that does not parse is an `E_FORMULA` error.

## Changing another package's entity

Adding never needs a patch: a subclass names its class, a spell joins a list through `extend-spell-list`. To change an entity that exists, write a patch (schema: `patch`):

```yaml
id: homebrew.yourname.patch.elf-moon
target: srd51.species.elf
append:
  subspecies:
    - id: homebrew.yourname.species.elf.moon
      name: { en: Moon Elf }
      source: homebrew.yourname     # marks the entry as your package's
      features: []
```

`set` replaces the value at a dotted path (`"text.en"`, `"levels.3.features"`); `append` adds to the list at a path. Patches apply in dependency order; when two write the same path, the later package wins, with a warning. Give every appended entry a `source` naming your package. Patch as little as possible, and never to replace another package's text wholesale.

## Translating a package

A package of `kind: translation` depends on the packages it translates and holds one file per translated entity, `translations/<lang>/<entity-id>.yaml`: a flat map from the dotted path of a localised string to its translation, with list positions as numbers.

```yaml
name: Felino
features.0.name: Artigli
features.2.effects.0.note: per muoverti in silenzio
subspecies.0.name: Puma
```

A path the entity does not have is skipped; a file for an unknown entity is a warning. A patch is translated by a file named after the patch's id, the base's ruleset by one named after the ruleset's id. Check completeness with `node tools/import/src/translation-check.ts --package <source-dir> --translation <translation-dir> --lang <lang>`; the conventions of the Italian packages are in [phase-1/11-italian-content.md](phase-1/11-italian-content.md).

## Testing on a character

A character is a YAML document (schema: `character`). Copy `fixtures/characters/monk-l3-feline/character.yaml` outside the repository's tracked files, set `ruleset` and `packages` to the ids and versions you load, and `choices` to your entities, then:

```
dnd derive <character.yaml> --package <package-dir>               the whole sheet
dnd derive <character.yaml> --package <package-dir> --explain ac   where one value comes from
dnd derive … --language it --units metric                          a translation, in metres
```

Packages the character lists are found by id under `packages/content/`, plus every `--package` directory. Check that each number your effects should change did change, and by the amount the text says; `--explain <value path>` takes the same paths as `modify` targets. Warnings printed with the sheet (an unanswered choice, a duplicate action) are worth reading: they often point at a wrong id or a missing answer.

## Before handing over

- `dnd validate --references <package-dir>` prints `0 error(s), 0 warning(s)`.
- Every feature's `text` says what the rule is, and its effects say no more and no less than the text.
- At least one character using the new content derives with the expected numbers.
- No text copied from a source you may not redistribute in a `redistributable: true` package.

A package that belongs to this repository (`packages/content/<id>/`, published by the site) also follows the release steps of [content-authoring.md](content-authoring.md): version, changelog, `pnpm release:content`. A package loaded by a player from a file does not.
