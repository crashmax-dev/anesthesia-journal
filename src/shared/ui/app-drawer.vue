<template>
  <drawer-root v-model:open="open">
    <drawer-virtual-keyboard-provider>
      <drawer-portal>
        <drawer-overlay class="drawer-overlay" />
        <drawer-viewport>
          <drawer-content class="drawer-content">
            <drawer-handle class="drawer-handle" />
            <drawer-title class="drawer-title">
              {{ title }}
            </drawer-title>
            <drawer-description class="muted">
              {{ description || 'Запись сохранится на этом устройстве.' }}
            </drawer-description>
            <div class="drawer-body">
              <slot />
            </div>
          </drawer-content>
        </drawer-viewport>
      </drawer-portal>
    </drawer-virtual-keyboard-provider>
  </drawer-root>
</template>

<script setup lang="ts">
import { DrawerContent, DrawerDescription, DrawerHandle, DrawerOverlay, DrawerPortal, DrawerRoot, DrawerTitle, DrawerViewport, DrawerVirtualKeyboardProvider } from 'reka-ui'

defineProps<{ title: string, description?: string }>()
const open = defineModel<boolean>('open', { required: true })
</script>
