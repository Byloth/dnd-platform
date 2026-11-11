<script lang="ts" setup>
    import FontAwesome from "@/components/ui/FontAwesome.vue";

    /**
     * A native modal <dialog>, as the sheet's "Explain this number" is: a sheet rising from the bottom on a phone, a
     * panel on the right on a wide screen; focus kept inside, Esc and the backdrop close it. Its own id, for its
     * heading: a page may hold several (the (i) of a term, an option's details).
     */
    const props = withDefaults(defineProps<{
        open: boolean;
        title: string;
        eyebrow?: string;
    }>(), { eyebrow: "" });
    const emit = defineEmits<{ close: [] }>();

    const { t } = useI18n();
    const dialog = ref<HTMLDialogElement>();
    const id = useId();

    const sync = async (): Promise<void> =>
    {
        await nextTick();
        if (props.open && !dialog.value?.open) { dialog.value?.showModal(); }
        else if (!props.open && dialog.value?.open) { dialog.value.close(); }
    };
    watch(() => props.open, sync);
    onMounted(sync);
</script>

<template>
    <dialog ref="dialog"
            class="sheet-dialog"
            :aria-labelledby="`${id}-title`"
            @close="emit('close')"
            @click.self="dialog?.close()">
        <div v-if="open" class="sheet-dialog__panel">
            <header class="sheet-dialog__header">
                <div class="sheet-dialog__heading">
                    <p v-if="eyebrow" class="sheet-dialog__eyebrow">
                        {{ eyebrow }}
                    </p>
                    <h2 :id="`${id}-title`" class="sheet-dialog__title">
                        {{ title }}
                    </h2>
                </div>
                <button type="button"
                        class="sheet-dialog__close"
                        :aria-label="t('glossary.dialog.close')"
                        @click="dialog?.close()">
                    <FontAwesome icon="xmark" aria-hidden="true" />
                </button>
            </header>
            <div class="sheet-dialog__body">
                <slot></slot>
            </div>
            <footer v-if="$slots.footer" class="sheet-dialog__footer">
                <slot name="footer"></slot>
            </footer>
        </div>
    </dialog>
</template>

<style lang="scss" scoped>
    @use "@/assets/scss/mixins";
    @use "@/assets/scss/variables";

    .sheet-dialog
    {
        background: transparent;
        border: 0;
        color: var(--color-ink);
        inset: auto 0 0;
        margin: 0;
        max-height: 85dvh;
        max-width: 100%;
        padding: 0;
        width: 100%;

        &::backdrop
        {
            backdrop-filter: blur(2px);
            background-color: var(--backdrop);
        }

        &[open]
        {
            animation: rise var(--duration-slow) var(--easing);
        }

        @include mixins.from(variables.$desktop-min)
        {
            height: 100dvh;
            inset: 0 0 0 auto;
            max-height: 100dvh;
            width: 30rem;

            &[open]
            {
                animation: slide var(--duration-slow) var(--easing);
            }
        }

        &__panel
        {
            background-color: var(--color-surface-raised);
            border-radius: var(--radius-lg) var(--radius-lg) 0 0;
            box-shadow: var(--shadow-3);
            display: flex;
            flex-direction: column;
            max-height: 85dvh;
            padding: var(--space-5) var(--space-4) var(--space-5);

            @include mixins.from(variables.$desktop-min)
            {
                border-radius: var(--radius-lg) 0 0 var(--radius-lg);
                height: 100%;
                max-height: none;
                padding: var(--space-6) var(--space-5);
            }
        }

        &__header
        {
            align-items: flex-start;
            display: flex;
            gap: var(--space-3);
            margin-bottom: var(--space-4);
        }

        &__heading
        {
            flex: 1;
            min-width: 0;
        }

        &__eyebrow
        {
            color: var(--color-ink-muted);
            font-size: var(--text-xs);
            font-weight: 700;
            letter-spacing: 0.08em;
            margin: 0;
            text-transform: uppercase;
        }

        &__title
        {
            font-size: var(--text-xl);
            margin: 0;
        }

        &__close
        {
            @include mixins.tap-target;

            background: transparent;
            border: 0;
            border-radius: var(--radius-round);
            color: var(--color-ink-muted);
            cursor: pointer;
            font-size: var(--text-lg);
            justify-content: center;
            width: 44px;

            &:hover
            {
                background-color: var(--color-surface-sunken);
                color: var(--color-ink);
            }
        }

        &__body
        {
            flex: 1;
            min-height: 0;
            overflow-y: auto;
        }

        &__footer
        {
            border-top: 1px solid var(--color-border);
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-3);
            justify-content: flex-end;
            margin-top: var(--space-4);
            padding-top: var(--space-4);
        }
    }

    @keyframes rise
    {
        from { transform: translateY(100%); }
        to { transform: translateY(0); }
    }

    @keyframes slide
    {
        from { transform: translateX(100%); }
        to { transform: translateX(0); }
    }
</style>
