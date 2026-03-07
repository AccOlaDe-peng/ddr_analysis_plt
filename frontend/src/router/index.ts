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
    // Phase 1
    {
      path: '/projects/:id/architecture',
      name: 'ArchitectureView',
      component: () => import('@/views/ArchitectureView/index.vue'),
    },
    {
      path: '/projects/:id/business-flow',
      name: 'BusinessFlowView',
      component: () => import('@/views/BusinessFlowView/index.vue'),
    },
    // Phase 2
    {
      path: '/projects/:id/api-graph',
      name: 'ApiGraphView',
      component: () => import('@/views/ApiGraphView/index.vue'),
    },
    {
      path: '/projects/:id/knowledge-graph',
      name: 'KnowledgeGraphView',
      component: () => import('@/views/KnowledgeGraphView/index.vue'),
    },
    // Phase 3
    {
      path: '/projects/:id/search',
      name: 'CodeSearchView',
      component: () => import('@/views/CodeSearchView/index.vue'),
    },
  ],
})

export default router
