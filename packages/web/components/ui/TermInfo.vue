<script lang="ts" setup>
    import type { PackageSet } from "@byloth/dnd-platform-loader";

    import FontAwesome from "@/components/ui/FontAwesome.vue";
    import { useTermInfo } from "@/composables/term-info";

    /**
     * The (i) beside a game word, a spell's or a feature's name (owner, 2026-11-11): a small button named "What is
     * Darkvision?" that opens the term's explanation. Never inside a <label>: its name would become the control's.
     */
    const props = defineProps<{ term: string, name: string, packages?: PackageSet }>();

    const { t } = useI18n();
    const { open } = useTermInfo();
</script>

<template>
    <button type="button"
            class="term-info"
            :aria-label="t('glossary.dialog.what', { name: props.name })"
            @click.stop="open(props.term, props.name, props.packages)">
        <FontAwesome icon="circle-info" aria-hidden="true" />
    </button>
</template>

<style lang="scss" scoped>
    @use "@/assets/scss/mixins";

    .term-info
    {
        align-items: center;
        background: transparent;
        border: 0;
        border-radius: var(--radius-round);
        color: var(--color-accent);
        cursor: pointer;
        display: inline-flex;
        font-size: 0.95em;
        justify-content: center;
        // A 44 px target that does not push the line apart.
        margin: -12px -8px;
        min-height: 44px;
        min-width: 44px;
        padding: 0;
        vertical-align: middle;

        &:hover
        {
            color: var(--color-accent-strong, var(--color-accent));
        }

        &:focus-visible
        {
            @include mixins.focus-ring;
        }
    }
</style>
