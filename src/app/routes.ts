import type { RouteRecordRaw } from 'vue-router'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'accounting',
    component: () => import('@/pages/accounting-page.vue'),
  },
  {
    path: '/history',
    name: 'history',
    component: () => import('@/pages/history-page.vue'),
  },
  {
    path: '/calendar',
    name: 'calendar',
    component: () => import('@/pages/calendar-page.vue'),
  },
  {
    path: '/calendar/:date',
    name: 'calendar-day',
    component: () => import('@/pages/calendar-day-page.vue'),
  },
  {
    path: '/reports',
    name: 'reports',
    component: () => import('@/pages/reports-page.vue'),
  },
  {
    path: '/more',
    name: 'more',
    component: () => import('@/pages/more-page.vue'),
  },
  {
    path: '/more/services',
    name: 'services',
    component: () => import('@/pages/services-page.vue'),
  },
  {
    path: '/more/shifts',
    name: 'shift-types',
    component: () => import('@/pages/shift-types-page.vue'),
  },
  {
    path: '/more/backup',
    name: 'backup',
    component: () => import('@/pages/backup-page.vue'),
  },
]
