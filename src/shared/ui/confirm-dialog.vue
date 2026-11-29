<template>
  <alert-dialog-root v-model:open="open">
    <alert-dialog-portal>
      <alert-dialog-overlay class="dialog-overlay" />
      <alert-dialog-content class="dialog-card">
        <alert-dialog-title class="dialog-title">
          {{ title }}
        </alert-dialog-title>
        <alert-dialog-description class="dialog-copy">
          {{ description }}
        </alert-dialog-description>
        <div class="dialog-actions">
          <alert-dialog-cancel class="btn btn-ghost">
            Отмена
          </alert-dialog-cancel>
          <button
            class="btn btn-danger"
            type="button"
            @click="confirm"
          >
            {{ confirmLabel || 'Удалить' }}
          </button>
        </div>
      </alert-dialog-content>
    </alert-dialog-portal>
  </alert-dialog-root>
</template>

<script setup lang="ts">
import { AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal, AlertDialogRoot, AlertDialogTitle } from 'reka-ui'

defineProps<{ title: string, description: string, confirmLabel?: string }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [] }>()

function confirm() {
  emit('confirm')
  open.value = false
}
</script>
