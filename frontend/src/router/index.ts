import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/projects',
    },
    {
      path: '/projects',
      name: 'ProjectList',
      component: () => import('@/views/ProjectList/index.vue'),
    },
    {
      path: '/projects/:id',
      name: 'ProjectDetail',
      component: () => import('@/views/ProjectDetail/index.vue'),
    },
    {
      path: '/projects/:id/architecture',
      name: 'ArchitectureView',
      component: () => import('@/views/DocView/index.vue'),
    },
    {
      path: '/projects/:id/business-flow',
      name: 'BusinessFlowView',
      component: () => import('@/views/DocView/index.vue'),
    },
    {
      path: '/projects/:id/knowledge-graph',
      name: 'KnowledgeGraphView',
      component: () => import('@/views/DocView/index.vue'),
    },
  ],
})

export default router
