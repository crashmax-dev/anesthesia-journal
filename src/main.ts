import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

import App from '@/app/app.vue'
import { routes } from '@/app/routes'
import { initJournal } from '@/shared/state/journal'
import { bindScreenLock } from '@/shared/state/wake-lock'

import '@/app/styles/tokens.scss'
import '@/app/styles/global.scss'

initJournal()
bindScreenLock()

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

createApp(App).use(router).mount('#app')
